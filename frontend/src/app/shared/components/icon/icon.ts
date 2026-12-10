import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Tracés des icônes (style trait, 24×24). */
const PATHS = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  plus: 'M12 5v14M5 12h14',
  calendar: 'M3 5h18v16H3zM3 9h18M8 3v4M16 3v4',
  user: 'M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8zM5 21a7 7 0 0 1 14 0',
  users: 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6a3 3 0 0 0 0 6zM22 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8',
  clock: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 7v5l3 2',
  off: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM5.6 5.6l12.8 12.8',
  building: 'M4 21V5l8-3 8 3v16M9 21v-5h6v5M9 9h1M14 9h1M9 13h1M14 13h1',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 8a2 2 0 1 0 0 4a2 2 0 0 0 0-4z',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2',
  search: 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14zM20 20l-4-4',
  back: 'M15 6l-6 6 6 6',
  next: 'M9 6l6 6-6 6',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12l5 5 9-10',
  warning: 'M12 3L2 20h20L12 3zM12 10v4M12 17h.01',
  info: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 11v5M12 8h.01',
  logout: 'M9 21H5V3h4M16 17l5-5-5-5M21 12H9',
  edit: 'M4 20h4L19 9l-4-4L4 16z',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  help: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17h.01',
  move: 'M4 12h16M14 6l6 6-6 6M8 3v4M16 3v4M3 5h7',
  heart: 'M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z',
  cross: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  child: 'M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8zM5 21a7 7 0 0 1 14 0',
  eye: 'M4 12c3-6 13-6 16 0c-3 6-13 6-16 0zM12 10a2 2 0 1 0 0 4a2 2 0 0 0 0-4z',
  venus: 'M12 3a5 5 0 1 0 0 10a5 5 0 0 0 0-10zM12 13v8M9 18h6',
} as const;

export type IconName = keyof typeof PATHS;

/** Icône SVG : <ms-icon name="calendar" [size]="20" /> */
@Component({
  selector: 'ms-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', style: 'display: inline-flex' },
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         [attr.stroke-width]="stroke()" stroke-linecap="round" stroke-linejoin="round">
      <path [attr.d]="path()" />
    </svg>
  `,
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly size = input(20);
  readonly stroke = input(2);
  protected readonly path = computed(() => PATHS[this.name()]);
}

/** Icône associée à une spécialité (par son nom). */
export function iconForSpecialite(nom: string): IconName {
  const n = nom.toLowerCase();
  if (n.includes('cardio')) return 'heart';
  if (n.includes('pédia') || n.includes('pedia')) return 'child';
  if (n.includes('gyné') || n.includes('gyne')) return 'venus';
  if (n.includes('dermato') || n.includes('ophtal')) return 'eye';
  return 'cross';
}
