import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { StatusBadge } from './status-badge/status-badge';
import { StepHeader } from './step-header/step-header';

describe('Composants partagés', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it('StatusBadge affiche le statut en français', async () => {
    const fixture = TestBed.createComponent(StatusBadge);
    fixture.componentRef.setInput('statut', 'ABSENT_PATIENT');
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent.trim()).toBe('Patient absent');
  });

  it('StepHeader remplit la barre de progression jusqu’à l’étape en cours', async () => {
    const fixture = TestBed.createComponent(StepHeader);
    fixture.componentRef.setInput('step', 3);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Étape 3 sur 5');
    expect(el.querySelectorAll('.bars span.done').length).toBe(3);
    expect(el.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')).toBe('3');
  });
});
