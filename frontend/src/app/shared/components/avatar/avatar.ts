import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';

/**
 * Avatar d'un médecin : sa photo (Neon Object Storage) si elle existe, sinon ses initiales.
 * La taille, l'arrondi et les couleurs viennent du parent (classe CSS sur <ms-avatar>).
 */
@Component({
  selector: 'ms-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (src() && !failed()) {
      <img [src]="src()" [alt]="'Photo de ' + nom()" loading="lazy" (error)="failed.set(true)" />
    } @else {
      <span aria-hidden="true">{{ initials() }}</span>
    }
  `,
  styles: `
    :host { display: grid; place-items: center; overflow: hidden; flex: none; }
    img { width: 100%; height: 100%; object-fit: cover; }
  `,
})
export class Avatar {
  readonly medecinId = input.required<number>();
  readonly nom = input.required<string>();
  readonly photoVersion = input<string | null | undefined>(null);

  protected readonly failed = signal(false);
  protected readonly src = computed(() =>
    this.photoVersion() ? `${environment.apiUrl}/medecins/${this.medecinId()}/photo?v=${this.photoVersion()}` : null,
  );
  protected readonly initials = computed(() =>
    this.nom()
      .replace(/^Dr\.?\s+/i, '')
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join(''),
  );
}
