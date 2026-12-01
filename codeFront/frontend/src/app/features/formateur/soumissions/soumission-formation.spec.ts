import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { SoumissionFormation } from './soumission-formation';
import { SoumissionsService } from './soumissions.service';
import { Formation } from '../formations/models/formation.model';

const formation: Formation = {
  _id: 'formation-1', titre: 'Node.js', description: 'Cours', prix: 10, categories: ['Web'],
  image: { nom: 'image.png', format: 'image/png', taille: 10, url: '/image' },
  statut: 'BROUILLON', dateCreation: '',
  chapitres: [{ _id: 'chapitre-1', titre: 'Introduction', ordre: 1, ressources: [] }],
};

describe('US11 : soumettre une formation', () => {
  let service: { soumettre: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    service = { soumettre: vi.fn(() => of({ formation: { ...formation, statut: 'SOUMISE' }, demande: { _id: 'demande-1' } })) };
    TestBed.configureTestingModule({ imports: [SoumissionFormation], providers: [provideRouter([]), { provide: SoumissionsService, useValue: service }] });
  });

  it('envoie la formation choisie et notifie le parent du nouveau statut', async () => {
    const fixture = TestBed.createComponent(SoumissionFormation);
    fixture.componentRef.setInput('formation', formation);
    fixture.detectChanges();
    const soumise = vi.fn();
    fixture.componentInstance.soumise.subscribe(soumise);
    expect(fixture.nativeElement.querySelector('a').getAttribute('href')).toContain('/chapitres/chapitre-1/quiz');
    await fixture.componentInstance.soumettre();
    expect(service.soumettre).toHaveBeenCalledWith('formation-1');
    expect(soumise).toHaveBeenCalledWith(expect.objectContaining({ statut: 'SOUMISE' }));
  });

  it('affiche chaque manque et le conserve quand le parent réactive les actions', async () => {
    service.soumettre.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: {
      erreur: 'Formation incomplète.', manques: ['Quiz Introduction manquant.', 'Image manquante.'],
    } })));
    const fixture = TestBed.createComponent(SoumissionFormation);
    fixture.componentRef.setInput('formation', formation);
    fixture.detectChanges();
    await fixture.componentInstance.soumettre();
    fixture.componentRef.setInput('desactive', true);
    fixture.detectChanges();
    fixture.componentRef.setInput('desactive', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('Quiz Introduction manquant.');
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('Image manquante.');
  });

  it('ne propose pas une nouvelle soumission pendant la validation', async () => {
    const fixture = TestBed.createComponent(SoumissionFormation);
    fixture.componentRef.setInput('formation', { ...formation, statut: 'SOUMISE' });
    fixture.detectChanges();
    await fixture.componentInstance.soumettre();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
    expect(service.soumettre).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('modifications sont bloquées');
  });
});
