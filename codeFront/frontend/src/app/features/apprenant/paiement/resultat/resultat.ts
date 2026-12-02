import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { messageErreur } from '../../../auth/erreur-api';
import { PaiementService, StatutPaiement } from '../paiement.service';

// US18 : page où la passerelle ramène l'apprenant après le paiement (?ref=<paiementId>).
@Component({
  selector: 'app-resultat-paiement',
  imports: [RouterLink],
  templateUrl: './resultat.html',
  styleUrl: './resultat.css',
})
export class Resultat implements OnInit, OnDestroy {
  private readonly paiement = inject(PaiementService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private minuteur: ReturnType<typeof setTimeout> | undefined;

  readonly ref = this.route.snapshot.queryParamMap.get('ref') ?? '';
  readonly statut = signal<StatutPaiement | null>(null);
  // La formation payée vient du serveur ; la valeur mémorisée avant la redirection vers
  // la passerelle ne sert que de secours (erreur de lecture du statut, par exemple).
  readonly formationId = computed(
    () => this.statut()?.formationId ?? sessionStorage.getItem('paiement.formationId') ?? '',
  );
  readonly titre = computed(() => this.statut()?.titre ?? '');
  readonly erreur = signal('');
  readonly charge = signal(true);

  ngOnInit() {
    void this.verifier();
  }

  // Le serveur interroge la passerelle : l'état affiché ne vient jamais de l'URL.
  async verifier() {
    this.erreur.set('');
    this.charge.set(true);
    try {
      const statut = await firstValueFrom(this.paiement.lireStatut(this.ref));
      this.statut.set(statut);
      this.redirigerSiConfirme(statut);
    } catch (err) {
      this.erreur.set(messageErreur(err));
    } finally {
      this.charge.set(false);
    }
  }

  // Paiement confirmé : on laisse lire le message, puis l'apprenant arrive sur la formation payée.
  private redirigerSiConfirme(statut: StatutPaiement) {
    clearTimeout(this.minuteur);
    if (statut.paiement !== 'CONFIRME') return;
    this.minuteur = setTimeout(() => {
      sessionStorage.removeItem('paiement.formationId');
      void this.router.navigate(['/apprenant/formation', statut.formationId]);
    }, 2000);
  }

  ngOnDestroy() {
    clearTimeout(this.minuteur);
  }
}
