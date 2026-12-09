import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { Icon, type IconName } from '../../shared/components/icon/icon';
import { TabBar } from '../../shared/components/tab-bar/tab-bar';

interface NavItem {
  label: string;
  link: string;
  icon: IconName;
  exact?: boolean;
}

const MENUS: Record<'MEDECIN' | 'ADMIN', NavItem[]> = {
  MEDECIN: [
    { label: 'Aujourd’hui', link: '/medecin', icon: 'home', exact: true },
    { label: 'Agenda', link: '/medecin/agenda', icon: 'calendar' },
    { label: 'Mes horaires', link: '/medecin/horaires', icon: 'clock' },
    { label: 'Mes absences', link: '/medecin/absences', icon: 'off' },
  ],
  ADMIN: [
    { label: 'Vue d’ensemble', link: '/admin', icon: 'home', exact: true },
    { label: 'Centres', link: '/admin/centres', icon: 'building' },
    { label: 'Spécialités', link: '/admin/specialites', icon: 'cross' },
    { label: 'Médecins', link: '/admin/medecins', icon: 'users' },
    { label: 'Rendez-vous', link: '/admin/rendez-vous', icon: 'calendar' },
  ],
};

/** Mise en page des espaces médecin et admin : menu latéral (ordinateur) / onglets (mobile). */
@Component({
  selector: 'ms-pro-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, TabBar],
  templateUrl: './pro-layout.html',
  styleUrl: './pro-layout.scss',
})
export class ProLayout {
  protected readonly auth = inject(AuthService);
  protected readonly menu = computed(() => MENUS[this.auth.role() === 'ADMIN' ? 'ADMIN' : 'MEDECIN']);
  protected readonly roleLabel = computed(() => (this.auth.role() === 'ADMIN' ? 'Admin' : 'Médecin'));
  protected readonly sub = computed(() => {
    const u = this.auth.user();
    return u?.medecin ? `${u.medecin.specialite} · ${u.medecin.centre}` : (u?.email ?? '');
  });
}
