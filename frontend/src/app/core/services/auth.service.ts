import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { Role, Session, User } from '../models/models';

const STORAGE_KEY = 'medislot.session';

/** Gère la connexion : jeton, utilisateur, redirection selon le rôle. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly api = `${environment.apiUrl}/auth`;

  private readonly session = signal<Session | null>(this.restore());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly token = computed(() => this.session()?.token ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);
  readonly role = computed<Role | null>(() => this.user()?.role ?? null);
  readonly initials = computed(() => {
    const nom = this.user()?.nom.replace(/^Dr\.?\s+/i, '') ?? '';
    return nom
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('');
  });

  async login(email: string, motDePasse: string): Promise<User> {
    const session = await firstValueFrom(this.http.post<Session>(`${this.api}/login`, { email, motDePasse }));
    this.save(session);
    return session.user;
  }

  async register(data: { nom: string; email: string; telephone?: string; motDePasse: string }): Promise<User> {
    const session = await firstValueFrom(this.http.post<Session>(`${this.api}/register`, data));
    this.save(session);
    return session.user;
  }

  /** Modifier son profil (nom, e-mail, téléphone). Le nom d'un médecin est géré par l'admin. */
  async updateProfile(data: { nom?: string; email: string; telephone?: string }): Promise<User> {
    const user = await firstValueFrom(this.http.put<User>(`${this.api}/me`, data));
    const current = this.session();
    if (current) this.save({ ...current, user });
    return user;
  }

  changePassword(actuel: string, nouveau: string): Promise<void> {
    return firstValueFrom(this.http.put<void>(`${this.api}/me/mot-de-passe`, { actuel, nouveau }));
  }

  logout(redirect = true): void {
    this.session.set(null);
    localStorage.removeItem(STORAGE_KEY);
    if (redirect) void this.router.navigateByUrl('/');
  }

  /** Page d'accueil de chaque rôle après connexion. */
  homeFor(role: Role): string {
    if (role === 'MEDECIN') return '/medecin';
    if (role === 'ADMIN') return '/admin';
    return '/';
  }

  private save(session: Session): void {
    this.session.set(session);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  }

  private restore(): Session | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw) as Session;
      // Jeton expiré ? (lecture de la date d'expiration du JWT)
      const payload = JSON.parse(atob(session.token.split('.')[1] ?? '')) as { exp?: number };
      if (payload.exp && payload.exp * 1000 < Date.now()) return null;
      return session;
    } catch {
      return null;
    }
  }
}
