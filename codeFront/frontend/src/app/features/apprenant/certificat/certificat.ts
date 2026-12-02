import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { messageErreur } from '../../auth/erreur-api';
import { Certificat, CertificatsService } from './certificats.service';

/** US30 + US31 : obtenir et télécharger le certificat d'une formation. */
@Component({
  selector: 'app-certificat',
  imports: [RouterLink, DatePipe],
  templateUrl: './certificat.html',
  styleUrl: './certificat.css',
})
export class CertificatPage implements OnInit {
  private readonly service = inject(CertificatsService);
  private readonly route = inject(ActivatedRoute);

  readonly formationId = this.route.snapshot.paramMap.get('formationId') ?? '';
  readonly certificat = signal<Certificat | null>(null);
  readonly manques = signal<string[]>([]);
  readonly erreur = signal('');
  readonly charge = signal(true);
  readonly telechargement = signal(false);

  ngOnInit() {
    void this.charger();
  }

  async charger() {
    this.erreur.set('');
    this.manques.set([]);
    this.charge.set(true);
    try {
      this.certificat.set(await firstValueFrom(this.service.obtenir(this.formationId)));
    } catch (err) {
      if (err instanceof HttpErrorResponse && Array.isArray(err.error?.manques)) {
        this.manques.set(err.error.manques);
      }
      this.erreur.set(messageErreur(err));
    } finally {
      this.charge.set(false);
    }
  }

  async telecharger() {
    const c = this.certificat();
    if (!c) return;
    this.telechargement.set(true);
    this.erreur.set('');
    try {
      const blob = await firstValueFrom(this.service.telecharger(c.identifiant));
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `certificat-${c.identifiant}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      this.erreur.set(messageErreur(err, 'Téléchargement impossible.'));
    } finally {
      this.telechargement.set(false);
    }
  }
}
