# VinylMarket

Marketplace de vinyles développée dans le cadre du projet Node.js de l'ISEN Nantes. L'application réunit une API REST Express/MongoDB et une interface React responsive : catalogue, annonces, offres, compte, favoris, notifications, administration et messagerie privée en temps réel. Une vente est conclue par acceptation d'une offre ; aucun paiement en ligne n'est implémenté.

## Équipe

| Partie | Contribution principale |
| --- | --- |
| Pricilia Bodio (A) | Catalogue, recherche, offres et ventes, médias, Docker, tests métier, frontend marketplace, intégration frontend et interface de messagerie |
| Danielle Keune (B) | Comptes, profil, JWT et refresh tokens, WebSockets, notifications, favoris, administration, frontend compte, backend de messagerie et tests de sécurité |
| Commun | Architecture, intégration, tests, documentation et CI |

## Démarrage rapide avec Docker (application complète)

Depuis la racine, avec Docker Desktop démarré :

~~~powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
~~~

Configurer le secret JWT dans .env comme indiqué ci-dessous. Puis :

~~~powershell
docker compose -f compose.yaml -f compose.frontend.yaml up -d --build --wait
docker compose -f compose.yaml -f compose.frontend.yaml exec api node scripts/seed.js --demo
~~~

Ouvrir http://localhost:8080. API directe : http://localhost:3001 ; Swagger : http://localhost:3001/api-docs/ ; MongoDB : 127.0.0.1:27018. Les volumes existants sont conservés. [Guide Docker complet](docs/docker-frontend.md).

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

Dans un deuxième terminal, depuis la racine :

~~~powershell
cd frontend
npm ci
npm run dev -- --port 5173 --strictPort
~~~

Ouvrir http://localhost:5173. Vite transmet les appels API et Socket.IO au backend local.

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
| Authentification | POST /api/auth/register, /login, /refresh, /logout ; GET et PATCH /api/auth/me ; PATCH /api/auth/password |
| Catalogue | GET et POST /api/records ; GET /api/records/mine ; GET, PATCH et DELETE /api/records/:id |
| Offres | POST /api/records/:id/offers ; GET /api/offers/sent et /received ; PATCH /api/offers/:id/accept et /reject |
| Médias | POST /api/records/:id/cover ; GET /uploads/:filename |
| Notifications | GET /api/notifications ; PATCH /api/notifications/read-all et /:id/read |
| Favoris | GET /api/wishlist ; POST et DELETE /api/wishlist/:recordId |
| Administration | GET /api/admin/records ; PATCH /api/admin/records/:id/hide et /unhide |
| Messagerie privée | POST et GET /api/chats ; GET /api/chats/:id ; GET et POST /api/chats/:id/messages |

Recherche : search (titre/artiste), fullText (titre/artiste/description), genre, condition, year, status, minPrice et maxPrice ; filtres cumulables, pagination et tri. search et fullText ne se combinent pas. Les réponses de liste fournissent les en-têtes X-Total-Count, X-Page, X-Limit et X-Total-Pages.

## Architecture et décisions métier

Express 5, Mongoose 9, MongoDB, Socket.IO et JWT. Le serveur initialise la base avant d'écouter. Les routes délèguent aux contrôleurs et services ; les modèles définissent la persistance.

- Les montants sont en euros, normalisés à deux décimales, avec un plafond de 10 000 euros pour les montants métier.
- Les offres sont des sous-documents de Record ; maximum 50 offres, une seule pending par acheteur et annonce. L'acceptation atomique empêche les doubles ventes. Une annonce vendue reste consultable.
- La suppression physique est réservée au propriétaire d'une annonce non vendue et sans offre. Les pochettes et favoris liés sont nettoyés ; la modération utilise isHidden, pas deletedAt.
- Les refresh tokens sont stockés sous forme hachée, expirent après sept jours et sont révoqués lors de la rotation ou de la déconnexion. Les mots de passe sont hachés avec bcrypt.
- Les notifications persistantes utilisent le bus d'événements V1 et les salles Socket.IO privées. Ce bus est local au processus ; il ne constitue pas une file durable.
- Les pochettes JPG/PNG/WebP sont limitées à 5 Mio et vérifiées côté serveur. Un réencodage complet n'est pas implémenté.

- La messagerie utilise Chat et Message : conversation unique par triplet annonce/acheteur/vendeur, accès aux seuls participants, envoi REST puis diffusion privée Socket.IO. Les conversations existantes restent consultables après vente, masquage ou suppression ; le masquage ou la suppression bloque l'envoi. Le changement de mot de passe invalide les anciennes sessions et déconnecte les sockets de l'utilisateur.

Voir [les décisions d'intégration](docs/integration-decisions.md) et [l'architecture frontend](docs/frontend-contract.md). L'ERD V6 représente les sept collections et le sous-document Offer. Les versions antérieures sont conservées comme historique.

## Tests et validation

Depuis la racine, avec MongoDB de développement ou de test disponible :

~~~powershell
npm test
npm run test:integration
npm run test:chat
cd frontend
npm ci
npm run lint
npm run build
cd ..
~~~

Pour MongoDB Docker sur le port 27018, définir TEST_MONGO_URL et CHAT_TEST_MONGO_URL sur mongodb://127.0.0.1:27018 et MONGO_URL/MONGO_URI sur une base de test dédiée avant les tests. Ne jamais utiliser une base de production.

La branche intégrée a passé les 12 tests Node du chat, le lint et le build React ; les trois conteneurs sont healthy et GET /health répond 200 via Nginx. Les échanges acheteur/vendeur et le refus d'accès d'un administrateur non participant ont été observés dans le navigateur. Le [rapport de tests](docs/tests.md) distingue les résultats historiques et les vérifications de la version intégrée ; la CI de livraison doit être contrôlée après publication.

La collection Bruno contient les scénarios initiaux et un dossier d'intégration. Utiliser l'environnement Local (3000) ou Docker (3001). Les parcours qui modifient une annonce nécessitent des données de test ; exécuter les requêtes dans l'ordre indiqué, pas toutes indistinctement.

## Livrables

- API, code source frontend et backend, tests : ce dépôt.
- Swagger : /api-docs/ et /api-docs.json.
- [Contrat API](docs/api-contract.md), [décisions d'intégration](docs/integration-decisions.md), [rapport de tests](docs/tests.md).
- [Architecture frontend](docs/frontend-contract.md), [validation frontend](docs/frontend-validation.md) et [guide Docker](docs/docker-frontend.md).
- [Backend de messagerie](docs/chat-backend.md) et [contrat chat initial (historique)](docs/chat-api-proposition.md).
- ERD V6 : [PDF](docs/erd-v6.pdf), [SVG](docs/erd-v6.svg), [Draw.io](docs/erd-v6.drawio), [description du modèle](docs/erd.md).

## Limites et sécurité

Le projet est destiné à une démonstration locale. L'historique du chat n'est pas paginé ; pas de pièces jointes, modification ou suppression de messages, accusés de lecture ni paiement en ligne. Socket.IO et le bus d'événements fonctionnent dans un processus serveur unique. Un événement temps réel manqué est récupérable via l'API REST. Le déploiement public exigerait notamment HTTPS, des secrets distincts, une politique d'exposition des ports et une stratégie de sauvegarde.
