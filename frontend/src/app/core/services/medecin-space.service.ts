import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import type { MotifAbsence, RendezVous } from '../models/models';
import type { AbsenceDetail, Horaire } from '../models/medecin.models';

/** Actions de l'espace médecin (les lectures passent par httpResource dans les pages). */
@Injectable({ providedIn: 'root' })
export class MedecinSpaceService {
  private readonly http = inject(HttpClient);
  readonly api = `${environment.apiUrl}/medecin/me`;

  changerStatut(id: number, change: { statut: 'TERMINE' | 'ABSENT_PATIENT' } | { statut: 'ANNULE'; motif: string }) {
    return this.http.patch<RendezVous>(`${this.api}/rendez-vous/${id}/statut`, change);
  }

  // Les méthodes suivantes servent aussi à l'admin : `base` = /admin/medecins/:id
  ajouterHoraire(data: Omit<Horaire, 'id' | 'medecinId'>, base = this.api) {
    return this.http.post<Horaire>(`${base}/horaires`, data);
  }

  modifierHoraire(id: number, data: Omit<Horaire, 'id' | 'medecinId'>, base = this.api) {
    return this.http.put<Horaire>(`${base}/horaires/${id}`, data);
  }

  supprimerHoraire(id: number, base = this.api) {
    return this.http.delete<void>(`${base}/horaires/${id}`);
  }

  declarerAbsence(data: { dateDebut: string; dateFin: string; motif: MotifAbsence; commentaire?: string }, base = this.api) {
    return this.http.post<{ absence: AbsenceDetail; rendezVousImpactes: RendezVous[] }>(`${base}/absences`, data);
  }

  modifierAbsence(id: number, data: { dateDebut: string; dateFin: string; motif: MotifAbsence; commentaire?: string }, base = this.api) {
    return this.http.put<{ absence: AbsenceDetail; rendezVousImpactes: RendezVous[] }>(`${base}/absences/${id}`, data);
  }

  annulerRdvDeLAbsence(absenceId: number, base = this.api) {
    return this.http.post<{ nbAnnules: number }>(`${base}/absences/${absenceId}/annuler-rendez-vous`, {});
  }

  supprimerAbsence(id: number, base = this.api) {
    return this.http.delete<void>(`${base}/absences/${id}`);
  }
}
