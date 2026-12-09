import { httpResource } from '@angular/common/http';
import { afterNextRender, ChangeDetectionStrategy, Component, type ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { Centre } from '../../../core/models/models';
import { AdminService } from '../../../core/services/admin.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Icon } from '../../../shared/components/icon/icon';

/** Admin – gestion des centres médicaux. */
@Component({
  selector: 'ms-admin-centres',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Icon, EmptyState],
  templateUrl: './centres.html',
  styleUrls: ['../admin.scss', './centres.scss'],
})
export class AdminCentres {
  private readonly admin = inject(AdminService);
  private readonly toast = inject(ToastService);

  /** ?nouveau=1 ouvre directement le formulaire (raccourci du tableau de bord). */
  readonly nouveau = input<string>();

  protected readonly centres = httpResource<Centre[]>(() => `${environment.apiUrl}/centres`, { defaultValue: [] });

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly mode = signal<'create' | 'edit' | 'delete'>('create');
  protected readonly current = signal<Centre | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    nom: ['', [Validators.required, Validators.minLength(2)]],
    adresse: ['', [Validators.required, Validators.minLength(2)]],
    contact: ['', [Validators.required, Validators.minLength(2)]],
  });

  constructor() {
    afterNextRender(() => {
      if (this.nouveau()) this.openCreate();
    });
  }

  protected openCreate(): void {
    this.mode.set('create');
    this.current.set(null);
    this.form.reset();
    this.open();
  }

  protected openEdit(c: Centre): void {
    this.mode.set('edit');
    this.current.set(c);
    this.form.setValue({ nom: c.nom, adresse: c.adresse, contact: c.contact });
    this.open();
  }

  protected openDelete(c: Centre): void {
    this.mode.set('delete');
    this.current.set(c);
    this.open();
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }

  protected async save(): Promise<void> {
    if (this.mode() !== 'delete' && this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      const c = this.current();
      if (this.mode() === 'create') {
        await firstValueFrom(this.admin.creerCentre(this.form.getRawValue()));
        this.toast.success('Centre ajouté.');
      } else if (this.mode() === 'edit' && c) {
        await firstValueFrom(this.admin.modifierCentre(c.id, this.form.getRawValue()));
        this.toast.success('Centre modifié.');
      } else if (c) {
        await firstValueFrom(this.admin.supprimerCentre(c.id));
        this.toast.success('Centre supprimé.');
      }
      this.centres.reload();
      this.close();
    } catch (err) {
      this.error.set(apiErrorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }

  protected invalid(name: 'nom' | 'adresse' | 'contact'): boolean {
    const c = this.form.controls[name];
    return c.touched && c.invalid;
  }

  private open(): void {
    this.error.set(null);
    this.dialog().nativeElement.showModal();
  }
}
