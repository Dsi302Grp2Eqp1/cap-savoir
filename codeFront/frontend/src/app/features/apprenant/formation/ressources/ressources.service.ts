import { Injectable, inject } from '@angular/core';
import { ApiService } from '../../../../core/api.service';

export interface ProgressionChapitre {
  chapitreId: string;
  dateDerniereConsultation: string;
  dateTerminaison: string | null;
}
export interface RessourceLecture {
  _id: string;
  titre: string;
  type: 'VIDEO' | 'PDF' | 'TEXTE' | 'IMAGE' | 'DOCUMENT' | 'PRESENTATION';
  ordre: number;
  nomFichier: string;
  format: string;
  taille: number;
}
export interface ChapitreLectureContenu {
  _id: string;
  titre: string;
  description?: string;
  ordre: number;
  formationTitre: string;
  ressources: RessourceLecture[];
  progression: ProgressionChapitre;
  precedent: { _id: string; titre: string } | null;
  suivant: { _id: string; titre: string } | null;
  quizId: string | null;
}

@Injectable({ providedIn: 'root' })
export class RessourcesApprenantService {
  private readonly api = inject(ApiService);
  private chapitre(formationId: string, chapitreId: string) {
    return `/api/contenu/${formationId}/chapitres/${chapitreId}`;
  }
  consulter(formationId: string, chapitreId: string) {
    return this.api.post<ChapitreLectureContenu>(
      `${this.chapitre(formationId, chapitreId)}/consultation`,
      {},
    );
  }
  terminer(formationId: string, chapitreId: string) {
    return this.api.post<ProgressionChapitre>(
      `${this.chapitre(formationId, chapitreId)}/terminaison`,
      {},
    );
  }
  fichier(formationId: string, chapitreId: string, ressourceId: string) {
    // HttpClient applique l'intercepteur de session. Aucun jeton dans une URL.
    return this.api.fichier(
      `${this.chapitre(formationId, chapitreId)}/ressources/${ressourceId}/fichier`,
    );
  }
}
