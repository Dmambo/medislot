# 13 – Opérations CRUD complètes et aide à l'utilisateur

Décision prise après retour : « l'application ne suit pas complètement le CRUD et on ne sait pas quoi faire ».

## 1. Ce qui manquait et ce qui a été ajouté

| Élément | Avant | Maintenant |
|---|---|---|
| Plages horaires | Ajouter, supprimer | **+ Modifier** (le formulaire se remplit, bouton « Annuler la modification ») |
| Absences | Déclarer, supprimer | **+ Modifier** (mêmes règles qu'à la création, absence passée non modifiable) |
| Rendez-vous (patient) | Réserver, annuler | **+ Déplacer** vers une autre heure libre du même médecin |
| Rendez-vous (admin) | Voir, annuler | **+ Réserver pour un patient** et **+ Déplacer** |
| Patients (admin) | – | **Liste, recherche, ajouter, modifier, supprimer** (suppression refusée s'il a un historique) |
| Profil (tous) | – | **Modifier nom / e-mail / téléphone** et **changer le mot de passe** |

## 2. Règles métier

- **Déplacer** = même médecin, nouveau créneau libre, dans le futur, pas pendant une absence, 90 jours max. Le rendez-vous garde son identifiant et son motif. Fait dans une transaction ; l'index unique de la base empêche toujours le double booking.
- On ne déplace qu'un rendez-vous **confirmé** et **pas encore commencé**.
- **Supprimer un patient** : seulement s'il n'a aucun rendez-vous (on garde l'historique des médecins, comme pour un médecin).
- **Médecin** : il ne change pas son nom affiché (géré par l'admin), seulement e-mail, téléphone et mot de passe.
- **Mot de passe** : l'actuel est obligatoire ; le nouveau fait 8 caractères minimum et doit être différent.
- Un patient créé par l'admin reçoit un **mot de passe provisoire** qu'il peut changer dans « Mon profil ».

## 3. Nouvelles routes de l'API

| Méthode | Adresse | Qui | Rôle |
|---|---|---|---|
| PUT | /api/medecin/me/absences/:id | Médecin | Modifier son absence |
| PUT | /api/admin/medecins/:id/absences/:sub | Admin | Modifier l'absence d'un médecin |
| PATCH | /api/rendez-vous/:id/deplacer `{debut}` | Patient | Déplacer son rendez-vous |
| POST | /api/admin/rendez-vous `{patientId, medecinId, debut, motif?}` | Admin | Réserver pour un patient |
| PATCH | /api/admin/rendez-vous/:id/deplacer `{debut}` | Admin | Déplacer un rendez-vous |
| GET | /api/admin/rendez-vous?patientId= | Admin | Filtre par patient (nouveau) |
| GET / POST | /api/admin/patients | Admin | Liste (q, page) / créer |
| GET / PUT / DELETE | /api/admin/patients/:id | Admin | Voir / modifier / supprimer |
| PUT | /api/auth/me | Connecté | Modifier son profil |
| PUT | /api/auth/me/mot-de-passe `{actuel, nouveau}` | Connecté | Changer son mot de passe |

Codes d'erreur ajoutés : `ABSENCE_PAST`, `NOT_MOVABLE`, `SAME_SLOT`, `PATIENT_HAS_HISTORY`, `WRONG_PASSWORD`, `SAME_PASSWORD`.

## 4. Rendre l'application facile à comprendre

- **Boutons avec un mot** : « Modifier », « Supprimer », « Déplacer », « Annuler », « Gérer » au lieu d'icônes seules.
- **Confirmation sur place** avant de supprimer : « Vraiment supprimer ? [Oui, supprimer] [Non] » (composant `ms-confirm-button`).
- **Guide de première visite** par rôle (visiteur, patient, médecin, admin) : carte « Comment ça marche ? » avec 4 étapes et des liens « Y aller ». Bouton « J'ai compris » pour la fermer (mémorisé dans le navigateur), bouton **« Aide »** dans le menu pour la rouvrir.
- **Une phrase d'explication** sous chaque titre de page et à chaque étape de réservation.
- **Mobile** : barre du haut dans l'espace médecin/admin (Aide + accès au profil) ; onglet « Profil » pour le patient, onglet « Patients » pour l'admin.

## 5. Nouveaux écrans

- `/admin/patients` – gestion des patients
- `/admin/rendez-vous/nouveau` – réserver pour un patient en 4 étapes (patient → médecin → heure → motif)
- `/mon-profil`, `/medecin/profil`, `/admin/profil` – mon profil
- Fenêtre « Déplacer le rendez-vous » (composant `ms-move-dialog`), réutilisée par le patient et l'admin
- Le choix du créneau est devenu un composant partagé `ms-slot-picker` (réservation, déplacement, admin)

## 6. Correction au passage

Les pages « Mes horaires » et « Mes absences » du médecin restaient vides : le routeur Angular donnait la valeur `undefined` à l'entrée `base` du composant. Corrigé avec une valeur par défaut (`transform`).

## 7. Tests

- Backend : `tests/crud.test.ts` (22 tests) → **107 tests** au total.
- Frontend : `help.spec.ts` (guide + confirmation) → **21 tests**.
- Parcours vérifiés dans un vrai navigateur (mobile 390 px et ordinateur) : guide, Aide, déplacer (patient et admin), profil, modifier horaire et absence, créer un patient, réserver pour lui.
