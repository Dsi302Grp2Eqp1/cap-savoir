import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { messageErreur } from '../../auth/erreur-api';
import { CatalogueFormateurService, ResumeFormation, StatutFormation } from './catalogue-formateur.service';

@Component({
  selector: 'app-catalogue-formateur',
  imports: [RouterLink, DatePipe, DecimalPipe, FormsModule],
  templateUrl: './catalogue-formateur.html',
  styleUrl: './catalogue-formateur.css',
})
export class CatalogueFormateur implements OnInit {
  private readonly service = inject(CatalogueFormateurService);
  private requete = 0;
  readonly formations = signal<ResumeFormation[]>([]);
  readonly charge = signal(false);
  readonly erreur = signal('');
  readonly message = signal('');
  readonly total = signal(0);
  readonly page = signal(1);
  readonly limite = signal(20);
  readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.limite())));
  statut: StatutFormation | '' = '';
  readonly statuts: Record<StatutFormation, string> = {
    BROUILLON: 'Brouillon', SOUMISE: 'Soumise', PUBLIEE: 'Publiée', ARCHIVEE: 'Archivée',
  };

  ngOnInit() { void this.charger(); }

  async charger(page = 1): Promise<void> {
    const numero = ++this.requete;
    this.charge.set(true);
    this.erreur.set('');
    try {
      const resultat = await firstValueFrom(this.service.lister(this.statut, page));
      if (numero !== this.requete) return;
      const dernierePage = Math.max(1, Math.ceil(resultat.total / resultat.limite));
      if (page > dernierePage) return await this.charger(dernierePage);
      this.formations.set(resultat.formations);
      this.total.set(resultat.total);
      this.page.set(resultat.page);
      this.limite.set(resultat.limite);
    } catch (err) {
      if (numero === this.requete) this.erreur.set(messageErreur(err));
    } finally {
      if (numero === this.requete) this.charge.set(false);
    }
  }

  async changerArchivage(formation: ResumeFormation) {
    if (this.charge()) return;
    this.charge.set(true);
    this.erreur.set('');
    this.message.set('');
    try {
      const archivee = formation.statut === 'ARCHIVEE';
      await firstValueFrom(archivee ? this.service.restaurer(formation._id) : this.service.archiver(formation._id));
      this.message.set(archivee ? 'Formation restaurée dans son statut précédent.' : 'Formation archivée. Vous pouvez la restaurer à tout moment.');
      await this.charger(this.page());
    } catch (err) {
      this.erreur.set(messageErreur(err));
    } finally {
      this.charge.set(false);
    }
  }
}
