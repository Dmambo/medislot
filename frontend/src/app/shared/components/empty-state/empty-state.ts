import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon, type IconName } from '../icon/icon';

/** Message quand une liste est vide. Le contenu projeté sert de bouton d'action. */
@Component({
  selector: 'ms-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <span class="icon"><ms-icon [name]="icon()" [size]="26" /></span>
    <strong>{{ title() }}</strong>
    @if (text()) { <p>{{ text() }}</p> }
    <ng-content />
  `,
  styles: `
    :host { display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center;
            padding: 36px 20px; border-radius: var(--ms-radius-lg); background: var(--ms-surface);
            box-shadow: var(--ms-shadow-card); }
    .icon { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center;
            background: var(--ms-blue-soft); color: var(--ms-blue); }
    strong { font-size: 17px; }
    p { max-width: 340px; color: var(--ms-ink-soft); font-size: 15px; }
  `,
})
export class EmptyState {
  readonly icon = input<IconName>('calendar');
  readonly title = input.required<string>();
  readonly text = input('');
}
