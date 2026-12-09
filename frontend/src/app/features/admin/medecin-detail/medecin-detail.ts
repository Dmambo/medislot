import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, type ElementRef, inject, input, numberAttribute, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { MedecinAdmin } from '../../../core/models/admin.models';
import { type Centre, MOTIF_ABSENCE_LABEL, type RendezVous, type Specialite } from '../../../core/models/models';
import { AdminService } from '../../../core/services/admin.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { capitalize, formatDay, formatInstant, formatTime } from '../../../core/utils/dates';
import { Avatar } from '../../../shared/components/avatar/avatar';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Icon } from '../../../shared/components/icon/icon';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { MedecinAbsences } from '../../medecin/absences/absences';
import { MedecinHoraires } from '../../medecin/horaires/horaires';

type Onglet = 'horaires' | 'absences' | 'rdv';

/** Admin – fiche d'un médecin : infos, compte, horaires, absences, prochains rendez-vous. */
@Component({
  selector: 'ms-admin-medecin-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, Icon, StatusBadge, EmptyState, MedecinHoraires, MedecinAbsences, Avatar],
  templateUrl: './medecin-detail.html',
  styleUrls: ['../admin.scss', './medecin-detail.scss'],
})
export class AdminMedecinDetail {
  private readonly admin = inject(AdminService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly api = environment.apiUrl;

  /** :id de l'URL */
  readonly id = input.required({ transform: numberAttribute });

  protected readonly base = computed(() => `${this.api}/admin/medecins/${this.id()}`);
  protected readonly medecin = httpResource<MedecinAdmin>(() => this.base());
  protected readonly rdvs = httpResource<RendezVous[]>(() => (this.onglet() === 'rdv' ? `${this.base()}/rendez-vous` : undefined), {
    defaultValue: [],
  });
  protected readonly centres = httpResource<Centre[]>(() => `${this.api}/centres`, { defaultValue: [] });
  protected readonly specialites = httpResource<Specialite[]>(() => `${this.api}/specialites`, { defaultValue: [] });

  protected readonly onglet = signal<Onglet>('horaires');
  protected readonly label = MOTIF_ABSENCE_LABEL;
  protected until = (d: string) => formatDay(d, { day: 'numeric', month: 'long' });
  protected when = (iso: string) => `${capitalize(formatInstant(iso, { weekday: 'short', day: 'numeric', month: 'short' }))} · ${formatTime(iso)}`;

  // ----- Photo (Neon Object Storage) -----
  protected readonly uploading = signal(false);

  protected async onPhoto(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      this.toast.error('Formats acceptés : JPEG, PNG ou WebP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      this.toast.error('Photo trop lourde (2 Mo maximum).');
      return;
    }
    this.uploading.set(true);
    try {
      this.medecin.set(await firstValueFrom(this.admin.envoyerPhoto(this.id(), file)));
      this.toast.success('Photo enregistrée.');
    } catch (err) {
      this.toast.error(apiErrorMessage(err));
    } finally {
      this.uploading.set(false);
    }
  }

  protected async removePhoto(): Promise<void> {
    try {
      this.medecin.set(await firstValueFrom(this.admin.supprimerPhoto(this.id())));
      this.toast.success('Photo retirée.');
    } catch (err) {
      this.toast.error(apiErrorMessage(err));
    }
  }

  // ----- Modifier / supprimer -----
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly mode = signal<'edit' | 'delete'>('edit');
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    nom: ['', [Validators.required, Validators.minLength(4)]],
    specialiteId: [0, Validators.min(1)],
    centreId: [0, Validators.min(1)],
    email: ['', [Validators.required, Validators.email]],
    telephone: [''],
  });

  protected openEdit(): void {
    const m = this.medecin.value();
    if (!m) return;
    this.form.setValue({
      nom: m.nom,
      specialiteId: m.specialite.id,
      centreId: m.centre.id,
      email: m.compte?.email ?? '',
      telephone: m.compte?.telephone ?? '',
    });
    this.mode.set('edit');
    this.error.set(null);
    this.dialog().nativeElement.showModal();
  }

  protected openDelete(): void {
    this.mode.set('delete');
    this.error.set(null);
    this.dialog().nativeElement.showModal();
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }

  protected async save(): Promise<void> {
    this.saving.set(true);
    this.error.set(null);
    try {
      if (this.mode() === 'delete') {
        await firstValueFrom(this.admin.supprimerMedecin(this.id()));
        this.toast.success('Médecin supprimé.');
        this.close();
        await this.router.navigateByUrl('/admin/medecins');
        return;
      }
      if (this.form.invalid) {
        this.form.markAllAsTouched();
        return;
      }
      const { telephone, ...rest } = this.form.getRawValue();
      const updated = await firstValueFrom(this.admin.modifierMedecin(this.id(), { ...rest, ...(telephone ? { telephone } : {}) }));
      this.medecin.set(updated);
      this.toast.success('Fiche mise à jour.');
      this.close();
    } catch (err) {
      this.error.set(apiErrorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }
}
