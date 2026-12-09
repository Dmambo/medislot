import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';

/** Espace pas encore construit (médecin : étape 5, admin : étape 6). */
@Component({
  selector: 'ms-placeholder',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyState],
  template: `
    <div class="page page--narrow">
      <h1 class="display">{{ title() }}</h1>
      <ms-empty-state icon="clock" title="Bientôt disponible" text="Cet espace arrive dans une prochaine étape.">
        <button type="button" class="btn btn--dark btn--sm" (click)="auth.logout()">Se déconnecter</button>
      </ms-empty-state>
    </div>
  `,
})
export class Placeholder {
  protected readonly auth = inject(AuthService);
  readonly title = input('Espace');
}
