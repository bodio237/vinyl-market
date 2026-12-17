# VinylMarket — Rapport de validation

## Résultats disponibles au 17 décembre 2026

Les résultats ci-dessous distinguent la validation historique du backend, les résultats communiqués par Danielle sur sa branche et les observations sur la branche intégrée `integration/chat-final` (cc8e262). La CI de livraison et le nouveau passage complet des suites doivent être vérifiés après la mise à jour documentaire.

| Vérification | Résultat et périmètre |
| --- | --- |
| npm test, backend historique | 84/84 au 14 décembre (dont 9 tests S3) |
| npm test, branche backend de messagerie | 85 réussis annoncés par Danielle sur 145285a |
| Authentification (check-auth.js) | 13/13, validation backend précédente |
| Notifications (check-notifications.js) | 8/8, résultat confirmé également après intégration du chat |
| Favoris et administration (check-wishlist-admin.js) | 14/14, validation backend précédente ; plusieurs scénarios repassés après fusion |
| Changement de mot de passe | 13 vérifications réussies dans un test d'intégration, inclus dans la suite Node dédiée |
| npm run test:chat | 12/12 selon le compteur Node après fusion ; aucun échec, aucun test ignoré |
| Frontend | lint : 0 erreur, 0 avertissement ; build Vite réussi |
| Docker intégré | API, MongoDB et frontend healthy ; /health via Nginx HTTP 200 |
| Messagerie dans le navigateur | Échange aller-retour entre deux comptes ; accès par URL refusé à l'administrateur non participant |
| GitHub Actions | Backend et frontend verts sur 5bf0500 ; vérifier la CI du commit de livraison incluant test:chat |
| Bruno | 12/12 requêtes Integration finale sous Docker (validation antérieure) ; parcours de vente vérifié manuellement |

Les 35 scénarios historiques des scripts d'intégration s'ajoutent à la suite Node historique. Les 9 tests S3 et les vérifications internes du mot de passe ne doivent pas être recomptés. Il ne s'agit pas d'une mesure de couverture. Les essais UI ne sont pas comptés dans les tests automatisés. Aucun total de livraison n'est affirmé avant le dernier passage complet.

## Couverture fonctionnelle et sécurité

- S3 : injection d'opérateurs MongoDB, rôles, contrôle du vendeur, identifiants invalides, confidentialité des offres et données privées, protection des annonces vendues, accès anonyme interdit.
- Authentification : JWT, refresh tokens, hachage bcrypt, rotation, révocation, profil, sessionVersion et déconnexion WebSocket après changement de mot de passe.
- Chat : authentification, refus des identifiants invalides et de l'auto-conversation, création concurrente idempotente, accès limité aux participants, salles privées, identité de l'expéditeur, validation du texte, persistance, diffusion, historique/reconnexion, annonces vendues/masquées/supprimées et contrôles de session.
- Frontend : [rapport de recette et limites](frontend-validation.md).

## Reproduction

Depuis la racine, avec Node 24, MongoDB disponible et .env local configuré :

```powershell
npm ci
npm test
npm run test:integration
npm run test:chat
cd frontend
npm ci
npm run lint
npm run build
cd ..
```

Si MongoDB Docker est exposé sur 27018, avant les tests :

```powershell
$env:TEST_MONGO_URL = "mongodb://127.0.0.1:27018"
$env:CHAT_TEST_MONGO_URL = "mongodb://127.0.0.1:27018"
$env:MONGO_URL = "mongodb://127.0.0.1:27018/vinylmarket_final_validation"
$env:MONGO_URI = $env:MONGO_URL
```

Utiliser une instance et une base réservées aux tests, jamais une base de production. Les tests de chat utilisent leur propre base temporaire.

```powershell
docker compose -f compose.yaml -f compose.frontend.yaml up -d --build --wait
docker compose -f compose.yaml -f compose.frontend.yaml ps
curl.exe -i http://localhost:8080/health
```

Swagger Docker : http://localhost:3001/api-docs/. La totalité des 36 requêtes Bruno historiques n'a pas été rejouée sous Docker. Les workflows exécutent désormais les suites backend, l'intégration et le chat, ainsi que l'audit, le lint et le build frontend. Vérifier leurs résultats dans GitHub Actions avant fusion. Aucun secret ni mot de passe administrateur n'est inclus dans ce rapport.

## Validation finale du 17 décembre 2026

- Tests Node : 85/85.
- Authentification et sécurité : 13/13.
- Notifications : 8/8.
- Favoris et administration : 14/14.
- Messagerie privée : 12/12.
- Total cumulé : 132 tests et scénarios réussis.
- Frontend : lint sans erreur ni avertissement, build réussi.
- Aucun échec dans les suites exécutées.
- GitHub Actions : validation après publication.

