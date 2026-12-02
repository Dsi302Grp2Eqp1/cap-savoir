import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CatalogueService } from './catalogue.service';
import { InscriptionService } from './inscription.service';
import { AuthService } from '../../../core/auth/auth.service';
import { environment } from '../../../../environments/environment';

export const IMAGE_PAR_DEFAUT =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260"><rect width="100%" height="100%" fill="%23ede9fe"/></svg>';

@Component({
  selector: 'app-catalogue',
  imports: [FormsModule],
  templateUrl: './catalogue.component.html',
  styleUrls: ['./catalogue.component.css'],
})
export class CatalogueComponent implements OnInit {
  private service = inject(CatalogueService);
  private inscriptionService = inject(InscriptionService);
  private auth = inject(AuthService);
  private router = inject(Router);

  formations = signal<any[]>([]);
  categories = signal<string[]>([]);
  page = signal(1);
  totalPages = signal(1);
  erreur = signal('');
  message = signal('');

  titre = '';
  categorie = '';
  prixMin: number | null = null;
  prixMax: number | null = null;

  ngOnInit() {
    this.service.listerCategories().subscribe({
      next: (liste) => this.categories.set(liste),
    });
    this.charger();
  }

  charger() {
    const filtres = {
      titre: this.titre,
      categorie: this.categorie,
      prixMin: this.prixMin,
      prixMax: this.prixMax,
      page: this.page(),
      limit: 9,
    };

    this.service.rechercher(filtres).subscribe({
      next: (resultat) => {
        this.formations.set(resultat.formations);
        this.totalPages.set(resultat.totalPages || 1);
        this.erreur.set('');
      },
      error: () => {
        this.erreur.set('Impossible de charger les formations.');
      },
    });
  }

  rechercher() {
    this.page.set(1);
    this.charger();
  }

  reinitialiser() {
    this.titre = '';
    this.categorie = '';
    this.prixMin = null;
    this.prixMax = null;
    this.rechercher();
  }

  // L'image de couverture d'une formation publiée est servie par le catalogue.
  urlImage(formation: any) {
    if (formation.image?.url) {
      return `${environment.apiUrl}/api/catalogue/${formation._id}/image`;
    }
    return IMAGE_PAR_DEFAUT;
  }

  imageIndisponible(evenement: Event) {
    (evenement.target as HTMLImageElement).src = IMAGE_PAR_DEFAUT;
  }

  pagePrecedente() {
    if (this.page() > 1) {
      this.page.set(this.page() - 1);
      this.charger();
    }
  }

  pageSuivante() {
    if (this.page() < this.totalPages()) {
      this.page.set(this.page() + 1);
      this.charger();
    }
  }

  // Seul un apprenant (ou un visiteur, renvoyé vers la connexion) peut s'inscrire.
  peutSInscrire() {
    return !this.auth.connecte() || this.auth.aRole('APPRENANT');
  }

  sInscrire(formation: any) {
    this.message.set('');

    if (!this.auth.connecte()) {
      this.router.navigate(['/connexion'], { queryParams: { retour: '/catalogue' } });
      return;
    }

    const id = formation._id || formation.id;

    this.inscriptionService.inscrire(id).subscribe({
      next: (inscription) => {
        // Formation gratuite : l'accès est ouvert tout de suite, pas de paiement.
        if (inscription?.statut === 'ACTIVE') {
          this.router.navigate(['/apprenant/formation', id]);
        } else {
          this.router.navigate(['/apprenant/paiement', id]);
        }
      },
      error: (err) => {
        // Déjà inscrit : la suite (payer ou reprendre) est dans « Mes formations ».
        if (err.status === 409) {
          this.router.navigate(['/apprenant/mes-formations']);
          return;
        }
        const texte = err.error?.erreur || "Impossible de s'inscrire.";
        this.message.set(texte);
      },
    });
  }
}