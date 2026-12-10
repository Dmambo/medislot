import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GuideService, type GuideKey } from '../../../core/services/guide.service';
import { Icon, type IconName } from '../icon/icon';

export interface GuideStep {
  icon: IconName;
  title: string;
  text: string;
  /** Lien facultatif : « Y aller » */
  link?: string;
  linkLabel?: string;
}

/**
 * Carte « Comment ça marche ? » affichée à la première visite.
 * Bouton « J'ai compris » pour la fermer ; le bouton « Aide » du menu la rouvre.
 */
@Component({
  selector: 'ms-guide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon],
  template: `
    @if (guide.isOpen(key())) {
      <section class="guide" [attr.aria-labelledby]="'guide-' + key()">
        <div class="guide__head">
          <span class="guide__badge"><ms-icon name="help" [size]="18" />Comment ça marche ?</span>
          <h2 [id]="'guide-' + key()">{{ title() }}</h2>
          @if (intro()) { <p>{{ intro() }}</p> }
        </div>
        <ol class="guide__steps">
          @for (s of steps(); track s.title; let i = $index) {
            <li>
              <span class="num">{{ i + 1 }}</span>
              <div>
                <strong><ms-icon [name]="s.icon" [size]="16" />{{ s.title }}</strong>
                <span>{{ s.text }}</span>
                @if (s.link) {
                  <a [routerLink]="s.link" class="go">{{ s.linkLabel ?? 'Y aller' }}<ms-icon name="arrow" [size]="14" /></a>
                }
              </div>
            </li>
          }
        </ol>
        <div class="guide__foot">
          <button type="button" class="btn btn--sm btn--dark" (click)="guide.close(key())"><ms-icon name="check" [size]="16" />J’ai compris</button>
          <span>Vous pourrez revoir ce guide avec le bouton « Aide ».</span>
        </div>
      </section>
    }
  `,
  styleUrl: './guide.scss',
})
export class Guide {
  protected readonly guide = inject(GuideService);
  readonly key = input.required<GuideKey>();
  readonly title = input.required<string>();
  readonly intro = input('');
  readonly steps = input.required<GuideStep[]>();
}
