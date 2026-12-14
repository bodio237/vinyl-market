# VinylMarket

VinylMarket est une application de vente et d'achat de vinyles
entre particuliers, réalisée dans le cadre du cours Node.js à
l'ISEN Nantes.

Le projet repose sur une API REST permettant aux utilisateurs
de publier des annonces, rechercher des vinyles et négocier
des offres d'achat.

## Membres du projet

- Pricilia Bodio : catalogue, recherche, annonces, offres,
  transactions, Docker et documentation API.
- Danielle Keune : gestion des utilisateurs, authentification,
  autorisations, profil et fonctionnalités associées.

## Technologies utilisées

- Node.js
- Express.js
- MongoDB
- Mongoose
- JSON Web Token (JWT)
- bcryptjs
- Multer
- Docker et Docker Compose
- Swagger / OpenAPI
- Bruno
- Node.js Test Runner
- Git et GitHub

## Fonctionnalités disponibles

### Utilisateurs

- Inscription et connexion.
- Hachage des mots de passe.
- Authentification par JWT.
- Consultation du profil personnel.
- Gestion des rôles et des autorisations.

### Catalogue

- Consultation publique des annonces.
- Création, modification et suppression des annonces.
- Consultation de ses propres annonces.
- Recherche par titre et artiste.
- Recherche textuelle dans les descriptions.
- Filtres cumulables.
- Pagination et tri.
- Ajout et consultation des pochettes.

### Offres et transactions

- Proposition d'une offre d'achat.
- Consultation des offres envoyées et reçues.
- Acceptation ou refus d'une offre.
- Mise à jour du statut du vinyle après une vente.
- Protection contre les doubles ventes.

## Architecture du projet

Le projet utilise une architecture organisée en couches :

| Dossier | Responsabilité |
|---|---|
| config | Configuration de la base de données |
| controllers | Traitement des requêtes HTTP |
| routes | Définition des endpoints REST |
| services | Logique métier |
| models | Modèles Mongoose |
| middlewares | Authentification et gestion des erreurs |
| events | Événements métier |
| scripts | Initialisation des données |
| tests | Tests automatisés |
| docs | Documentation technique et OpenAPI |
| bruno | Collection de requêtes API |

Le traitement d'une requête suit généralement le parcours :

Client -> Route -> Middleware -> Controller -> Service -> MongoDB

## Installation

### Prérequis

- Node.js 24
- npm
- Git
- MongoDB 8
- Docker Desktop pour le lancement conteneurisé

### Récupération du projet

La branche d'intégration actuelle est integration/auth-records.

```bash
git clone -b integration/auth-records https://github.com/bodio237/vinyl-market.git
cd vinyl-market
npm ci
```

### Variables d'environnement

Sous PowerShell, créer le fichier .env s'il n'existe pas :

```powershell
if (-not (Test-Path .env)) {
    Copy-Item .env.example .env
}
```

Renseigner les variables suivantes :

```env
PORT=3000
MONGO_URL=mongodb://127.0.0.1:27017/vinylmarket
JWT_SECRET=your_private_random_secret
JWT_EXPIRES_IN=1h
```

Une clé aléatoire peut être générée avec :

```bash
node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"
```

Le fichier .env ne doit jamais être publié sur GitHub.

## Lancement en local

Démarrer MongoDB avant le serveur.

```bash
npm run dev
```

Adresse de l'API :

http://localhost:3000

Pour ajouter les annonces de démonstration :

```bash
npm run seed
```

## Lancement avec Docker

Après avoir configuré le fichier .env :

```bash
docker compose up -d --build --wait
docker compose ps
```

L'API Docker est accessible sur :

http://localhost:3001

Pour arrêter les conteneurs :

```bash
docker compose down
```

Les données MongoDB et les pochettes sont conservées dans
des volumes Docker.

## Documentation Swagger

Swagger permet de consulter et tester les endpoints REST.

- Local : http://localhost:3000/api-docs/
- Docker : http://localhost:3001/api-docs/

La spécification OpenAPI est accessible sur /api-docs.json.

Pour tester une route protégée :

1. Créer un compte.
2. Se connecter.
3. Récupérer le token JWT.
4. Cliquer sur Authorize dans Swagger.
5. Renseigner le token.
6. Exécuter la requête souhaitée.
## Principales routes API

### Authentification

| Méthode | Route | Authentification |
|---|---|---|
| POST | /api/auth/register | Non |
| POST | /api/auth/login | Non |
| GET | /api/auth/me | Oui |

### Catalogue

| Méthode | Route | Authentification |
|---|---|---|
| GET | /api/records | Non |
| GET | /api/records/:id | Non |
| GET | /api/records/mine | Oui |
| POST | /api/records | Oui |
| PATCH | /api/records/:id | Oui |
| DELETE | /api/records/:id | Oui |

### Offres

| Méthode | Route | Authentification |
|---|---|---|
| POST | /api/records/:id/offers | Oui |
| GET | /api/offers/sent | Oui |
| GET | /api/offers/received | Oui |
| PATCH | /api/offers/:id/accept | Oui |
| PATCH | /api/offers/:id/reject | Oui |

### Pochettes

| Méthode | Route | Authentification |
|---|---|---|
| POST | /api/records/:id/cover | Oui |
| GET | /uploads/:filename | Non |

### Système

| Méthode | Route |
|---|---|
| GET | /health |

## Recherche et filtrage

