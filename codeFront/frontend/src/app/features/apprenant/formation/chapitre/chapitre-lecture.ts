import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { firstValueFrom, Subscription } from 'rxjs';
import { messageErreur } from '../../../auth/erreur-api';
import {
  RessourcesApprenantService,
  ChapitreLectureContenu,
  RessourceLecture,
} from '../ressources/ressources.service';
import { LecteurRessource } from '../ressources/lecteur-ressource';

@Component({
  selector: 'app-chapitre-lecture',
  imports: [RouterLink, DatePipe, LecteurRessource],
  templateUrl: './chapitre-lecture.html',
  styleUrl: './chapitre-lecture.css',
})
export class ChapitreLecture implements OnInit, OnDestroy {
  private readonly service = inject(RessourcesApprenantService);
  private readonly route = inject(ActivatedRoute);
  private abonnement?: Subscription;
  private requete = 0;
  formationId = '';
  chapitreId = '';
  readonly chapitre = signal<ChapitreLectureContenu | null>(null);
  readonly selection = signal<RessourceLecture | null>(null);
  readonly charge = signal(false);
  readonly termineEnCours = signal(false);
  readonly erreur = signal('');

  ngOnInit() {
    this.abonnement = this.route.paramMap.subscribe((params) => {
      this.formationId = params.get('formationId') || '';
      this.chapitreId = params.get('chapitreId') || '';
      void this.charger();
    });
  }
  ngOnDestroy() {
    this.abonnement?.unsubscribe();
    this.requete++;
  }

  async charger() {
    const numero = ++this.requete;
    this.charge.set(true);
    this.erreur.set('');
    this.chapitre.set(null);
    this.selection.set(null);
    try {
      const chapitre = await firstValueFrom(
        this.service.consulter(this.formationId, this.chapitreId),
      );
      if (numero !== this.requete) return;
      this.chapitre.set(chapitre);
      this.selection.set(chapitre.ressources[0] || null);
    } catch (err) {
      if (numero === this.requete) this.erreur.set(messageErreur(err));
    } finally {
      if (numero === this.requete) this.charge.set(false);
    }
  }

  async terminer() {
    const chapitre = this.chapitre();
    if (!chapitre || chapitre.progression.dateTerminaison || this.termineEnCours()) return;
    const numero = this.requete;
    this.termineEnCours.set(true);
    this.erreur.set('');
    try {
      const progression = await firstValueFrom(
        this.service.terminer(this.formationId, this.chapitreId),
      );
      if (numero === this.requete) this.chapitre.set({ ...chapitre, progression });
    } catch (err) {
      if (numero === this.requete) this.erreur.set(messageErreur(err));
    } finally {
      this.termineEnCours.set(false);
    }
  }
}
