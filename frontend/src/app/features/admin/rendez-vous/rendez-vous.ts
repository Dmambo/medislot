import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, type ElementRef, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { MedecinAdmin, Page, PatientAdmin } from '../../../core/models/admin.models';
import type { Centre, RendezVous, StatutRdv } from '../../../core/models/models';
import { AdminService } from '../../../core/services/admin.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { capitalize, formatInstant, formatTime } from '../../../core/utils/dates';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Icon } from '../../../shared/components/icon/icon';
import { MoveDialog } from '../../../shared/components/move-dialog/move-dialog';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';

const PAGE_SIZE = 15;
const ANNULE_PAR: Record<string, string> = { PATIENT: 'le patient', MEDECIN: 'le médecin', ADMIN: 'l’administration' };

/** Admin – tous les rendez-vous : filtres, pagination, nouveau, déplacer, annuler. */
@Component({
  selector: 'ms-admin-rendez-vous',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Icon, StatusBadge, EmptyState, MoveDialog],
  templateUrl: './rendez-vous.html',
  styleUrls: ['../admin.scss', './rendez-vous.scss'],
})
export class AdminRendezVous {
  private readonly admin = inject(AdminService);
  private readonly toast = inject(ToastService);
  private readonly api = environment.apiUrl;

  /** ?statut=ANNULE (lien "Tout voir" du tableau de bord) */
  readonly statutParam = input<string | undefined>(undefined, { alias: 'statut' });

  protected readonly q = signal('');
  protected readonly centreId = signal<number | null>(null);
  protected readonly medecinId = signal<number | null>(null);
  /** ?patientId=12 (lien « Ses rendez-vous » de la page Patients) */
  readonly patientParam = input<string | undefined>(undefined, { alias: 'patientId' });
  protected readonly patientId = linkedSignal<number | null>(() => (this.patientParam() ? Number(this.patientParam()) : null));
  protected readonly patient = httpResource<PatientAdmin>(() =>
    this.patientId() ? `${this.api}/admin/patients/${this.patientId()}` : undefined,
  );
  protected readonly statut = linkedSignal<StatutRdv | ''>(() => (this.statutParam() as StatutRdv | undefined) ?? '');
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly page = signal(1);

  protected readonly centres = httpResource<Centre[]>(() => `${this.api}/centres`, { defaultValue: [] });
  protected readonly medecins = httpResource<MedecinAdmin[]>(
    () => {
      const params: Record<string, number> = {};
      if (this.centreId()) params['centreId'] = this.centreId()!;
      return { url: `${this.api}/admin/medecins`, params };
    },
    { defaultValue: [] },
  );

  protected readonly result = httpResource<Page<RendezVous>>(() => {
    const p: Record<string, string | number> = { page: this.page(), pageSize: PAGE_SIZE };
    if (this.q().trim()) p['q'] = this.q().trim();
    if (this.centreId()) p['centreId'] = this.centreId()!;
    if (this.medecinId()) p['medecinId'] = this.medecinId()!;
    if (this.patientId()) p['patientId'] = this.patientId()!;
    if (this.statut()) p['statut'] = this.statut();
    if (this.from()) p['from'] = this.from();
    if (this.to()) p['to'] = this.to();
    return { url: `${this.api}/admin/rendez-vous`, params: p };
  });

  protected readonly items = computed(() => this.result.value()?.items ?? []);
  protected readonly total = computed(() => this.result.value()?.total ?? 0);
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));
  protected readonly hasFilters = computed(
    () => !!(this.q() || this.patientId() || this.centreId() || this.medecinId() || this.statut() || this.from() || this.to()),
  );

  /** Tout changement de filtre revient à la page 1. */
  protected set<T>(sig: { set(v: T): void }, value: T): void {
    sig.set(value);
    this.page.set(1);
  }

  protected onCentre(id: number | null): void {
    this.centreId.set(id);
    this.medecinId.set(null);
    this.page.set(1);
  }

  protected reset(): void {
    this.q.set('');
    this.patientId.set(null);
    this.centreId.set(null);
    this.medecinId.set(null);
    this.statut.set('');
    this.from.set('');
    this.to.set('');
    this.page.set(1);
  }

  // ----- Annulation -----
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly toCancel = signal<RendezVous | null>(null);
  protected readonly reason = signal('');
  protected readonly cancelling = signal(false);
  protected readonly error = signal<string | null>(null);

  protected canCancel(r: RendezVous): boolean {
    return r.statut === 'CONFIRME' && new Date(r.debut).getTime() > Date.now();
  }

  protected askCancel(r: RendezVous): void {
    this.toCancel.set(r);
    this.reason.set('');
    this.error.set(null);
    this.dialog().nativeElement.showModal();
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }

  protected async confirmCancel(): Promise<void> {
    const r = this.toCancel();
    if (!r) return;
    if (this.reason().trim().length < 3) {
      this.error.set('Indiquez la raison : le patient la verra.');
      return;
    }
    this.cancelling.set(true);
    try {
      await firstValueFrom(this.admin.annulerRendezVous(r.id, this.reason().trim()));
      this.toast.success('Rendez-vous annulé.');
      this.result.reload();
      this.close();
    } catch (err) {
      this.error.set(apiErrorMessage(err));
    } finally {
      this.cancelling.set(false);
    }
  }

  protected day = (iso: string) => capitalize(formatInstant(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }));
  protected time = formatTime;
  protected cancelNote = (r: RendezVous) => `Annulé par ${ANNULE_PAR[r.annulePar ?? ''] ?? ''}${r.motifAnnulation ? ` : ${r.motifAnnulation}` : ''}`;
}
