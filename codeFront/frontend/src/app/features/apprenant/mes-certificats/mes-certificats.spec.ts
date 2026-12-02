import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MesCertificats } from './mes-certificats';

const certificat = (identifiant: string, titre: string) => ({
  identifiant,
  formationId: 'f1',
  titre,
  dateDelivrance: '2026-12-02T10:00:00.000Z',
  lienVerification: `http://localhost:3000/verifier/${identifiant}`,
});

function ouvrir() {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(MesCertificats);
  fixture.detectChanges();
  const requete = http.expectOne((r) => r.url.endsWith('/api/certificats'));
  return { http, fixture, requete };
}

async function afficher(fixture: ReturnType<typeof ouvrir>['fixture']) {
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('Mes certificats', () => {
  it('affiche un bloc par certificat avec titre, identifiant, PDF et vérification', async () => {
    const { fixture, requete } = ouvrir();
    requete.flush([certificat('CS-AAAAAAAAAA', 'Node.js'), certificat('CS-BBBBBBBBBB', 'MongoDB')]);
    const page = await afficher(fixture);

    const cartes = page.querySelectorAll('article.carte');
    expect(cartes.length).toBe(2);
    expect(cartes[0].textContent).toContain('Node.js');
    expect(cartes[0].textContent).toContain('CS-AAAAAAAAAA');
    expect(cartes[0].textContent).toContain('Télécharger le PDF');
    expect(cartes[0].querySelector('a.lien')?.getAttribute('href')).toBe('/verifier/CS-AAAAAAAAAA');
  });

  it('sans certificat : message et lien vers mes formations', async () => {
    const { fixture, requete } = ouvrir();
    requete.flush([]);
    const page = await afficher(fixture);

    expect(page.querySelectorAll('article.carte').length).toBe(0);
    expect(page.textContent).toContain('Aucun certificat pour le moment');
    expect(page.querySelector('a.bouton')?.getAttribute('href')).toBe('/apprenant/mes-formations');
  });

  it('erreur de chargement : message d\'erreur et bouton Réessayer', async () => {
    const { fixture, requete } = ouvrir();
    requete.flush({ erreur: 'Connexion requise.' }, { status: 401, statusText: 'Unauthorized' });
    const page = await afficher(fixture);

    expect(page.querySelector('.erreur')?.textContent).toContain('Connexion requise.');
    expect(page.textContent).toContain('Réessayer');
  });
});
