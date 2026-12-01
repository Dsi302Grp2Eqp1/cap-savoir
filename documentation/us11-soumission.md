# US11 — Soumettre une formation à l'agent

Source : `capSavoir_Backlog_vf.docx`, US11. Cette fonctionnalité est regroupée avec US15 et US21 sur la branche `feature/us11-us15-us21`, à partir du `main` de l'équipe.

Dans l'espace formateur, ouvrir un brouillon puis cliquer sur **Soumettre à l'agent**. Le formulaire propose les liens vers l'éditeur de quiz déjà développé par l'équipe. Le backend vérifie le propriétaire, les informations de la formation, la présence d'au moins un chapitre et d'un quiz complet pour chaque chapitre. Les quiz sont recherchés dans `Quiz` par formation/chapitre : le champ `quizId` du chapitre peut être vide dans l'implémentation existante.

Une erreur 400 renvoie `erreur` et un tableau `manques`, affiché dans la page. Aucun changement de statut n'est effectué si la formation est incomplète. Une réussite crée une demande `VALIDATION / NOUVELLE_FORMATION / EN_ATTENTE`, avec sa date automatique, et passe la formation à `SOUMISE`.

API : `POST /api/formations/:formationId/soumission`, réservée au formateur propriétaire. La réservation du brouillon filtre sa version `__v` et son statut ; une soumission ou édition concurrente produit 409. L'échec de création de la demande tente un retour conditionnel au brouillon. Les écritures dans les deux collections ne constituent pas une transaction : un arrêt brutal entre elles reste récupérable par le circuit agent existant, qui sait créer une demande manquante pour une formation soumise.

Les routes de chapitres, ressources et quiz existantes bloquent déjà les changements hors brouillon. Le formulaire est désactivé pendant l'envoi, puis devient en lecture seule après soumission.

Pour lire le backend, suivre `routes/formations.js` puis `routes/soumissions.js`, `controllers/soumissions.js`, `services/soumissions.js` et `repositories/soumissions.js`. Le service vérifie les règles et prépare la demande. Le repository regroupe toutes les requêtes MongoDB (`Formation`, `Quiz`, `Demande`). Les modèles décrivent les champs et valident les documents. L'authentification du routeur parent s'applique à la route de soumission, sans deuxième lecture du profil pour cette action.

Tests : `npm.cmd test` dans le backend ; `npm.cmd test -- --watch=false` et `npm.cmd run build` dans le frontend. Les tests couvrent les manques, les quiz incomplets, les droits, le statut, l'échec de demande, la double soumission et l'affichage Angular. Persistance simulée, aucune base réelle modifiée.
