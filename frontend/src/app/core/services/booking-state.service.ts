import { computed, effect, Injectable, signal } from '@angular/core';
import type { Centre, Creneau, Medecin, Specialite } from '../models/models';

interface BookingDraft {
  centre: Centre | null;
  specialite: Specialite | null;
  medecin: Medecin | null;
  creneau: Creneau | null;
  motif: string;
}

const EMPTY: BookingDraft = { centre: null, specialite: null, medecin: null, creneau: null, motif: '' };
const STORAGE_KEY = 'medislot.booking';

/**
 * Choix en cours dans le parcours de réservation (centre → spécialité → médecin → créneau).
 * Gardé dans sessionStorage pour survivre à un rafraîchissement ou à la connexion.
 */
@Injectable({ providedIn: 'root' })
export class BookingStateService {
  private readonly draft = signal<BookingDraft>(this.restore());

  readonly centre = computed(() => this.draft().centre);
  readonly specialite = computed(() => this.draft().specialite);
  readonly medecin = computed(() => this.draft().medecin);
  readonly creneau = computed(() => this.draft().creneau);
  readonly motif = computed(() => this.draft().motif);

  constructor() {
    effect(() => sessionStorage.setItem(STORAGE_KEY, JSON.stringify(this.draft())));
  }

  /** Changer une étape efface les choix des étapes suivantes. */
  setCentre(centre: Centre): void {
    if (centre.id === this.centre()?.id) return;
    this.draft.set({ ...EMPTY, centre });
  }

  setSpecialite(specialite: Specialite): void {
    if (specialite.id === this.specialite()?.id) return;
    this.draft.update((d) => ({ ...d, specialite, medecin: null, creneau: null }));
  }

  setMedecin(medecin: Medecin): void {
    if (medecin.id === this.medecin()?.id) return;
    this.draft.update((d) => ({ ...d, medecin, creneau: null }));
  }

  setCreneau(creneau: Creneau | null): void {
    this.draft.update((d) => ({ ...d, creneau }));
  }

  setMotif(motif: string): void {
    this.draft.update((d) => ({ ...d, motif }));
  }

  reset(): void {
    this.draft.set(EMPTY);
  }

  /** Première étape encore incomplète (pour les gardes de route). */
  firstMissingStep(): string | null {
    const d = this.draft();
    if (!d.centre) return '/reserver';
    if (!d.specialite) return '/reserver/specialite';
    if (!d.medecin) return '/reserver/medecin';
    if (!d.creneau) return '/reserver/creneau';
    return null;
  }

  private restore(): BookingDraft {
    try {
      return { ...EMPTY, ...(JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') ?? {}) };
    } catch {
      return EMPTY;
    }
  }
}
