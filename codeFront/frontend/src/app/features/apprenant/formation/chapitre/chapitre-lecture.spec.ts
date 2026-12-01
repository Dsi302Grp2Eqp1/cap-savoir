import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, BehaviorSubject, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { ChapitreLecture } from './chapitre-lecture';
import {
  ChapitreLectureContenu,
  RessourcesApprenantService,
} from '../ressources/ressources.service';

const chapitre: ChapitreLectureContenu = {
  _id: 'c-1',
  titre: 'Introduction',
  formationTitre: 'Node.js',
  ordre: 1,
  ressources: [],
  progression: {
    chapitreId: 'c-1',
    dateDerniereConsultation: '2026-12-01T10:00:00Z',
    dateTerminaison: null,
  },
  precedent: null,
  suivant: { _id: 'c-2', titre: 'Suite' },
  quizId: 'quiz-1',
};

describe('US21 : consultation et terminaison d’un chapitre', () => {
  let service: { consulter: ReturnType<typeof vi.fn>; terminer: ReturnType<typeof vi.fn> };
  let parametres: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  beforeEach(() => {
    parametres = new BehaviorSubject(convertToParamMap({ formationId: 'f-1', chapitreId: 'c-1' }));
    service = {
      consulter: vi.fn(() => of(chapitre)),
      terminer: vi.fn(() =>
        of({ ...chapitre.progression, dateTerminaison: '2026-12-01T11:00:00Z' }),
      ),
    };
    TestBed.configureTestingModule({
      imports: [ChapitreLecture],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: parametres } },
        { provide: RessourcesApprenantService, useValue: service },
      ],
    });
  });
  it('enregistre la consultation à l’ouverture et charge un nouveau chapitre après navigation', async () => {
    const fixture = TestBed.createComponent(ChapitreLecture);
    await fixture.whenStable();
    expect(service.consulter).toHaveBeenCalledWith('f-1', 'c-1');
    expect(fixture.nativeElement.textContent).toContain('Dernière consultation');
    parametres.next(convertToParamMap({ formationId: 'f-1', chapitreId: 'c-2' }));
    await fixture.whenStable();
    expect(service.consulter).toHaveBeenLastCalledWith('f-1', 'c-2');
  });
  it('enregistre la terminaison et masque le bouton après réussite', async () => {
    const fixture = TestBed.createComponent(ChapitreLecture);
    await fixture.whenStable();
    await fixture.componentInstance.terminer();
    fixture.detectChanges();
    expect(service.terminer).toHaveBeenCalledWith('f-1', 'c-1');
    expect(fixture.nativeElement.textContent).toContain('Chapitre terminé le');
    expect(fixture.nativeElement.textContent).not.toContain('Marquer le chapitre comme terminé');
    await fixture.componentInstance.terminer();
    expect(service.terminer).toHaveBeenCalledTimes(1);
  });
  it('refuse l’affichage du chapitre lorsque l’accès est refusé', async () => {
    service.consulter.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 403, error: { erreur: 'Accès refusé.' } })),
    );
    const fixture = TestBed.createComponent(ChapitreLecture);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'Accès refusé',
    );
    expect(fixture.nativeElement.querySelector('app-lecteur-ressource')).toBeNull();
    expect(service.terminer).not.toHaveBeenCalled();
  });
});
