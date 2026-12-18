# VinylMarket

Projet de Node.js réalisé en binôme à l'ISEN Nantes (M2, 2026).

VinylMarket est un site de vente de vinyles entre particuliers. Un utilisateur peut parcourir le catalogue, publier ses propres disques, négocier un prix avec le vendeur et suivre ses offres. Nous avons choisi de gérer la vente par acceptation d'une offre, sans intégrer de paiement en ligne.

## Fonctionnalités

- Inscription, connexion, modification du profil et du mot de passe.
- Publication, modification et suppression d'annonces avec possibilité d'ajouter une pochette.
- Recherche par titre ou artiste, filtres, tri et pagination.
- Envoi, acceptation et refus d'offres d'achat.
- Favoris et notifications en temps réel.
- Messagerie privée entre l'acheteur et le vendeur d'un vinyle.
- Modération des annonces par un administrateur.

L'interface s'adapte aux écrans mobiles. Les annonces et les offres sont enregistrées dans MongoDB, de même que les conversations et les messages.

## Fonctionnalités supplémentaires

Au-delà des fonctionnalités obligatoires, nous avons intégré plusieurs améliorations :

- Authentification par JWT avec renouvellement et rotation des refresh tokens.
- Invalidation des anciennes sessions lors d'un changement de mot de passe.
- Recherche full-text avec indexation MongoDB, filtres cumulables par genre, état, année, prix et statut, tri et pagination côté serveur.
- Upload des pochettes avec contrôle du format et de la taille des fichiers.
- Favoris, notifications en temps réel et modération des annonces.
- Messagerie privée avec historique persistant et contrôle d'accès aux conversations.
- Sécurisation de l'API avec Helmet, limitation des requêtes et validation des données.
- Documentation Swagger et collections Bruno pour tester les endpoints.
- Tests automatisés et intégration continue avec GitHub Actions.
- Conteneurisation de l'application complète avec Docker Compose.

## Tests en réseau local

Nous avons également testé VinylMarket depuis deux ordinateurs connectés au même réseau Wi-Fi. L'un héberge les conteneurs Docker et l'autre accède à l'application via son adresse IP locale.

Cette configuration nous a permis de vérifier les interactions entre acheteurs et vendeurs, notamment les offres, les notifications et la messagerie en temps réel, avec une base de données commune.

## Lancer le projet

### Avec Docker

C'est la méthode la plus simple pour utiliser l'application complète. Il faut avoir Git et Docker Desktop installés.

Depuis la racine du dépôt :

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Dans le fichier `.env`, renseigner un secret JWT privé. Pour en générer un aléatoirement avec Node.js :

```powershell
node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"
```

Copier la valeur obtenue dans `JWT_SECRET`, sans publier le fichier `.env`. Démarrer les conteneurs et initialiser les données de démonstration :

```powershell
docker compose -f compose.yaml -f compose.frontend.yaml up -d --build --wait
docker compose exec api node scripts/seed.js --demo
```

| Service | Adresse |
| --- | --- |
| Application | http://localhost:8080 |
| API | http://localhost:3001 |
| Documentation Swagger | http://localhost:3001/api-docs/ |
| MongoDB | localhost:27018 |

Le seed conserve les données déjà présentes. Pour les détails de configuration, voir le [guide Docker](docs/docker-frontend.md).

### Sans Docker (développement)

Prérequis : Node.js 24 et MongoDB 8 en cours d'exécution. Configurer `.env` à partir de `.env.example` avec notamment `PORT=3000`, `MONGO_URL=mongodb://127.0.0.1:27017/vinylmarket`, `JWT_EXPIRES_IN=1h` et le secret JWT.

Dans un premier terminal :

```powershell
npm ci
npm run seed
npm run dev
```

Dans un deuxième terminal :

```powershell
cd frontend
npm ci
npm run dev -- --port 5173 --strictPort
```

L'interface est disponible sur http://localhost:5173 et le serveur sur http://localhost:3000.

### Comptes de démonstration

| Compte | Email | Mot de passe initial |
| --- | --- | --- |
| Vendeur | seller@vinylmarket.example | VinylDemo2026! |
| Acheteur | buyer@vinylmarket.example | VinylDemo2026! |

Pour tester avec deux comptes simultanément, ouvrir une fenêtre classique et une fenêtre de navigation privée.

Le compte administrateur se crée séparément avec `npm run seed:admin` en local ou `docker compose exec api node scripts/seed-admin.js --demo` avec Docker. Son mot de passe est généré aléatoirement à la création. Ces comptes sont réservés aux essais locaux ; le seed ne réinitialise pas les mots de passe modifiés.

## Organisation du code

- **Backend :** Node.js, Express, Mongoose et MongoDB. Les routes appellent les contrôleurs et les services, qui appliquent les règles métier.
- **Frontend :** React, Vite et React Router. Les modules marketplace, compte et messagerie partagent l'authentification et le client API.
- **Temps réel :** Socket.IO pour les notifications d'offres et les messages privés. Un message est d'abord enregistré en base, puis transmis aux deux participants.
- **Docker :** Nginx sert le frontend compilé et transmet les requêtes vers l'API.

Nous avons intégré les offres directement dans les documents Record afin qu'une acceptation puisse modifier l'annonce et les offres associées de façon atomique. Les conversations utilisent deux collections séparées, Chat et Message, pour conserver l'historique sans ajouter tous les messages dans un seul document. Le [diagramme de données V6](docs/erd-v6.pdf) reprend l'ensemble des modèles.

## Tests

Le 17 décembre 2026, nous avons relancé les suites sur la version intégrée :

| Suite | Résultat |
| --- | --- |
| Tests Node | 85 réussis |
| Authentification et sécurité | 13 réussis |
| Notifications | 8 réussis |
| Favoris et administration | 14 réussis |
| Messagerie | 12 réussis |

Soit 132 tests et scénarios cumulés, sans échec. Le lint et le build React passent également. Nous avons testé les échanges entre deux comptes dans le navigateur et vérifié qu'un administrateur extérieur à la conversation ne pouvait pas y accéder.

Les commandes et le détail des vérifications figurent dans le [rapport de tests](docs/tests.md). Les workflows backend et frontend automatisent les vérifications lors des publications sur GitHub.

## Documentation

- [ERD V6 (PDF)](docs/erd-v6.pdf) · [SVG](docs/erd-v6.svg) · [Draw.io](docs/erd-v6.drawio)
- [Contrat API](docs/api-contract.md) et documentation Swagger sur `/api-docs/`
- [Messagerie privée](docs/chat-backend.md)
- [Architecture frontend](docs/frontend-contract.md) et [recette des interfaces](docs/frontend-validation.md)
- [Décisions techniques](docs/integration-decisions.md)

## Répartition du travail

| Membre | Contribution principale |
| --- | --- |
| Pricilia Bodio | Catalogue, annonces, recherche, offres et ventes, médias, Docker, tests métier, frontend marketplace et messagerie, intégration des interfaces |
| Danielle Keune | Authentification, comptes et profil, sécurité des sessions, notifications, favoris, administration, frontend compte, backend de messagerie et tests de sécurité |

La conception, l'intégration et la validation finale ont été menées en commun.

## Limites

Le projet fonctionne en environnement local. Le chat ne gère pas les pièces jointes, les accusés de lecture ni la pagination de l'historique. Une annonce vendue reste consultable ; après masquage ou suppression, les conversations existantes restent accessibles aux participants en lecture seule. Un déploiement public nécessiterait notamment HTTPS et une configuration adaptée des secrets, des ports et des sauvegardes.
