import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import type { MedecinAdmin, PatientAdmin } from '../models/admin.models';
import type { Centre, RendezVous, Specialite } from '../models/models';

export interface CentreForm {
  nom: string;
  adresse: string;
  contact: string;
}

export interface MedecinForm {
  nom: string;
  specialiteId: number;
  centreId: number;
  email: string;
  telephone?: string;
}

export interface PatientForm {
  nom: string;
  email: string;
  telephone?: string;
}

/** Actions de l'administration (les lectures passent par httpResource dans les pages). */
@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  readonly api = `${environment.apiUrl}/admin`;

  creerCentre(data: CentreForm) {
    return this.http.post<Centre>(`${this.api}/centres`, data);
  }
  modifierCentre(id: number, data: CentreForm) {
    return this.http.put<Centre>(`${this.api}/centres/${id}`, data);
  }
  supprimerCentre(id: number) {
    return this.http.delete<void>(`${this.api}/centres/${id}`);
  }

  creerSpecialite(nom: string) {
    return this.http.post<Specialite>(`${this.api}/specialites`, { nom });
  }
  modifierSpecialite(id: number, nom: string) {
    return this.http.put<Specialite>(`${this.api}/specialites/${id}`, { nom });
  }
  supprimerSpecialite(id: number) {
    return this.http.delete<void>(`${this.api}/specialites/${id}`);
  }

  creerMedecin(data: MedecinForm & { motDePasse: string; horairesParDefaut: boolean }) {
    return this.http.post<MedecinAdmin>(`${this.api}/medecins`, data);
  }
  modifierMedecin(id: number, data: MedecinForm) {
    return this.http.put<MedecinAdmin>(`${this.api}/medecins/${id}`, data);
  }
  supprimerMedecin(id: number) {
    return this.http.delete<void>(`${this.api}/medecins/${id}`);
  }

  /** Envoie l'image brute (JPEG, PNG ou WebP, 2 Mo max) vers Neon Object Storage via l'API. */
  envoyerPhoto(id: number, file: File) {
    return this.http.put<MedecinAdmin>(`${this.api}/medecins/${id}/photo`, file, { headers: { 'Content-Type': file.type } });
  }
  supprimerPhoto(id: number) {
    return this.http.delete<MedecinAdmin>(`${this.api}/medecins/${id}/photo`);
  }

  // ----- Patients -----
  creerPatient(data: PatientForm & { motDePasse: string }) {
    return this.http.post<PatientAdmin>(`${this.api}/patients`, data);
  }
  modifierPatient(id: number, data: PatientForm) {
    return this.http.put<PatientAdmin>(`${this.api}/patients/${id}`, data);
  }
  supprimerPatient(id: number) {
    return this.http.delete<void>(`${this.api}/patients/${id}`);
  }

  // ----- Rendez-vous -----
  creerRendezVous(data: { patientId: number; medecinId: number; debut: string; motif?: string }) {
    return this.http.post<RendezVous>(`${this.api}/rendez-vous`, data);
  }
  deplacerRendezVous(id: number, debut: string) {
    return this.http.patch<RendezVous>(`${this.api}/rendez-vous/${id}/deplacer`, { debut });
  }
  annulerRendezVous(id: number, motif: string) {
    return this.http.patch<RendezVous>(`${this.api}/rendez-vous/${id}/annuler`, { motif });
  }
}
