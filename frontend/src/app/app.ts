import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Toasts } from './shared/components/toasts/toasts';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, Toasts],
  template: `
    <a class="skip" href="#contenu">Aller au contenu</a>
    <router-outlet />
    <ms-toasts />
  `,
  styles: `
    .skip { position: absolute; left: 12px; top: -60px; z-index: 200; padding: 10px 16px; border-radius: 12px;
            background: var(--ms-ink); color: #fff; font-weight: 700; }
    .skip:focus { top: 12px; color: #fff; }
  `,
})
export class App {}
