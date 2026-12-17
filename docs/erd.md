# VinylMarket — Diagramme de données V6

Référence : modèles du commit `cc8e262` sur `integration/chat-final` (17 décembre 2026).

- [Diagramme PDF](erd-v6.pdf)
- [Diagramme SVG](erd-v6.svg)
- [Source modifiable Draw.io](erd-v6.drawio)
- Historique : [V5](erd-v5.pdf), [V4](erd-v4.pdf), [V3](erd-v3.pdf).

## Modèle de données

Sept collections MongoDB et un sous-document intégré :

| Entité | Stockage | Responsabilité |
| --- | --- | --- |
| User | users | Comptes, rôles, passwordHash et sessionVersion |
| Record | records | Annonces, vendeur, visibilité, état de vente |
| Offer | Record.offers[] | Offres d'achat et état de décision |
| RefreshToken | refreshtokens | Empreinte SHA-256, expiration TTL, révocation, version de session |
| Wishlist | wishlists | Favoris, couple utilisateur/annonce unique |
| Notification | notifications | Historique des événements d'offres et lecture |
| Chat | chats | Conversation privée autour d'une annonce, acheteur, vendeur, titre/artiste mémorisés |
| Message | messages | Texte, expéditeur, conversation et date de création |

Les ObjectId sont des références logiques, pas des clés étrangères SQL. Les champs techniques Mongoose implicites ne sont pas tous représentés. La relation Notification.offerId cible l'identifiant d'un sous-document Offer ; Record.acceptedOfferId pointe vers une offre du même Record.

## Règles d'intégration

- Montants de 0,01 à 10 000 euros, deux décimales au maximum ; plafond appliqué par le service.
- Au plus 50 offres par annonce et une offre en attente par acheteur. Acceptation atomique : acceptedOfferId, état sold et refus des autres offres en attente.
- Suppression physique réservée au propriétaire d'une annonce non vendue et sans offre ; pas de deletedAt. Nettoyage des favoris après suppression, sans transaction multicollection ; les favoris orphelins éventuels restent masqués.
- isHidden permet la modération. Le bus V1 est interne et non persistant.
- Refresh tokens hachés, expiration à sept jours, rotation ; changement de mot de passe : sessionVersion incrémentée, anciennes sessions rejetées.
- Chat : index unique (record, buyer, seller), références obligatoires immuables, acheteur différent du vendeur. Un utilisateur peut participer à plusieurs conversations. Le record référencé peut ne plus exister après suppression ; son titre et artiste sont conservés.
- Message : chat et from obligatoires et immuables, texte brut limité à 2 000 unités UTF-16, createdAt seul, index (chat, createdAt, _id). Les propriétés lastMessage et canSend sont calculées pour ChatDTO ; pas de recipient, isRead ni participants dans le modèle de messagerie.
- Accès réservé aux deux participants, y compris face à un administrateur tiers. Après vente, envoi possible dans les conversations existantes ; après masquage ou suppression, historique conservé et envoi bloqué.

Voir [les décisions d'intégration](integration-decisions.md), [le contrat API](api-contract.md) et [le backend du chat](chat-backend.md).
