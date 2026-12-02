import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { MOT_DE_PASSE_MIN, motDePasseValide } from '../../../core/auth/espaces';
import { messageErreur } from '../erreur-api';

const LIBELLES = { APPRENANT: 'Apprenant', FORMATEUR: 'Formateur', AGENT: 'Agent' };

// US04 : consulter et modifier son profil, changer son mot de passe.
@Component({
  selector: 'app-profil',
  imports: [FormsModule, DatePipe],
  templateUrl: './profil.html',
})
export class Profil {
  private readonly auth = inject(AuthService);
  readonly utilisateur = this.auth.utilisateur;
  readonly longueurMin = MOT_DE_PASSE_MIN;
  readonly roles = computed(() =>
    (this.utilisateur()?.roles ?? []).map((role) => LIBELLES[role]).join(' · '),
  );

  readonly charge = signal(false);
  readonly infos = signal({ erreur: '', succes: '' });
  readonly mdp = signal({ erreur: '', succes: '' });

  profil = {
    nom: this.utilisateur()?.nom ?? '',
    prenom: this.utilisateur()?.prenom ?? '',
    email: this.utilisateur()?.email ?? '',
  };
  motDePasseActuel = '';
  nouveauMotDePasse = '';
  confirmation = '';

  nouveauValide(): boolean {
    return motDePasseValide(this.nouveauMotDePasse);
  }

  async enregistrerProfil(): Promise<void> {
    if (this.charge()) return;
    this.charge.set(true);
    try {
      await firstValueFrom(this.auth.modifierProfil(this.profil));
      this.infos.set({ erreur: '', succes: 'Profil mis à jour.' });
    } catch (err) {
      this.infos.set({ erreur: messageErreur(err), succes: '' });
    } finally {
      this.charge.set(false);
    }
  }

  async changerMotDePasse(form: NgForm): Promise<void> {
    if (this.charge() || !this.nouveauValide() || this.confirmation !== this.nouveauMotDePasse) return;
    this.charge.set(true);
    try {
      await firstValueFrom(this.auth.changerMotDePasse(this.motDePasseActuel, this.nouveauMotDePasse));
      this.mdp.set({ erreur: '', succes: 'Mot de passe modifié. Vos autres sessions sont fermées.' });
      form.resetForm();
    } catch (err) {
      this.mdp.set({ erreur: messageErreur(err), succes: '' });
    } finally {
      this.charge.set(false);
    }
  }
}
