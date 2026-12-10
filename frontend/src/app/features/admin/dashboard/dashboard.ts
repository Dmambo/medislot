import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { AdminDashboard as Dashboard } from '../../../core/models/admin.models';
import { MOTIF_ABSENCE_LABEL } from '../../../core/models/models';
import { MedecinSpaceService } from '../../../core/services/medecin-space.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { capitalize, formatDay, formatInstant, formatTime } from '../../../core/utils/dates';
import { Guide, type GuideStep } from '../../../shared/components/guide/guide';
import { Icon } from '../../../shared/components/icon/icon';

/** Admin – vue d'ensemble de la journée. */
@Component({
  selector: 'ms-admin-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, Guide],
  templateUrl: './dashboard.html',
  styleUrls: ['../admin.scss', './dashboard.scss'],
})
export class AdminDashboard {
  protected readonly guideSteps: GuideStep[] = [
    { icon: 'building', title: 'Centres et spécialités', text: 'La base : où l’on consulte et pour quoi.', link: '/admin/centres', linkLabel: 'Gérer les centres' },
    { icon: 'users', title: 'Médecins', text: 'Créez un médecin (avec son compte), puis réglez ses horaires et absences.', link: '/admin/medecins', linkLabel: 'Gérer les médecins' },
    { icon: 'user', title: 'Patients', text: 'Ajoutez un patient qui appelle, corrigez ses coordonnées.', link: '/admin/patients', linkLabel: 'Gérer les patients' },
    { icon: 'calendar', title: 'Rendez-vous', text: 'Réservez pour un patient, déplacez ou annulez un rendez-vous.', link: '/admin/rendez-vous', linkLabel: 'Voir les rendez-vous' },
  ];

  private readonly medecinSpace = inject(MedecinSpaceService);
  private readonly toast = inject(ToastService);
  protected readonly data = httpResource<Dashboard>(() => `${environment.apiUrl}/admin/dashboard`);

  protected readonly today = computed(() => {
    const d = this.data.value()?.date;
    return d ? capitalize(formatDay(d, { weekday: 'long', day: 'numeric', month: 'long' })) : '';
  });
  protected readonly max = computed(() => Math.max(1, ...(this.data.value()?.parCentre.map((c) => c.nbRendezVous) ?? [1])));
  protected readonly cancelling = signal<number | null>(null);

  protected readonly label = MOTIF_ABSENCE_LABEL;
  protected until = (d: string) => formatDay(d, { day: 'numeric', month: 'short' });
  protected when = (iso: string) => `${capitalize(formatInstant(iso, { weekday: 'short', day: 'numeric', month: 'short' }))} · ${formatTime(iso)}`;
  protected initials = (nom: string) => nom.replace(/^Dr\.?\s+/i, '').split(' ').slice(0, 2).map((p) => p[0]).join('');
  protected short = (nom: string) => nom.split(' ').pop();
  protected by = (r: { annulePar: string | null }) => ({ PATIENT: 'Patient', MEDECIN: 'Médecin', ADMIN: 'Admin' })[r.annulePar ?? ''] ?? '';

  /** Annule les RDV encore prévus pendant l'absence d'un médecin. */
  protected async cancelFor(a: Dashboard['absents'][number]): Promise<void> {
    this.cancelling.set(a.absenceId);
    try {
      const base = `${environment.apiUrl}/admin/medecins/${a.medecinId}`;
      const { nbAnnules } = await firstValueFrom(this.medecinSpace.annulerRdvDeLAbsence(a.absenceId, base));
      this.toast.success(`${nbAnnules} rendez-vous annulé${nbAnnules > 1 ? 's' : ''}.`);
      this.data.reload();
    } catch (err) {
      this.toast.error(apiErrorMessage(err));
    } finally {
      this.cancelling.set(null);
    }
  }
}
