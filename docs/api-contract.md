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

## Contrat après fusion finale

Les réponses register et login incluent user, token (JWT) et refreshToken. PATCH /api/auth/me accepte uniquement username et email. POST /api/auth/refresh reçoit refreshToken et renvoie une nouvelle session ; le token précédent est révoqué. POST /api/auth/logout reçoit refreshToken et renvoie 204 ; le JWT déjà émis reste utilisable jusqu’à expiration. Le refresh dispose d’un limiteur de 20 tentatives par IP sur 15 minutes.

Routes privées supplémentaires : GET /api/notifications, PATCH /api/notifications/read-all et /api/notifications/:id/read ; GET /api/wishlist, POST et DELETE /api/wishlist/:recordId. Routes administrateur : GET /api/admin/records, PATCH /api/admin/records/:id/hide et /unhide. La suppression physique d’une annonce nettoie aussi les favoris associés ; la modération utilise isHidden. Voir Swagger pour les méthodes, paramètres et statuts.

## Modification du mot de passe

PATCH /api/auth/password

Authentification Bearer obligatoire.

Corps JSON :
- currentPassword : mot de passe actuel.
- newPassword : nouveau mot de passe, minimum
  8 caracteres et maximum 72 octets UTF-8.

Le nouveau mot de passe doit etre different de l'ancien.

Reponse 204 sans contenu en cas de succes.

Le mot de passe est hache avec bcrypt.
La version des sessions est incrementee dans MongoDB.
Les anciens JWT et refresh tokens deviennent invalides.
Les connexions WebSocket existantes sont deconnectees
dans le processus serveur actuel.

Le frontend doit supprimer les anciens tokens et
rediriger l'utilisateur vers la page de connexion.

Les requetes deja en cours ne sont pas annulees.
