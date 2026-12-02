import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { QuizService } from '../services/quiz.service';
import { Correction } from '../models/quiz.model';

/**
 * US24 — Résultat immédiat après soumission.
 * US25 — Corrections détaillées + explications.
 * US26 — Lien vers l'historique des scores.
 */
@Component({
  selector: 'app-quiz-resultat',
  imports: [RouterLink],
  templateUrl: './quiz-resultat.html',
  styleUrl: './quiz-resultat.css',
})
export class QuizResultat implements OnInit {
  private readonly quizService = inject(QuizService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  tentativeId = '';
  quizId = '';
  correction = signal<Correction | null>(null);
  charge = signal(true);
  erreur = signal('');
  afficherCorrections = signal(false);

  ngOnInit() {
    this.tentativeId = this.route.snapshot.params['tentativeId'];
    this.quizId = this.route.snapshot.params['quizId'];
    void this.charger();
  }

  private async charger() {
    try {
      const data = await firstValueFrom(this.quizService.obtenirCorrection(this.tentativeId));
      this.correction.set(data);
    } catch (err) {
      this.erreur.set(
        err instanceof HttpErrorResponse
          ? err.error?.erreur || 'Erreur de chargement.'
          : 'Erreur inattendue.',
      );
    } finally {
      this.charge.set(false);
    }
  }

  repasser() {
    void this.router.navigate(['/apprenant/quiz', this.quizId, 'passer']);
  }
}
