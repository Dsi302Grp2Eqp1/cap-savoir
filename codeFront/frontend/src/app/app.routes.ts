import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { roleGuard, visiteurGuard } from './core/auth/auth.guards';
import { AuthService } from './core/auth/auth.service';

const versEspace = () => inject(AuthService).espaceParDefaut();

export const routes: Routes = [
  {
    path: 'apprenant/formation/:formationId/chapitre/:chapitreId',
    canActivate: [roleGuard('APPRENANT')],
    loadComponent: () => import('./features/apprenant/formation/chapitre/chapitre-lecture').then(m => m.ChapitreLecture),
  },
  // US30/US31 : certificat d'une formation.
  {
    path: 'apprenant/formation/:formationId/certificat',
    canActivate: [roleGuard('APPRENANT')],
    loadComponent: () =>
      import('./features/apprenant/certificat/certificat').then((m) => m.CertificatPage),
  },
  // Mes certificats : liste de tous les certificats de l'apprenant.
  {
    path: 'apprenant/certificats',
    canActivate: [roleGuard('APPRENANT')],
    loadComponent: () =>
      import('./features/apprenant/mes-certificats/mes-certificats').then((m) => m.MesCertificats),
  },
  // US32 : vérification publique (sans connexion).
  {
    path: 'verifier',
    loadComponent: () =>
      import('./features/public/verification/verification').then((m) => m.VerificationPage),
  },
  {
    path: 'verifier/:identifiant',
    loadComponent: () =>
      import('./features/public/verification/verification').then((m) => m.VerificationPage),
  },
  // US19 : contenu d'une formation payée (accès vérifié par le serveur).
  {
    path: 'apprenant/formation/:formationId',
    canActivate: [roleGuard('APPRENANT')],
    loadComponent: () =>
      import('./features/apprenant/formation/acces/acces').then((m) => m.Acces),
  },
  { path: '', pathMatch: 'full', redirectTo: versEspace },
  {
    path: 'connexion',
    canActivate: [visiteurGuard],
    loadComponent: () => import('./features/auth/connexion/connexion').then((m) => m.Connexion),
  },
  {
    path: 'inscription',
    canActivate: [visiteurGuard],
    loadComponent: () =>
      import('./features/auth/inscription/inscription').then((m) => m.Inscription),
  },
  {
    path: 'catalogue',
    loadComponent: () =>
      import('./features/apprenant/catalogue/catalogue.component').then(
        (m) => m.CatalogueComponent,
      ),
  },
  {
    path: 'apprenant/paiement/:formationId',
    canActivate: [roleGuard('APPRENANT')],
    loadComponent: () => import('./features/apprenant/paiement/payer/payer').then((m) => m.Payer),
  },
  {
    path: 'paiement/resultat',
    canActivate: [roleGuard('APPRENANT')],
    loadComponent: () =>
      import('./features/apprenant/paiement/resultat/resultat').then((m) => m.Resultat),
  },
  {
    path: 'apprenant/devenir-formateur',
    canActivate: [roleGuard('APPRENANT')],
    loadComponent: () =>
      import('./features/demande-formateur/devenir-formateur/devenir-formateur').then(
        (m) => m.DevenirFormateur,
      ),
  },
  {
    path: 'apprenant/mes-formations',
    canActivate: [roleGuard('APPRENANT')],
    loadComponent: () =>
      import('./features/apprenant/mes-formation/mes-formations').then((m) => m.MesFormations),
  },
  {
    path: 'profil',
    canActivate: [roleGuard('APPRENANT', 'FORMATEUR', 'AGENT')],
    loadComponent: () => import('./features/auth/profil/profil').then((m) => m.Profil),
  },
  {
    path: 'agent',
    canActivate: [roleGuard('AGENT')],
    loadComponent: () =>
      import('./features/espaces/espace-agent/espace-agent').then((m) => m.EspaceAgent),
  },
  // L'apprenant arrive sur le catalogue ; ses liens sont dans l'en-tête.
  { path: 'apprenant', pathMatch: 'full', redirectTo: 'catalogue' },
  {
    path: 'apprenant/dashboard',
    canActivate: [roleGuard('APPRENANT')],
    loadComponent: () =>
      import('./features/apprenant/dashboard/dashboard').then((m) => m.Dashboard),
  },
  {
    path: 'apprenant/quiz/:quizId/passer',
    canActivate: [roleGuard('APPRENANT')],
    loadComponent: () =>
      import('./features/apprenant/quiz/quiz-passage/quiz-passage').then((m) => m.QuizPassage),
  },
  {
    path: 'apprenant/quiz/:quizId/resultat/:tentativeId',
    canActivate: [roleGuard('APPRENANT')],
    loadComponent: () =>
      import('./features/apprenant/quiz/quiz-resultat/quiz-resultat').then((m) => m.QuizResultat),
  },
  {
    path: 'apprenant/quiz/:quizId/scores',
    canActivate: [roleGuard('APPRENANT')],
    loadComponent: () =>
      import('./features/apprenant/quiz/quiz-scores/quiz-scores').then((m) => m.QuizScores),
  },
  {
    path: 'formateur/catalogue',
    canActivate: [roleGuard('FORMATEUR')],
    loadComponent: () => import('./features/formateur/catalogue/catalogue-formateur').then(m => m.CatalogueFormateur),
  },
  {
    path: 'formateur/formations/:formationId',
    canActivate: [roleGuard('FORMATEUR')],
    loadComponent: () => import('./features/formateur/espace-formateur/espace-formateur').then(m => m.EspaceFormateur),
  },
  {
    path: 'formateur',
    canActivate: [roleGuard('FORMATEUR')],
    loadComponent: () =>
      import('./features/formateur/espace-formateur/espace-formateur').then(
        (m) => m.EspaceFormateur,
      ),
  },
  {
    path: 'formateur/formations/:formationId/chapitres/:chapitreId/quiz',
    canActivate: [roleGuard('FORMATEUR')],
    loadComponent: () =>
      import('./features/apprenant/quiz/quiz-editeur/quiz-editeur').then((m) => m.QuizEditeur),
  },
  { path: '**', redirectTo: versEspace },
];
