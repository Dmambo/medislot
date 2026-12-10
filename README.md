# MediSlot

**Prise de rendez-vous médicaux en ligne** pour des centres de santé à Conakry.
Le patient choisit un centre, une spécialité, un médecin, puis une heure vraiment libre.
Le médecin gère son agenda, ses horaires et ses absences. L'administration gère tout le reste.

> Projet réalisé pour le **Test technique – Développeur(se) Fullstack** (Netsen Group).

[![CI](https://github.com/Dmambo/medislot/actions/workflows/ci.yml/badge.svg)](https://github.com/Dmambo/medislot/actions/workflows/ci.yml)

---

## Sommaire

1. [Démo en ligne](#1-démo-en-ligne)
2. [Comptes de test](#2-comptes-de-test)
3. [Fonctionnalités](#3-fonctionnalités)
4. [Règles métier](#4-règles-métier)
5. [Choix techniques](#5-choix-techniques)
6. [Installation en local](#6-installation-en-local)
7. [Tests](#7-tests)
8. [Déploiement](#8-déploiement)
9. [API](#9-api)
10. [Structure du projet](#10-structure-du-projet)
11. [Documentation des décisions](#11-documentation-des-décisions)

---

## 1. Démo en ligne

| | Adresse |
|---|---|
| **Application** | https://VOTRE-FRONTEND.vercel.app |
| **API** | https://medislot-api-seven.vercel.app |
| **État de l'API** | https://medislot-api-seven.vercel.app/api/health |

À la première visite, une carte **« Comment ça marche ? »** explique quoi faire. Le bouton **Aide** la rouvre à tout moment.

## 2. Comptes de test

Mot de passe pour **tous** les comptes : `MediSlot2026!`
Sur la page **Se connecter**, un clic sur un rôle remplit le formulaire.

| Rôle | E-mail | À essayer |
|---|---|---|
| Patient | `patient@medislot.test` | Réserver, déplacer, annuler un rendez-vous |
| Patient | `alpha.bah@medislot.test` | Un deuxième patient (test du double booking) |
| Médecin | `m.diallo@medislot.test` | Tableau du jour, agenda, horaires, absences |
| Médecin en congés | `m.sylla@medislot.test` | Absence en cours : aucun créneau proposé |
| Admin | `admin@medislot.test` | Centres, spécialités, médecins, patients, rendez-vous |

Les 10 médecins ont un compte `initiale.nom@medislot.test` (ex. `i.sow@medislot.test`).
Les données d'exemple utilisent des **dates relatives** : il y a toujours des rendez-vous à venir, quel que soit le jour du test.

## 3. Fonctionnalités

### Patient
- Réservation en 5 étapes : **centre → spécialité → médecin → heure → confirmation**.
- Seules les heures **réellement libres** sont affichées (créneaux de 30 min).
- On peut choisir son créneau **avant** de se connecter : le choix est gardé pendant la connexion ou l'inscription.
- **Mes rendez-vous** : à venir / passés, **déplacer** vers une autre heure, **annuler** avec un motif.
- **Mon profil** : nom, e-mail, téléphone, mot de passe.

### Médecin
- **Aujourd'hui** : les patients du jour, et pour chacun « Terminé » ou « Patient absent ».
- **Agenda** semaine par semaine.
- **Horaires** : sa semaine type (ajouter, **modifier**, supprimer une plage).
- **Absences** : congés, maladie… (déclarer, **modifier**, supprimer). L'application montre les rendez-vous touchés et permet de les annuler d'un coup.

### Administration
- **Vue d'ensemble** : chiffres du jour, médecins absents, raccourcis.
- **CRUD complet** :
  - centres
  - spécialités
  - médecins : la création ouvre aussi leur compte, avec une photo et des horaires par défaut
  - horaires et absences de chaque médecin
  - **patients**
- **Rendez-vous** : filtres (patient, centre, médecin, statut, dates), pagination, **nouveau rendez-vous pour un patient**, **déplacer**, **annuler**.

### Pour tous
- **Mobile d'abord** : barre d'onglets en bas sur téléphone, menu latéral sur ordinateur.
- Boutons d'action **avec un mot** (« Modifier », « Supprimer », « Déplacer ») et **confirmation** avant de supprimer.
- Messages d'erreur clairs, en français, venant de l'API.

## 4. Règles métier

| Règle | Comment elle est garantie |
|---|---|
| **Pas de double réservation** d'un même créneau | Vérification dans l'API **et** index unique partiel en base (hors rendez-vous annulés). Deux clics simultanés ne peuvent pas réussir tous les deux. |
| Un patient n'a pas **deux rendez-vous à la même heure** | Second index unique partiel en base |
| Pas de réservation **pendant une absence** | Les créneaux d'un jour d'absence ne sont jamais proposés, et l'API refuse la réservation |
| Pas de réservation **dans le passé** ni plus de 90 jours à l'avance | Contrôle dans l'API |
| Uniquement **dans les horaires** du médecin | Les créneaux sont calculés à partir de ses plages (une requête SQL) |
| **On annule, on ne supprime pas** | Un rendez-vous annulé garde qui l'a annulé, quand et pourquoi |
| Déplacer = **même médecin, nouveau créneau libre** | Mêmes contrôles qu'une réservation, dans une transaction |
| Pas de suppression qui **casse l'historique** | Un centre, une spécialité, un médecin ou un patient encore utilisé ne peut pas être supprimé |
| Horaires et absences **cohérents** | Fin après début, pas de chevauchement (API + contraintes en base) |

Fuseau horaire des centres : **Africa/Conakry** (UTC+0).

## 5. Choix techniques

| Partie | Choix | Pourquoi |
|---|---|---|
| Frontend | **Angular 22** (composants autonomes, signals, `httpResource`, sans zone.js) | Demandé par le test, version actuelle et code simple à lire |
| Style | SCSS + variables, polices Bricolage Grotesque / Manrope | Design « mobile d'abord », pas de librairie UI lourde |
| Backend | **Node.js 22 + Express 5 + TypeScript** | Demandé par le test, typage de bout en bout |
| Validation | **zod** | Une seule définition = contrôle + type TypeScript |
| Base | **PostgreSQL** (SQL écrit à la main, driver `pg`) | Les règles importantes (double booking, cohérence) sont garanties **par la base** elle-même |
| Authentification | **JWT** + mots de passe hachés (bcrypt), 3 rôles | Simple, sans état, adapté au serverless |
| Photos des médecins | Stockage objet compatible S3 (Neon), lien signé | Les fichiers ne passent pas par la base |
| Tests | **Jest + Supertest** (API), **Vitest** (Angular) | Tests sur une vraie base PostgreSQL |
| Hébergement | **Vercel** (API + frontend) et **Neon** (PostgreSQL + stockage) | Gratuit, déploiement à chaque push |

Plus de détails dans [`docs/01-tech-stack.md`](docs/01-tech-stack.md).

## 6. Installation en local

### Prérequis
- **Node.js 22**
- **PostgreSQL 14+** (installé en local, ou une base Neon gratuite)

### Étape 1 – Récupérer le projet
```bash
git clone https://github.com/Dmambo/medislot.git
cd medislot
```

### Étape 2 – Base de données et API
```bash
cd backend
npm install
cp .env.example .env        # Windows PowerShell : Copy-Item .env.example .env
```
Dans `backend/.env`, renseignez au minimum :
- `DATABASE_URL` : l'adresse de votre base vide (ex. `postgresql://postgres:postgres@localhost:5432/medislot`)
- `JWT_SECRET` : une longue phrase secrète

Puis créez les tables et les données de test, et démarrez l'API :
```bash
npm run db:setup     # database/schema.sql puis database/seed.sql
npm run dev          # API sur http://localhost:3000
```
Vérification : http://localhost:3000/api/health doit répondre `{"status":"ok"}`.

### Étape 3 – Application Angular
Dans un **second terminal** :
```bash
cd frontend
npm install
npm start            # application sur http://localhost:4200
```
En développement, l'application appelle automatiquement `http://localhost:3000/api`.

> **Windows PowerShell 5** : `&&` n'existe pas, utilisez `;` pour enchaîner des commandes.

Les photos de médecins sont **facultatives** en local : sans stockage configuré, les initiales s'affichent à la place.

## 7. Tests

| Partie | Nombre | Commande |
|---|---|---|
| API | **107 tests** | `cd backend` puis `npm test` |
| Angular | **21 tests** | `cd frontend` puis `npm test` |

Les tests de l'API utilisent une **base PostgreSQL dédiée**, vidée et remplie à chaque lancement :
copiez `backend/.env.test.example` en `backend/.env.test` et mettez-y l'adresse d'une base **de test**.

> ⚠️ Ne mettez jamais l'adresse de votre vraie base dans `.env.test` : les tests effacent tout.

Ce qui est couvert :
- créneaux libres
- double booking (y compris deux réservations simultanées)
- absences
- annulation et déplacement
- droits par rôle
- CRUD admin
- profil
- photos

**Intégration continue** : GitHub Actions lance tous les tests et le build à chaque push sur `dev` / `main` et à chaque pull request ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

## 8. Déploiement

| Élément | Service | Réglages |
|---|---|---|
| Base PostgreSQL + stockage photos | **Neon** | Base remplie avec `npm run db:setup:neon` |
| API | **Vercel** | Root Directory `backend`, Node 22, variables `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `APP_TIMEZONE`, `CORS_ORIGIN`, `STORAGE_BUCKET`, `AWS_*` |
| Application | **Vercel** | Root Directory `frontend`, aucune variable : `vercel.json` renvoie `/api/*` vers l'API |

Chaque merge sur la branche de production redéploie automatiquement.
Détails : [`docs/09-deployment.md`](docs/09-deployment.md).

## 9. API

Toutes les adresses commencent par `/api`. Les erreurs ont toujours la même forme :
`{ "code": "SLOT_TAKEN", "message": "Ce créneau vient d’être réservé…", "details": … }`

| Groupe | Exemples | Accès |
|---|---|---|
| Authentification | `POST /auth/register`, `POST /auth/login`, `GET/PUT /auth/me`, `PUT /auth/me/mot-de-passe` | Public / connecté |
| Catalogue | `GET /centres`, `GET /centres/:id/specialites`, `GET /medecins`, `GET /medecins/:id/creneaux?date=` | Public |
| Rendez-vous | `POST /rendez-vous`, `GET /rendez-vous/mes-rendez-vous`, `PATCH /rendez-vous/:id/deplacer`, `PATCH /rendez-vous/:id/annuler` | Patient |
| Espace médecin | `GET /medecin/me/dashboard`, `/rendez-vous`, `/horaires`, `/absences`, `PATCH /medecin/me/rendez-vous/:id/statut` | Médecin |
| Administration | `/admin/centres`, `/admin/specialites`, `/admin/medecins`, `/admin/patients`, `/admin/rendez-vous` | Admin |

Liste complète : [`docs/05-api.md`](docs/05-api.md) et [`docs/13-crud-et-aide.md`](docs/13-crud-et-aide.md).

## 10. Structure du projet

```
medislot/
├── backend/            API Node.js + Express + TypeScript
│   ├── src/
│   │   ├── modules/    auth, centres, specialites, medecins, rendez-vous,
│   │   │               horaires, absences, medecin-space, admin
│   │   ├── middlewares/  authentification, rôles, erreurs
│   │   └── lib/        base de données, stockage
│   └── tests/          tests Jest + Supertest
├── frontend/           Application Angular
│   └── src/app/
│       ├── features/   public, booking, patient, medecin, admin, account
│       ├── shared/     composants réutilisables (choix de créneau, guide…)
│       ├── layouts/    mise en page patient / espace pro
│       └── core/       services, garde de routes, modèles
├── database/           schema.sql (tables, contraintes) et seed.sql (données de test)
├── docs/               toutes les décisions du projet
└── .github/workflows/  intégration continue
```

## 11. Documentation des décisions

Chaque décision est expliquée dans [`docs/`](docs/README.md) :

- modèle de données
- règles métier
- rôles
- API
- design
- écrans
- déploiement
- tests
- workflow Git

**Workflow Git** : une branche par fonctionnalité → pull request vers `dev` → `dev` fusionnée dans `main` à la fin.
