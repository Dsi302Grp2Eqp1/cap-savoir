import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Cap Savoir');
  });

  it('shows login links to a visitor (US03)', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const texte = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texte).toContain('Se connecter');
    expect(texte).toContain('Créer un compte');
  });

  it("met les liens de l'apprenant dans l'en-tête", async () => {
    localStorage.setItem('capsavoir.session', JSON.stringify({
      jeton: 'jeton',
      utilisateur: { _id: '1', nom: 'Ben', prenom: 'Ali', email: 'a@b.tn', roles: ['APPRENANT'] },
    }));
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const liens = [...(fixture.nativeElement as HTMLElement).querySelectorAll('header a')]
      .map((a) => a.textContent?.trim());
    expect(liens).toEqual(expect.arrayContaining(
      ['Catalogue', 'Mes formations', 'Tableau de bord', 'Devenir formateur']));
    expect(liens).not.toContain('Formations créées');
  });
});
