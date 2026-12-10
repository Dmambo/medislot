import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, type ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { AbsenceDetail } from '../../../core/models/medecin.models';
import { MOTIF_ABSENCE_LABEL, type MotifAbsence, type RendezVous } from '../../../core/models/models';
import { MedecinSpaceService } from '../../../core/services/medecin-space.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { addDays, capitalize, formatDay, formatInstant, formatTime, localDate } from '../../../core/utils/dates';
import { ConfirmButton } from '../../../shared/components/confirm-button/confirm-button';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Icon } from '../../../shared/components/icon/icon';

/** Espace médecin par défaut ; l'admin passe /admin/medecins/:id. */
const DEFAULT_BASE = `${environment.apiUrl}/medecin/me`;

/** Déclarer, modifier et supprimer ses absences (maladie, congés, autre). */
@Component({
  selector: 'ms-medecin-absences',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Icon, EmptyState, ConfirmButton],
  templateUrl: './absences.html',
  styleUrl: './absences.scss',
})
export class MedecinAbsences {
  private readonly service = inject(MedecinSpaceService);
  private readonly toast = inject(ToastService);
  protected readonly today = localDate();

  /** Adresse de l'API : l'espace médecin par défaut, ou /admin/medecins/:id pour l'admin. */
  /** (le routeur met « undefined » quand la page est ouverte directement : on garde alors la valeur par défaut) */
  readonly base = input(DEFAULT_BASE, { transform: (v: string | undefined) => v ?? DEFAULT_BASE });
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

  /** Absence en cours de modification (null = on en déclare une nouvelle). */
  protected readonly editing = signal<AbsenceDetail | null>(null);
  private readonly formEl = viewChild<ElementRef<HTMLElement>>('formEl');

  protected startEdit(a: AbsenceDetail): void {
    this.editing.set(a);
    this.dateDebut.set(a.dateDebut);
    this.dateFin.set(a.dateFin);
    this.motif.set(a.motif);
    this.commentaire.set(a.commentaire ?? '');
    this.error.set(null);
    this.impact.set(null);
    this.formEl()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  protected cancelEdit(): void {
    this.editing.set(null);
    this.error.set(null);
    this.dateDebut.set(this.today);
    this.dateFin.set(addDays(this.today, 1));
    this.commentaire.set('');
  }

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
      const data = {
        dateDebut: this.dateDebut(),
        dateFin: this.dateFin(),
        motif: this.motif(),
        ...(this.commentaire().trim() ? { commentaire: this.commentaire().trim() } : {}),
      };
      const editing = this.editing();
      const res = await firstValueFrom(
        editing ? this.service.modifierAbsence(editing.id, data, this.base()) : this.service.declarerAbsence(data, this.base()),
      );
      this.impact.set({ absence: res.absence, rendezVous: res.rendezVousImpactes });
      this.absences.reload();
      this.editing.set(null);
      this.commentaire.set('');
      this.toast.success(editing ? 'Absence modifiée.' : 'Absence enregistrée : les créneaux de cette période sont bloqués.');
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
      if (this.editing()?.id === a.id) this.cancelEdit();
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
