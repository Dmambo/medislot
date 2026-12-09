import { environment } from '../../../environments/environment';

const TZ = environment.timeZone;

/** AAAA-MM-JJ d'un instant, dans le fuseau des centres. */
export function localDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

/** Ajoute n jours à une date AAAA-MM-JJ. */
export function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Formate une date AAAA-MM-JJ (sans fuseau, c'est déjà une date locale). */
export function formatDay(dateStr: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' }).format(new Date(`${dateStr}T12:00:00Z`));
}

/** Formate un instant ISO dans le fuseau des centres. */
export function formatInstant(iso: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: TZ }).format(new Date(iso));
}

/** "10:30" à partir d'un instant ISO. */
export function formatTime(iso: string): string {
  return formatInstant(iso, { hour: '2-digit', minute: '2-digit' });
}

/** Première lettre en majuscule (les dates françaises sont en minuscules). */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
