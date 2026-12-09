/** Types des données échangées avec l'API (voir docs/05-api.md). */

export type Role = 'PATIENT' | 'MEDECIN' | 'ADMIN';
export type StatutRdv = 'CONFIRME' | 'ANNULE' | 'TERMINE' | 'ABSENT_PATIENT';
export type MotifAbsence = 'MALADIE' | 'CONGES' | 'AUTRE';

export interface Centre {
  id: number;
  nom: string;
  adresse: string;
  contact: string;
  nbMedecins: number;
  nbSpecialites: number;
}

export interface Specialite {
  id: number;
  nom: string;
  nbMedecins: number;
}

export interface Absence {
  id: number;
  motif: MotifAbsence;
  dateDebut: string;
  dateFin: string;
}

export interface Creneau {
  date: string; // AAAA-MM-JJ
  heure: string; // HH:MM
  debut: string; // ISO
  fin: string; // ISO
}

export interface Medecin {
  id: number;
  nom: string;
  specialite: { id: number; nom: string };
  centre: { id: number; nom: string };
  photoVersion?: string | null;
  absenceEnCours?: Absence | null;
  prochainCreneau?: Creneau | null;
}

export interface JourneeCreneaux {
  medecinId: number;
  date: string;
  travaille: boolean;
  absence: Absence | null;
  dureeMinutes: number;
  creneaux: Creneau[];
}

export interface RendezVous {
  id: number;
  debut: string;
  fin: string;
  motif: string | null;
  statut: StatutRdv;
  annulePar: 'PATIENT' | 'MEDECIN' | 'ADMIN' | null;
  motifAnnulation: string | null;
  annuleLe: string | null;
  createdAt: string;
  medecin: { id: number; nom: string };
  specialite: { id: number; nom: string };
  centre: { id: number; nom: string; adresse: string; contact: string };
  patient: { id: number; nom: string; telephone: string | null };
}

export interface User {
  id: number;
  email: string;
  nom: string;
  telephone: string | null;
  role: Role;
  medecin: { id: number; nom: string; specialite: string; centre: string } | null;
}

export interface Session {
  token: string;
  user: User;
}

/** Forme des erreurs renvoyées par l'API. */
export interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

export const MOTIF_ABSENCE_LABEL: Record<MotifAbsence, string> = {
  MALADIE: 'Maladie',
  CONGES: 'Congés',
  AUTRE: 'Absent',
};
