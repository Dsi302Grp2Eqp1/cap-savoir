import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { QuizService } from '../services/quiz.service';
import { ScoresQuiz } from '../models/quiz.model';

/** US26 — Apprenant : consulter ses scores (toutes les tentatives d'un quiz). */
@Component({
  selector: 'app-quiz-scores',
  imports: [RouterLink, DatePipe],
  templateUrl: './quiz-scores.html',
  styleUrl: './quiz-scores.css',
})
export class QuizScores implements OnInit {
  private readonly quizService = inject(QuizService);
  private readonly route = inject(ActivatedRoute);

  quizId = '';
  data = signal<ScoresQuiz | null>(null);
  charge = signal(true);
  erreur = signal('');

  ngOnInit() {
    this.quizId = this.route.snapshot.params['quizId'];
    void this.charger();
  }

  private async charger() {
    try {
      const result = await firstValueFrom(this.quizService.listerScores(this.quizId));
      this.data.set(result);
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
}
