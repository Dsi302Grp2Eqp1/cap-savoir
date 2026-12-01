import { Injectable, inject } from '@angular/core';
import { ApiService } from '../../../core/api.service';
import { Formation } from '../formations/models/formation.model';

export type StatutFormation = Formation['statut'];
export type ResumeFormation = Omit<Formation, 'chapitres'>;
export interface CatalogueFormateur {
  formations: ResumeFormation[];
  total: number;
  page: number;
  limite: number;
}

@Injectable({ providedIn: 'root' })
export class CatalogueFormateurService {
  private readonly api = inject(ApiService);

  lister(statut: StatutFormation | '', page: number) {
    return this.api.get<CatalogueFormateur>(`/api/catalogue-formateur?statut=${statut}&page=${page}`);
  }
  archiver(id: string) {
    return this.api.post<Formation>(`/api/catalogue-formateur/${id}/archivage`, {});
  }
  restaurer(id: string) {
    return this.api.post<Formation>(`/api/catalogue-formateur/${id}/restauration`, {});
  }
}
