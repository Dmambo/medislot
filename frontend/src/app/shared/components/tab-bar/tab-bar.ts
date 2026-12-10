import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import type { Role } from '../../../core/models/models';
import { Icon, type IconName } from '../icon/icon';

interface Tab {
  label: string;
  link: string;
  icon: IconName;
  exact?: boolean;
}

const TABS: Record<Role | 'VISITEUR', Tab[]> = {
  VISITEUR: [
    { label: 'Accueil', link: '/', icon: 'home', exact: true },
    { label: 'Réserver', link: '/reserver', icon: 'plus' },
    { label: 'Connexion', link: '/connexion', icon: 'user' },
  ],
  PATIENT: [
    { label: 'Accueil', link: '/', icon: 'home', exact: true },
    { label: 'Réserver', link: '/reserver', icon: 'plus' },
    { label: 'Mes RDV', link: '/mes-rendez-vous', icon: 'calendar' },
    { label: 'Profil', link: '/mon-profil', icon: 'user' },
  ],
  MEDECIN: [
    { label: 'Aujourd’hui', link: '/medecin', icon: 'home', exact: true },
    { label: 'Agenda', link: '/medecin/agenda', icon: 'calendar' },
    { label: 'Horaires', link: '/medecin/horaires', icon: 'clock' },
    { label: 'Absences', link: '/medecin/absences', icon: 'off' },
  ],
  ADMIN: [
    { label: 'Accueil', link: '/admin', icon: 'home', exact: true },
    { label: 'Centres', link: '/admin/centres', icon: 'building' },
    { label: 'Médecins', link: '/admin/medecins', icon: 'cross' },
    { label: 'Patients', link: '/admin/patients', icon: 'users' },
    { label: 'RDV', link: '/admin/rendez-vous', icon: 'calendar' },
  ],
};

/** Barre d'onglets en bas de l'écran (mobile). */
@Component({
  selector: 'ms-tab-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, Icon],
  template: `
    <nav aria-label="Navigation principale" [style.grid-template-columns]="'repeat(' + tabs().length + ', minmax(0, 1fr))'">
      @for (tab of tabs(); track tab.link) {
        <a [routerLink]="tab.link" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: !!tab.exact }"
           ariaCurrentWhenActive="page">
          <ms-icon [name]="tab.icon" [size]="22" />
          {{ tab.label }}
        </a>
      }
    </nav>
  `,
  styles: `
    nav { position: fixed; left: 0; right: 0; bottom: 0; z-index: 30; display: grid; gap: 4px;
          padding: 8px 12px calc(12px + env(safe-area-inset-bottom));
          background: rgba(255, 255, 255, 0.88); backdrop-filter: blur(16px);
          border-top: 1px solid rgba(14, 18, 34, 0.08); }
    a { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;
        min-height: 52px; border-radius: 14px; color: var(--ms-ink-soft); text-decoration: none;
        font-size: 11px; font-weight: 700; }
    a.active { color: var(--ms-blue); background: var(--ms-blue-soft); }
  `,
})
export class TabBar {
  readonly role = input<Role | null>(null);
  protected readonly tabs = computed(() => TABS[this.role() ?? 'VISITEUR']);
}