Les paramètres disponibles comprennent :

- search
- fullText
- genre
- year
- condition
- status
- minPrice
- maxPrice
- page
- limit
- sort

Exemple de recherche combinée :

```text
GET /api/records?genre=Rock&minPrice=20&maxPrice=60&page=1&limit=10&sort=price_asc
```

Les paramètres search et fullText ne doivent pas être utilisés
simultanément.

## Sécurité

- Les mots de passe sont hachés avec bcrypt.
- Les routes privées nécessitent un JWT valide.
- Un utilisateur ne peut modifier que ses propres annonces.
- Un utilisateur ne peut pas faire une offre sur sa propre annonce.
- Une annonce vendue reste consultable mais ne peut plus être vendue.
- L'acceptation d'une offre utilise une mise à jour atomique.
- Les pochettes sont limitées à 5 Mio et aux formats JPEG, PNG et WebP.

## Collection Bruno

Une collection de 24 requêtes est disponible dans le dossier bruno.

Pour l'utiliser :

1. Ouvrir Bruno.
2. Sélectionner Open Collection.
3. Ouvrir le dossier bruno du projet.
4. Sélectionner l'environnement Local ou Docker.
5. Exécuter les requêtes dans l'ordre du scénario souhaité.

Pour une transaction complète :

1. System / Health
2. Authentication / Register
3. Authentication / Login
4. Authentication / Profile
5. Records / Create Record
6. Offers / Register Buyer
7. Offers / Create Offer
8. Offers / Sent Offers
9. Offers / Received Offers
10. Offers / Accept Offer
11. Offers / Verify Sale

Les tokens et les identifiants sont transmis entre les requêtes
grâce aux variables temporaires de Bruno.

Pour tester le refus d'une offre, créer une nouvelle annonce et
une nouvelle offre avant d'exécuter Reject Offer et Verify Unsold Record.

Pour tester la suppression, créer une annonce sans offre.

## Tests automatisés

```bash
npm test
```

Les tests nécessitent une instance MongoDB de test (localhost:27017 par défaut, configurable via TEST_MONGO_URL).

Résultat historique avant audit : 14 décembre 2026. Voir la validation actuelle ci-dessous.

| Catégorie | Tests réussis |
|---|---:|
| Authentification et autorisations | 4 |
| Catalogue et transactions | 7 |
| Pochettes, annonces personnelles et recherche textuelle | 8 |
| Total historique avant audit | 19/19 |

Les tests couvrent notamment les permissions, les filtres,
les offres invalides, les doubles ventes et la gestion des images.

Des scénarios HTTP ont également été exécutés pour vérifier
les échanges entre utilisateurs authentifiés.

## Documentation technique

- Contrat API : docs/api-contract.md
- Spécification OpenAPI : docs/openapi.js
- Collection API : bruno/

## Fonctionnalités en cours ou prévues

- Modification du profil utilisateur.
- Gestion des refresh tokens.
- Notifications en temps réel avec WebSockets.
- Liste de favoris.
- Administration.
- Interface graphique utilisateur.

## État du projet

Le catalogue, les transactions, l'authentification JWT et
les principales fonctionnalités REST sont opérationnels.

L'intégration des fonctionnalités complémentaires et la
validation finale du projet sont en cours.

---

Projet académique ISEN Nantes - 2026/2027.

- [Diagramme de donnees ERD](docs/erd.md)
- [Rapport des tests](docs/tests.md)

## Consolidation technique après l'audit

- Prix et offres en euros, entre 0,01 et 10 000, normalisés à deux décimales. Les filtres acceptent zéro.
- Une seule offre en attente par acheteur et annonce ; 50 offres maximum au total. Contrôles atomiques.
- Suppression physique uniquement pour une annonce disponible sans aucune offre ; nettoyage de la pochette après suppression. Une offre rejetée empêche aussi la suppression.
- Bus V1 : isolation des erreurs synchrones et asynchrones ; livraison non persistante.
- Index supplémentaires sur seller/createdAt, offers.buyer et offers._id.
- Helmet, limitation des requêtes d'authentification (20 par IP par 15 minutes), secret JWT de 32 octets minimum au démarrage et erreurs JSON normalisées.
- Validation MIME et signature des images ; pas de décodage complet ni de garantie de nettoyage en cas d'erreur disque.

### Comptes de démonstration

Exécuter `npm run seed` en local ou `docker compose exec api node scripts/seed.js --demo` dans le conteneur de démonstration reconstruit.

| Compte | Email | Mot de passe initial |
|---|---|---|
| Vendeur | seller@vinylmarket.example | VinylDemo2026! |
| Acheteur | buyer@vinylmarket.example | VinylDemo2026! |

Ces identifiants sont publics et réservés aux essais. Le seed préserve les mots de passe et les données déjà modifiés. Ne jamais activer ces comptes dans une vraie mise en production.

### Validation actuelle

64 tests automatisés réussis le 14 décembre 2026. Pour choisir une instance MongoDB de test sous PowerShell :

```powershell
$env:TEST_MONGO_URL = 'mongodb://127.0.0.1:27017'
npm test
```

Voir [le rapport de validation](docs/tests.md) et [le contrat API](docs/api-contract.md).

### Diagramme de données V3

[ERD et choix techniques](docs/erd.md) · [PDF](docs/erd-v3.pdf). Les trois modèles supplémentaires de la conception restent à confirmer avec Danielle.
