import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import type { Centre, RendezVous, Specialite } from '../../../core/models/models';
import { AuthService } from '../../../core/services/auth.service';
import { BookingStateService } from '../../../core/services/booking-state.service';
import { GuideService } from '../../../core/services/guide.service';
import { capitalize, formatInstant, formatTime } from '../../../core/utils/dates';
import { Guide, type GuideStep } from '../../../shared/components/guide/guide';
import { Icon, iconForSpecialite } from '../../../shared/components/icon/icon';

/** Accueil : recherche rapide, prochain rendez-vous, spécialités. */
@Component({
  selector: 'ms-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Icon, Guide],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  protected readonly auth = inject(AuthService);
  protected readonly guide = inject(GuideService);
  private readonly booking = inject(BookingStateService);
  private readonly router = inject(Router);
  private readonly api = environment.apiUrl;

  protected readonly centres = httpResource<Centre[]>(() => `${this.api}/centres`, { defaultValue: [] });
  protected readonly specialites = httpResource<Specialite[]>(() => `${this.api}/specialites`, { defaultValue: [] });

  /** Recherche rapide : centre puis spécialité disponible dans ce centre. */
  protected readonly centreId = signal<number | null>(null);
  protected readonly specialiteId = signal<number | null>(null);
  protected readonly specialitesDuCentre = httpResource<Specialite[]>(
    () => (this.centreId() ? `${this.api}/centres/${this.centreId()}/specialites` : undefined),
    { defaultValue: [] },
  );

  /** Prochain rendez-vous confirmé du patient connecté. */
  private readonly mesRdv = httpResource<RendezVous[]>(
    () => (this.auth.role() === 'PATIENT' ? `${this.api}/rendez-vous/mes-rendez-vous` : undefined),
    { defaultValue: [] },
  );
  protected readonly prochainRdv = computed(() => {
    const now = Date.now();
    return (
      this.mesRdv
        .value()
        .filter((r) => r.statut === 'CONFIRME' && new Date(r.debut).getTime() > now)
        .sort((a, b) => a.debut.localeCompare(b.debut))[0] ?? null
    );
  });

  /** Guide de première visite : visiteur (sans compte) ou patient connecté. */
  protected readonly guideKey = computed<'PATIENT' | 'VISITEUR'>(() => (this.auth.role() === 'PATIENT' ? 'PATIENT' : 'VISITEUR'));
  protected readonly guideSteps = computed<GuideStep[]>(() => [
    { icon: 'pin', title: 'Choisissez un centre', text: 'Puis la spécialité et le médecin qui vous conviennent.', link: '/reserver', linkLabel: 'Commencer' },
    { icon: 'clock', title: 'Touchez une heure libre', text: 'Seules les heures vraiment disponibles sont affichées.' },
    this.auth.role() === 'PATIENT'
      ? { icon: 'check', title: 'Confirmez', text: 'Votre rendez-vous apparaît dans « Mes RDV ».', link: '/mes-rendez-vous', linkLabel: 'Mes rendez-vous' }
      : { icon: 'user', title: 'Connectez-vous pour confirmer', text: 'Un compte gratuit suffit. Vos choix sont gardés.', link: '/inscription', linkLabel: 'Créer un compte' },
    { icon: 'move', title: 'Un empêchement ?', text: 'Dans « Mes RDV », déplacez ou annulez votre rendez-vous en un clic.' },
  ]);

  protected readonly prenom = computed(() => this.auth.user()?.nom.split(' ')[0] ?? '');
  protected readonly tileClasses = ['tile--blue', 'tile--amber', 'tile--ink', 'tile--white', 'tile--white'];
  protected readonly icon = iconForSpecialite;
  protected readonly time = formatTime;
  protected readonly day = (iso: string) => capitalize(formatInstant(iso, { weekday: 'long', day: 'numeric', month: 'long' }));

  protected onCentreChange(id: number | null): void {
    this.centreId.set(id);
    this.specialiteId.set(null);
  }

  /** Remplit les étapes 1 et 2 de la réservation, puis ouvre le choix du médecin. */
  protected search(): void {
    const centre = this.centres.value().find((c) => c.id === this.centreId());
    const specialite = this.specialitesDuCentre.value().find((s) => s.id === this.specialiteId());
    if (!centre) {
      void this.router.navigateByUrl('/reserver');
      return;
    }
    this.booking.setCentre(centre);
    if (!specialite) {
      void this.router.navigateByUrl('/reserver/specialite');
      return;
    }
    this.booking.setSpecialite(specialite);
    void this.router.navigateByUrl('/reserver/medecin');
  }
}
