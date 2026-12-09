-- =====================================================================
--  MediSlot – Données d'exemple
--  À exécuter APRÈS schema.sql :
--    psql "$DATABASE_URL" -f database/seed.sql
--    (ou : cd backend && npm run db:seed)
--
--  Les dates sont RELATIVES au jour d'exécution (semaine prochaine,
--  semaine dernière…), pour que les données restent toujours valables.
--  Fuseau horaire : Africa/Conakry (UTC+0).
--
--  Mot de passe de TOUS les comptes de test : MediSlot2026!
--  (Les jours ouvrés, quelques rendez-vous sont aussi créés pour aujourd'hui.)
-- =====================================================================

BEGIN;

TRUNCATE rendez_vous, absences, horaires_medecin, users, medecins, specialites, centres
  RESTART IDENTITY CASCADE;

-- ---------------------------------------------------------------------
-- Centres
-- ---------------------------------------------------------------------
INSERT INTO centres (id, nom, adresse, contact) VALUES
  (1, 'Centre Médical de Kaloum',  'Avenue de la République, Kaloum, Conakry', '+224 622 10 20 30'),
  (2, 'Clinique Ratoma Santé',     'Route Le Prince, Ratoma, Conakry',         '+224 622 40 50 60'),
  (3, 'Polyclinique de Matoto',    'Carrefour Matoto, Matoto, Conakry',        '+224 622 70 80 90'),
  (4, 'Centre de Santé de Dixinn', 'Rue DI-201, Dixinn, Conakry',              '+224 622 11 22 33');

-- ---------------------------------------------------------------------
-- Spécialités
-- ---------------------------------------------------------------------
INSERT INTO specialites (id, nom) VALUES
  (1, 'Médecine générale'),
  (2, 'Cardiologie'),
  (3, 'Pédiatrie'),
  (4, 'Gynécologie'),
  (5, 'Dermatologie');

-- ---------------------------------------------------------------------
-- Médecins (nom, spécialité, centre)
-- ---------------------------------------------------------------------
INSERT INTO medecins (id, nom, specialite_id, centre_id) VALUES
  (1,  'Dr Mamadou Diallo',   2, 1),   -- Cardiologie       · Kaloum
  (2,  'Dr Mariama Sylla',    2, 1),   -- Cardiologie       · Kaloum
  (3,  'Dr Sékou Condé',      1, 1),   -- Médecine générale · Kaloum
  (4,  'Dr Aïssatou Bah',     4, 1),   -- Gynécologie       · Kaloum
  (5,  'Dr Thierno Baldé',    5, 1),   -- Dermatologie      · Kaloum
  (6,  'Dr Ibrahima Sow',     1, 2),   -- Médecine générale · Ratoma
  (7,  'Dr Néné Barry',       3, 2),   -- Pédiatrie         · Ratoma
  (8,  'Dr Fatoumata Camara', 3, 3),   -- Pédiatrie         · Matoto
  (9,  'Dr Ousmane Keïta',    3, 3),   -- Pédiatrie         · Matoto
  (10, 'Dr Hawa Cissé',       1, 4);   -- Médecine générale · Dixinn

-- ---------------------------------------------------------------------
-- Utilisateurs  (mot de passe : MediSlot2026!)
-- ---------------------------------------------------------------------
INSERT INTO users (id, email, mot_de_passe, nom, telephone, role, medecin_id) VALUES
  (1,  'admin@medislot.test',      '$2b$10$9f7pUBk.ybZ0em4nDjlVquS3UHSDx.a6Ivpp1qNmQtjGLqB8KHr9G', 'Admin Système',       NULL,                'ADMIN',   NULL),
  (2,  'm.diallo@medislot.test',   '$2b$10$9f7pUBk.ybZ0em4nDjlVquS3UHSDx.a6Ivpp1qNmQtjGLqB8KHr9G', 'Dr Mamadou Diallo',   '+224 621 00 00 01', 'MEDECIN', 1),
  (3,  'm.sylla@medislot.test',    '$2b$10$9f7pUBk.ybZ0em4nDjlVquS3UHSDx.a6Ivpp1qNmQtjGLqB8KHr9G', 'Dr Mariama Sylla',    '+224 621 00 00 02', 'MEDECIN', 2),
  (4,  's.conde@medislot.test',    '$2b$10$9f7pUBk.ybZ0em4nDjlVquS3UHSDx.a6Ivpp1qNmQtjGLqB8KHr9G', 'Dr Sékou Condé',      '+224 621 00 00 03', 'MEDECIN', 3),
  (5,  'a.bah@medislot.test',      '$2b$10$9f7pUBk.ybZ0em4nDjlVquS3UHSDx.a6Ivpp1qNmQtjGLqB8KHr9G', 'Dr Aïssatou Bah',     '+224 621 00 00 04', 'MEDECIN', 4),
  (6,  't.balde@medislot.test',    '$2b$10$9f7pUBk.ybZ0em4nDjlVquS3UHSDx.a6Ivpp1qNmQtjGLqB8KHr9G', 'Dr Thierno Baldé',    '+224 621 00 00 05', 'MEDECIN', 5),
  (7,  'i.sow@medislot.test',      '$2b$10$9f7pUBk.ybZ0em4nDjlVquS3UHSDx.a6Ivpp1qNmQtjGLqB8KHr9G', 'Dr Ibrahima Sow',     '+224 621 00 00 06', 'MEDECIN', 6),
  (8,  'n.barry@medislot.test',    '$2b$10$9f7pUBk.ybZ0em4nDjlVquS3UHSDx.a6Ivpp1qNmQtjGLqB8KHr9G', 'Dr Néné Barry',       '+224 621 00 00 07', 'MEDECIN', 7),
  (9,  'f.camara@medislot.test',   '$2b$10$9f7pUBk.ybZ0em4nDjlVquS3UHSDx.a6Ivpp1qNmQtjGLqB8KHr9G', 'Dr Fatoumata Camara', '+224 621 00 00 08', 'MEDECIN', 8),
  (10, 'o.keita@medislot.test',    '$2b$10$9f7pUBk.ybZ0em4nDjlVquS3UHSDx.a6Ivpp1qNmQtjGLqB8KHr9G', 'Dr Ousmane Keïta',    '+224 621 00 00 09', 'MEDECIN', 9),
  (11, 'h.cisse@medislot.test',    '$2b$10$9f7pUBk.ybZ0em4nDjlVquS3UHSDx.a6Ivpp1qNmQtjGLqB8KHr9G', 'Dr Hawa Cissé',       '+224 621 00 00 10', 'MEDECIN', 10),
  (12, 'patient@medislot.test',    '$2b$10$9f7pUBk.ybZ0em4nDjlVquS3UHSDx.a6Ivpp1qNmQtjGLqB8KHr9G', 'Mariam Soumah',       '+224 620 00 00 01', 'PATIENT', NULL),
  (13, 'alpha.bah@medislot.test',  '$2b$10$9f7pUBk.ybZ0em4nDjlVquS3UHSDx.a6Ivpp1qNmQtjGLqB8KHr9G', 'Alpha Bah',           '+224 620 00 00 02', 'PATIENT', NULL);

-- ---------------------------------------------------------------------
-- Horaires de travail
--   Tous les médecins : du lundi au vendredi, 08:00–12:00
--   + lundi, mardi, jeudi : 14:00–17:00
--   Dr Ibrahima Sow (Ratoma) travaille aussi le samedi matin.
-- ---------------------------------------------------------------------
INSERT INTO horaires_medecin (medecin_id, jour_semaine, heure_debut, heure_fin)
SELECT m.id, j, '08:00', '12:00'
FROM medecins m CROSS JOIN generate_series(1, 5) AS j;

INSERT INTO horaires_medecin (medecin_id, jour_semaine, heure_debut, heure_fin)
SELECT m.id, j, '14:00', '17:00'
FROM medecins m CROSS JOIN unnest(ARRAY[1, 2, 4]) AS j;

INSERT INTO horaires_medecin (medecin_id, jour_semaine, heure_debut, heure_fin)
VALUES (6, 6, '08:00', '12:00');

-- ---------------------------------------------------------------------
-- Absences (relatives à aujourd'hui)
--   lundi de cette semaine  = date_trunc('week', CURRENT_DATE)
--   lundi prochain          = date_trunc('week', CURRENT_DATE) + 7 jours
-- ---------------------------------------------------------------------
INSERT INTO absences (medecin_id, date_debut, date_fin, motif, commentaire) VALUES
  -- Dr Mariama Sylla : en congés jusqu'au vendredi de la semaine prochaine
  (2, CURRENT_DATE - 2,
      (date_trunc('week', CURRENT_DATE) + INTERVAL '11 days')::date,
      'CONGES', 'Congés annuels'),
  -- Dr Ousmane Keïta : malade cette semaine
  (9, CURRENT_DATE,
      CURRENT_DATE + 3,
      'MALADIE', NULL),
  -- Dr Mamadou Diallo : congés du lundi au jeudi dans deux semaines
  (1, (date_trunc('week', CURRENT_DATE) + INTERVAL '14 days')::date,
      (date_trunc('week', CURRENT_DATE) + INTERVAL '17 days')::date,
      'CONGES', 'Formation puis congés'),
  -- Dr Ibrahima Sow : absence passée (ne bloque plus rien)
  (6, CURRENT_DATE - 30,
      CURRENT_DATE - 28,
      'AUTRE', 'Séminaire');

-- ---------------------------------------------------------------------
-- Rendez-vous (créneaux de 30 min, heure de Conakry)
-- ---------------------------------------------------------------------
INSERT INTO rendez_vous
  (medecin_id, patient_id, debut, fin, motif, statut, annule_par, motif_annulation, annule_le)
SELECT medecin_id, patient_id,
       (jour + heure) AT TIME ZONE 'Africa/Conakry',
       (jour + heure + INTERVAL '30 minutes') AT TIME ZONE 'Africa/Conakry',
       motif, statut::statut_rdv, annule_par::acteur_annulation, motif_annulation,
       CASE WHEN statut = 'ANNULE' THEN now() END
FROM (VALUES
  -- ---- À venir (semaine prochaine) ----
  (1, 12, date_trunc('week', CURRENT_DATE)::date + 10, TIME '10:30', 'Douleurs à la poitrine depuis une semaine', 'CONFIRME', NULL, NULL),
  (1, 13, date_trunc('week', CURRENT_DATE)::date + 7,  TIME '08:30', 'Contrôle de tension',                      'CONFIRME', NULL, NULL),
  (1, 12, date_trunc('week', CURRENT_DATE)::date + 7,  TIME '14:00', 'Résultats d''analyses',                    'CONFIRME', NULL, NULL),
  (6, 12, date_trunc('week', CURRENT_DATE)::date + 8,  TIME '09:00', 'Fièvre et fatigue',                        'CONFIRME', NULL, NULL),
  (8, 13, date_trunc('week', CURRENT_DATE)::date + 9,  TIME '11:00', 'Vaccin de l''enfant',                      'CONFIRME', NULL, NULL),
  -- Annulé par le médecin (pendant ses congés dans deux semaines)
  (1, 13, date_trunc('week', CURRENT_DATE)::date + 15, TIME '09:30', 'Suivi',                                    'ANNULE', 'MEDECIN', 'Congés du médecin'),
  -- ---- Passés (semaine dernière) ----
  (1, 12, date_trunc('week', CURRENT_DATE)::date - 5,  TIME '08:30', 'Bilan cardiaque',                          'TERMINE', NULL, NULL),
  (8, 12, date_trunc('week', CURRENT_DATE)::date - 7,  TIME '15:00', 'Consultation enfant',                      'ABSENT_PATIENT', NULL, NULL),
  (6, 13, date_trunc('week', CURRENT_DATE)::date - 3,  TIME '11:00', 'Maux de tête',                             'TERMINE', NULL, NULL),
  (3, 12, date_trunc('week', CURRENT_DATE)::date - 6,  TIME '10:00', 'Certificat médical',                       'ANNULE', 'PATIENT', 'Empêchement')
) AS r(medecin_id, patient_id, jour, heure, motif, statut, annule_par, motif_annulation);

-- ---------------------------------------------------------------------
-- Rendez-vous d'AUJOURD'HUI (matin, jours ouvrés seulement) pour animer
-- les tableaux de bord : déjà passés → TERMINE, sinon → CONFIRME.
-- ---------------------------------------------------------------------
INSERT INTO rendez_vous (medecin_id, patient_id, debut, fin, motif, statut)
SELECT medecin_id, patient_id,
       (CURRENT_DATE + heure) AT TIME ZONE 'Africa/Conakry',
       (CURRENT_DATE + heure + INTERVAL '30 minutes') AT TIME ZONE 'Africa/Conakry',
       motif,
       CASE WHEN (CURRENT_DATE + heure) AT TIME ZONE 'Africa/Conakry' < now()
            THEN 'TERMINE'::statut_rdv ELSE 'CONFIRME'::statut_rdv END
FROM (VALUES
  (1,  13, TIME '08:30', 'Contrôle de tension'),
  (6,  12, TIME '09:00', 'Toux persistante'),
  (3,  13, TIME '10:00', 'Certificat médical'),
  (8,  12, TIME '10:30', 'Consultation enfant'),
  (10, 13, TIME '11:30', 'Suivi')
) AS r(medecin_id, patient_id, heure, motif)
WHERE EXTRACT(ISODOW FROM CURRENT_DATE) BETWEEN 1 AND 5;

-- ---------------------------------------------------------------------
-- Les compteurs SERIAL reprennent après les id insérés à la main
-- ---------------------------------------------------------------------
SELECT setval('centres_id_seq',     (SELECT MAX(id) FROM centres));
SELECT setval('specialites_id_seq', (SELECT MAX(id) FROM specialites));
SELECT setval('medecins_id_seq',    (SELECT MAX(id) FROM medecins));
SELECT setval('users_id_seq',       (SELECT MAX(id) FROM users));

COMMIT;
