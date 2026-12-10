import bcrypt from 'bcryptjs';
import { query, queryOne } from '../../lib/db';
import { signToken } from '../../middlewares/auth';
import type { Role } from '../../types/auth';
import { AppError, isPgError, notFound, PG_UNIQUE_VIOLATION } from '../../utils/errors';

const BCRYPT_ROUNDS = 10;

/** Profil renvoyé au frontend (jamais le mot de passe). */
export interface UserProfile {
  id: number;
  email: string;
  nom: string;
  telephone: string | null;
  role: Role;
  medecin: { id: number; nom: string; specialite: string; centre: string } | null;
}

const PROFILE_SELECT = `
  SELECT u.id, u.email, u.nom, u.telephone, u.role,
         CASE WHEN m.id IS NULL THEN NULL ELSE
           json_build_object('id', m.id, 'nom', m.nom, 'specialite', s.nom, 'centre', c.nom)
         END AS medecin
  FROM users u
  LEFT JOIN medecins m    ON m.id = u.medecin_id
  LEFT JOIN specialites s ON s.id = m.specialite_id
  LEFT JOIN centres c     ON c.id = m.centre_id
`;

export async function getProfile(userId: number): Promise<UserProfile> {
  const user = await queryOne<UserProfile>(`${PROFILE_SELECT} WHERE u.id = $1`, [userId]);
  if (!user) throw notFound('Utilisateur');
  return user;
}

function session(user: UserProfile) {
  const token = signToken({ id: user.id, role: user.role, medecinId: user.medecin?.id ?? null });
  return { token, user };
}

/** INSCRIPTION : seuls les patients peuvent créer leur compte eux-mêmes. */
export async function registerPatient(input: {
  nom: string;
  email: string;
  telephone?: string | undefined;
  motDePasse: string;
}) {
  const hash = await bcrypt.hash(input.motDePasse, BCRYPT_ROUNDS);
  try {
    const rows = await query<{ id: number }>(
      `INSERT INTO users (email, mot_de_passe, nom, telephone, role)
       VALUES ($1, $2, $3, $4, 'PATIENT')
       RETURNING id`,
      [input.email.trim().toLowerCase(), hash, input.nom.trim(), input.telephone?.trim() || null],
    );
    return session(await getProfile(rows[0]!.id));
  } catch (err) {
    if (isPgError(err, PG_UNIQUE_VIOLATION)) {
      throw new AppError(409, 'EMAIL_TAKEN', 'Un compte existe déjà avec cette adresse e-mail.');
    }
    throw err;
  }
}

/**
 * CONNEXION (patient, médecin ou admin).
 * Même message si l'e-mail est inconnu ou si le mot de passe est faux :
 * on ne révèle pas quels e-mails existent.
 */
export async function login(email: string, motDePasse: string) {
  const row = await queryOne<{ id: number; mot_de_passe: string }>(
    'SELECT id, mot_de_passe FROM users WHERE LOWER(email) = LOWER($1)',
    [email.trim()],
  );
  const ok = row ? await bcrypt.compare(motDePasse, row.mot_de_passe) : false;
  if (!row || !ok) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'E-mail ou mot de passe incorrect.');
  }
  return session(await getProfile(row.id));
}

/**
 * MODIFIER SON PROFIL (nom, e-mail, téléphone).
 * Un médecin ne change pas son nom ici : c'est le nom affiché aux patients, géré par l'admin.
 */
export async function updateProfile(
  userId: number,
  input: { nom?: string | undefined; email: string; telephone?: string | undefined },
): Promise<UserProfile> {
  const current = await getProfile(userId);
  const nom = current.role === 'MEDECIN' || !input.nom ? current.nom : input.nom.trim();
  try {
    await query('UPDATE users SET nom = $2, email = $3, telephone = $4 WHERE id = $1', [
      userId,
      nom,
      input.email.trim().toLowerCase(),
      input.telephone?.trim() || null,
    ]);
  } catch (err) {
    if (isPgError(err, PG_UNIQUE_VIOLATION)) {
      throw new AppError(409, 'EMAIL_TAKEN', 'Un compte existe déjà avec cette adresse e-mail.');
    }
    throw err;
  }
  return getProfile(userId);
}

/** CHANGER SON MOT DE PASSE : il faut donner l'actuel. */
export async function changePassword(userId: number, actuel: string, nouveau: string): Promise<void> {
  const row = await queryOne<{ mot_de_passe: string }>('SELECT mot_de_passe FROM users WHERE id = $1', [userId]);
  if (!row) throw notFound('Utilisateur');
  if (!(await bcrypt.compare(actuel, row.mot_de_passe))) {
    throw new AppError(400, 'WRONG_PASSWORD', 'Le mot de passe actuel est incorrect.');
  }
  if (actuel === nouveau) {
    throw new AppError(400, 'SAME_PASSWORD', 'Le nouveau mot de passe doit être différent de l’actuel.');
  }
  await query('UPDATE users SET mot_de_passe = $2 WHERE id = $1', [userId, await bcrypt.hash(nouveau, BCRYPT_ROUNDS)]);
}
