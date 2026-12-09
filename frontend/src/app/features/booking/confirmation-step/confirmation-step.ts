import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { RendezVous } from '../../../core/models/models';
import { AuthService } from '../../../core/services/auth.service';
import { BookingStateService } from '../../../core/services/booking-state.service';
import { RendezVousService } from '../../../core/services/rendez-vous.service';
import { apiErrorCode, apiErrorMessage } from '../../../core/utils/api-error';
import { capitalize, formatInstant, formatTime } from '../../../core/utils/dates';
import { Icon } from '../../../shared/components/icon/icon';
import { StepHeader } from '../../../shared/components/step-header/step-header';

/** Erreurs pour lesquelles il faut choisir un autre créneau. */
const SLOT_ERRORS = ['SLOT_TAKEN', 'SLOT_UNAVAILABLE', 'DOCTOR_ABSENT', 'SLOT_IN_PAST', 'PATIENT_BUSY'];

/** Étape 5 : récapitulatif, motif, confirmation. */
@Component({
  selector: 'ms-confirmation-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StepHeader, Icon, RouterLink, FormsModule],
  templateUrl: './confirmation-step.html',
  styleUrls: ['../booking.scss', './confirmation-step.scss'],
})
export class ConfirmationStep {
  protected readonly booking = inject(BookingStateService);
  protected readonly auth = inject(AuthService);
  private readonly rdvService = inject(RendezVousService);
  private readonly router = inject(Router);

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly mustPickAnother = signal(false);
  protected readonly confirmed = signal<RendezVous | null>(null);

  protected readonly when = computed(() => {
    const c = this.booking.creneau();
    if (!c) return null;
    return {
      day: capitalize(formatInstant(c.debut, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })),
      hours: `${formatTime(c.debut)} – ${formatTime(c.fin)}`,
    };
  });

  protected readonly initials = computed(() =>
    (this.booking.medecin()?.nom ?? '')
      .replace(/^Dr\.?\s+/i, '')
      .split(' ')
      .slice(0, 2)
      .map((p) => p[0])
      .join(''),
  );

  protected readonly confirmedText = computed(() => {
    const r = this.confirmed();
    if (!r) return '';
    const day = formatInstant(r.debut, { weekday: 'long', day: 'numeric', month: 'long' });
    return `${capitalize(day)} à ${formatTime(r.debut)} avec ${r.medecin.nom}, ${r.centre.nom}.`;
  });

  protected async confirm(): Promise<void> {
    const medecin = this.booking.medecin();
    const creneau = this.booking.creneau();
    if (!medecin || !creneau) return;

    this.loading.set(true);
    this.error.set(null);
    this.mustPickAnother.set(false);
    try {
      const motif = this.booking.motif().trim();
      const rdv = await firstValueFrom(
        this.rdvService.reserver({ medecinId: medecin.id, debut: creneau.debut, ...(motif ? { motif } : {}) }),
      );
      this.confirmed.set(rdv);
      this.booking.reset();
    } catch (err) {
      this.error.set(apiErrorMessage(err));
      this.mustPickAnother.set(SLOT_ERRORS.includes(apiErrorCode(err) ?? ''));
    } finally {
      this.loading.set(false);
    }
  }

  protected pickAnother(): void {
    this.booking.setCreneau(null);
    void this.router.navigateByUrl('/reserver/creneau');
  }
}
