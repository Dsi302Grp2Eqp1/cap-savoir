import { Injectable, inject } from '@angular/core';
import { ApiService } from '../../../core/api.service';

@Injectable({ providedIn: 'root' })
export class InscriptionService {
  private api = inject(ApiService);

  inscrire(formationId: string) {
    return this.api.post<any>('/api/inscriptions', { formationId: formationId });
  }

  mesInscriptions() {
    return this.api.get<any[]>('/api/inscriptions/mes');
  }
}