# VinylMarket - Conventions communes

## Repartition du travail

Pricilia :
- Catalogue et CRUD des vinyles
- Recherche et filtres
- Offres et ventes
- Upload, Docker et tests metier

Danielle :
- Comptes utilisateurs
- Authentification JWT
- Notifications et WebSockets
- Wishlist
- Administration et CI

## API

Prefixe : /api
Verification du serveur : GET /health

## Authentification

Authorization: Bearer <accessToken>

Le middleware requireAuth fournit :
- req.user.id
- req.user.role

Roles : user, admin.

Seul le vendeur peut modifier ou supprimer son annonce.

## MongoDB

Variable : MONGO_URL
Base : vinylmarket

Record.seller reference User.
Offer.buyer reference User.
Les offres sont integrees dans les documents Record.
Les identifiants sont des ObjectId.
Les prix sont exprimes en euros avec deux decimales maximum.

Statuts Record : for_sale, sold.
Statuts Offer : pending, accepted, rejected.

## Evenements

Bus commun : events/eventBus.js

- offer.created
- offer.accepted
- offer.rejected

Donnees des evenements :
- type
- recordId
- offerId
- buyerId
- sellerId
- amount

Les evenements sont emis apres confirmation de l'ecriture en base.

## Erreurs

Format : { "error": "Message" }

- 400 : requete invalide
- 401 : authentification requise
- 403 : acces interdit
- 404 : ressource introuvable
- 409 : conflit
- 500 : erreur serveur

## Git

main : version commune
feature/records : Pricilia
feature/auth : Danielle

Integration par Pull Requests.

Ne jamais publier .env ni node_modules.
