import { env } from '../config/env';

/** Format YYYY-MM-DD d'une date dans le fuseau des centres (Africa/Conakry par défaut). */
export function toLocalDateString(date: Date, timeZone: string = env.APP_TIMEZONE): string {
  // en-CA donne directement le format AAAA-MM-JJ
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

/** Date du jour (AAAA-MM-JJ) dans le fuseau des centres. */
export function todayLocal(): string {
  return toLocalDateString(new Date());
}

/** Ajoute n jours à une date AAAA-MM-JJ. */
export function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Vrai si la chaîne est une vraie date AAAA-MM-JJ (refuse 2026-02-31). */
export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
