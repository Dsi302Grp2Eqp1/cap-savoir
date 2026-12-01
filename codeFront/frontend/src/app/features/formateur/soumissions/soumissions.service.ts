import { Injectable, inject } from '@angular/core';
import { ApiService } from '../../../core/api.service';
import { Formation } from '../formations/models/formation.model';

@Injectable({ providedIn: 'root' })
export class SoumissionsService {
  private readonly api = inject(ApiService);

  soumettre(id: string) {
    return this.api.post<{ formation: Formation; demande: { _id: string; statut: string } }>(
      `/api/formations/${id}/soumission`, {},
    );
  }
}
