import { httpResource } from '@angular/common/http';
import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, type ElementRef, input, linkedSignal, model, viewChild } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { MOTIF_ABSENCE_LABEL, type Creneau, type JourneeCreneaux } from '../../../core/models/models';
import { addDays, capitalize, formatDay, localDate } from '../../../core/utils/dates';
import { Icon } from '../icon/icon';

const DAYS_SHOWN = 21;

/**
 * Choix d'un créneau libre : une bande de jours, puis les heures libres du jour choisi.
 * Sert à la réservation, au déplacement d'un rendez-vous et à l'admin.
 *   <ms-slot-picker [medecinId]="id" [(selected)]="creneau" />
 */
@Component({
  selector: 'ms-slot-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  host: { '[class.compact]': 'compact()' },
  templateUrl: './slot-picker.html',
  styleUrl: './slot-picker.scss',
})
export class SlotPicker {
  readonly medecinId = input.required<number>();
  readonly medecinNom = input('Le médecin');
  /** Premier jour à afficher (sinon aujourd'hui). */
  readonly initialDate = input<string | null>(null);
  /** Heure actuelle d'un rendez-vous qu'on déplace : signalée et non sélectionnable. */
  readonly currentDebut = input<string | null>(null);
  /** Version compacte pour les fenêtres. */
  readonly compact = input(false);
  readonly selected = model<Creneau | null>(null);

  private readonly today = localDate();
  protected readonly date = linkedSignal(() => this.selected()?.date ?? this.initialDate() ?? this.today);

  protected readonly days = Array.from({ length: DAYS_SHOWN }, (_, i) => {
    const d = addDays(this.today, i);
    return {
      date: d,
      dow: i === 0 ? 'Auj.' : capitalize(formatDay(d, { weekday: 'short' })),
      num: formatDay(d, { day: 'numeric' }),
      month: formatDay(d, { month: 'short' }),
    };
  });

  /** Le jour choisi reste visible dans la bande (ex. un rendez-vous dans 5 jours). */
  private readonly strip = viewChild<ElementRef<HTMLElement>>('strip');
  private readonly keepDayVisible = afterRenderEffect(() => {
    this.date();
    const strip = this.strip()?.nativeElement;
    const day = strip?.querySelector<HTMLElement>('.day.selected');
    if (strip && day) strip.scrollTo({ left: strip.scrollLeft + day.getBoundingClientRect().left - strip.getBoundingClientRect().left - 8, behavior: 'smooth' });
  });

  protected readonly journee = httpResource<JourneeCreneaux>(() => ({
    url: `${environment.apiUrl}/medecins/${this.medecinId()}/creneaux`,
    params: { date: this.date() },
  }));

  private readonly slots = computed(() => this.journee.value()?.creneaux ?? []);
  protected readonly matin = computed(() => this.slots().filter((c) => c.heure < '12:00'));
  protected readonly apresMidi = computed(() => this.slots().filter((c) => c.heure >= '12:00'));

  protected readonly dayTitle = computed(() =>
    capitalize(formatDay(this.date(), { weekday: 'long', day: 'numeric', month: 'long' })),
  );

  protected readonly absenceText = computed(() => {
    const a = this.journee.value()?.absence;
    if (!a) return '';
    const fin = formatDay(a.dateFin, { weekday: 'long', day: 'numeric', month: 'long' });
    return `${MOTIF_ABSENCE_LABEL[a.motif]} jusqu’au ${fin} inclus. Choisissez un autre jour.`;
  });

  protected selectDay(date: string): void {
    this.date.set(date);
  }

  protected select(c: Creneau): void {
    this.selected.set(c);
  }

  protected isSelected(c: Creneau): boolean {
    return this.selected()?.debut === c.debut;
  }
}
