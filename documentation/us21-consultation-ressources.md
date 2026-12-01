# US21 — Lire les ressources et suivre un chapitre

Source : `capSavoir_Backlog_vf.docx`, US21. Fonctionnalité regroupée avec US11 et US15 sur la branche `feature/us11-us15-us21`, depuis `main`.

## Parcours dans Angular

Ouvrir une formation depuis le parcours apprenant existant, puis **Consulter les ressources du chapitre**. La page `/apprenant/formation/:formationId/chapitre/:chapitreId` enregistre la consultation, affiche les ressources dans l'ordre et propose **Marquer le chapitre comme terminé**. Les liens précédent/suivant changent de chapitre et le lien du quiz réutilise le travail de l'équipe.

Vidéo : lecteur HTML5. PDF : lecteur intégré du navigateur. Image : affichage dans la page. Texte UTF-8 : texte lisible avec ses retours à la ligne. DOCX, ODT, RTF, PPTX et ODP : aperçu textuel dans la page, avec diapositives séparées pour les présentations. Le téléchargement de l'original conserve les images, animations et la mise en page Office. Le navigateur peut nécessiter un lecteur externe pour certains codecs vidéo, notamment MOV : un message et le téléchargement restent disponibles.

L'aperçu Office utilise `fflate` uniquement dans le navigateur et le parseur XML natif. Aucun fichier privé n'est envoyé à un service tiers. Il refuse les déclarations d'entités, limite le XML décompressé à 10 Mo, le nombre d'entrées à 203 et le texte à 200 000 caractères ; le texte brut affiché est limité au premier Mo. Ce sont des limites d'aperçu, pas de nouvelles limites d'upload. Les documents non prévisualisables gardent le téléchargement. Aucun HTML provenant d'un document n'est injecté dans la page.

## Lire le backend dans cet ordre

1. `src/routes/contenu.js` : les adresses HTTP. Le `router.use(authentifier, exigerRole('APPRENANT'))` placé au début s'applique à toutes les routes suivantes.
2. `src/controllers/ressources-apprenant.js` : chaque fonction lit les identifiants de la requête, appelle le service et envoie le résultat.
3. `src/services/ressources-apprenant.js` : les règles métier. `obtenirChapitre` vérifie l'inscription payée, la formation et le chapitre. `consulter` enregistre la date puis prépare la réponse. `terminer` enregistre la terminaison. `obtenirFichier` retrouve uniquement une ressource du chapitre autorisé.
4. `src/repositories/ressources-apprenant.js` : toutes les requêtes MongoDB. Le service appelle des fonctions comme `trouverInscriptionPayee` ou `actualiserConsultation`, sans écrire de requête lui-même.
5. `src/models/Inscription.js` : schéma déjà présent dans le projet. Le tableau `chapitresConsultes` contient `chapitreId`, `dateDerniereConsultation` et `dateTerminaison`. Aucune nouvelle collection ni migration n'est nécessaire.

Routes ajoutées sous `/api/contenu` :

- `POST /:formationId/chapitres/:chapitreId/consultation` : lire le chapitre et enregistrer sa consultation ;
- `POST /:formationId/chapitres/:chapitreId/terminaison` : marquer le chapitre terminé ;
- `GET /:formationId/chapitres/:chapitreId/ressources/:ressourceId/fichier` : lire les octets du fichier après contrôle des droits.

Le compte doit avoir le rôle apprenant, une inscription `ACTIVE` et un paiement `CONFIRME` dans cette inscription. Une formation archivée reste accessible à son apprenant ayant payé. Les fichiers restent privés : Angular les charge avec l'intercepteur d'authentification, puis crée une URL `blob:` temporaire. Aucun jeton ne figure dans un lien et aucun chemin de stockage n'est renvoyé au navigateur. Les URL temporaires sont libérées lors du changement de ressource ou de la fermeture du lecteur.

## Comprendre les mises à jour MongoDB

Les dates viennent du serveur. Le service `enregistrerProgression` appelle trois fonctions du repository, qui évitent les doublons si deux onglets sont ouverts :

1. `$ne` signifie « différent de ». Avec `$push`, le suivi est ajouté seulement si ce chapitre est absent du tableau.
2. `$elemMatch` cherche une entrée précise du tableau. Avec `$set`, la première date de terminaison est enregistrée uniquement si elle était encore vide. Le `$` dans le chemin désigne cette entrée.
3. `$max` garde la date de consultation la plus récente. Une requête arrivée en retard n'écrase pas une date plus récente.

Chaque écriture vérifie aussi que l'inscription est toujours active et payée. Marquer un chapitre terminé ne valide pas automatiquement son quiz et ne crée pas de certificat : ces fonctionnalités restent celles des autres US.

## Vérifications

Tests HTTP avec les modèles Mongoose et persistance simulée : droits, paiement, appartenance au chapitre, lecture réelle d'un fichier temporaire, dates, deux consultations simultanées et terminaison répétée. Tests Angular : lecteurs des six types, aperçus DOCX/PPTX/ODT/ODP/RTF, sécurité XML/HTML, erreurs, navigation et progression. Ces tests n'utilisent pas MongoDB réel et ne constituent pas un test de charge Cosmos DB.
