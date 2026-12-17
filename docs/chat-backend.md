# Backend de messagerie privee - S4

## Collections

- Chat : record, buyer, seller, recordTitle, recordArtist,
  createdAt, updatedAt.
- Message : chat, from, text, createdAt.
- Index unique sur Chat : record + buyer + seller.
- Index de lecture sur Message : chat + createdAt + _id.

## API REST

- POST /api/chats
- GET /api/chats
- GET /api/chats/:id
- GET /api/chats/:id/messages
- POST /api/chats/:id/messages

Les reponses sont directement des objets ChatDTO, MessageDTO
ou des tableaux de DTO.

## Socket.IO

Authentification : auth.token (JWT access token).

- join_room(chatId, ack)
- leave_room(chatId)
- new_message(MessageDTO)

Les salles chat:<id> sont reservees aux participants.
Les salles user:<id> des notifications restent inchangees.

L'envoi se fait exclusivement par REST. La diffusion socket
intervient apres persistance dans MongoDB.

En cas de reconnexion, le client rejoint la salle et recharge
l'historique. La deduplication utilise l'identifiant du message.

## Securite

- Authentification JWT HS256.
- Controle de sessionVersion.
- Verification des participants pour chaque route et salle.
- Verification de session avant diffusion socket.
- Aucun acces special aux messages pour les administrateurs.
- Vendeur et expediteur determines par le serveur.
- DTO sans email, mot de passe, hash ou token.
- Texte brut non vide, maximum 2000 unites UTF-16.
- Limitation des ecritures a 60 requetes/minute/utilisateur.
- JWT expire ou session revoquee refuse.

## Cycle de vie

Une nouvelle conversation exige une annonce disponible,
visible et appartenant a un autre utilisateur.

Une creation repetee retourne la conversation existante.

Apres une vente, les conversations existantes restent ouvertes.
Si une annonce est masquee ou supprimee, l'historique est
conserve mais l'envoi est bloque (canSend: false).

Le titre et l'artiste memorises permettent de conserver
un libelle apres suppression de l'annonce.

## Limites de cette version

- Historique complet sans pagination, selon le contrat frontend.
- Pas de pieces jointes, modification ou suppression de messages.
- Pas de garantie transactionnelle entre moderation et envoi
  simultanes sur plusieurs collections MongoDB.
- Infrastructure Socket.IO mono-instance.
- Une diffusion socket manquee est recuperee par lecture REST.
- Le renouvellement normal d'un JWT ne revoque pas necessairement
  l'ancien access token avant son expiration. Un changement de
  mot de passe revoque la session par sessionVersion.

## Validation

npm run test:chat

Les tests utilisent une base MongoDB temporaire dediee.
