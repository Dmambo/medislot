import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, type ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { RendezVous } from '../../../core/models/models';
import { RendezVousService } from '../../../core/services/rendez-vous.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { capitalize, formatInstant, formatTime } from '../../../core/utils/dates';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Icon } from '../../../shared/components/icon/icon';
import { MoveDialog } from '../../../shared/components/move-dialog/move-dialog';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';

const ANNULE_PAR: Record<string, string> = { PATIENT: 'vous', MEDECIN: 'le médecin', ADMIN: 'le centre' };

/** Liste des rendez-vous du patient : à venir / passés, avec déplacement et annulation. */
@Component({
  selector: 'ms-mes-rendez-vous',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, FormsModule, Icon, StatusBadge, EmptyState, MoveDialog],
  templateUrl: './mes-rendez-vous.html',
  styleUrl: './mes-rendez-vous.scss',
})
export class MesRendezVous {
  private readonly rdvService = inject(RendezVousService);
  private readonly toast = inject(ToastService);

  protected readonly rdvs = httpResource<RendezVous[]>(() => `${environment.apiUrl}/rendez-vous/mes-rendez-vous`, {
    defaultValue: [],
  });
  protected readonly tab = signal<'avenir' | 'passes'>('avenir');

  /** À venir = pas encore passé (confirmés et annulés) ; triés du plus proche au plus lointain. */
  protected readonly aVenir = computed(() =>
    this.rdvs
      .value()
      .filter((r) => new Date(r.fin).getTime() > Date.now() && r.statut !== 'TERMINE' && r.statut !== 'ABSENT_PATIENT')
      .sort((a, b) => a.debut.localeCompare(b.debut)),
  );
  protected readonly passes = computed(() => {
    const avenir = new Set(this.aVenir().map((r) => r.id));
    return this.rdvs.value().filter((r) => !avenir.has(r.id));
  });
  protected readonly list = computed(() => (this.tab() === 'avenir' ? this.aVenir() : this.passes()));

  // ----- Annulation -----
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly toCancel = signal<RendezVous | null>(null);
  protected readonly cancelReason = signal('');
  protected readonly cancelling = signal(false);
  protected readonly cancelError = signal<string | null>(null);

  protected canCancel(r: RendezVous): boolean {
    return r.statut === 'CONFIRME' && new Date(r.debut).getTime() > Date.now();
  }

  protected askCancel(r: RendezVous): void {
    this.toCancel.set(r);
    this.cancelReason.set('');
    this.cancelError.set(null);
    this.dialog().nativeElement.showModal();
  }

  protected closeDialog(): void {
    this.dialog().nativeElement.close();
  }

  protected async confirmCancel(): Promise<void> {
    const r = this.toCancel();
    if (!r) return;
    this.cancelling.set(true);
    this.cancelError.set(null);
    try {
      const updated = await firstValueFrom(this.rdvService.annuler(r.id, this.cancelReason().trim() || undefined));
      this.rdvs.update((list) => list.map((x) => (x.id === updated.id ? updated : x)));
      this.closeDialog();
      this.toast.success('Rendez-vous annulé. Le créneau est libéré.');
    } catch (err) {
      this.cancelError.set(apiErrorMessage(err));
    } finally {
      this.cancelling.set(false);
    }
  }

  // ----- Déplacement -----
  protected onMoved(updated: RendezVous): void {
    this.rdvs.update((list) => list.map((x) => (x.id === updated.id ? updated : x)));
  }

  // ----- Affichage -----
  protected dow = (iso: string) => formatInstant(iso, { weekday: 'short' }).replace('.', '').toUpperCase();
  protected dayNum = (iso: string) => formatInstant(iso, { day: '2-digit' });
  protected month = (iso: string) => formatInstant(iso, { month: 'short' }).toUpperCase();
  protected hours = (r: RendezVous) => `${formatTime(r.debut)} – ${formatTime(r.fin)}`;
  protected longDay = (iso: string) => capitalize(formatInstant(iso, { weekday: 'long', day: 'numeric', month: 'long' }));
  protected cancelNote(r: RendezVous): string {
    const by = ANNULE_PAR[r.annulePar ?? ''] ?? '';
    return `Annulé par ${by}${r.motifAnnulation ? ` : ${r.motifAnnulation}` : ''}.`;
  }
}
