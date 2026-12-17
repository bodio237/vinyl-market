# Proposition de contrat API — chat privé (S4)

**Document historique, 16 décembre 2026.** Cette proposition a précédé le développement du backend. Le chat est maintenant intégré sur cc8e262 ; les [conventions API actuelles](api-contract.md#messagerie-privée-contrat-implémenté), la [documentation backend](chat-backend.md) et Swagger font foi. Les formulations ci-dessous sont conservées pour retracer la conception initiale.

## Modèle proposé

- Chat : _id, record (référence Record), buyer et seller (références User), createdAt, updatedAt ; index unique record + buyer + seller.
- Message : _id, chat (référence Chat), from (référence User), text (texte brut), createdAt ; index chat + createdAt.
- Le serveur détermine le vendeur depuis Record et l'expéditeur depuis la session authentifiée. Ne jamais accepter des identifiants de vendeur ou d'expéditeur fournis par le client pour les écritures.
- Interdire une conversation avec soi-même. Créer une conversation uniquement pour une annonce disponible et visible ; le POST répété pour la même paire renvoie la conversation existante.
- Les deux participants seuls peuvent consulter l'historique, envoyer des messages et rejoindre la salle. Le serveur doit maintenir les contrôles JWT/sessionVersion et la confidentialité existants.
- Proposition à discuter : conserver les conversations existantes après une vente ; lorsqu'une annonce est masquée ou supprimée, préserver l'historique sans exposer de nouveau contenu privé et renvoyer canSend: false si l'envoi est fermé. Un titre d'annonce mémorisé permet de conserver un libellé après suppression. La décision définitive doit être documentée par le backend.

## REST (Authorization: Bearer access_token)

| Méthode | Route | Corps | Résultat nominal |
| --- | --- | --- | --- |
| POST | /api/chats | { recordId } | 201 (nouveau) ou 200 (existant), ChatDTO |
| GET | /api/chats | — | 200, ChatDTO[] |
| GET | /api/chats/:id | — | 200, ChatDTO |
| GET | /api/chats/:id/messages | — | 200, MessageDTO[] (historique ; bornes/pagination à convenir si nécessaire) |
| POST | /api/chats/:id/messages | { text } | 201, MessageDTO |

Le contrat utilise des identifiants ObjectId hexadécimaux. Le texte est non vide après trim, limité à 2 000 caractères (valeur proposée), interprété comme du texte brut et non comme du HTML. Le serveur renvoie des erreurs JSON { error: "..." } ; 400 pour entrée invalide, 401 pour session invalide, 403 ou 404 pour accès interdit, 404 pour ressource absente, 409 pour conflit métier.

### Exemple de ChatDTO (pour l'utilisateur connecté)

```json
{
  "_id": "000000000000000000000010",
  "record": {
    "_id": "000000000000000000000101",
    "title": "Titre du vinyle",
    "artist": "Artiste"
  },
  "buyer": { "_id": "000000000000000000000002", "username": "demo_buyer" },
  "seller": { "_id": "000000000000000000000001", "username": "demo_seller" },
  "canSend": true,
  "lastMessage": null,
  "createdAt": "2026-12-16T19:00:00.000Z",
  "updatedAt": "2026-12-16T19:00:00.000Z"
}
```

Pas d'adresse e-mail, de hash de mot de passe ni de token dans les DTOs. L'interface accepte également des références recordId/buyerId/sellerId et un peer public explicite, ainsi que des réponses enveloppées dans chat/chats/messages.

### Exemple de MessageDTO

```json
{
  "_id": "000000000000000000000011",
  "chat": "000000000000000000000010",
  "from": "000000000000000000000002",
  "text": "Bonjour, est-il toujours disponible ?",
  "createdAt": "2026-12-16T19:01:00.000Z"
}
```

Le GET doit retourner les messages de la conversation demandée. L'interface les trie chronologiquement et déduplique par _id. Si un historique paginé est retenu, convenir ensemble du format et du chargement des messages précédents.

## Socket.IO

Même endpoint /socket.io et même authentification handshake auth: { token } que les notifications. Conserver les salles privées utilisateur et les événements de notification existants.

- Client -> serveur : join_room(chatId, ack). Vérifier l'appartenance et la validité de la session sur le serveur avant socket.join. Proposition de nom de salle interne : chat:<id>.
- Accusé de réception proposé : { ok: true } après entrée ; { ok: false, error: "..." } en cas de refus. Le frontend ne signale la réception en temps réel comme confirmée qu'après un ACK positif ou la réception effective d'un message correspondant.
- Client -> serveur : leave_room(chatId). Quitter la salle correspondante ; une déconnexion nettoie aussi les salles.
- Envoi des messages : uniquement via POST authentifié, pas directement via un événement socket.
- Serveur -> membres : new_message(MessageDTO) après persistance MongoDB. Inclure impérativement chat ou chatId dans le payload socket.
- Au reconnect, le frontend rejoint à nouveau la salle et relit l'historique. Une réponse POST et un événement socket pour le même message ne doivent pas créer de doublon à l'écran.

Le frontend utilise une connexion Socket.IO dédiée seulement tant qu'une conversation est ouverte, réutilisant le JWT du contexte authentifié sans modifier le socket global des notifications. Danielle peut proposer une mutualisation après validation du contrat.

## Interface

- /messagerie : liste des conversations de l'utilisateur connecté.
- /messagerie/:id : conversation privée, historique, statut temps réel et formulaire.
- Bouton « Contacter le vendeur » dans la fiche d'un vinyle disponible, masqué pour le propriétaire si son identifiant est fourni dans la fiche. Pour un visiteur anonyme, le bouton redirige vers la connexion ; aucune création automatique avant connexion.
- Requête d'envoi et contrôle d'accès réutilisent useMarketplaceAuth et ProtectedRoute.

## Tests attendus avant intégration

1. Anonyme refusé, tiers exclu des routes et de la salle socket.
2. Création idempotente et refus de conversation avec soi-même.
3. Envoi REST persistant puis événement privé : le destinataire connecté reçoit le message.
4. Historique conservé lors d'une reconnexion, pas de doublon à l'affichage.
5. Validation des textes vides, trop longs et des champs interdits.
6. Reconnexion après rotation du JWT ; ancien token et session révoquée refusés.
7. Compatibilité avec le catalogue, les offres, les favoris et les notifications existants.
8. Tests Docker et deux fenêtres navigateur avant fusion finale.
