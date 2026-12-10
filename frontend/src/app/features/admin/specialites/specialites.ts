import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { Specialite } from '../../../core/models/models';
import { AdminService } from '../../../core/services/admin.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { ConfirmButton } from '../../../shared/components/confirm-button/confirm-button';
import { Icon, iconForSpecialite } from '../../../shared/components/icon/icon';

/** Admin – spécialités (ajout, renommage, suppression si aucun médecin). */
@Component({
  selector: 'ms-admin-specialites',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Icon, ConfirmButton],
  templateUrl: './specialites.html',
  styleUrls: ['../admin.scss', './specialites.scss'],
})
export class AdminSpecialites {
  private readonly admin = inject(AdminService);
  private readonly toast = inject(ToastService);

  protected readonly specialites = httpResource<Specialite[]>(() => `${environment.apiUrl}/specialites`, { defaultValue: [] });
  protected readonly icon = iconForSpecialite;

  protected readonly nouveau = signal('');
  protected readonly editingId = signal<number | null>(null);
  protected readonly editName = signal('');
  protected readonly busy = signal(false);

  protected async add(): Promise<void> {
    const nom = this.nouveau().trim();
    if (nom.length < 2) return;
    await this.run(async () => {
      await firstValueFrom(this.admin.creerSpecialite(nom));
      this.nouveau.set('');
      this.toast.success(`« ${nom} » ajoutée.`);
    });
  }

  protected startEdit(s: Specialite): void {
    this.editingId.set(s.id);
    this.editName.set(s.nom);
  }

  protected async saveEdit(s: Specialite): Promise<void> {
    const nom = this.editName().trim();
    if (nom.length < 2 || nom === s.nom) {
      this.editingId.set(null);
      return;
    }
    await this.run(async () => {
      await firstValueFrom(this.admin.modifierSpecialite(s.id, nom));
      this.editingId.set(null);
      this.toast.success('Spécialité renommée.');
    });
  }

  protected async remove(s: Specialite): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.admin.supprimerSpecialite(s.id));
      this.toast.success(`« ${s.nom} » supprimée.`);
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      this.specialites.reload();
    } catch (err) {
      this.toast.error(apiErrorMessage(err));
    } finally {
      this.busy.set(false);
    }
  }
}
