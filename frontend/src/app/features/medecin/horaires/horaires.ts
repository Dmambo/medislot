import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { type Horaire, JOURS } from '../../../core/models/medecin.models';
import { MedecinSpaceService } from '../../../core/services/medecin-space.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { Icon } from '../../../shared/components/icon/icon';

/** Horaires de travail hebdomadaires du médecin. */
@Component({
  selector: 'ms-medecin-horaires',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Icon],
  templateUrl: './horaires.html',
  styleUrl: './horaires.scss',
})
export class MedecinHoraires {
  private readonly service = inject(MedecinSpaceService);
  private readonly toast = inject(ToastService);

  /** Adresse de l'API : l'espace médecin par défaut, ou /admin/medecins/:id pour l'admin. */
  readonly base = input(`${environment.apiUrl}/medecin/me`);
  /** Intégré dans une autre page (fiche médecin admin) : sans grand titre. */
  readonly embedded = input(false);

  protected readonly horaires = httpResource<Horaire[]>(() => `${this.base()}/horaires`, { defaultValue: [] });

  protected readonly semaine = computed(() =>
    JOURS.map((label, i) => ({ jour: i + 1, label, plages: this.horaires.value().filter((h) => h.jourSemaine === i + 1) })),
  );
  protected readonly heuresParSemaine = computed(() => {
    const minutes = this.horaires.value().reduce((sum, h) => sum + toMinutes(h.heureFin) - toMinutes(h.heureDebut), 0);
    return Math.round((minutes / 60) * 10) / 10;
  });

  protected readonly jours = JOURS;
  protected readonly jour = signal(1);
  protected readonly debut = signal('08:00');
  protected readonly fin = signal('12:00');
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async add(): Promise<void> {
    this.error.set(null);
    if (this.fin() <= this.debut()) {
      this.error.set('L’heure de fin doit être après l’heure de début.');
      return;
    }
    this.saving.set(true);
    try {
      const h = await firstValueFrom(
        this.service.ajouterHoraire({ jourSemaine: this.jour(), heureDebut: this.debut(), heureFin: this.fin() }, this.base()),
      );
      this.horaires.update((list) => [...list, h]);
      this.toast.success(`${JOURS[h.jourSemaine - 1]} ${h.heureDebut}–${h.heureFin} ajouté.`);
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
