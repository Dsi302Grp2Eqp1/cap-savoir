import { Component, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InscriptionService } from '../catalogue/inscription.service';

@Component({
  selector: 'app-mes-formations',
  imports: [RouterLink],
  templateUrl: './mes-formations.html',
  styleUrl: './mes-formations.css',
})
export class MesFormations implements OnInit {
  formations = signal<any[]>([]);
  chargement = signal(true);
  erreur = signal('');

  constructor(private inscriptionService: InscriptionService) {}

  ngOnInit() {
    this.inscriptionService.mesInscriptions().subscribe({
      next: (liste) => {
        this.formations.set(liste);
        this.chargement.set(false);
      },
      error: () => {
        this.erreur.set('Impossible de charger vos formations.');
        this.chargement.set(false);
      },
    });
  }
}