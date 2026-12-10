import { ChangeDetectionStrategy, Component, type ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Creneau, RendezVous } from '../../../core/models/models';
import { AdminService } from '../../../core/services/admin.service';
import { RendezVousService } from '../../../core/services/rendez-vous.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { capitalize, formatDay, formatInstant, formatTime, localDate } from '../../../core/utils/dates';
import { Icon } from '../icon/icon';
import { SlotPicker } from '../slot-picker/slot-picker';

/**
 * Fenêtre « Déplacer le rendez-vous » : on choisit une nouvelle heure libre du même médecin.
 *   <ms-move-dialog #move mode="patient" (moved)="..." />   puis   move.open(rdv)
 */
@Component({
  selector: 'ms-move-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, SlotPicker],
  templateUrl: './move-dialog.html',
  styleUrl: './move-dialog.scss',
})
export class MoveDialog {
  private readonly rdvService = inject(RendezVousService);
  private readonly admin = inject(AdminService);
  private readonly toast = inject(ToastService);

  /** patient : son propre rendez-vous · admin : n'importe quel rendez-vous confirmé */
  readonly mode = input<'patient' | 'admin'>('patient');
  readonly moved = output<RendezVous>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly rdv = signal<RendezVous | null>(null);
  protected readonly creneau = signal<Creneau | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  open(r: RendezVous): void {
    this.rdv.set(r);
    this.creneau.set(null);
    this.error.set(null);
    this.dialog().nativeElement.showModal();
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }

  protected async confirm(): Promise<void> {
    const r = this.rdv();
    const c = this.creneau();
    if (!r || !c) return;
    this.saving.set(true);
    this.error.set(null);
    try {
      const updated = await firstValueFrom(
        this.mode() === 'admin' ? this.admin.deplacerRendezVous(r.id, c.debut) : this.rdvService.deplacer(r.id, c.debut),
      );
      this.moved.emit(updated);
      this.close();
      this.toast.success(`Rendez-vous déplacé au ${this.newLabel()}.`);
    } catch (err) {
      this.error.set(apiErrorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }

  protected currentLabel(r: RendezVous): string {
    return `${capitalize(formatInstant(r.debut, { weekday: 'long', day: 'numeric', month: 'long' }))} à ${formatTime(r.debut)}`;
  }

  protected newLabel(): string {
    const c = this.creneau();
    return c ? `${formatDay(c.date, { weekday: 'long', day: 'numeric', month: 'long' })} à ${c.heure}` : '';
  }

  protected localDateOf(iso: string): string {
    return localDate(new Date(iso));
  }
}
