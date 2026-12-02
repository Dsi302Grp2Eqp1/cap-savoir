// Modèles TypeScript pour le module Quiz — US22, US23, US24
export interface Proposition {
  _id: string;
  texte: string;
  estCorrecte?: boolean; // absent lors du passage (masqué côté API)
}

export interface Question {
  _id: string;
  enonce: string;
  points: number;
  explication?: string;
  propositions: Proposition[];
}

export interface Quiz {
  _id: string;
  titre: string;
  scoreMinimum: number;
  formationId: string;
  chapitreId: string;
  questions: Question[];
}

// Réponse apprenant lors du passage (US23)
export interface ReponseApprenant {
  questionId: string;
  propositionId: string;
}

// Résultat d'une tentative (US24)
export interface Tentative {
  _id: string;
  numeroTentative: number;
  score: number;
  valide: boolean;
  dateDebut: string;
  dateFin: string;
}

// Correction d'une question (US25)
export interface QuestionCorrigee {
  questionId: string;
  enonce: string;
  explication: string | null;
  points: number;
  pointsObtenus: number;
  estCorrecte: boolean;
  propositionChoisieId: string | null;
  propositions: Proposition[];
}

export interface Correction {
  tentative: Tentative;
  quiz: { _id: string; titre: string; scoreMinimum: number };
  correction: QuestionCorrigee[];
}

// Liste des scores (US26)
export interface ScoreTentative {
  _id: string;
  numeroTentative: number;
  score: number;
  valide: boolean;
  dateDebut: string;
  dateFin: string;
}

export interface ScoresQuiz {
  quiz: { _id: string; titre: string; scoreMinimum: number };
  tentatives: ScoreTentative[];
}

// Tableau de bord apprenant (US28)
export interface StatQuiz {
  quizId: string;
  quizTitre: string;
  chapitreId: string;
  scoreMinimum: number;
  meilleureScore: number | null;
  valide: boolean;
  nombreTentatives: number;
  derniereDatePassage: string | null;
}

export interface FormationDashboard {
  formationId: string;
  formationTitre: string;
  progression: {
    chapitresTermines: number;
    totalChapitres: number;
    pourcentageChapitres: number;
    quizValides: number;
    totalQuiz: number;
    pourcentageQuiz: number;
  };
  quiz: StatQuiz[];
}

// Formulaire de création quiz (US22)
export interface PropositionFormulaire {
  texte: string;
  estCorrecte: boolean;
}

export interface QuestionFormulaire {
  enonce: string;
  points: number;
  explication: string;
  propositions: PropositionFormulaire[];
}

export interface QuizFormulaire {
  titre: string;
  scoreMinimum: number;
  questions: QuestionFormulaire[];
}
