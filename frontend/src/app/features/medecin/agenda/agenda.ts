import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import type { RendezVous, StatutRdv } from '../../../core/models/models';
import { addDays, capitalize, formatDay, formatInstant, localDate } from '../../../core/utils/dates';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Icon } from '../../../shared/components/icon/icon';
import { RdvItem } from '../../../shared/components/rdv-item/rdv-item';

type Filtre = 'TOUS' | StatutRdv;

/** Lundi de la semaine d'une date AAAA-MM-JJ. */
function mondayOf(date: string): string {
  const dow = (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = lundi
  return addDays(date, -dow);
}

/** Agenda du médecin, semaine par semaine. */
@Component({
  selector: 'ms-medecin-agenda',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, RdvItem, EmptyState],
  templateUrl: './agenda.html',
  styleUrl: './agenda.scss',
})
export class MedecinAgenda {
  private readonly thisMonday = mondayOf(localDate());
  protected readonly monday = signal(this.thisMonday);
  protected readonly sunday = computed(() => addDays(this.monday(), 6));
  protected readonly filtre = signal<Filtre>('TOUS');

  protected readonly filtres: { value: Filtre; label: string }[] = [
    { value: 'TOUS', label: 'Tous' },
    { value: 'CONFIRME', label: 'Confirmés' },
    { value: 'TERMINE', label: 'Terminés' },
    { value: 'ABSENT_PATIENT', label: 'Absents' },
    { value: 'ANNULE', label: 'Annulés' },
  ];

  protected readonly rdvs = httpResource<RendezVous[]>(
    () => ({ url: `${environment.apiUrl}/medecin/me/rendez-vous`, params: { from: this.monday(), to: this.sunday() } }),
    { defaultValue: [] },
  );

  protected readonly weekLabel = computed(() => {
    const m = this.monday();
    const s = this.sunday();
    const same = m.slice(5, 7) === s.slice(5, 7);
    return same
      ? `${formatDay(m, { day: 'numeric' })} – ${formatDay(s, { day: 'numeric', month: 'long', year: 'numeric' })}`
      : `${formatDay(m, { day: 'numeric', month: 'short' })} – ${formatDay(s, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  });
  protected readonly isThisWeek = computed(() => this.monday() === this.thisMonday);

  /** Rendez-vous filtrés, regroupés par jour. */
  protected readonly groups = computed(() => {
    const f = this.filtre();
    const list = this.rdvs.value().filter((r) => f === 'TOUS' || r.statut === f);
    const byDay = new Map<string, RendezVous[]>();
    for (const r of list) {
      const day = localDate(new Date(r.debut));
      byDay.set(day, [...(byDay.get(day) ?? []), r]);
    }
    const today = localDate();
    return [...byDay.entries()].map(([day, items]) => ({
      day,
      label: day === today ? 'Aujourd’hui' : capitalize(formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })),
      count: items.filter((r) => r.statut !== 'ANNULE').length,
      items,
    }));
  });

  protected readonly total = computed(() => this.rdvs.value().filter((r) => r.statut !== 'ANNULE').length);

  protected move(weeks: number): void {
    this.monday.update((m) => addDays(m, weeks * 7));
  }

  protected today(): void {
    this.monday.set(this.thisMonday);
  }

  protected onChanged(updated: RendezVous): void {
    this.rdvs.update((list) => list.map((r) => (r.id === updated.id ? updated : r)));
  }

  protected readonly fmt = formatInstant;
}
