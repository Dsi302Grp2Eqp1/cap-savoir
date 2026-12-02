import { AfterViewInit, Component, ElementRef, inject, viewChild } from '@angular/core';
import { AuthService } from '../../../core/auth/auth.service';
import { environment } from '../../../../environments/environment';

// US03 : espace réservé au rôle AGENT. Le travail de l'agent se fait dans le
// back-office EJS : la page l'y envoie directement avec sa session Angular,
// sans nouvelle connexion (jeton envoyé en POST, jamais dans l'URL).
@Component({
  selector: 'app-espace-agent',
  templateUrl: './espace-agent.html',
  styleUrl: './espace-agent.css',
})
export class EspaceAgent implements AfterViewInit {
  private readonly auth = inject(AuthService);
  private readonly formulaire = viewChild.required<ElementRef<HTMLFormElement>>('formulaire');
  readonly utilisateur = this.auth.utilisateur;
  readonly jeton = this.auth.jeton();
  readonly backOffice = `${environment.apiUrl}/backoffice/connexion/jeton`;

  ngAfterViewInit(): void {
    this.formulaire().nativeElement.submit();
  }
}
