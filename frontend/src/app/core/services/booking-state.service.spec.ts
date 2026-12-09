import { TestBed } from '@angular/core/testing';
import type { Centre, Creneau, Medecin, Specialite } from '../models/models';
import { BookingStateService } from './booking-state.service';

const centre = (id: number): Centre => ({ id, nom: `Centre ${id}`, adresse: 'A', contact: 'C', nbMedecins: 1, nbSpecialites: 1 });
const specialite: Specialite = { id: 2, nom: 'Cardiologie', nbMedecins: 2 };
const medecin = (id: number): Medecin => ({ id, nom: `Dr ${id}`, specialite: { id: 2, nom: 'Cardiologie' }, centre: { id: 1, nom: 'Centre 1' } });
const creneau: Creneau = { date: '2026-12-14', heure: '09:00', debut: '2026-12-14T09:00:00.000Z', fin: '2026-12-14T09:30:00.000Z' };

describe('BookingStateService (parcours de réservation)', () => {
  let state: BookingStateService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({});
    state = TestBed.inject(BookingStateService);
  });

  it('indique la première étape incomplète', () => {
    expect(state.firstMissingStep()).toBe('/reserver');
    state.setCentre(centre(1));
    expect(state.firstMissingStep()).toBe('/reserver/specialite');
    state.setSpecialite(specialite);
    expect(state.firstMissingStep()).toBe('/reserver/medecin');
    state.setMedecin(medecin(1));
    expect(state.firstMissingStep()).toBe('/reserver/creneau');
    state.setCreneau(creneau);
    expect(state.firstMissingStep()).toBeNull();
  });

  it('changer de centre efface la spécialité, le médecin et le créneau', () => {
    state.setCentre(centre(1));
    state.setSpecialite(specialite);
    state.setMedecin(medecin(1));
    state.setCreneau(creneau);

    state.setCentre(centre(2));
    expect(state.specialite()).toBeNull();
    expect(state.medecin()).toBeNull();
    expect(state.creneau()).toBeNull();
  });

  it('changer de médecin efface seulement le créneau', () => {
    state.setCentre(centre(1));
    state.setSpecialite(specialite);
    state.setMedecin(medecin(1));
    state.setCreneau(creneau);

    state.setMedecin(medecin(2));
    expect(state.specialite()).toEqual(specialite);
    expect(state.creneau()).toBeNull();
  });

  it('re-choisir le même centre ne perd rien', () => {
    state.setCentre(centre(1));
    state.setSpecialite(specialite);
    state.setCentre(centre(1));
    expect(state.specialite()).toEqual(specialite);
  });

  it('se vide après une réservation (reset)', () => {
    state.setCentre(centre(1));
    state.setMotif('Douleurs');
    state.reset();
    expect(state.centre()).toBeNull();
    expect(state.motif()).toBe('');
  });
});
