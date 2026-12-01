import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { zipSync, strToU8 } from 'fflate';
import { LecteurRessource } from './lecteur-ressource';
import { RessourcesApprenantService, RessourceLecture } from './ressources.service';

const ressource: RessourceLecture = {
  _id: 'r-1',
  titre: 'Cours',
  type: 'IMAGE',
  ordre: 1,
  nomFichier: 'cours.png',
  format: 'image/png',
  taille: 10,
};
const blobTest = (texte = 'Un texte pédagogique') =>
  ({
    size: texte.length,
    slice() {
      return this;
    },
    text: async () => texte,
  }) as unknown as Blob;

describe('US21 : lecteurs dans la page', () => {
  let service: { fichier: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    vi.stubGlobal(
      'URL',
      class extends URL {
        static override createObjectURL = vi.fn(() => 'blob:ressource-locale');
        static override revokeObjectURL = vi.fn();
      },
    );
    service = { fichier: vi.fn(() => of(blobTest())) };
    TestBed.configureTestingModule({
      imports: [LecteurRessource],
      providers: [{ provide: RessourcesApprenantService, useValue: service }],
    });
  });
  afterEach(() => vi.unstubAllGlobals());
  async function creer(type: RessourceLecture['type']) {
    const fixture = TestBed.createComponent(LecteurRessource);
    fixture.componentRef.setInput('formationId', 'f-1');
    fixture.componentRef.setInput('chapitreId', 'c-1');
    fixture.componentRef.setInput('ressource', { ...ressource, type });
    fixture.detectChanges();
    await vi.waitFor(() => expect(fixture.componentInstance.charge()).toBe(false));
    fixture.detectChanges();
    return fixture;
  }

  it.each([
    ['VIDEO', 'video'],
    ['PDF', 'iframe'],
    ['IMAGE', 'img'],
    ['TEXTE', 'pre'],
  ] as const)('affiche %s dans un lecteur intégré', async (type, balise) => {
    const fixture = await creer(type);
    expect(fixture.nativeElement.querySelector(balise)).toBeTruthy();
    expect(service.fichier).toHaveBeenCalledWith('f-1', 'c-1', 'r-1');
    expect(fixture.nativeElement.querySelector('a').getAttribute('download')).toBe('cours.png');
    expect(fixture.nativeElement.querySelector('a').getAttribute('href')).toBe(
      'blob:ressource-locale',
    );
    if (type === 'TEXTE')
      expect(fixture.nativeElement.querySelector('pre').textContent).toContain('pédagogique');
    fixture.destroy();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:ressource-locale');
  });

  it('affiche le texte d’une présentation sans exécuter le contenu comme HTML', async () => {
    const octets = zipSync({
      'ppt/slides/slide1.xml': strToU8(
        '<a:p xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:r><a:t>&lt;script&gt;code&lt;/script&gt;</a:t></a:r></a:p>',
      ),
    });
    service.fichier.mockReturnValue(of({ arrayBuffer: async () => octets.buffer } as Blob));
    const fixture = await creer('PRESENTATION');
    expect(fixture.nativeElement.querySelector('article').textContent).toContain(
      '<script>code</script>',
    );
    expect(fixture.nativeElement.querySelector('script')).toBeNull();
  });

  it('affiche le refus du serveur et ne crée aucun lien de fichier', async () => {
    service.fichier.mockReturnValue(
      throwError(
        () => new HttpErrorResponse({ status: 403, error: { erreur: 'Paiement non confirmé.' } }),
      ),
    );
    const fixture = await creer('PDF');
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'Paiement non confirmé',
    );
    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('ignore la réponse tardive d’une ancienne ressource', async () => {
    const ancienne = new Subject<Blob>();
    service.fichier.mockReturnValueOnce(ancienne);
    const fixture = TestBed.createComponent(LecteurRessource);
    fixture.componentRef.setInput('formationId', 'f-1');
    fixture.componentRef.setInput('chapitreId', 'c-1');
    fixture.componentRef.setInput('ressource', ressource);
    fixture.detectChanges();
    fixture.componentRef.setInput('ressource', { ...ressource, _id: 'r-2', type: 'PDF' });
    fixture.detectChanges();
    await vi.waitFor(() => expect(fixture.componentInstance.charge()).toBe(false));
    ancienne.next(blobTest());
    ancienne.complete();
    await fixture.whenStable();
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.pdf()).toBeTruthy();
  });
});
