import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { Icon } from '../../shared/components/icon/icon';
import { TabBar } from '../../shared/components/tab-bar/tab-bar';

/**
 * Mise en page côté patient / visiteur.
 *  - mobile : logo + avatar en haut, onglets en bas (masqués pendant la réservation)
 *  - ordinateur : barre de navigation en haut
 */
@Component({
  selector: 'ms-patient-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, TabBar],
  templateUrl: './patient-layout.html',
  styleUrl: './patient-layout.scss',
})
export class PatientLayout {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** Pendant la réservation, le bouton "Continuer" remplace les onglets. */
  protected readonly inBooking = computed(() => this.url().startsWith('/reserver'));
}
