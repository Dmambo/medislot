-- =====================================================================
--  MediSlot – Script de création des tables
--  Base : PostgreSQL 14+
--  Exécution : psql "$DATABASE_URL" -f database/schema.sql
--              (ou : cd backend && npm run db:setup)
--
--  Le script repart de zéro : il supprime puis recrée tous les objets.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 0. Nettoyage (permet de relancer le script)
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS rendez_vous      CASCADE;
DROP TABLE IF EXISTS absences         CASCADE;
DROP TABLE IF EXISTS horaires_medecin CASCADE;
DROP TABLE IF EXISTS users            CASCADE;
DROP TABLE IF EXISTS medecins         CASCADE;
DROP TABLE IF EXISTS specialites      CASCADE;
DROP TABLE IF EXISTS centres          CASCADE;

DROP TYPE IF EXISTS role_utilisateur CASCADE;
DROP TYPE IF EXISTS motif_absence    CASCADE;
DROP TYPE IF EXISTS statut_rdv       CASCADE;
DROP TYPE IF EXISTS acteur_annulation CASCADE;

DROP FUNCTION IF EXISTS set_updated_at() CASCADE;

-- ---------------------------------------------------------------------
-- 1. Types énumérés
-- ---------------------------------------------------------------------
CREATE TYPE role_utilisateur  AS ENUM ('PATIENT', 'MEDECIN', 'ADMIN');
CREATE TYPE motif_absence     AS ENUM ('MALADIE', 'CONGES', 'AUTRE');
CREATE TYPE statut_rdv        AS ENUM ('CONFIRME', 'ANNULE', 'TERMINE', 'ABSENT_PATIENT');
CREATE TYPE acteur_annulation AS ENUM ('PATIENT', 'MEDECIN', 'ADMIN');

-- Met à jour automatiquement la colonne updated_at
CREATE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- 2. Centres médicaux
-- ---------------------------------------------------------------------
CREATE TABLE centres (
  id          SERIAL PRIMARY KEY,
  nom         VARCHAR(150) NOT NULL,
  adresse     VARCHAR(255) NOT NULL,
  contact     VARCHAR(100) NOT NULL,          -- téléphone ou e-mail
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT centres_nom_unique UNIQUE (nom)
);

-- ---------------------------------------------------------------------
-- 3. Spécialités
-- ---------------------------------------------------------------------
CREATE TABLE specialites (
  id          SERIAL PRIMARY KEY,
  nom         VARCHAR(100) NOT NULL,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT specialites_nom_unique UNIQUE (nom)
);

-- ---------------------------------------------------------------------
-- 4. Médecins
--    Un médecin a UNE spécialité et UN centre d'affectation.
--    Une spécialité peut être rattachée à plusieurs médecins (1–N).
-- ---------------------------------------------------------------------
CREATE TABLE medecins (
  id             SERIAL PRIMARY KEY,
  nom            VARCHAR(150) NOT NULL,
  specialite_id  INTEGER      NOT NULL REFERENCES specialites(id) ON DELETE RESTRICT,
  centre_id      INTEGER      NOT NULL REFERENCES centres(id)     ON DELETE RESTRICT,
  photo_key      VARCHAR(255),                -- clé de la photo dans Neon Object Storage (optionnelle)
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX medecins_centre_specialite_idx ON medecins (centre_id, specialite_id);
CREATE INDEX medecins_specialite_idx        ON medecins (specialite_id);

-- ---------------------------------------------------------------------
-- 5. Utilisateurs (patients, médecins, admins)
--    Un compte MEDECIN est relié à sa fiche médecin (medecin_id).
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(255)     NOT NULL,
  mot_de_passe  VARCHAR(255)     NOT NULL,      -- hash bcrypt, jamais en clair
  nom           VARCHAR(150)     NOT NULL,
  telephone     VARCHAR(30),
  role          role_utilisateur NOT NULL DEFAULT 'PATIENT',
  medecin_id    INTEGER          REFERENCES medecins(id) ON DELETE CASCADE,
  created_at    TIMESTAMPTZ      NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ      NOT NULL DEFAULT now(),
  -- seul un compte MEDECIN est lié à une fiche médecin, et il doit l'être
  CONSTRAINT users_medecin_role_check
    CHECK ((role = 'MEDECIN') = (medecin_id IS NOT NULL)),
  CONSTRAINT users_medecin_unique UNIQUE (medecin_id)
);
-- e-mail unique sans tenir compte des majuscules
CREATE UNIQUE INDEX users_email_unique ON users (LOWER(email));

