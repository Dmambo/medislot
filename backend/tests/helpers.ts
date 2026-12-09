import { signToken } from '../src/middlewares/auth';
import { addDays, todayLocal } from '../src/utils/dates';

/** Utilisateurs du jeu de données (database/seed.sql) */
export const PATIENT_MARIAM = 12;
export const PATIENT_ALPHA = 13;
export const DR_DIALLO = 1; // Cardiologie, Kaloum
export const DR_SYLLA = 2; // Cardiologie, Kaloum – en congés jusqu'à vendredi prochain
export const DR_CONDE = 3; // Médecine générale, Kaloum
export const DR_SOW = 6; // travaille aussi le samedi matin

export const tokenFor = (id: number, role: 'PATIENT' | 'MEDECIN' | 'ADMIN' = 'PATIENT', medecinId: number | null = null) =>
  `Bearer ${signToken({ id, role, medecinId })}`;

/** Lundi de la semaine prochaine (+ décalage en jours), format AAAA-MM-JJ. */
export function nextWeek(offsetDays = 0): string {
  const today = todayLocal();
  const isoDow = ((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7) + 1; // 1 = lundi
  const mondayThisWeek = addDays(today, -(isoDow - 1));
  return addDays(mondayThisWeek, 7 + offsetDays);
}

/** Instant ISO d'une heure locale. Fuseau des tests : Africa/Conakry = UTC+0. */
export const at = (date: string, hhmm: string) => `${date}T${hhmm}:00Z`;
