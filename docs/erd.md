# VinylMarket — Diagramme de données V4

Version de référence : modèles du commit `a92e578` (branche `integration/final-backend`). Les tests S3 ajoutés ensuite ne modifient pas les modèles.

- [Diagramme PDF](erd-v4.pdf)
- [Diagramme SVG](erd-v4.svg)
- [Source modifiable Draw.io](erd-v4.drawio)
- [Historique V3 (avant intégration)](erd-v3.pdf)

## Modèle final

Cinq collections MongoDB et un sous-document intégré :

| Entité | Stockage | Responsabilité |
| --- | --- | --- |
| User | users | Comptes, authentification, rôles |
| Record | records | Annonces, vendeur, visibilité, état de vente |
| Offer | Record.offers[] | Offres d'achat et état de décision |
| RefreshToken | refreshtokens | Empreinte SHA-256, expiration, révocation |
| Wishlist | wishlists | Favoris, couple utilisateur/annonce unique |
| Notification | notifications | Historique des événements d'offres et lecture |

Les relations, attributs, cardinalités, index et contraintes sont détaillés dans le diagramme V4. Les références ObjectId ne constituent pas des clés étrangères SQL.

## Règles d'intégration

- Les montants sont en euros, de 0,01 à 10 000, avec deux décimales au maximum ; le plafond est appliqué par les services.
- Au plus 50 offres par annonce et une offre en attente par acheteur. L'acceptation est atomique ; elle renseigne acceptedOfferId, marque l'annonce vendue et rejette les autres offres en attente.
- Suppression physique réservée au propriétaire d'une annonce non vendue et sans offre ; pas de deletedAt. Nettoyage des favoris après suppression, sans transaction multicollection ; les favoris orphelins éventuels restent masqués.
- isHidden permet la modération. Le bus V1 est interne et non persistant.
- Les refresh tokens expirent après sept jours et sont renouvelés par rotation.

Voir aussi [les décisions d'intégration](integration-decisions.md) et [le contrat API](api-contract.md).
