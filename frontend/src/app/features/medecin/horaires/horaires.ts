import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, type ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { type Horaire, JOURS } from '../../../core/models/medecin.models';
import { MedecinSpaceService } from '../../../core/services/medecin-space.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { ConfirmButton } from '../../../shared/components/confirm-button/confirm-button';
import { Icon } from '../../../shared/components/icon/icon';

/** Espace médecin par défaut ; l'admin passe /admin/medecins/:id. */
const DEFAULT_BASE = `${environment.apiUrl}/medecin/me`;

/** Horaires de travail hebdomadaires du médecin : ajouter, modifier, supprimer une plage. */
@Component({
  selector: 'ms-medecin-horaires',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Icon, ConfirmButton],
  templateUrl: './horaires.html',
  styleUrl: './horaires.scss',
})
export class MedecinHoraires {
  private readonly service = inject(MedecinSpaceService);
  private readonly toast = inject(ToastService);

  /** Adresse de l'API : l'espace médecin par défaut, ou /admin/medecins/:id pour l'admin. */
  /** (le routeur met « undefined » quand la page est ouverte directement : on garde alors la valeur par défaut) */
  readonly base = input(DEFAULT_BASE, { transform: (v: string | undefined) => v ?? DEFAULT_BASE });
  /** Intégré dans une autre page (fiche médecin admin) : sans grand titre. */
  readonly embedded = input(false);

  protected readonly horaires = httpResource<Horaire[]>(() => `${this.base()}/horaires`, { defaultValue: [] });

  protected readonly semaine = computed(() =>
    JOURS.map((label, i) => ({
      jour: i + 1,
      label,
      plages: this.horaires
        .value()
        .filter((h) => h.jourSemaine === i + 1)
        .sort((a, b) => a.heureDebut.localeCompare(b.heureDebut)),
    })),
  );
  protected readonly heuresParSemaine = computed(() => {
    const minutes = this.horaires.value().reduce((sum, h) => sum + toMinutes(h.heureFin) - toMinutes(h.heureDebut), 0);
    return Math.round((minutes / 60) * 10) / 10;
  });

  // ----- Formulaire (ajout ou modification) -----
  private readonly formEl = viewChild<ElementRef<HTMLElement>>('formEl');
  protected readonly jours = JOURS;
  protected readonly editing = signal<Horaire | null>(null);
  protected readonly jour = signal(1);
  protected readonly debut = signal('08:00');
  protected readonly fin = signal('12:00');
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  /** « Modifier » : on remplit le formulaire avec la plage choisie. */
  protected startEdit(h: Horaire): void {
    this.editing.set(h);
    this.jour.set(h.jourSemaine);
    this.debut.set(h.heureDebut);
    this.fin.set(h.heureFin);
    this.error.set(null);
    this.formEl()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  protected cancelEdit(): void {
    this.editing.set(null);
    this.error.set(null);
  }

  protected async submit(): Promise<void> {
    this.error.set(null);
    if (this.fin() <= this.debut()) {
      this.error.set('L’heure de fin doit être après l’heure de début.');
      return;
    }
    const data = { jourSemaine: this.jour(), heureDebut: this.debut(), heureFin: this.fin() };
    const editing = this.editing();
    this.saving.set(true);
    try {
      if (editing) {
        const h = await firstValueFrom(this.service.modifierHoraire(editing.id, data, this.base()));
        this.horaires.update((list) => list.map((x) => (x.id === h.id ? h : x)));
        this.editing.set(null);
        this.toast.success(`Plage modifiée : ${JOURS[h.jourSemaine - 1]} ${h.heureDebut}–${h.heureFin}.`);
      } else {
        const h = await firstValueFrom(this.service.ajouterHoraire(data, this.base()));
        this.horaires.update((list) => [...list, h]);
        this.toast.success(`${JOURS[h.jourSemaine - 1]} ${h.heureDebut}–${h.heureFin} ajouté.`);
      }
    } catch (err) {
      this.error.set(apiErrorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }

  protected async remove(h: Horaire): Promise<void> {
    try {
      await firstValueFrom(this.service.supprimerHoraire(h.id, this.base()));
      this.horaires.update((list) => list.filter((x) => x.id !== h.id));
      if (this.editing()?.id === h.id) this.editing.set(null);
      this.toast.success('Plage supprimée.');
    } catch (err) {
      this.toast.error(apiErrorMessage(err));
    }
  }
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}
