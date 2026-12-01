import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { ApiService } from '../../../../core/api.service';
import { FichiersService } from './fichiers.service';
import {
  erreurFichier,
  MIME_RESSOURCES,
  ACCEPT_RESSOURCES,
} from '../../ressources/ressource.config';
import { TypeRessource } from '../../ressources/models/ressource.model';

describe('Validation des fichiers avant téléversement', () => {
  const exemples: [TypeRessource, string][] = [
    ['IMAGE', 'photo.png'],
    ['PDF', 'cours.pdf'],
    ['VIDEO', 'cours.mp4'],
    ['TEXTE', 'cours.txt'],
    ['DOCUMENT', 'cours.docx'],
    ['PRESENTATION', 'cours.pptx'],
  ];

  it.each(exemples)('accepte le format %s et expose le MIME dans accept', (type, nom) => {
    const mime = MIME_RESSOURCES[type][0];
    expect(erreurFichier(new File(['contenu'], nom, { type: mime }), type)).toBeNull();
    expect(ACCEPT_RESSOURCES[type]).toContain(mime);
    expect(ACCEPT_RESSOURCES[type]).toContain(nom.slice(nom.lastIndexOf('.')));
  });

  it('refuse une extension ou un MIME incompatible, même avec un nom de PNG', () => {
    expect(
      erreurFichier(new File(['x'], 'fichier.pdf', { type: 'application/pdf' }), 'IMAGE'),
    ).toContain('Format incompatible');
    expect(
      erreurFichier(new File(['x'], 'faux.png', { type: 'application/pdf' }), 'IMAGE'),
    ).toContain('Format incompatible');
    expect(erreurFichier(new File(['x'], 'sans-extension'), 'IMAGE')).toContain(
      'Format incompatible',
    );
  });

  it('garde le repli sur extension si le navigateur ne connaît pas le MIME', () => {
    expect(erreurFichier(new File(['x'], 'PHOTO.PNG'), 'IMAGE')).toBeNull();
    expect(
      erreurFichier(new File(['x'], 'cours.pdf', { type: 'application/octet-stream' }), 'PDF'),
    ).toBeNull();
    expect(
      erreurFichier(new File(['x'], 'cours.rtf', { type: 'text/rtf' }), 'DOCUMENT'),
    ).toBeNull();
  });

  it('refuse les fichiers vides et ceux de plus de 50 Mo', () => {
    expect(erreurFichier(new File([], 'cours.txt'), 'TEXTE')).toContain('non vide');
    const gros = new File(['x'], 'cours.txt');
    Object.defineProperty(gros, 'size', { value: 50 * 1024 * 1024 + 1 });
    expect(erreurFichier(gros, 'TEXTE')).toContain('50 Mo');
  });

  it('ne fait aucun appel HTTP pour un fichier invalide, transmet un fichier accepté', async () => {
    const api = { post: vi.fn((_url: string, _body: FormData) => of({ nom: 'image.png' })) };
    TestBed.configureTestingModule({ providers: [{ provide: ApiService, useValue: api }] });
    const service = TestBed.inject(FichiersService);
    await expect(
      firstValueFrom(
        service.televerser(new File(['x'], 'faux.png', { type: 'application/pdf' }), 'IMAGE'),
      ),
    ).rejects.toThrow('Format incompatible');
    expect(api.post).not.toHaveBeenCalled();
    const image = new File(['x'], 'image.png', { type: 'image/png' });
    await firstValueFrom(service.televerser(image, 'IMAGE'));
    expect(api.post).toHaveBeenCalledWith('/api/fichiers?type=IMAGE', expect.any(FormData));
    expect(api.post.mock.calls[0][1].get('fichier')).toBe(image);
  });
});
