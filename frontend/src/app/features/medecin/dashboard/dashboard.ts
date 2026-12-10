import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import type { DashboardMedecin } from '../../../core/models/medecin.models';
import { MOTIF_ABSENCE_LABEL, type RendezVous } from '../../../core/models/models';
import { AuthService } from '../../../core/services/auth.service';
import { capitalize, formatDay, formatInstant, formatTime } from '../../../core/utils/dates';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Guide, type GuideStep } from '../../../shared/components/guide/guide';
import { Icon } from '../../../shared/components/icon/icon';
import { RdvItem } from '../../../shared/components/rdv-item/rdv-item';

/** Espace médecin – "Aujourd'hui". */
@Component({
  selector: 'ms-medecin-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, RdvItem, EmptyState, Guide],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class MedecinDashboard {
  protected readonly guideSteps: GuideStep[] = [
    { icon: 'home', title: 'Aujourd’hui', text: 'Vos patients du jour. Après chaque consultation, appuyez sur « Terminé » ou « Absent ».' },
    { icon: 'calendar', title: 'Agenda', text: 'Vos rendez-vous des prochains jours, semaine par semaine.', link: '/medecin/agenda', linkLabel: 'Ouvrir l’agenda' },
    { icon: 'clock', title: 'Horaires', text: 'Votre semaine type. Ajoutez, modifiez ou supprimez une plage.', link: '/medecin/horaires', linkLabel: 'Mes horaires' },
    { icon: 'off', title: 'Absences', text: 'Congés ou maladie : déclarez-les pour bloquer les réservations.', link: '/medecin/absences', linkLabel: 'Mes absences' },
  ];

  protected readonly auth = inject(AuthService);
  protected readonly data = httpResource<DashboardMedecin>(() => `${environment.apiUrl}/medecin/me/dashboard`);

  protected readonly today = computed(() => {
    const d = this.data.value()?.date;
    return d ? capitalize(formatDay(d, { weekday: 'long', day: 'numeric', month: 'long' })) : '';
  });
  protected readonly nom = computed(() => (this.auth.user()?.nom ?? '').split(' ').slice(-1)[0]);

  protected readonly prochain = computed(() => this.data.value()?.prochain ?? null);
  protected readonly prochainQuand = computed(() => {
    const p = this.prochain();
    if (!p) return '';
    const minutes = Math.round((new Date(p.debut).getTime() - Date.now()) / 60000);
    if (minutes < 60) return `Dans ${minutes} min`;
    const sameDay = formatInstant(p.debut, { day: 'numeric', month: 'numeric' }) === formatInstant(new Date().toISOString(), { day: 'numeric', month: 'numeric' });
    return sameDay ? `Aujourd’hui` : capitalize(formatInstant(p.debut, { weekday: 'long', day: 'numeric', month: 'long' }));
  });
  protected readonly time = formatTime;

  protected readonly absenceText = computed(() => {
    const d = this.data.value();
    if (d?.absenceEnCours) {
      return `Vous êtes en ${MOTIF_ABSENCE_LABEL[d.absenceEnCours.motif].toLowerCase()} jusqu’au ${formatDay(d.absenceEnCours.dateFin, { day: 'numeric', month: 'long' })}. Aucun créneau n’est proposé aux patients.`;
    }
    if (d?.prochaineAbsence) {
      return `Prochaine absence : du ${formatDay(d.prochaineAbsence.dateDebut, { day: 'numeric', month: 'long' })} au ${formatDay(d.prochaineAbsence.dateFin, { day: 'numeric', month: 'long' })}.`;
    }
    return '';
  });

  /** Mise à jour locale après une action (Terminé, Absent, Annulé). */
  protected onChanged(updated: RendezVous): void {
    this.data.reload();
    void updated;
  }

  protected isNext(r: RendezVous): boolean {
    return r.id === this.prochain()?.id;
  }
}
