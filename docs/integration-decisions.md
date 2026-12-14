# Integration decisions — VinylMarket

- Mongoose 9 retained; Socket.IO 4.8.4 integrated.
- Five MongoDB collections: User, Record, RefreshToken, Wishlist, Notification. Offer is embedded in Record; verify exact fields and indexes from the final commit.
- Record deletion is physical, owner-only, for_sale and with no offers (including rejected offers). There is no deletedAt field in Record. Moderation uses isHidden; hidden records can be restored by an administrator.
- Wishlist/admin no longer filter on deletedAt. Wishlist queries exclude hidden and missing records. After a successful physical deletion, associated favorites are purged; insertion also rechecks existence to cover a concurrent deletion. Cleanup is best-effort across collections, not a MongoDB transaction: a database failure can leave an orphan, but the wishlist aggregation hides it. No bulk migration of existing orphan rows is performed.
- Test 14 of check-wishlist-admin now exercises the actual DELETE route, verifies authorization, physical deletion, favorite cleanup, public absence and admin inability to restore the deleted record.
- Refresh tokens, wishlist, notifications and administration are extras; authenticated WebSocket functionality itself is required. Final classification and ERD V4 will be confirmed against the course requirements and final commit.
- Prices and offers use euros with two decimal places, capped at 10,000 EUR. At most 50 offers per record; one pending offer per buyer per record.
- CI uses Node 24, MongoDB 8 and runs npm test plus the two integration check scripts. CI outcome must be verified after pushing the branch.

## Validation avant ERD V4

- Modèles fusionnés : User, Record (Offer intégré), RefreshToken, Notification, Wishlist.
- isHidden assure la modération ; deletedAt retiré. Suppression physique restrictive et nettoyage des favoris vérifiés.
- Mongoose 9.13.4, Socket.IO 4.8.4.
- Obligatoire : comptes, annonces, filtres, transaction par offre, persistance, WebSocket. Profil modifiable demandé par le professeur. Extras retenus : refresh tokens, notifications persistantes, favoris, administration, upload, pagination, recherche avancée, Docker, Swagger, Bruno, tests et CI.
- 95 scénarios validés sur le commit ababf72 ; vérifier le résultat final après les modifications documentaires.
