import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Creneau } from '../../../core/models/models';
import { BookingStateService } from '../../../core/services/booking-state.service';
import { capitalize, formatDay } from '../../../core/utils/dates';
import { Icon } from '../../../shared/components/icon/icon';
import { SlotPicker } from '../../../shared/components/slot-picker/slot-picker';
import { StepHeader } from '../../../shared/components/step-header/step-header';

/** Étape 4 : choix du jour puis du créneau libre. */
@Component({
  selector: 'ms-creneau-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StepHeader, Icon, RouterLink, SlotPicker],
  templateUrl: './creneau-step.html',
  styleUrls: ['../booking.scss'],
})
export class CreneauStep {
  protected readonly booking = inject(BookingStateService);

  protected readonly cta = computed(() => {
    const c = this.booking.creneau();
    if (!c) return null;
    return `${capitalize(formatDay(c.date, { weekday: 'short', day: 'numeric', month: 'short' }))} à ${c.heure}`;
  });

  protected select(c: Creneau | null): void {
    if (c) this.booking.setCreneau(c);
  }
}
