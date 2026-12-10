import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { Page, PatientAdmin } from '../../../core/models/admin.models';
import type { Centre, Creneau, Medecin, Specialite } from '../../../core/models/models';
import { AdminService } from '../../../core/services/admin.service';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { capitalize, formatDay } from '../../../core/utils/dates';
import { Icon } from '../../../shared/components/icon/icon';
import { SlotPicker } from '../../../shared/components/slot-picker/slot-picker';

/**
 * Admin – réserver un rendez-vous pour un patient (par exemple au téléphone).
 * 1. le patient · 2. le médecin · 3. l'heure · 4. le motif, puis « Confirmer ».
 * Mêmes règles que la réservation en ligne (créneau libre, pas d'absence, pas dans le passé).
 */
@Component({
  selector: 'ms-admin-nouveau-rdv',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Icon, SlotPicker],
  templateUrl: './nouveau-rdv.html',
  styleUrls: ['../admin.scss', './nouveau-rdv.scss'],
})
export class AdminNouveauRdv {
  private readonly admin = inject(AdminService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly api = environment.apiUrl;

  /** ?patientId=12 : patient déjà choisi (depuis la page Patients) */
  readonly patientParam = input<string | undefined>(undefined, { alias: 'patientId' });

  // ----- 1. Patient -----
  protected readonly patientId = linkedSignal<number | null>(() => (this.patientParam() ? Number(this.patientParam()) : null));
  protected readonly q = signal('');
  protected readonly patients = httpResource<Page<PatientAdmin>>(() =>
    this.patientId() ? undefined : { url: `${this.api}/admin/patients`, params: { q: this.q().trim(), pageSize: 6 } },
  );
  protected readonly patient = httpResource<PatientAdmin>(() =>
    this.patientId() ? `${this.api}/admin/patients/${this.patientId()}` : undefined,
  );

  // ----- 2. Médecin -----
  protected readonly centreId = signal<number | null>(null);
  protected readonly specialiteId = signal<number | null>(null);
  protected readonly medecinId = signal<number | null>(null);
  protected readonly centres = httpResource<Centre[]>(() => `${this.api}/centres`, { defaultValue: [] });
  protected readonly specialites = httpResource<Specialite[]>(
    () => (this.centreId() ? `${this.api}/centres/${this.centreId()}/specialites` : undefined),
    { defaultValue: [] },
  );
  protected readonly medecins = httpResource<Medecin[]>(
    () =>
      this.centreId() && this.specialiteId()
        ? { url: `${this.api}/medecins`, params: { centreId: this.centreId()!, specialiteId: this.specialiteId()! } }
        : undefined,
    { defaultValue: [] },
  );
  protected readonly medecin = computed(() => this.medecins.value().find((m) => m.id === this.medecinId()) ?? null);

  // ----- 3. Heure et 4. motif -----
  protected readonly creneau = signal<Creneau | null>(null);
  protected readonly motif = signal('');
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly ready = computed(() => !!this.patientId() && !!this.medecin() && !!this.creneau());
  protected readonly creneauLabel = computed(() => {
    const c = this.creneau();
    return c ? `${capitalize(formatDay(c.date, { weekday: 'long', day: 'numeric', month: 'long' }))} à ${c.heure}` : '';
  });

  protected pickPatient(p: PatientAdmin): void {
    this.patientId.set(p.id);
  }

  protected changePatient(): void {
    this.patientId.set(null);
  }

  protected onCentre(id: number | null): void {
    this.centreId.set(id);
    this.specialiteId.set(null);
    this.medecinId.set(null);
    this.creneau.set(null);
  }

  protected onSpecialite(id: number | null): void {
    this.specialiteId.set(id);
    this.medecinId.set(null);
    this.creneau.set(null);
  }

  protected onMedecin(id: number | null): void {
    this.medecinId.set(id);
    this.creneau.set(null);
  }

  protected async confirm(): Promise<void> {
    const c = this.creneau();
    if (!this.ready() || !c) return;
    this.saving.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(
        this.admin.creerRendezVous({
          patientId: this.patientId()!,
          medecinId: this.medecinId()!,
          debut: c.debut,
          ...(this.motif().trim() ? { motif: this.motif().trim() } : {}),
        }),
      );
      this.toast.success(`Rendez-vous réservé pour ${this.patient.value()?.nom} : ${this.creneauLabel()}.`);
      await this.router.navigate(['/admin/rendez-vous'], { queryParams: { patientId: this.patientId() } });
    } catch (err) {
      this.error.set(apiErrorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }
}
