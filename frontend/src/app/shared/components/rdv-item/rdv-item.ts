import { ChangeDetectionStrategy, Component, computed, type ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import type { RendezVous } from '../../../core/models/models';
import { MedecinSpaceService } from '../../../core/services/medecin-space.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { formatTime } from '../../../core/utils/dates';
import { Icon } from '../icon/icon';
import { StatusBadge } from '../status-badge/status-badge';

const ANNULE_PAR: Record<string, string> = { PATIENT: 'le patient', MEDECIN: 'vous', ADMIN: 'l’administration' };

/**
 * Un rendez-vous vu par le médecin, avec ses actions :
 *  - avant l'heure : Annuler (raison obligatoire) ;
 *  - à partir de l'heure : Terminé / Patient absent.
 */
@Component({
  selector: 'ms-rdv-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, StatusBadge, FormsModule],
  templateUrl: './rdv-item.html',
  styleUrl: './rdv-item.scss',
  host: { '[class.is-next]': 'highlight()', '[class.is-cancelled]': "rdv().statut === 'ANNULE'" },
})
export class RdvItem {
  private readonly service = inject(MedecinSpaceService);
  private readonly toast = inject(ToastService);

  readonly rdv = input.required<RendezVous>();
  readonly highlight = input(false);
  readonly changed = output<RendezVous>();

  protected readonly busy = signal(false);
  protected readonly time = computed(() => formatTime(this.rdv().debut));
  protected readonly started = computed(() => new Date(this.rdv().debut).getTime() <= Date.now());
  protected readonly canClose = computed(() => this.rdv().statut === 'CONFIRME' && this.started());
  protected readonly canCancel = computed(() => this.rdv().statut === 'CONFIRME' && !this.started());
  protected readonly cancelNote = computed(() => {
    const r = this.rdv();
    return `Annulé par ${ANNULE_PAR[r.annulePar ?? ''] ?? ''}${r.motifAnnulation ? ` : ${r.motifAnnulation}` : ''}`;
  });

  // ----- Annulation -----
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly reason = signal('');
  protected readonly dialogError = signal<string | null>(null);

  protected openCancel(): void {
    this.reason.set('');
    this.dialogError.set(null);
    this.dialog().nativeElement.showModal();
  }

  protected closeCancel(): void {
    this.dialog().nativeElement.close();
  }

  protected async confirmCancel(): Promise<void> {
    if (this.reason().trim().length < 3) {
      this.dialogError.set('Indiquez la raison : le patient la verra.');
      return;
    }
    const ok = await this.run({ statut: 'ANNULE', motif: this.reason().trim() }, 'Rendez-vous annulé. Le patient est informé.');
    if (ok) this.closeCancel();
  }

  protected markDone(): void {
    void this.run({ statut: 'TERMINE' }, 'Consultation terminée.');
  }

  protected markNoShow(): void {
    void this.run({ statut: 'ABSENT_PATIENT' }, 'Patient marqué absent.');
  }

  private async run(change: Parameters<MedecinSpaceService['changerStatut']>[1], message: string): Promise<boolean> {
    this.busy.set(true);
    try {
      const updated = await firstValueFrom(this.service.changerStatut(this.rdv().id, change));
      this.changed.emit(updated);
      this.toast.success(message);
      return true;
    } catch (err) {
      const msg = apiErrorMessage(err);
      if (change.statut === 'ANNULE') this.dialogError.set(msg);
      else this.toast.error(msg);
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
