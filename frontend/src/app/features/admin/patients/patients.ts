import { httpResource } from '@angular/common/http';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, type ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { Page, PatientAdmin } from '../../../core/models/admin.models';
import { AdminService } from '../../../core/services/admin.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { capitalize, formatInstant, formatTime } from '../../../core/utils/dates';
import { ConfirmButton } from '../../../shared/components/confirm-button/confirm-button';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Icon } from '../../../shared/components/icon/icon';

const PAGE_SIZE = 12;

/** Admin – patients : rechercher, ajouter, modifier, supprimer (si aucun rendez-vous). */
@Component({
  selector: 'ms-admin-patients',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FormsModule, RouterLink, Icon, EmptyState, ConfirmButton],
  templateUrl: './patients.html',
  styleUrls: ['../admin.scss', '../medecins/medecins.scss', './patients.scss'],
})
export class AdminPatients {
  private readonly admin = inject(AdminService);
  private readonly toast = inject(ToastService);
  private readonly api = environment.apiUrl;

  /** ?nouveau=1 : ouvre directement le formulaire */
  readonly nouveau = input<string>();

  protected readonly q = signal('');
  protected readonly page = signal(1);
  protected readonly result = httpResource<Page<PatientAdmin>>(() => {
    const params: Record<string, string | number> = { page: this.page(), pageSize: PAGE_SIZE };
    if (this.q().trim()) params['q'] = this.q().trim();
    return { url: `${this.api}/admin/patients`, params };
  });
  protected readonly items = computed(() => this.result.value()?.items ?? []);
  protected readonly total = computed(() => this.result.value()?.total ?? 0);
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));

  protected search(value: string): void {
    this.q.set(value);
    this.page.set(1);
  }

  // ----- Formulaire (ajout / modification) -----
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly editing = signal<PatientAdmin | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    nom: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    telephone: [''],
    motDePasse: [''],
  });

  constructor() {
    afterNextRender(() => {
      if (this.nouveau()) this.openCreate();
    });
  }

  protected openCreate(): void {
    this.editing.set(null);
    this.form.reset();
    this.form.controls.motDePasse.setValidators([Validators.required, Validators.minLength(8)]);
    this.form.controls.motDePasse.updateValueAndValidity();
    this.error.set(null);
    this.dialog().nativeElement.showModal();
  }

  protected openEdit(p: PatientAdmin): void {
    this.editing.set(p);
    this.form.reset({ nom: p.nom, email: p.email, telephone: p.telephone ?? '', motDePasse: '' });
    this.form.controls.motDePasse.clearValidators();
    this.form.controls.motDePasse.updateValueAndValidity();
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

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { nom, email, telephone, motDePasse } = this.form.getRawValue();
    const data = { nom, email, ...(telephone.trim() ? { telephone } : {}) };
    const editing = this.editing();
    this.saving.set(true);
    this.error.set(null);
    try {
      if (editing) {
        await firstValueFrom(this.admin.modifierPatient(editing.id, data));
        this.toast.success('Patient modifié.');
      } else {
        const p = await firstValueFrom(this.admin.creerPatient({ ...data, motDePasse }));
        this.toast.success(`${p.nom} ajouté. Communiquez-lui son e-mail et son mot de passe provisoire.`);
      }
      this.result.reload();
      this.close();
    } catch (err) {
      this.error.set(apiErrorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }

  protected async remove(p: PatientAdmin): Promise<void> {
    try {
      await firstValueFrom(this.admin.supprimerPatient(p.id));
      this.toast.success(`${p.nom} supprimé.`);
      this.result.reload();
    } catch (err) {
      this.toast.error(apiErrorMessage(err));
    }
  }

  protected initials(nom: string): string {
    return nom
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((x) => x[0]?.toUpperCase())
      .join('');
  }

  protected next(iso: string): string {
    return `${capitalize(formatInstant(iso, { weekday: 'short', day: 'numeric', month: 'short' }))} à ${formatTime(iso)}`;
  }
}
