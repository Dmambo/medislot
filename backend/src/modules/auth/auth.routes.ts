import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middlewares/auth';
import { getProfile, login, registerPatient } from './auth.service';

export const authRouter = Router();

const registerSchema = z.object({
  nom: z.string().trim().min(2, 'Le nom doit contenir au moins 2 caractères.').max(150),
  email: z.email('Adresse e-mail invalide.').max(255),
  telephone: z.string().trim().max(30).optional(),
  motDePasse: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères.').max(72),
});

const loginSchema = z.object({
  email: z.string().trim().min(1, 'E-mail obligatoire.'),
  motDePasse: z.string().min(1, 'Mot de passe obligatoire.'),
});

// POST /api/auth/register  { nom, email, telephone?, motDePasse }  → { token, user }
authRouter.post('/register', async (req, res) => {
  const input = registerSchema.parse(req.body);
  res.status(201).json(await registerPatient(input));
});

// POST /api/auth/login  { email, motDePasse }  → { token, user }
authRouter.post('/login', async (req, res) => {
  const { email, motDePasse } = loginSchema.parse(req.body);
  res.json(await login(email, motDePasse));
});

// GET /api/auth/me  → profil de l'utilisateur connecté
authRouter.get('/me', requireAuth, async (req, res) => {
  res.json(await getProfile(req.user!.id));
});
