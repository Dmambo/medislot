import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon';

/** En-tête des étapes de réservation : retour, "Étape X sur 5", barre de progression. */
@Component({
  selector: 'ms-step-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon],
  template: `
    <div class="top">
      <a class="round" [routerLink]="back()" aria-label="Étape précédente"><ms-icon name="back" /></a>
      <span class="count">Étape {{ step() }} sur {{ total }}</span>
      <a class="round round--ghost" routerLink="/" aria-label="Quitter la réservation"><ms-icon name="close" /></a>
    </div>
    <div class="bars" role="progressbar" [attr.aria-valuenow]="step()" aria-valuemin="1" [attr.aria-valuemax]="total"
         [attr.aria-label]="'Étape ' + step() + ' sur ' + total">
      @for (bar of bars(); track $index) {
        <span [class.done]="bar"></span>
      }
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 14px; }
    .top { display: flex; align-items: center; justify-content: space-between; }
    .count { font-size: 14px; font-weight: 800; color: var(--ms-ink-soft); }
    .round { width: 44px; height: 44px; border-radius: 999px; display: grid; place-items: center;
             background: var(--ms-surface); box-shadow: var(--ms-shadow-card); color: var(--ms-ink); }
    .round--ghost { background: transparent; box-shadow: none; color: var(--ms-ink-soft); }
    .bars { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px; }
    .bars span { height: 5px; border-radius: 3px; background: #dcdcd6; transition: background 0.3s; }
    .bars span.done { background: var(--ms-blue); }
  `,
})
export class StepHeader {
  readonly step = input.required<number>();
  readonly back = input('/');
  protected readonly total = 5;
  protected readonly bars = computed(() => Array.from({ length: this.total }, (_, i) => i < this.step()));
}
