import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';

@Component({
  selector: 'ms-not-found',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyState, RouterLink],
  template: `
    <div class="page page--narrow">
      <ms-empty-state icon="search" title="Page introuvable" text="Cette page n’existe pas ou a été déplacée.">
        <a class="btn btn--dark btn--sm" routerLink="/">Retour à l’accueil</a>
      </ms-empty-state>
    </div>
  `,
})
export class NotFound {}
