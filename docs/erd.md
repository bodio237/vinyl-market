# VinylMarket — Diagramme de données V3

État de la branche `integration/auth-records`, 14 décembre 2026. Cette version décrit le backend intégré avant la fusion finale avec Danielle. Elle ne prétend pas décrire les fonctionnalités non encore vérifiées dans sa branche.

![Diagramme ERD V3](erd-v3.svg)

[Version PDF du diagramme](erd-v3.pdf)

## Modèles implémentés

Deux collections : `users` et `records`. `Offer` est un sous-document de `Record.offers[]`, pas une collection.

```mermaid
erDiagram
    USER ||--o{ RECORD : publishes
    USER ||--o{ OFFER_EMBEDDED : submits
    RECORD ||--o{ OFFER_EMBEDDED : contains
    USER {
        ObjectId _id PK
        String username UK
        String email UK
        String passwordHash
        String role
        Date createdAt
        Date updatedAt
    }
    RECORD {
        ObjectId _id PK
        ObjectId seller FK
        String title
        String artist
        String genre
        Number year
        String condition
        Number price
        String description
        String coverImage
        String status
        Array offers
        ObjectId acceptedOfferId
        Boolean isHidden
        Date createdAt
        Date updatedAt
    }
    OFFER_EMBEDDED {
        ObjectId _id PK
        ObjectId buyer FK
        Number amount
        String status
        Date createdAt
        Date updatedAt
    }
```

Les références ObjectId sont logiques et ne constituent pas des clés étrangères SQL. `seller` a une référence Mongoose vers User ; `buyer` est un ObjectId logique. `acceptedOfferId` référence une offre du document parent. Les champs techniques Mongoose (`__v`) ne figurent pas dans le diagramme.

## Règles métier et choix techniques

- Les montants sont en euros, normalisés à deux décimales par les services : 0,01 à 10 000 € ; les filtres acceptent zéro. Le plafond est appliqué au niveau métier, pas directement par les schémas Mongoose actuels.
- Les états de Record sont `for_sale` et `sold` ; les états d'Offer sont `pending`, `accepted`, `rejected`.
- Une seule offre pending par acheteur et annonce ; maximum 50 offres de tous statuts. Le filtre atomique MongoDB applique ces règles.
- L'acceptation atomique marque l'annonce sold, identifie l'offre acceptée et rejette les autres offres pending.
- Suppression physique d'une annonce disponible sans aucune offre. Même une offre rejetée interdit la suppression. La pochette est nettoyée après suppression réussie ; un échec disque est journalisé.
- `isHidden` est distinct de `status`. Les annonces masquées ne sont pas publiques ; la modération administrative reste à intégrer.
- Les événements `offer.created`, `offer.accepted`, `offer.rejected` sont publiés après les écritures en base. Le bus V1 est interne au processus et non persistant.

## Index implémentés

| Collection | Index |
|---|---|
| users | username unique, email unique |
| records | artist |
| records | text(title, artist, description), nommé record_text |
| records | seller: 1, createdAt: -1 |
| records | offers.buyer: 1 |
| records | offers._id: 1 |

Les index `_id` automatiques sont également présents. La création effective des index a été testée dans MongoDB.

## Modèles prévus — conception V2.1, non contractuelle

| Modèle | Relations prévues | Points à vérifier |
|---|---|---|
| RefreshToken | User 1 → 0..N RefreshToken | Hachage, rotation, révocation, expiration TTL |
| Wishlist | User 1 → 0..N Wishlist ; Record 1 → 0..N Wishlist | Unicité, nettoyage des favoris lors de la suppression, suivi d'artiste et alertes |
| Notification | User 1 → 0..N Notification ; référence logique Record/Offer | Types d'événements, message, lecture, index, notifications temps réel |

Les champs représentés dans les trois cartes en pointillés proviennent de la conception V2.1. Ils sont à confronter aux véritables modèles de Danielle, sans imposer leur forme ni inventer leur état d'avancement. Les alertes liées au suivi d'artistes peuvent nécessiter un modèle différent d'une wishlist par annonce.

## Répartition et intégration

Partie A (Pricilia) : catalogue, offres, médias, Docker, recherche, documentation et consolidation technique. Partie B (Danielle) : utilisateurs, sécurité, profil, notifications, WebSockets, favoris, administration et CI. La répartition définitive des contributions sera confirmée ensemble avant le rendu.
