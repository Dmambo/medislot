import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { Icon } from '../../../shared/components/icon/icon';

/** Comptes du jeu de données, pour les évaluateurs (mot de passe dans le README). */
const COMPTES_TEST = [
  { role: 'Patient', email: 'patient@medislot.test' },
  { role: 'Médecin', email: 'm.diallo@medislot.test' },
  { role: 'Admin', email: 'admin@medislot.test' },
];

@Component({
  selector: 'ms-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, Icon],
  templateUrl: './login.html',
  styleUrl: '../auth-pages.scss',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  /** ?retour=/reserver/confirmation : page où revenir après connexion */
  readonly retour = input<string>();
  /** ?expiree=1 : la session a expiré */
  readonly expiree = input<string>();

  protected readonly comptes = COMPTES_TEST;
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    motDePasse: ['', Validators.required],
  });

  protected fill(email: string): void {
    this.form.setValue({ email, motDePasse: 'MediSlot2026!' });
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    try {
      const { email, motDePasse } = this.form.getRawValue();
      const user = await this.auth.login(email, motDePasse);
      this.toast.success(`Bienvenue, ${user.nom}`);
      const retour = this.retour();
      const safeRetour = retour?.startsWith('/') && !retour.startsWith('//') ? retour : null;
      await this.router.navigateByUrl(safeRetour ?? this.auth.homeFor(user.role));
    } catch (err) {
      this.error.set(apiErrorMessage(err));
    } finally {
      this.loading.set(false);
    }
  }
}
