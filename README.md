# VinylMarket

Marketplace de vinyles développée dans le cadre du projet Node.js de l'ISEN Nantes. L'API permet de publier des annonces, rechercher des disques et conclure une vente par acceptation d'une offre. L'interface graphique est la prochaine étape.

## Équipe

| Partie | Contribution principale |
| --- | --- |
| Pricilia Bodio (A) | Catalogue, recherche, offres et ventes, médias, Docker, tests métier et documentation API |
| Danielle Keune (B) | Comptes, profil, JWT et refresh tokens, WebSockets, notifications, favoris et administration |
| Commun | Architecture, intégration, tests, documentation et CI |

## Démarrage local

Prérequis : Node.js 24, npm, Git et MongoDB 8 (local ou WSL). Docker Desktop est facultatif pour le mode local.

~~~powershell
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
~~~

Ne remplacez pas un fichier .env existant. Dans .env, configurez PORT=3000, MONGO_URL=mongodb://127.0.0.1:27017/vinylmarket et JWT_EXPIRES_IN=1h. Générer une valeur aléatoire pour JWT_SECRET avec la commande ci-dessous, puis la copier dans .env (minimum 32 octets). Ne jamais committer .env.

~~~powershell
node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"
npm run seed
npm run dev
~~~

API : http://localhost:3000 ; Swagger : http://localhost:3000/api-docs/ ; santé : GET /health.

### Comptes de démonstration

| Email | Mot de passe initial | Rôle |
| --- | --- | --- |
| seller@vinylmarket.example | VinylDemo2026! | user |
| buyer@vinylmarket.example | VinylDemo2026! | user |

Le seed conserve les comptes et données existants, ne réinitialise pas les mots de passe et refuse les collisions d'identifiants. Ces comptes publics ne sont destinés qu'aux démonstrations locales. Pour créer explicitement un administrateur local :

~~~powershell
npm run seed:admin
~~~

Le mot de passe aléatoire de admin@vinylmarket.example est affiché une seule fois. Le script ne modifie ni ne promeut un compte existant.

## Docker

~~~powershell
docker compose up -d --build --wait
docker compose exec api node scripts/seed.js --demo
docker compose exec api node scripts/seed-admin.js --demo
~~~

API Docker : http://localhost:3001 ; Swagger : http://localhost:3001/api-docs/. MongoDB Docker est exposé localement sur 27018. Les volumes conservent les données ; ne pas utiliser docker compose down -v sauf si leur suppression est volontaire.

## API REST

Les opérations privées utilisent Authorization: Bearer suivi du token d'accès. Les routes admin exigent le rôle admin. Les requêtes et réponses sont détaillées dans Swagger et [le contrat API](docs/api-contract.md).

| Domaine | Méthodes et chemins |
| --- | --- |
| Authentification | POST /api/auth/register, /login, /refresh, /logout ; GET et PATCH /api/auth/me |
| Catalogue | GET et POST /api/records ; GET /api/records/mine ; GET, PATCH et DELETE /api/records/:id |
| Offres | POST /api/records/:id/offers ; GET /api/offers/sent et /received ; PATCH /api/offers/:id/accept et /reject |
| Médias | POST /api/records/:id/cover ; GET /uploads/:filename |
| Notifications | GET /api/notifications ; PATCH /api/notifications/read-all et /:id/read |
| Favoris | GET /api/wishlist ; POST et DELETE /api/wishlist/:recordId |
| Administration | GET /api/admin/records ; PATCH /api/admin/records/:id/hide et /unhide |

Recherche : search (titre/artiste), fullText (titre/artiste/description), genre, condition, year, status, minPrice et maxPrice ; filtres cumulables, pagination et tri. search et fullText ne se combinent pas. Les réponses de liste fournissent les en-têtes X-Total-Count, X-Page, X-Limit et X-Total-Pages.

## Architecture et décisions métier

Express 5, Mongoose 9, MongoDB, Socket.IO et JWT. Le serveur initialise la base avant d'écouter. Les routes délèguent aux contrôleurs et services ; les modèles définissent la persistance.

- Les montants sont en euros, normalisés à deux décimales, avec un plafond de 10 000 euros pour les montants métier.
- Les offres sont des sous-documents de Record ; maximum 50 offres, une seule pending par acheteur et annonce. L'acceptation atomique empêche les doubles ventes. Une annonce vendue reste consultable.
- La suppression physique est réservée au propriétaire d'une annonce non vendue et sans offre. Les pochettes et favoris liés sont nettoyés ; la modération utilise isHidden, pas deletedAt.
- Les refresh tokens sont stockés sous forme hachée, expirent après sept jours et sont révoqués lors de la rotation ou de la déconnexion. Les mots de passe sont hachés avec bcrypt.
- Les notifications persistantes utilisent le bus d'événements V1 et les salles Socket.IO privées. Ce bus est local au processus ; il ne constitue pas une file durable.
- Les pochettes JPG/PNG/WebP sont limitées à 5 Mio et vérifiées côté serveur. Un réencodage complet n'est pas implémenté.

Voir [les décisions d'intégration](docs/integration-decisions.md). L’ERD V4 représente les cinq collections finales et le sous-document Offer. La V3 est conservée comme historique.

## Tests et validation

~~~powershell
npm test
node --env-file=.env scripts/check-notifications.js
node --env-file=.env scripts/check-wishlist-admin.js
~~~

Les tests utilisent des bases temporaires ; TEST_MONGO_URL permet de configurer l'instance MongoDB pour les tests qui la prennent en charge. Derniers résultats : 84 tests Node et 35 scénarios complémentaires (119 au total). Voir [le rapport](docs/tests.md). La CI GitHub Actions a réussi sur le commit `b962614`.

La collection Bruno contient les scénarios initiaux et un dossier d'intégration. Utiliser l'environnement Local (3000) ou Docker (3001). Les parcours qui modifient une annonce nécessitent des données de test ; exécuter les requêtes dans l'ordre indiqué, pas toutes indistinctement.

## Livrables

- API, code source et tests : ce dépôt.
- Swagger : /api-docs/ et /api-docs.json.
- [Contrat API](docs/api-contract.md), [décisions d'intégration](docs/integration-decisions.md), [rapport de tests](docs/tests.md).
- ERD définitif : [V4 PDF](docs/erd-v4.pdf), [SVG](docs/erd-v4.svg) et [Draw.io](docs/erd-v4.drawio).

<!-- final-validation-s3:start -->
## Validation finale du backend (S3)

- [ERD V4 PDF](docs/erd-v4.pdf), [SVG](docs/erd-v4.svg), [Draw.io](docs/erd-v4.drawio) et [description](docs/erd.md).
- [Rapport des tests](docs/tests.md) : 84 tests automatisés réussis, dont 9 spécifiques au cours S3, et 35 scénarios complémentaires réussis (119 au total cumulé).
- Docker healthy, Swagger HTTP 200, CI réussie (commit `b962614`) ; Bruno Docker : 12/12 requêtes du dossier Integration finale, parcours de vente vérifié manuellement.

Nous avons choisi les JWT transmis dans l'en-tête Authorization plutôt que les sessions côté serveur. Le middleware authenticate identifie l'utilisateur et les services contrôlent les droits et les champs autorisés. Les refresh tokens sont hachés, renouvelés et révocables.
<!-- final-validation-s3:end -->

### Modification du mot de passe

Un utilisateur authentifie peut modifier son mot
de passe via PATCH /api/auth/password en fournissant
currentPassword et newPassword.

Apres succes (HTTP 204), il doit se reconnecter.
Les anciens tokens ne sont plus valides.

La fonctionnalite est documentee dans Swagger.
