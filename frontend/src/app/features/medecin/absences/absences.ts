import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { AbsenceDetail } from '../../../core/models/medecin.models';
import { MOTIF_ABSENCE_LABEL, type MotifAbsence, type RendezVous } from '../../../core/models/models';
import { MedecinSpaceService } from '../../../core/services/medecin-space.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { addDays, capitalize, formatDay, formatInstant, formatTime, localDate } from '../../../core/utils/dates';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Icon } from '../../../shared/components/icon/icon';

/** Déclarer et gérer ses absences (maladie, congés, autre). */
@Component({
  selector: 'ms-medecin-absences',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Icon, EmptyState],
  templateUrl: './absences.html',
  styleUrl: './absences.scss',
})
export class MedecinAbsences {
  private readonly service = inject(MedecinSpaceService);
  private readonly toast = inject(ToastService);
  protected readonly today = localDate();

  /** Adresse de l'API : l'espace médecin par défaut, ou /admin/medecins/:id pour l'admin. */
  readonly base = input(`${environment.apiUrl}/medecin/me`);
  readonly embedded = input(false);

  protected readonly absences = httpResource<AbsenceDetail[]>(() => `${this.base()}/absences`, { defaultValue: [] });
  protected readonly enCours = computed(() => this.absences.value().filter((a) => a.dateFin >= this.today));
  protected readonly passees = computed(() => this.absences.value().filter((a) => a.dateFin < this.today));

  // ----- Formulaire -----
  protected readonly motifs: { value: MotifAbsence; label: string }[] = [
    { value: 'MALADIE', label: 'Maladie' },
    { value: 'CONGES', label: 'Congés' },
    { value: 'AUTRE', label: 'Autre' },
  ];
  protected readonly dateDebut = signal(this.today);
  protected readonly dateFin = signal(addDays(this.today, 1));
  protected readonly motif = signal<MotifAbsence>('CONGES');
  protected readonly commentaire = signal('');
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  /** Résultat de la dernière déclaration : rendez-vous à traiter. */
  protected readonly impact = signal<{ absence: AbsenceDetail; rendezVous: RendezVous[] } | null>(null);
  protected readonly cancelling = signal(false);

  protected onDebutChange(value: string): void {
    this.dateDebut.set(value);
    if (this.dateFin() < value) this.dateFin.set(value);
  }

  protected async submit(): Promise<void> {
    this.error.set(null);
    if (this.dateFin() < this.dateDebut()) {
      this.error.set('La date de fin doit être le même jour ou après la date de début.');
      return;
    }
    this.saving.set(true);
    try {
      const res = await firstValueFrom(
        this.service.declarerAbsence({
          dateDebut: this.dateDebut(),
          dateFin: this.dateFin(),
          motif: this.motif(),
          ...(this.commentaire().trim() ? { commentaire: this.commentaire().trim() } : {}),
        }, this.base()),
      );
      this.impact.set({ absence: res.absence, rendezVous: res.rendezVousImpactes });
      this.absences.reload();
      this.commentaire.set('');
      this.toast.success(this.embedded() ? 'Absence enregistrée : les créneaux sont bloqués.' : 'Absence enregistrée : vos créneaux sont bloqués.');
    } catch (err) {
      this.error.set(apiErrorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }

  protected async cancelImpacted(absence: AbsenceDetail): Promise<void> {
    this.cancelling.set(true);
    try {
      const { nbAnnules } = await firstValueFrom(this.service.annulerRdvDeLAbsence(absence.id, this.base()));
      this.toast.success(`${nbAnnules} rendez-vous annulé${nbAnnules > 1 ? 's' : ''}. Les patients le verront.`);
      if (this.impact()?.absence.id === absence.id) this.impact.set(null);
      this.absences.reload();
    } catch (err) {
      this.toast.error(apiErrorMessage(err));
    } finally {
      this.cancelling.set(false);
    }
  }

  protected async remove(a: AbsenceDetail): Promise<void> {
    try {
      await firstValueFrom(this.service.supprimerAbsence(a.id, this.base()));
      if (this.impact()?.absence.id === a.id) this.impact.set(null);
      this.absences.update((list) => list.filter((x) => x.id !== a.id));
      this.toast.success('Absence supprimée : vos créneaux sont de nouveau proposés.');
    } catch (err) {
      this.toast.error(apiErrorMessage(err));
    }
  }

  // ----- Affichage -----
  protected readonly label = MOTIF_ABSENCE_LABEL;
  protected period(a: AbsenceDetail): string {
    const opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' };
    return a.dateDebut === a.dateFin
      ? capitalize(formatDay(a.dateDebut, opts))
      : `${capitalize(formatDay(a.dateDebut, opts))} → ${formatDay(a.dateFin, opts)}`;
  }
  protected rdvWhen(r: RendezVous): string {
    return `${capitalize(formatInstant(r.debut, { weekday: 'short', day: 'numeric', month: 'short' }))} · ${formatTime(r.debut)}`;
  }
  protected isCurrent(a: AbsenceDetail): boolean {
    return a.dateDebut <= this.today && a.dateFin >= this.today;
  }
}
