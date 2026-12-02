import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../../core/api.service';
import {
  Correction,
  FormationDashboard,
  Quiz,
  QuizFormulaire,
  ReponseApprenant,
  ScoresQuiz,
  Tentative,
} from '../models/quiz.model';

/** Service P4 : quiz, tentatives, corrections, scores, dashboard. */
@Injectable({ providedIn: 'root' })
export class QuizService {
  private readonly api = inject(ApiService);

  // ─── US22 : Formateur — Création / Consultation ─────────────────────────────

  /** Créer ou modifier le quiz d'un chapitre (formateur). */
  enregistrerQuiz(formationId: string, chapitreId: string, data: QuizFormulaire): Observable<Quiz> {
    return this.api.put<Quiz>(
      `/api/formations/${formationId}/chapitres/${chapitreId}/quiz`,
      data,
    );
  }

  /** Lire le quiz d'un chapitre (formateur). */
  obtenirQuizFormateur(formationId: string, chapitreId: string): Observable<Quiz> {
    return this.api.get<Quiz>(
      `/api/formations/${formationId}/chapitres/${chapitreId}/quiz`,
    );
  }

  // ─── US23 : Apprenant — Passer un quiz ──────────────────────────────────────

  /** Obtenir le quiz pour le passage (bonnes réponses masquées côté API). */
  obtenirQuizPassage(quizId: string): Observable<Quiz> {
    return this.api.get<Quiz>(`/api/quiz/${quizId}/passer`);
  }

  // ─── US24 : Apprenant — Soumettre une tentative et recevoir le score ────────

  /** Soumettre une tentative (correction automatique et enregistrement du score). */
  soumettreTentative(
    quizId: string,
    reponses: ReponseApprenant[],
  ): Observable<{ tentative: Tentative; quiz: { _id: string; titre: string; scoreMinimum: number } }> {
    return this.api.post(`/api/quiz/${quizId}/tentatives`, { reponses });
  }

  /** Obtenir le résultat d'une tentative (US24). */
  obtenirResultat(tentativeId: string): Observable<{ tentative: Tentative; quiz: { _id: string; titre: string; scoreMinimum: number } }> {
    return this.api.get(`/api/tentatives/${tentativeId}/resultat`);
  }

  // ─── US25 : Corrections ─────────────────────────────────────────────────────

  obtenirCorrection(tentativeId: string): Observable<Correction> {
    return this.api.get<Correction>(`/api/tentatives/${tentativeId}/correction`);
  }

  // ─── US26 : Scores ──────────────────────────────────────────────────────────

  listerScores(quizId: string): Observable<ScoresQuiz> {
    return this.api.get<ScoresQuiz>(`/api/quiz/${quizId}/scores`);
  }

  // ─── US28 : Tableau de bord ─────────────────────────────────────────────────

  obtenirDashboard(): Observable<FormationDashboard[]> {
    return this.api.get<FormationDashboard[]>('/api/apprenant/dashboard');
  }
}
