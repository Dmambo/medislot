import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { Icon } from '../icon/icon';

/** Affiche les messages de ToastService. */
@Component({
  selector: 'ms-toasts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="stack" aria-live="polite">
      @for (t of toasts.toasts(); track t.id) {
        <button type="button" class="toast" [class.toast--error]="t.kind === 'error'" (click)="toasts.dismiss(t.id)">
          <ms-icon [name]="t.kind === 'error' ? 'warning' : 'check'" [size]="18" />
          {{ t.message }}
        </button>
      }
    </div>
  `,
  styles: `
    .stack { position: fixed; left: 50%; bottom: 100px; transform: translateX(-50%); z-index: 100;
             display: flex; flex-direction: column; gap: 8px; width: min(92vw, 420px); }
    .toast { display: flex; align-items: center; gap: 10px; padding: 14px 16px; border: none; border-radius: 16px;
             background: var(--ms-ink); color: #fff; font-size: 14px; font-weight: 700; text-align: left;
             box-shadow: var(--ms-shadow-pop); cursor: pointer; animation: rise 0.25s ease-out; }
    .toast--error { background: #a12a12; }
    @keyframes rise { from { opacity: 0; transform: translateY(8px); } }
  `,
})
export class Toasts {
  protected readonly toasts = inject(ToastService);
}