-- ---------------------------------------------------------------------
-- 6. Horaires de travail (= disponibilités hebdomadaires)
--    Ex. : lundi 08:00–12:00 et lundi 14:00–17:00 → 2 lignes.
-- ---------------------------------------------------------------------
CREATE TABLE horaires_medecin (
  id            SERIAL PRIMARY KEY,
  medecin_id    INTEGER     NOT NULL REFERENCES medecins(id) ON DELETE CASCADE,
  jour_semaine  SMALLINT    NOT NULL,            -- 1 = lundi … 7 = dimanche (ISO)
  heure_debut   TIME(0)     NOT NULL,
  heure_fin     TIME(0)     NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT horaires_jour_check   CHECK (jour_semaine BETWEEN 1 AND 7),
  CONSTRAINT horaires_heures_check CHECK (heure_fin > heure_debut)
);
CREATE INDEX horaires_medecin_jour_idx ON horaires_medecin (medecin_id, jour_semaine);

-- ---------------------------------------------------------------------
-- 7. Absences des médecins (maladie, congés, autre)
--    Dates inclusives : du date_debut au date_fin compris.
-- ---------------------------------------------------------------------
CREATE TABLE absences (
  id           SERIAL PRIMARY KEY,
  medecin_id   INTEGER       NOT NULL REFERENCES medecins(id) ON DELETE CASCADE,
  date_debut   DATE          NOT NULL,
  date_fin     DATE          NOT NULL,
  motif        motif_absence NOT NULL,
  commentaire  TEXT,
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CONSTRAINT absences_dates_check CHECK (date_fin >= date_debut)
);
CREATE INDEX absences_medecin_dates_idx ON absences (medecin_id, date_debut, date_fin);

-- ---------------------------------------------------------------------
-- 8. Rendez-vous
--    Une annulation ne supprime jamais la ligne : statut = 'ANNULE'.
-- ---------------------------------------------------------------------
CREATE TABLE rendez_vous (
  id                SERIAL PRIMARY KEY,
  medecin_id        INTEGER      NOT NULL REFERENCES medecins(id) ON DELETE RESTRICT,
  patient_id        INTEGER      NOT NULL REFERENCES users(id)    ON DELETE RESTRICT,
  debut             TIMESTAMPTZ  NOT NULL,
  fin               TIMESTAMPTZ  NOT NULL,
  motif             TEXT,                          -- raison de la consultation
  statut            statut_rdv   NOT NULL DEFAULT 'CONFIRME',
  annule_par        acteur_annulation,
  motif_annulation  TEXT,
  annule_le         TIMESTAMPTZ,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT rdv_horaire_check CHECK (fin > debut),
  -- les infos d'annulation sont présentes si et seulement si le RDV est annulé
  CONSTRAINT rdv_annulation_check
    CHECK ((statut = 'ANNULE') = (annule_par IS NOT NULL AND annule_le IS NOT NULL))
);

-- RÈGLE MÉTIER : un créneau d'un médecin ne peut être réservé qu'une fois.
-- Index unique partiel : les RDV annulés libèrent le créneau.
-- Protège aussi contre deux réservations simultanées (deux clics en même temps).
CREATE UNIQUE INDEX rdv_medecin_creneau_unique
  ON rendez_vous (medecin_id, debut)
  WHERE statut <> 'ANNULE';

-- RÈGLE MÉTIER : un patient ne peut pas avoir deux RDV actifs à la même heure.
CREATE UNIQUE INDEX rdv_patient_creneau_unique
  ON rendez_vous (patient_id, debut)
  WHERE statut <> 'ANNULE';

CREATE INDEX rdv_medecin_debut_idx ON rendez_vous (medecin_id, debut);
CREATE INDEX rdv_patient_debut_idx ON rendez_vous (patient_id, debut);

-- ---------------------------------------------------------------------
-- 9. Triggers updated_at
-- ---------------------------------------------------------------------
CREATE TRIGGER centres_updated_at     BEFORE UPDATE ON centres          FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER specialites_updated_at BEFORE UPDATE ON specialites      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER medecins_updated_at    BEFORE UPDATE ON medecins         FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER users_updated_at       BEFORE UPDATE ON users            FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER horaires_updated_at    BEFORE UPDATE ON horaires_medecin FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER absences_updated_at    BEFORE UPDATE ON absences         FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER rdv_updated_at         BEFORE UPDATE ON rendez_vous      FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;
