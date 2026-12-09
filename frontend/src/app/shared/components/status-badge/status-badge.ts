import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { StatutRdv } from '../../../core/models/models';

const LABELS: Record<StatutRdv, string> = {
  CONFIRME: 'Confirmé',
  ANNULE: 'Annulé',
  TERMINE: 'Terminé',
  ABSENT_PATIENT: 'Patient absent',
};

/** Pastille de statut d'un rendez-vous. */
@Component({
  selector: 'ms-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="badge" [class]="'badge badge--' + statut().toLowerCase()">{{ label() }}</span>`,
  styles: `
    .badge { display: inline-flex; align-items: center; padding: 4px 10px; border-radius: 999px;
             font-size: 12px; font-weight: 800; white-space: nowrap; }
    .badge--confirme { background: var(--ms-blue-soft); color: #1a36d1; }
    .badge--termine { background: var(--ms-success-soft); color: var(--ms-success-ink); }
    .badge--annule { background: var(--ms-danger-soft); color: var(--ms-danger-ink); }
    .badge--absent_patient { background: var(--ms-neutral-soft); color: var(--ms-ink-soft); }
  `,
})
export class StatusBadge {
  readonly statut = input.required<StatutRdv>();
  protected readonly label = computed(() => LABELS[this.statut()]);
}
