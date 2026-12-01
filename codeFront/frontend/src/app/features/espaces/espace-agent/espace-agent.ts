import { Component, inject } from '@angular/core';
import { AuthService } from '../../../core/auth/auth.service';
import { environment } from '../../../../environments/environment';

// US03 : espace réservé au rôle AGENT. Le travail de l'agent (demandes formateur,
// validation des formations) se fait dans le back-office EJS du serveur.
@Component({
  selector: 'app-espace-agent',
  templateUrl: './espace-agent.html',
  styleUrl: './espace-agent.css',
})
export class EspaceAgent {
  readonly utilisateur = inject(AuthService).utilisateur;
  readonly backOffice = `${environment.apiUrl}/backoffice/`;
}
