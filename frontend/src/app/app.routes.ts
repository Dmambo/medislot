import type { Routes } from '@angular/router';
import { bookingStepGuard, guestGuard, roleGuard } from './core/guards/auth.guard';
import { PatientLayout } from './layouts/patient-layout/patient-layout';
import { ProLayout } from './layouts/pro-layout/pro-layout';

export const routes: Routes = [
  // ---------- Espace médecin ----------
  {
    path: 'medecin',
    component: ProLayout,
    canActivate: [roleGuard('MEDECIN')],
    children: [
      { path: '', title: 'Aujourd’hui – MediSlot', loadComponent: () => import('./features/medecin/dashboard/dashboard').then((m) => m.MedecinDashboard) },
      { path: 'agenda', title: 'Agenda – MediSlot', loadComponent: () => import('./features/medecin/agenda/agenda').then((m) => m.MedecinAgenda) },
      { path: 'horaires', title: 'Mes horaires – MediSlot', loadComponent: () => import('./features/medecin/horaires/horaires').then((m) => m.MedecinHoraires) },
      { path: 'absences', title: 'Mes absences – MediSlot', loadComponent: () => import('./features/medecin/absences/absences').then((m) => m.MedecinAbsences) },
      { path: 'profil', title: 'Mon profil – MediSlot', loadComponent: () => import('./features/account/profil/profil').then((m) => m.Profil) },
    ],
  },

  // ---------- Espace admin ----------
  {
    path: 'admin',
    component: ProLayout,
    canActivate: [roleGuard('ADMIN')],
    children: [
      { path: '', title: 'Vue d’ensemble – MediSlot', loadComponent: () => import('./features/admin/dashboard/dashboard').then((m) => m.AdminDashboard) },
      { path: 'centres', title: 'Centres – MediSlot', loadComponent: () => import('./features/admin/centres/centres').then((m) => m.AdminCentres) },
      { path: 'specialites', title: 'Spécialités – MediSlot', loadComponent: () => import('./features/admin/specialites/specialites').then((m) => m.AdminSpecialites) },
      { path: 'medecins', title: 'Médecins – MediSlot', loadComponent: () => import('./features/admin/medecins/medecins').then((m) => m.AdminMedecins) },
      { path: 'medecins/:id', title: 'Fiche médecin – MediSlot', loadComponent: () => import('./features/admin/medecin-detail/medecin-detail').then((m) => m.AdminMedecinDetail) },
      { path: 'rendez-vous', title: 'Rendez-vous – MediSlot', loadComponent: () => import('./features/admin/rendez-vous/rendez-vous').then((m) => m.AdminRendezVous) },
      { path: 'rendez-vous/nouveau', title: 'Nouveau rendez-vous – MediSlot', loadComponent: () => import('./features/admin/nouveau-rdv/nouveau-rdv').then((m) => m.AdminNouveauRdv) },
      { path: 'patients', title: 'Patients – MediSlot', loadComponent: () => import('./features/admin/patients/patients').then((m) => m.AdminPatients) },
      { path: 'profil', title: 'Mon profil – MediSlot', loadComponent: () => import('./features/account/profil/profil').then((m) => m.Profil) },
    ],
  },

  // ---------- Patients et visiteurs ----------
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

      { path: 'mon-profil', title: 'Mon profil – MediSlot', canActivate: [roleGuard('PATIENT')], loadComponent: () => import('./features/account/profil/profil').then((m) => m.Profil) },
      { path: 'mes-rendez-vous', title: 'Mes rendez-vous – MediSlot', canActivate: [roleGuard('PATIENT')], loadComponent: () => import('./features/patient/mes-rendez-vous/mes-rendez-vous').then((m) => m.MesRendezVous) },

      { path: '**', title: 'Page introuvable – MediSlot', loadComponent: () => import('./features/public/not-found/not-found').then((m) => m.NotFound) },
    ],
  },
];
