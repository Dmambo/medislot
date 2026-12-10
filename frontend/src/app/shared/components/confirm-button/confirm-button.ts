import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { Icon, type IconName } from '../icon/icon';

/**
 * Bouton « Supprimer » qui demande une confirmation sur place :
 *   [Supprimer]  →  « Supprimer ? »  [Oui, supprimer] [Non]
 * Évite les suppressions par erreur, sans fenêtre qui bloque l'écran.
 */
@Component({
  selector: 'ms-confirm-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    @if (asking()) {
      <span class="ask" role="group" [attr.aria-label]="question()">
        <span class="ask__q">{{ question() }}</span>
        <button type="button" class="btn btn--xs btn--danger" [disabled]="busy()" (click)="confirm()">{{ confirmLabel() }}</button>
        <button type="button" class="btn btn--xs btn--ghost" (click)="asking.set(false)">Non</button>
      </span>
    } @else {
      <button type="button" class="btn btn--xs btn--danger" [disabled]="busy()" [attr.aria-label]="ariaLabel() || null" (click)="asking.set(true)">
        <ms-icon [name]="icon()" [size]="15" />{{ label() }}
      </button>
    }
  `,
  styles: `
    :host { display: inline-flex; }
    .ask { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .ask__q { font-size: 13px; font-weight: 800; color: var(--ms-danger-ink); }
  `,
})
export class ConfirmButton {
  readonly label = input('Supprimer');
  readonly question = input('Vraiment supprimer ?');
  readonly confirmLabel = input('Oui, supprimer');
  readonly icon = input<IconName>('trash');
  readonly ariaLabel = input('');
  readonly busy = input(false);
  readonly confirmed = output<void>();

  protected readonly asking = signal(false);

  protected confirm(): void {
    this.asking.set(false);
    this.confirmed.emit();
  }
}
