import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { MOTIF_ABSENCE_LABEL, type Medecin } from '../../../core/models/models';
import { BookingStateService } from '../../../core/services/booking-state.service';
import { capitalize, formatDay, formatInstant, formatTime } from '../../../core/utils/dates';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Icon } from '../../../shared/components/icon/icon';
import { StepHeader } from '../../../shared/components/step-header/step-header';

/** Étape 3 : médecins de la spécialité dans ce centre, avec leur disponibilité. */
@Component({
  selector: 'ms-medecin-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StepHeader, Icon, EmptyState, RouterLink],
  templateUrl: './medecin-step.html',
  styleUrls: ['../booking.scss', './medecin-step.scss'],
})
export class MedecinStep {
  protected readonly booking = inject(BookingStateService);
  protected readonly medecins = httpResource<Medecin[]>(
    () => ({
      url: `${environment.apiUrl}/medecins`,
      params: { centreId: this.booking.centre()!.id, specialiteId: this.booking.specialite()!.id },
    }),
    { defaultValue: [] },
  );

  protected initials(m: Medecin): string {
    return m.nom
      .replace(/^Dr\.?\s+/i, '')
      .split(' ')
      .slice(0, 2)
      .map((p) => p[0])
      .join('');
  }

  protected nextSlot(m: Medecin): string | null {
    const slot = m.prochainCreneau;
    if (!slot) return null;
    return `${capitalize(formatInstant(slot.debut, { weekday: 'short', day: 'numeric', month: 'short' }))} · ${formatTime(slot.debut)}`;
  }

  protected absenceLabel(m: Medecin): string {
    const a = m.absenceEnCours!;
    return `${MOTIF_ABSENCE_LABEL[a.motif]} jusqu’au ${formatDay(a.dateFin, { day: 'numeric', month: 'short' })}`;
  }
}
