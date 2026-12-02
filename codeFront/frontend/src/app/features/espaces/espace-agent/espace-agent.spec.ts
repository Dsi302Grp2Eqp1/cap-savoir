import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../../environments/environment';
import { EspaceAgent } from './espace-agent';

describe('EspaceAgent (US03)', () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('ouvre le back-office avec la session Angular, sans nouvelle connexion', () => {
    const agent = { _id: '1', nom: 'A', prenom: 'Agent', email: 'a@x.tn', roles: ['AGENT'], dateCreation: '' };
    localStorage.setItem('capsavoir.session', JSON.stringify({ jeton: 'jeton-agent', utilisateur: agent }));
    const envoi = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      imports: [EspaceAgent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    const fixture = TestBed.createComponent(EspaceAgent);
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    expect(form.getAttribute('method')).toBe('post');
    expect(form.getAttribute('action')).toBe(`${environment.apiUrl}/backoffice/connexion/jeton`);
    expect((form.querySelector('input[name="jeton"]') as HTMLInputElement).value).toBe('jeton-agent');
    expect(envoi).toHaveBeenCalledOnce();
  });
});
