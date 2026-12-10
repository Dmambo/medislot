import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { Icon } from '../../../shared/components/icon/icon';

const ROLE_LABEL = { PATIENT: 'Patient', MEDECIN: 'Médecin', ADMIN: 'Administrateur' } as const;

/** Mon profil (tous les rôles) : coordonnées et mot de passe. */
@Component({
  selector: 'ms-profil',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Icon],
  templateUrl: './profil.html',
  styleUrl: './profil.scss',
})
export class Profil {
  protected readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly isMedecin = computed(() => this.auth.role() === 'MEDECIN');
  protected readonly roleLabel = computed(() => ROLE_LABEL[this.auth.role() ?? 'PATIENT']);

  // ----- Coordonnées -----
  protected readonly nom = signal(this.auth.user()?.nom ?? '');
  protected readonly email = signal(this.auth.user()?.email ?? '');
  protected readonly telephone = signal(this.auth.user()?.telephone ?? '');
  protected readonly savingInfo = signal(false);
  protected readonly infoError = signal<string | null>(null);

  protected async saveInfo(): Promise<void> {
    this.infoError.set(null);
    if (!this.isMedecin() && this.nom().trim().length < 2) {
      this.infoError.set('Le nom doit contenir au moins 2 caractères.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(this.email().trim())) {
      this.infoError.set('Adresse e-mail invalide.');
      return;
    }
    this.savingInfo.set(true);
    try {
      await this.auth.updateProfile({
        ...(this.isMedecin() ? {} : { nom: this.nom().trim() }),
        email: this.email().trim(),
        ...(this.telephone().trim() ? { telephone: this.telephone().trim() } : {}),
      });
      this.toast.success('Vos informations sont enregistrées.');
    } catch (err) {
      this.infoError.set(apiErrorMessage(err));
    } finally {
      this.savingInfo.set(false);
    }
  }

  // ----- Mot de passe -----
  protected readonly actuel = signal('');
  protected readonly nouveau = signal('');
  protected readonly confirmation = signal('');
  protected readonly savingPwd = signal(false);
  protected readonly pwdError = signal<string | null>(null);

  protected async savePassword(): Promise<void> {
    this.pwdError.set(null);
    if (this.nouveau().length < 8) {
      this.pwdError.set('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (this.nouveau() !== this.confirmation()) {
      this.pwdError.set('Les deux nouveaux mots de passe ne sont pas identiques.');
      return;
    }
    this.savingPwd.set(true);
    try {
      await this.auth.changePassword(this.actuel(), this.nouveau());
      this.actuel.set('');
      this.nouveau.set('');
      this.confirmation.set('');
      this.toast.success('Mot de passe changé. Utilisez-le à votre prochaine connexion.');
    } catch (err) {
      this.pwdError.set(apiErrorMessage(err));
    } finally {
      this.savingPwd.set(false);
    }
  }
}
