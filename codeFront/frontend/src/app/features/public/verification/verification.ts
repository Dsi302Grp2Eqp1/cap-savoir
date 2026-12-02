import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { CertificatsService, Verification } from '../../apprenant/certificat/certificats.service';

/** US32 : vérification publique d'un certificat (sans connexion). */
@Component({
  selector: 'app-verification',
  imports: [DatePipe],
  templateUrl: './verification.html',
  styleUrl: './verification.css',
})
export class VerificationPage implements OnInit {
  private readonly service = inject(CertificatsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly identifiant = signal('');
  readonly resultat = signal<Verification | null>(null);
  readonly charge = signal(false);
  readonly erreur = signal('');

  ngOnInit() {
    this.route.paramMap.subscribe((p) => {
      const id = (p.get('identifiant') ?? '').trim().toUpperCase();
      this.identifiant.set(id);
      if (id) void this.verifier(id);
      else this.resultat.set(null);
    });
  }

  soumettre(valeur: string) {
    const id = valeur.trim().toUpperCase();
    if (!id) return;
    void this.router.navigate(['/verifier', id]);
  }

  private async verifier(id: string) {
    this.erreur.set('');
    this.resultat.set(null);
    this.charge.set(true);
    try {
      this.resultat.set(await firstValueFrom(this.service.verifier(id)));
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.status === 404) {
        this.resultat.set({ valide: false, message: 'Certificat invalide' });
      } else {
        this.erreur.set('Vérification impossible pour le moment. Réessayez.');
      }
    } finally {
      this.charge.set(false);
    }
  }
}
