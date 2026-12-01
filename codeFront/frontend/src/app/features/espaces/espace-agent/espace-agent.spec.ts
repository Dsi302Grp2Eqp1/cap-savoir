import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../../environments/environment';
import { EspaceAgent } from './espace-agent';

describe('EspaceAgent (US03)', () => {
  it("renvoie l'agent vers le back-office", () => {
    TestBed.configureTestingModule({
      imports: [EspaceAgent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(EspaceAgent);
    fixture.detectChanges();
    const lien = fixture.nativeElement.querySelector('a') as HTMLAnchorElement;
    expect(lien.getAttribute('href')).toBe(`${environment.apiUrl}/backoffice/`);
  });
});
