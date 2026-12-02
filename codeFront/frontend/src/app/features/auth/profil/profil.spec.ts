import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NgForm } from '@angular/forms';
import { environment } from '../../../../environments/environment';
import { Utilisateur } from '../../../core/auth/auth.model';
import { AuthService } from '../../../core/auth/auth.service';
import { Profil } from './profil';

const url = `${environment.apiUrl}/api/auth/moi`;
const sara: Utilisateur = {
  _id: '1',
  nom: 'Ben Ali',
  prenom: 'Sara',
  email: 'sara@exemple.tn',
  roles: ['APPRENANT', 'FORMATEUR'],
  dateCreation: '2026-11-18T00:00:00.000Z',
};

describe('Profil (US04)', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.setItem('capsavoir.session', JSON.stringify({ jeton: 'ancien', utilisateur: sara }));
    TestBed.configureTestingModule({
      imports: [Profil],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  function afficher() {
    const fixture = TestBed.createComponent(Profil);
    fixture.detectChanges();
    return fixture;
  }

  it('affiche le profil et enregistre les modifications dans la session', async () => {
    const fixture = afficher();
    const page = fixture.componentInstance;
    expect(fixture.nativeElement.textContent).toContain('Apprenant · Formateur');
    expect(page.profil.email).toBe('sara@exemple.tn');

    page.profil.nom = 'Ben Salah';
    const envoi = page.enregistrerProfil();
    const requete = http.expectOne(url);
    expect(requete.request.method).toBe('PATCH');
    expect(requete.request.body).toEqual({ nom: 'Ben Salah', prenom: 'Sara', email: 'sara@exemple.tn' });
    requete.flush({ ...sara, nom: 'Ben Salah' });
    await envoi;

    expect(page.infos().succes).toBe('Profil mis à jour.');
    expect(TestBed.inject(AuthService).utilisateur()?.nom).toBe('Ben Salah');
  });

  it('change le mot de passe et garde la nouvelle session', async () => {
    const page = afficher().componentInstance;
    page.motDePasseActuel = 'Ancien123';
    page.nouveauMotDePasse = 'Nouveau123';
    page.confirmation = 'Nouveau123';

    const envoi = page.changerMotDePasse({ resetForm: () => undefined } as NgForm);
    const requete = http.expectOne(`${url}/mot-de-passe`);
    expect(requete.request.method).toBe('PUT');
    expect(requete.request.body).toEqual({ motDePasseActuel: 'Ancien123', nouveauMotDePasse: 'Nouveau123' });
    requete.flush({ jeton: 'nouveau', utilisateur: sara });
    await envoi;

    expect(TestBed.inject(AuthService).jeton()).toBe('nouveau');
    expect(page.mdp().succes).toContain('Mot de passe modifié');
  });

  it("affiche l'erreur si le mot de passe actuel est incorrect", async () => {
    const page = afficher().componentInstance;
    page.motDePasseActuel = 'Mauvais123';
    page.nouveauMotDePasse = 'Nouveau123';
    page.confirmation = 'Nouveau123';

    const envoi = page.changerMotDePasse({ resetForm: () => undefined } as NgForm);
    http
      .expectOne(`${url}/mot-de-passe`)
      .flush({ erreur: 'Mot de passe actuel incorrect.' }, { status: 400, statusText: 'Bad Request' });
    await envoi;

    expect(page.mdp().erreur).toBe('Mot de passe actuel incorrect.');
    expect(TestBed.inject(AuthService).jeton()).toBe('ancien');
  });
});
