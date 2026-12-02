import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { messageErreur } from '../../auth/erreur-api';
import { CertificatListe, CertificatsService } from '../certificat/certificats.service';

/** Mes certificats : tous les certificats de l'apprenant, avec PDF (US31) et vérification (US32). */
@Component({
  selector: 'app-mes-certificats',
  imports: [RouterLink, DatePipe],
  templateUrl: './mes-certificats.html',
  styleUrl: './mes-certificats.css',
})
export class MesCertificats implements OnInit {
  private readonly service = inject(CertificatsService);

  readonly certificats = signal<CertificatListe[]>([]);
  readonly chargement = signal(true);
  readonly erreurChargement = signal('');
  readonly erreur = signal('');
  /** Identifiant du certificat dont le PDF est en cours de téléchargement ('' si aucun). */
  readonly enTelechargement = signal('');

  ngOnInit() {
    void this.charger();
  }

  async charger() {
    this.chargement.set(true);
    this.erreurChargement.set('');
    try {
      this.certificats.set(await firstValueFrom(this.service.lister()));
    } catch (err) {
      this.erreurChargement.set(messageErreur(err, 'Impossible de charger vos certificats.'));
    } finally {
      this.chargement.set(false);
    }
  }

  async telecharger(certificat: CertificatListe) {
    this.enTelechargement.set(certificat.identifiant);
    this.erreur.set('');
    try {
      const blob = await firstValueFrom(this.service.telecharger(certificat.identifiant));
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `certificat-${certificat.identifiant}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      this.erreur.set(messageErreur(err, 'Téléchargement impossible.'));
    } finally {
      this.enTelechargement.set('');
    }
  }
}
