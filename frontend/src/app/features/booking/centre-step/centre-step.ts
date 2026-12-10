import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import type { Centre } from '../../../core/models/models';
import { BookingStateService } from '../../../core/services/booking-state.service';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Icon } from '../../../shared/components/icon/icon';
import { StepHeader } from '../../../shared/components/step-header/step-header';

/** Étape 1 : choix du centre médical. */
@Component({
  selector: 'ms-centre-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StepHeader, Icon, EmptyState, RouterLink],
  template: `
    <div class="page booking">
      <ms-step-header [step]="1" back="/" />
      <h1 class="display booking__title">Dans quel<br>centre ?</h1>
      <p class="booking__hint">Choisissez le centre de santé où vous voulez consulter.</p>

      <label class="search-box">
        <ms-icon name="search" />
        <span class="sr-only">Rechercher un centre</span>
        <input type="search" placeholder="Quartier ou nom du centre" [value]="query()"
               (input)="query.set($any($event.target).value)">
      </label>

      @if (centres.isLoading()) {
        <div class="options">
          @for (i of [1, 2, 3, 4]; track i) { <div class="skeleton list-skeleton"></div> }
        </div>
      } @else if (centres.error()) {
        <div class="alert alert--danger" role="alert"><ms-icon name="warning" />Impossible de charger les centres.
          <button type="button" class="btn btn--sm btn--light" (click)="centres.reload()">Réessayer</button></div>
      } @else {
        <div class="options" role="radiogroup" aria-label="Centres médicaux">
          @for (c of filtered(); track c.id) {
            <button type="button" class="option" role="radio" [class.selected]="c.id === booking.centre()?.id"
                    [attr.aria-checked]="c.id === booking.centre()?.id" (click)="booking.setCentre(c)">
              <span class="option__badge">{{ initial(c) }}</span>
              <span class="option__body">
                <strong>{{ c.nom }}</strong>
                <span class="option__sub">{{ c.adresse }}</span>
                <span class="option__sub">{{ c.contact }} · {{ c.nbSpecialites }} spécialité{{ c.nbSpecialites > 1 ? 's' : '' }}</span>
              </span>
              <span class="option__radio" aria-hidden="true"></span>
            </button>
          } @empty {
            <ms-empty-state icon="search" title="Aucun centre trouvé" text="Essayez un autre quartier ou nom." />
          }
        </div>
      }

      <div class="sticky-cta">
        @if (booking.centre(); as centre) {
          <a class="btn btn--dark btn--block" routerLink="/reserver/specialite">Continuer avec {{ short(centre) }}</a>
        } @else {
          <button type="button" class="btn btn--dark btn--block" disabled>Choisissez un centre</button>
        }
      </div>
    </div>
  `,
  styleUrl: '../booking.scss',
})
export class CentreStep {
  protected readonly booking = inject(BookingStateService);
  protected readonly router = inject(Router);
  protected readonly centres = httpResource<Centre[]>(() => `${environment.apiUrl}/centres`, { defaultValue: [] });
  protected readonly query = signal('');

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.centres.value().filter((c) => !q || `${c.nom} ${c.adresse}`.toLowerCase().includes(q));
  });

  /** "Centre Médical de Kaloum" → "Kaloum" (dernier mot du nom). */
  protected short(c: Centre): string {
    return c.nom.split(' ').pop() ?? c.nom;
  }

  protected initial(c: Centre): string {
    return this.short(c).charAt(0);
  }
}
