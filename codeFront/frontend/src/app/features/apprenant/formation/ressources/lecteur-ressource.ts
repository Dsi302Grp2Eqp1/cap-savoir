import { Component, Input, OnChanges, OnDestroy, inject, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { messageErreur } from '../../../auth/erreur-api';
import { RessourcesApprenantService, RessourceLecture } from './ressources.service';
import { creerApercu, PageDocument } from './apercu-office';

@Component({
  selector: 'app-lecteur-ressource',
  templateUrl: './lecteur-ressource.html',
  styleUrl: './lecteur-ressource.css',
})
export class LecteurRessource implements OnChanges, OnDestroy {
  @Input({ required: true }) formationId!: string;
  @Input({ required: true }) chapitreId!: string;
  @Input({ required: true }) ressource!: RessourceLecture;
  private readonly service = inject(RessourcesApprenantService);
  private readonly securite = inject(DomSanitizer);
  private requete = 0;
  readonly charge = signal(false);
  readonly erreur = signal('');
  readonly avertissement = signal('');
  readonly url = signal('');
  readonly pdf = signal<SafeResourceUrl | null>(null);
  readonly texte = signal('');
  readonly pages = signal<PageDocument[]>([]);

  ngOnChanges() {
    void this.charger();
  }
  ngOnDestroy() {
    this.requete++;
    this.liberer();
  }
  private liberer() {
    if (this.url()) URL.revokeObjectURL(this.url());
    this.url.set('');
    this.pdf.set(null);
  }
  async charger() {
    const numero = ++this.requete;
    this.liberer();
    this.charge.set(true);
    this.erreur.set('');
    this.avertissement.set('');
    this.texte.set('');
    this.pages.set([]);
    try {
      const fichier = await firstValueFrom(
        this.service.fichier(this.formationId, this.chapitreId, this.ressource._id),
      );
      if (numero !== this.requete) return;
      this.url.set(URL.createObjectURL(fichier));
      if (this.ressource.type === 'PDF') {
        // Seule une URL blob créée ci-dessus est autorisée, jamais une URL serveur
        // ou un lien fourni par un utilisateur.
        this.pdf.set(this.securite.bypassSecurityTrustResourceUrl(this.url()));
      } else if (this.ressource.type === 'TEXTE') {
        const texte = await fichier.slice(0, 1024 * 1024).text();
        if (numero !== this.requete) return;
        this.texte.set(texte);
        if (fichier.size > 1024 * 1024)
          this.avertissement.set('Aperçu limité au premier Mo. Téléchargez le texte complet.');
      } else if (['DOCUMENT', 'PRESENTATION'].includes(this.ressource.type)) {
        try {
          const octets = new Uint8Array(await fichier.arrayBuffer());
          if (numero !== this.requete) return;
          this.pages.set(creerApercu(octets, this.ressource.nomFichier));
        } catch (err) {
          if (numero === this.requete)
            this.avertissement.set(
              err instanceof Error ? err.message : 'Aperçu indisponible. Téléchargez l’original.',
            );
        }
      }
    } catch (err) {
      if (numero === this.requete) this.erreur.set(messageErreur(err));
    } finally {
      if (numero === this.requete) this.charge.set(false);
    }
  }
}
