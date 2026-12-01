import { Component, Input, Output, EventEmitter, inject, signal, OnChanges, SimpleChanges } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Formation } from '../formations/models/formation.model';
import { SoumissionsService } from './soumissions.service';
import { messageErreur } from '../../auth/erreur-api';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-soumission-formation',
  imports: [RouterLink],
  templateUrl: './soumission-formation.html',
})
export class SoumissionFormation implements OnChanges {
  @Input({ required: true }) formation!: Formation;
  @Input() desactive = false;
  @Output() soumise = new EventEmitter<Formation>();
  @Output() traitement = new EventEmitter<boolean>();
  private readonly service = inject(SoumissionsService);
  readonly charge = signal(false);
  readonly erreur = signal('');
  readonly manques = signal<string[]>([]);

  ngOnChanges(changes: SimpleChanges) {
    if (changes['formation']) {
      this.erreur.set('');
      this.manques.set([]);
    }
  }

  async soumettre() {
    if (this.charge() || this.desactive || this.formation.statut !== 'BROUILLON') return;
    this.charge.set(true);
    this.traitement.emit(true);
    this.erreur.set('');
    this.manques.set([]);
    try {
      const resultat = await firstValueFrom(this.service.soumettre(this.formation._id));
      this.soumise.emit(resultat.formation);
    } catch (err) {
      this.erreur.set(messageErreur(err));
      if (err instanceof HttpErrorResponse && Array.isArray(err.error?.manques)) {
        this.manques.set(err.error.manques);
      }
    } finally {
      this.charge.set(false);
      this.traitement.emit(false);
    }
  }
}
