import { Injectable, inject } from '@angular/core';
import { ApiService } from '../../../core/api.service';

export interface Certificat {
  identifiant: string;
  formationId: string;
  dateDelivrance: string;
  lienVerification: string;
}

/** Un certificat de la liste « Mes certificats » : le certificat plus le titre de sa formation. */
export interface CertificatListe extends Certificat {
  titre: string;
}

export interface Verification {
  valide: boolean;
  identifiant?: string;
  apprenant?: string;
  formation?: string;
  dateDelivrance?: string;
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class CertificatsService {
  private readonly api = inject(ApiService);

  // Mes certificats : tous les certificats de l'apprenant connecté, du plus récent au plus ancien
  lister() {
    return this.api.get<CertificatListe[]>('/api/certificats');
  }

  // US30 : idempotent (201 si créé, 200 si déjà délivré, 409 + manques sinon)
  obtenir(formationId: string) {
    return this.api.post<Certificat>(
      `/api/certificats/formations/${encodeURIComponent(formationId)}`,
      {},
    );
  }

  // US31
  telecharger(identifiant: string) {
    return this.api.fichier(`/api/certificats/${encodeURIComponent(identifiant)}/pdf`);
  }

  // US32 (public)
  verifier(identifiant: string) {
    return this.api.get<Verification>(
      `/api/certificats/verification/${encodeURIComponent(identifiant)}`,
    );
  }
}
