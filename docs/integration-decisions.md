# Décisions d'intégration — VinylMarket

État du code intégré : cc8e262, 17 décembre 2026.

- Express 5, Mongoose 9, MongoDB 8, Socket.IO et JWT pour le backend ; React/Vite, React Router et CSS responsive pour le frontend. Nginx sert le build et relaie REST, médias et Socket.IO.
- Sept collections MongoDB : User, Record, RefreshToken, Wishlist, Notification, Chat, Message. Offer est intégré à Record. Voir [ERD V6](erd.md).
- Suppression physique d'une annonce réservée à son propriétaire, pour une annonce for_sale et sans aucune offre. Pas de deletedAt. Modération via isHidden, restauration possible par un administrateur.
- Favoris : annonces masquées et supprimées exclues ; purge après suppression et revérification à l'insertion. Nettoyage best-effort, non transactionnel ; les éventuels favoris orphelins sont masqués.
- Montants en euros, deux décimales, plafond 10 000 euros. Au plus 50 offres par annonce et une pending par acheteur. Acceptation atomique : annonce sold, acceptedOfferId, autres offres en attente rejetées.
- Authentification : JWT Bearer et refresh tokens hachés, rotation et expiration. Changement de mot de passe : sessionVersion incrémentée, invalidation des anciennes sessions et déconnexion des sockets dans le processus serveur.
- Notifications persistantes : bus interne V1 émet après écriture en base ; erreurs des listeners isolées. Pas de garantie de livraison durable par le bus.
- Chat privé : unique par annonce et paire acheteur/vendeur, identité déterminée côté serveur, historique persistant. Envoi REST puis événement Socket.IO privé ; tiers et administrateur non participant exclus. Un chat existant reste ouvert après vente ; historique conservé en lecture seule après masquage/suppression. Les libellés historiques sont copiés dans Chat.
- Séparation REST/temps réel : REST fait foi pour la persistance ; les sockets signalent les événements. Relecture après reconnexion et déduplication côté client. Aucun événement de notification de chat ni compteur de messages non lus dans cette version.
- Frontend : authentification et client API partagés ; modules marketplace, compte et chat ; menu, filtres et raccourcis adaptés aux écrans étroits. Le backend reste responsable de toutes les autorisations.
- CI : Node 24, MongoDB 8, suites Node et intégration (authentification, notifications, favoris/admin), test:chat, audit npm ; workflow distinct frontend (lint et build). Vérifier les résultats sur le commit candidat avant fusion.
- Limites : mono-instance Socket.IO, historique chat non paginé, absence de pièces jointes et de paiement en ligne, absence de transaction multicollection entre modération et envoi simultanés. Configuration de démonstration locale, non durcie pour Internet.

## Historique

L'ERD V3 a précédé l'intégration des modules backend. La V4 a consolidé les cinq collections initiales ; la V5 a documenté la révocation de session. La V6 intègre la messagerie et ses deux collections. Les anciens diagrammes sont conservés.

La validation de la branche finale et la recette sont documentées dans [tests.md](tests.md) et [frontend-validation.md].
