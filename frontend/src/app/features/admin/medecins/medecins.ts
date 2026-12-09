import { httpResource } from '@angular/common/http';
import { afterNextRender, ChangeDetectionStrategy, Component, type ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { MedecinAdmin } from '../../../core/models/admin.models';
import { type Centre, MOTIF_ABSENCE_LABEL, type Specialite } from '../../../core/models/models';
import { AdminService } from '../../../core/services/admin.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Icon } from '../../../shared/components/icon/icon';

/** Admin – liste des médecins et création (fiche + compte de connexion). */
@Component({
  selector: 'ms-admin-medecins',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FormsModule, RouterLink, Icon, EmptyState],
  templateUrl: './medecins.html',
  styleUrls: ['../admin.scss', './medecins.scss'],
})
export class AdminMedecins {
  private readonly admin = inject(AdminService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly api = environment.apiUrl;

  readonly nouveau = input<string>();

  protected readonly q = signal('');
  protected readonly centreId = signal<number | null>(null);
  protected readonly specialiteId = signal<number | null>(null);

  protected readonly centres = httpResource<Centre[]>(() => `${this.api}/centres`, { defaultValue: [] });
  protected readonly specialites = httpResource<Specialite[]>(() => `${this.api}/specialites`, { defaultValue: [] });
  protected readonly medecins = httpResource<MedecinAdmin[]>(
    () => {
      const params: Record<string, string | number> = {};
      if (this.q().trim()) params['q'] = this.q().trim();
      if (this.centreId()) params['centreId'] = this.centreId()!;
      if (this.specialiteId()) params['specialiteId'] = this.specialiteId()!;
      return { url: `${this.api}/admin/medecins`, params };
    },
    { defaultValue: [] },
  );

  protected readonly label = MOTIF_ABSENCE_LABEL;
  protected initials = (nom: string) => nom.replace(/^Dr\.?\s+/i, '').split(' ').slice(0, 2).map((p) => p[0]).join('');

  // ----- Création -----
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    nom: ['Dr ', [Validators.required, Validators.minLength(4)]],
    specialiteId: [0, Validators.min(1)],
    centreId: [0, Validators.min(1)],
    email: ['', [Validators.required, Validators.email]],
    telephone: [''],
    motDePasse: ['', [Validators.required, Validators.minLength(8)]],
    horairesParDefaut: [true],
  });

  constructor() {
    afterNextRender(() => {
      if (this.nouveau()) this.openCreate();
    });
  }

  protected openCreate(): void {
    this.form.reset();
    this.error.set(null);
    this.dialog().nativeElement.showModal();
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.touched && c.invalid;
  }

  protected async create(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      const { telephone, ...rest } = this.form.getRawValue();
      const m = await firstValueFrom(this.admin.creerMedecin({ ...rest, ...(telephone ? { telephone } : {}) }));
      this.toast.success(`${m.nom} ajouté. Il peut se connecter avec ${m.compte?.email}.`);
      this.close();
      await this.router.navigate(['/admin/medecins', m.id]);
    } catch (err) {
      this.error.set(apiErrorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }
}
