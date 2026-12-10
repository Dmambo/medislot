import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import type { RendezVous } from '../models/models';

/** Rendez-vous du patient connecté. */
@Injectable({ providedIn: 'root' })
export class RendezVousService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/rendez-vous`;

  reserver(data: { medecinId: number; debut: string; motif?: string }) {
    return this.http.post<RendezVous>(this.api, data);
  }

  mesRendezVous() {
    return this.http.get<RendezVous[]>(`${this.api}/mes-rendez-vous`);
  }

  /** Déplacer son rendez-vous vers un autre créneau libre du même médecin. */
  deplacer(id: number, debut: string) {
    return this.http.patch<RendezVous>(`${this.api}/${id}/deplacer`, { debut });
  }

  annuler(id: number, motif?: string) {
    return this.http.patch<RendezVous>(`${this.api}/${id}/annuler`, { motif });
  }
}
