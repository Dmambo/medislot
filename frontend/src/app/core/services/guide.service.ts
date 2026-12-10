import { Injectable, signal } from '@angular/core';

export type GuideKey = 'VISITEUR' | 'PATIENT' | 'MEDECIN' | 'ADMIN';

const STORAGE_KEY = 'medislot.guide.fermes';

/**
 * Guide de première visite : une carte « Comment ça marche » par rôle.
 * Une fois fermée, elle ne revient plus (mémorisé dans le navigateur),
 * sauf si l'utilisateur appuie sur « Aide ».
 */
@Injectable({ providedIn: 'root' })
export class GuideService {
  private readonly closed = signal<GuideKey[]>(this.restore());

  isOpen(key: GuideKey): boolean {
    return !this.closed().includes(key);
  }

  close(key: GuideKey): void {
    this.closed.update((list) => (list.includes(key) ? list : [...list, key]));
    this.save();
  }

  open(key: GuideKey): void {
    this.closed.update((list) => list.filter((k) => k !== key));
    this.save();
  }

  private restore(): GuideKey[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as GuideKey[]) : [];
    } catch {
      return [];
    }
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.closed()));
    } catch {
      /* stockage indisponible : le guide reviendra simplement à la prochaine visite */
    }
  }
}
