# 02 – Data model

## Tables

### centres
| Field | Type | Notes |
|-------|------|-------|
| id | int, PK | |
| nom | text | required |
| adresse | text | required |
| contact | text | phone or email |

### specialites
| Field | Type | Notes |
|-------|------|-------|
| id | int, PK | |
| nom | text | unique |

### medecins
| Field | Type | Notes |
|-------|------|-------|
| id | int, PK | |
| nom | text | |
| specialite_id | FK → specialites | one specialty per doctor |
| centre_id | FK → centres | one centre per doctor |

A specialty can be linked to **many** doctors (one-to-many).

### horaires_medecin (working hours = "disponibilités")
| Field | Type | Notes |
|-------|------|-------|
| id | int, PK | |
| medecin_id | FK → medecins | |
| jour_semaine | int 1–7 | 1 = Monday |
| heure_debut | time | e.g. 08:00 |
| heure_fin | time | e.g. 12:00, must be after heure_debut |

A doctor can have several ranges on the same day (e.g. 08:00–12:00 and 14:00–17:00).

### absences
| Field | Type | Notes |
|-------|------|-------|
| id | int, PK | |
| medecin_id | FK → medecins | |
| date_debut | date | |
| date_fin | date | ≥ date_debut |
| motif | enum | `MALADIE`, `CONGES`, `AUTRE` |
| commentaire | text, optional | |

### rendez_vous (appointments)
| Field | Type | Notes |
|-------|------|-------|
| id | int, PK | |
| medecin_id | FK → medecins | |
| patient_id | FK → users | |
| debut | timestamp | slot start |
| fin | timestamp | slot end |
| motif | text, optional | reason for the visit |
| statut | enum | `CONFIRME`, `ANNULE`, `TERMINE`, `ABSENT_PATIENT` |
| annule_par | enum, optional | `PATIENT`, `MEDECIN`, `ADMIN` |
| motif_annulation | text, optional | |
| created_at | timestamp | |

**Double-booking guard:** a unique index on `(medecin_id, debut)` limited to rows where
`statut <> 'ANNULE'` (partial unique index in PostgreSQL).

### users
| Field | Type | Notes |
|-------|------|-------|
| id | int, PK | |
| email | text, unique | |
| mot_de_passe | text | bcrypt hash |
| nom | text | |
| telephone | text, optional | |
| role | enum | `PATIENT`, `MEDECIN`, `ADMIN` |
| medecin_id | FK → medecins, optional | set only for `MEDECIN` users |

## Settings
- Slot length: **30 minutes**, one constant in the backend config.

## History
- 2026-12-09 – Model agreed; doctor link on users, appointment statuses and cancel fields added for the doctor space.
