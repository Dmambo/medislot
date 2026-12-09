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

  ajouterHoraire(data: Omit<Horaire, 'id' | 'medecinId'>) {
    return this.http.post<Horaire>(`${this.api}/horaires`, data);
  }

  supprimerHoraire(id: number) {
    return this.http.delete<void>(`${this.api}/horaires/${id}`);
  }

  declarerAbsence(data: { dateDebut: string; dateFin: string; motif: MotifAbsence; commentaire?: string }) {
    return this.http.post<{ absence: AbsenceDetail; rendezVousImpactes: RendezVous[] }>(`${this.api}/absences`, data);
  }

  annulerRdvDeLAbsence(absenceId: number) {
    return this.http.post<{ nbAnnules: number }>(`${this.api}/absences/${absenceId}/annuler-rendez-vous`, {});
  }

  supprimerAbsence(id: number) {
    return this.http.delete<void>(`${this.api}/absences/${id}`);
  }
}
