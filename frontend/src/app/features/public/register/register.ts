import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators, type AbstractControl, type ValidationErrors } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { Icon } from '../../../shared/components/icon/icon';

function samePasswords(group: AbstractControl): ValidationErrors | null {
  const { motDePasse, confirmation } = group.value as { motDePasse: string; confirmation: string };
  return motDePasse && confirmation && motDePasse !== confirmation ? { mismatch: true } : null;
}

@Component({
  selector: 'ms-register',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, Icon],
  templateUrl: './register.html',
  styleUrl: '../auth-pages.scss',
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly retour = input<string>();

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      nom: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      telephone: [''],
      motDePasse: ['', [Validators.required, Validators.minLength(8)]],
      confirmation: ['', Validators.required],
    },
    { validators: samePasswords },
  );

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.touched && c.invalid;
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    try {
      const { nom, email, telephone, motDePasse } = this.form.getRawValue();
      const user = await this.auth.register({ nom, email, motDePasse, ...(telephone ? { telephone } : {}) });
      this.toast.success(`Compte créé. Bienvenue, ${user.nom} !`);
      const retour = this.retour();
      await this.router.navigateByUrl(retour?.startsWith('/') && !retour.startsWith('//') ? retour : '/');
    } catch (err) {
      this.error.set(apiErrorMessage(err));
    } finally {
      this.loading.set(false);
    }
  }
}
