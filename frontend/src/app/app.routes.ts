import type { Routes } from '@angular/router';
import { bookingStepGuard, guestGuard, roleGuard } from './core/guards/auth.guard';
import { PatientLayout } from './layouts/patient-layout/patient-layout';

export const routes: Routes = [
  {
    path: '',
    component: PatientLayout,
    children: [
      { path: '', title: 'MediSlot – Rendez-vous médicaux', loadComponent: () => import('./features/public/home/home').then((m) => m.Home) },
      { path: 'connexion', title: 'Connexion – MediSlot', canActivate: [guestGuard], loadComponent: () => import('./features/public/login/login').then((m) => m.Login) },
      { path: 'inscription', title: 'Inscription – MediSlot', canActivate: [guestGuard], loadComponent: () => import('./features/public/register/register').then((m) => m.Register) },

      // Parcours de réservation (5 étapes)
      {
        path: 'reserver',
        children: [
          { path: '', title: 'Choisir un centre – MediSlot', loadComponent: () => import('./features/booking/centre-step/centre-step').then((m) => m.CentreStep) },
          { path: 'specialite', title: 'Choisir une spécialité – MediSlot', canActivate: [bookingStepGuard('specialite')], loadComponent: () => import('./features/booking/specialite-step/specialite-step').then((m) => m.SpecialiteStep) },
          { path: 'medecin', title: 'Choisir un médecin – MediSlot', canActivate: [bookingStepGuard('medecin')], loadComponent: () => import('./features/booking/medecin-step/medecin-step').then((m) => m.MedecinStep) },
          { path: 'creneau', title: 'Choisir un créneau – MediSlot', canActivate: [bookingStepGuard('creneau')], loadComponent: () => import('./features/booking/creneau-step/creneau-step').then((m) => m.CreneauStep) },
          { path: 'confirmation', title: 'Confirmer – MediSlot', canActivate: [bookingStepGuard('confirmation')], loadComponent: () => import('./features/booking/confirmation-step/confirmation-step').then((m) => m.ConfirmationStep) },
        ],
      },

      { path: 'mes-rendez-vous', title: 'Mes rendez-vous – MediSlot', canActivate: [roleGuard('PATIENT')], loadComponent: () => import('./features/patient/mes-rendez-vous/mes-rendez-vous').then((m) => m.MesRendezVous) },

      // Espaces médecin et admin : construits aux étapes 5 et 6
      { path: 'medecin', title: 'Espace médecin – MediSlot', canActivate: [roleGuard('MEDECIN')], data: { title: 'Espace médecin' }, loadComponent: () => import('./features/public/placeholder/placeholder').then((m) => m.Placeholder) },
      { path: 'admin', title: 'Administration – MediSlot', canActivate: [roleGuard('ADMIN')], data: { title: 'Administration' }, loadComponent: () => import('./features/public/placeholder/placeholder').then((m) => m.Placeholder) },

      { path: '**', title: 'Page introuvable – MediSlot', loadComponent: () => import('./features/public/not-found/not-found').then((m) => m.NotFound) },
    ],
  },
];
