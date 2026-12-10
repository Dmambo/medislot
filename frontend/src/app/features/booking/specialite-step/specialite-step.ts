import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import type { Specialite } from '../../../core/models/models';
import { BookingStateService } from '../../../core/services/booking-state.service';
import { Icon, iconForSpecialite } from '../../../shared/components/icon/icon';
import { StepHeader } from '../../../shared/components/step-header/step-header';

/** Étape 2 : spécialité (seulement celles présentes dans le centre choisi). */
@Component({
  selector: 'ms-specialite-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StepHeader, Icon, RouterLink],
  template: `
    <div class="page booking">
      <ms-step-header [step]="2" back="/reserver" />
      <h1 class="display booking__title">Quelle<br>spécialité ?</h1>
      <p class="booking__hint">Quel type de médecin cherchez-vous ? En cas de doute, choisissez « Médecine générale ».</p>

      <div class="summary">
        <a class="chip" routerLink="/reserver"><ms-icon name="pin" [size]="16" />{{ booking.centre()?.nom }}<ms-icon name="edit" [size]="14" /></a>
      </div>

      @if (specialites.isLoading()) {
        <div class="grid">
          @for (i of [1, 2, 3, 4]; track i) { <div class="skeleton tile-skeleton"></div> }
        </div>
      } @else {
        <div class="grid" role="radiogroup" aria-label="Spécialités">
          @for (s of specialites.value(); track s.id) {
            <button type="button" class="tile" role="radio" [class.selected]="s.id === booking.specialite()?.id"
                    [attr.aria-checked]="s.id === booking.specialite()?.id" (click)="booking.setSpecialite(s)">
              <ms-icon class="tile__art" [name]="icon(s.nom)" [size]="84" [stroke]="1.3" />
              <span class="tile__count">{{ s.nbMedecins }} médecin{{ s.nbMedecins > 1 ? 's' : '' }}</span>
              <span class="tile__foot">
                <strong>{{ s.nom }}</strong>
                @if (s.id === booking.specialite()?.id) {
                  <span class="tile__check"><ms-icon name="check" [size]="14" [stroke]="3.2" /></span>
                }
              </span>
            </button>
          }
        </div>
      }

      <p class="footnote"><ms-icon name="info" [size]="16" />Seules les spécialités avec au moins un médecin dans ce centre sont proposées.</p>

      <div class="sticky-cta">
        @if (booking.specialite()) {
          <a class="btn btn--dark btn--block" routerLink="/reserver/medecin">Voir les médecins</a>
        } @else {
          <button type="button" class="btn btn--dark btn--block" disabled>Choisissez une spécialité</button>
        }
      </div>
    </div>
  `,
  styleUrls: ['../booking.scss', './specialite-step.scss'],
})
export class SpecialiteStep {
  protected readonly booking = inject(BookingStateService);
  protected readonly icon = iconForSpecialite;
  protected readonly specialites = httpResource<Specialite[]>(
    () => `${environment.apiUrl}/centres/${this.booking.centre()?.id}/specialites`,
    { defaultValue: [] },
  );
}
