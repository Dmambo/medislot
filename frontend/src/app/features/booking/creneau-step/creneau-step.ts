import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { MOTIF_ABSENCE_LABEL, type Creneau, type JourneeCreneaux } from '../../../core/models/models';
import { BookingStateService } from '../../../core/services/booking-state.service';
import { addDays, capitalize, formatDay, localDate } from '../../../core/utils/dates';
import { Icon } from '../../../shared/components/icon/icon';
import { StepHeader } from '../../../shared/components/step-header/step-header';

const DAYS_SHOWN = 21;

/** Étape 4 : choix du jour puis du créneau libre. */
@Component({
  selector: 'ms-creneau-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StepHeader, Icon, RouterLink],
  templateUrl: './creneau-step.html',
  styleUrls: ['../booking.scss', './creneau-step.scss'],
})
export class CreneauStep {
  protected readonly booking = inject(BookingStateService);
  private readonly today = localDate();

  /** Jour affiché : celui du créneau déjà choisi, sinon le prochain jour disponible du médecin. */
  protected readonly date = signal(
    this.booking.creneau()?.date ?? this.booking.medecin()?.prochainCreneau?.date ?? this.today,
  );

  protected readonly days = Array.from({ length: DAYS_SHOWN }, (_, i) => {
    const d = addDays(this.today, i);
    return {
      date: d,
      dow: i === 0 ? 'Auj.' : capitalize(formatDay(d, { weekday: 'short' })),
      num: formatDay(d, { day: 'numeric' }),
      month: formatDay(d, { month: 'short' }),
    };
  });

  protected readonly journee = httpResource<JourneeCreneaux>(() => ({
    url: `${environment.apiUrl}/medecins/${this.booking.medecin()!.id}/creneaux`,
    params: { date: this.date() },
  }));

  protected readonly matin = computed(() => this.slots().filter((c) => c.heure < '12:00'));
  protected readonly apresMidi = computed(() => this.slots().filter((c) => c.heure >= '12:00'));
  private readonly slots = computed(() => this.journee.value()?.creneaux ?? []);

  protected readonly dayTitle = computed(() =>
    capitalize(formatDay(this.date(), { weekday: 'long', day: 'numeric', month: 'long' })),
  );

  protected readonly absenceText = computed(() => {
    const a = this.journee.value()?.absence;
    if (!a) return '';
    const fin = formatDay(a.dateFin, { weekday: 'long', day: 'numeric', month: 'long' });
    return `${MOTIF_ABSENCE_LABEL[a.motif]} jusqu’au ${fin} inclus. Choisissez un autre jour.`;
  });

  protected readonly cta = computed(() => {
    const c = this.booking.creneau();
    if (!c) return null;
    return `${capitalize(formatDay(c.date, { weekday: 'short', day: 'numeric', month: 'short' }))} à ${c.heure}`;
  });

  protected selectDay(date: string): void {
    this.date.set(date);
  }

  protected select(c: Creneau): void {
    this.booking.setCreneau(c);
  }

  protected isSelected(c: Creneau): boolean {
    return this.booking.creneau()?.debut === c.debut;
  }
}
