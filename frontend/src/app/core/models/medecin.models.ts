import type { Absence, MotifAbsence, RendezVous } from './models';

export interface Horaire {
  id: number;
  medecinId: number;
  jourSemaine: number; // 1 = lundi … 7 = dimanche
  heureDebut: string;
  heureFin: string;
}

export interface AbsenceDetail {
  id: number;
  medecinId: number;
  dateDebut: string;
  dateFin: string;
  motif: MotifAbsence;
  commentaire: string | null;
  createdAt: string;
  nbRendezVousImpactes: number;
}

export interface DashboardMedecin {
  date: string;
  stats: { total: number; termines: number; aVenir: number; creneauxLibres: number };
  prochain: RendezVous | null;
  absenceEnCours: Absence | null;
  prochaineAbsence: { dateDebut: string; dateFin: string; motif: MotifAbsence } | null;
  rendezVous: RendezVous[];
}

export const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
