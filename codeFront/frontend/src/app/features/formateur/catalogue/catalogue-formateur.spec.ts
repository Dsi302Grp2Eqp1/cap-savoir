import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { CatalogueFormateur } from './catalogue-formateur';
import { CatalogueFormateurService, ResumeFormation } from './catalogue-formateur.service';

const formation: ResumeFormation = {
  _id: 'formation-1', titre: 'Node.js', description: 'Cours', prix: 10, categories: ['Web'],
  image: { nom: 'image.png', format: 'image/png', taille: 10, url: '/image' },
  statut: 'PUBLIEE', dateCreation: '2026-12-01',
};
const resultat = { formations: [formation], total: 1, page: 1, limite: 20 };

describe('US15 : catalogue du formateur', () => {
  let service: { lister: ReturnType<typeof vi.fn>; archiver: ReturnType<typeof vi.fn>; restaurer: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    service = { lister: vi.fn(() => of(resultat)), archiver: vi.fn(() => of({ ...formation, statut: 'ARCHIVEE' })), restaurer: vi.fn(() => of(formation)) };
    TestBed.configureTestingModule({ imports: [CatalogueFormateur], providers: [provideRouter([]), { provide: CatalogueFormateurService, useValue: service }] });
  });

  it('affiche statut et lien de gestion, filtre et change de page', async () => {
    const fixture = TestBed.createComponent(CatalogueFormateur);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Publiée');
    expect(fixture.nativeElement.querySelector('tbody a').getAttribute('href')).toBe('/formateur/formations/formation-1');
    const component = fixture.componentInstance;
    component.statut = 'BROUILLON';
    await component.charger();
    expect(service.lister).toHaveBeenLastCalledWith('BROUILLON', 1);
    service.lister.mockReturnValue(of({ ...resultat, total: 41, page: 2 }));
    await component.charger(2);
    expect(component.page()).toBe(2);
    expect(component.pages()).toBe(3);
  });

  it('archive puis recharge les résultats ; restaure une archive', async () => {
    const fixture = TestBed.createComponent(CatalogueFormateur);
    await fixture.whenStable();
    await fixture.componentInstance.changerArchivage(formation);
    expect(service.archiver).toHaveBeenCalledWith('formation-1');
    expect(fixture.componentInstance.message()).toContain('archivée');
    await fixture.componentInstance.changerArchivage({ ...formation, statut: 'ARCHIVEE' });
    expect(service.restaurer).toHaveBeenCalledWith('formation-1');
    expect(fixture.componentInstance.message()).toContain('restaurée');
    expect(service.lister).toHaveBeenCalledTimes(3);
  });

  it('affiche le refus du serveur et conserve la formation', async () => {
    service.archiver.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { erreur: 'Validation en cours.' } })));
    const fixture = TestBed.createComponent(CatalogueFormateur);
    await fixture.whenStable();
    await fixture.componentInstance.changerArchivage(formation);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('Validation en cours.');
    expect(fixture.componentInstance.formations()).toEqual([formation]);
    expect(fixture.componentInstance.charge()).toBe(false);
  });

  it('gère la liste vide et masque l’archivage d’une formation soumise', async () => {
    service.lister.mockReturnValue(of({ ...resultat, formations: [], total: 0 }));
    const fixture = TestBed.createComponent(CatalogueFormateur);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Aucune formation');
    service.lister.mockReturnValue(of({ ...resultat, formations: [{ ...formation, statut: 'SOUMISE' }] }));
    await fixture.componentInstance.charger();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('tbody button')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Validation en cours');
  });
});
