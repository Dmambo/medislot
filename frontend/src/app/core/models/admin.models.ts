import type { Absence, MotifAbsence, RendezVous } from './models';

export interface AdminDashboard {
  date: string;
  totalAujourdhui: number;
  parCentre: { id: number; nom: string; nbRendezVous: number }[];
  absents: {
    medecinId: number;
    nom: string;
    specialite: string;
    centre: string;
    absenceId: number;
    motif: MotifAbsence;
    dateFin: string;
    nbRendezVousImpactes: number;
  }[];
  annulations: RendezVous[];
  totaux: { centres: number; specialites: number; medecins: number; patients: number; aVenir: number };
}

export interface MedecinAdmin {
  id: number;
  nom: string;
  specialite: { id: number; nom: string };
  centre: { id: number; nom: string };
  compte: { id: number; email: string; telephone: string | null } | null;
  photoVersion: string | null;
  nbRendezVousAVenir: number;
  absenceEnCours: Absence | null;
}

export interface PatientAdmin {
  id: number;
  nom: string;
  email: string;
  telephone: string | null;
  creeLe: string;
  nbRendezVous: number;
  prochainRendezVous: string | null;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
