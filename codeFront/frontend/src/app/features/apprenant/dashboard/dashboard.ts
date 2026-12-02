import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { QuizService } from '../quiz/services/quiz.service';
import { FormationDashboard } from '../quiz/models/quiz.model';

/** US28 — Apprenant : tableau de bord résultats + progression. */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  private readonly quizService = inject(QuizService);

  dashboard = signal<FormationDashboard[]>([]);
  charge = signal(true);
  erreur = signal('');

  ngOnInit() {
    void this.charger();
  }

  private async charger() {
    try {
      const data = await firstValueFrom(this.quizService.obtenirDashboard());
      this.dashboard.set(data);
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

  scoreLabel(score: number | null): string {
    return score !== null ? `${score}%` : '—';
  }
}
