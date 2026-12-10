import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { GuideService } from '../../core/services/guide.service';
import { ConfirmButton } from './confirm-button/confirm-button';
import { Guide } from './guide/guide';

describe('Aide et actions claires', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  it('le guide s’affiche, se ferme avec « J’ai compris » et revient avec « Aide »', async () => {
    const fixture = TestBed.createComponent(Guide);
    fixture.componentRef.setInput('key', 'MEDECIN');
    fixture.componentRef.setInput('title', 'Votre espace');
    fixture.componentRef.setInput('steps', [{ icon: 'clock', title: 'Horaires', text: 'Votre semaine type.' }]);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Votre espace');

    (el.querySelector('.guide__foot button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelector('.guide')).toBeNull();
    expect(JSON.parse(localStorage.getItem('medislot.guide.fermes')!)).toEqual(['MEDECIN']);

    TestBed.inject(GuideService).open('MEDECIN');
    await fixture.whenStable();
    expect(el.querySelector('.guide')).not.toBeNull();
  });

  it('« Supprimer » demande une confirmation avant d’agir', async () => {
    const fixture = TestBed.createComponent(ConfirmButton);
    let confirmed = 0;
    fixture.componentInstance.confirmed.subscribe(() => confirmed++);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;

    (el.querySelector('button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(confirmed).toBe(0);
    expect(el.textContent).toContain('Vraiment supprimer ?');

    const [yes] = Array.from(el.querySelectorAll('button'));
    yes!.click();
    await fixture.whenStable();
    expect(confirmed).toBe(1);
    expect(el.textContent).toContain('Supprimer');
  });
});
