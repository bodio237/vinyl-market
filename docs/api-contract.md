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

Le middleware authenticate fournit :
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
Les prix et les offres sont exprimes en euros, normalises a deux decimales maximum, entre 0.01 et 10000 euros. Les filtres acceptent egalement zero.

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
- recordTitle
- occurredAt (ISO 8601)
- version (1)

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

## Contrat du bus d'evenements V1

Les services publient les evenements avec eventBus.publish().

Les consommateurs peuvent utiliser eventBus.subscribe(),
qui retourne une fonction de desabonnement.

Les erreurs synchrones et asynchrones des listeners sont
isolees et journalisees.

Les evenements restent emis uniquement apres la reussite
des operations MongoDB.

Les montants des evenements sont exprimes en euros.

Le bus est interne au processus Node.js. Il ne garantit
pas une livraison persistante en cas d'arret du serveur.

## Limitation des offres

- Une seule offre pending par acheteur et par annonce.
- Maximum 50 offres au total par annonce.
- Nouvelle offre possible apres un refus si le plafond le permet.
- Verification atomique dans MongoDB.
- HTTP 409 si une limite est atteinte.
