# US15 — Catalogue personnel et archivage

Source : `capSavoir_Backlog_vf.docx`, US15. Fonctionnalité regroupée avec US11 et US21 sur la branche `feature/us11-us15-us21`, depuis `main`.

Le lien **Mes formations** du menu formateur ouvre `/formateur/catalogue`. Il affiche les formations du compte connecté, leur statut, les filtres et la pagination. Le lien **Consulter / gérer** ouvre directement la formation choisie dans l'éditeur existant. Le tableau n'est pas limité aux 100 derniers éléments : toutes les pages sont accessibles.

Routes réservées au formateur :

- `GET /api/catalogue-formateur?statut=BROUILLON&page=1&limite=20` : filtre facultatif parmi les quatre statuts, pagination de 1 à 50 éléments ;
- `POST /api/catalogue-formateur/:formationId/archivage` ;
- `POST /api/catalogue-formateur/:formationId/restauration`.

Le propriétaire est imposé côté serveur. L'archivage conserve `statutAvantArchivage` dans le document `Formation`, puis passe à `ARCHIVEE`. Le catalogue public filtre déjà sur `PUBLIEE` : la formation archivée en disparaît sans suppression de contenu ou d'inscription. Les apprenants ayant déjà payé conservent l'accès existant.

La restauration retrouve le statut précédent, brouillon ou publiée. Une ancienne archive sans historique revient en brouillon pour éviter une publication non validée. Les formations soumises et celles avec une modification en attente ne peuvent pas être archivées pendant la décision de l'agent. Les sauvegardes conservent `optimisticConcurrency` et le conflit 409 existant.

Le nouveau champ de schéma est facultatif ; aucune migration ni modification des documents existants n'est exécutée. Les tests HTTP vérifient propriétaire, filtres, pagination, disparition du catalogue, restauration et transitions interdites. Les tests Angular vérifient le tableau, les actions, le lien, les pages et les erreurs. Aucune connexion à MongoDB réel pendant les tests.

Pour comprendre le backend, lire dans l'ordre `routes/catalogue-formateur.js`, `controllers/catalogue-formateur.js`, `services/catalogue-formateur.js`, puis `repositories/catalogue-formateur.js` et `models/Formation.js`. Le service vérifie les règles (propriétaire, statuts et transitions autorisées). Le repository regroupe les requêtes MongoDB et la sauvegarde. Les fichiers gardent les noms simples du projet, sans suffixe `.controller`, `.service` ou `.routes`.
