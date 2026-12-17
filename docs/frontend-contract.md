# VinylMarket — Architecture et contrat frontend

État au 17 décembre 2026, après l'intégration des modules marketplace et compte et les améliorations responsive. La messagerie privée est raccordée au backend sur integration/chat-final (cc8e262). Les modules partagent le même accès API, le contexte d'authentification, les styles et la navigation.

## Organisation

| Dossier ou fichier | Rôle |
| --- | --- |
| frontend/src/features/marketplace/ | Partie A : accueil, catalogue, filtres, fiches, annonces, upload et offres |
| frontend/src/features/account/ | Partie B : inscription, connexion, profil, mot de passe, favoris, notifications, administration |
| frontend/src/features/chat/ | Interface et adaptateur API du chat privé intégré |
| routes.jsx dans chaque module | Déclarations des routes du module |
| frontend/src/components/Layout.jsx | Navigation partagée, adaptée à la session et au rôle |
| frontend/src/styles/ | Thème et styles communs |
| frontend/src/lib/api.js | Client HTTP commun |
| frontend/src/main.jsx | Initialisation de l'application et des providers |

Stack : React, Vite, JavaScript, React Router, Lucide et CSS. Les interfaces utilisent une charte graphique commune et des mises en page responsive.

## Accès à l'API

apiRequest dans frontend/src/lib/api.js retourne { data, status, headers }. Il accepte un token, un corps JSON ou FormData et un signal d'annulation. Les en-têtes de pagination sont accessibles ; les erreurs HTTP possèdent une propriété status.

Les requêtes privées utilisent le contexte de session existant : l’authentification et le renouvellement des jetons ne sont pas réimplémentés par chaque fonctionnalité. Une écriture ne doit pas être rejouée automatiquement sans tenir compte de son effet métier.

Le serveur reste responsable des règles métier et des autorisations. Les composants visuels, même lorsqu'ils masquent une action interdite, ne remplacent pas les contrôles du backend.

En développement, le proxy Vite transmet /api, /uploads, /health et /socket.io vers l'API locale. En mode Docker, Nginx effectue ce routage et sert les fichiers compilés. La configuration ne suppose pas de CORS permissif ni d'URL d'API distante codée dans chaque composant.

## Authentification et données de compte

- Le contexte partagé AuthProvider fournit l'utilisateur, l'état de session et les opérations d'authentification. Les pages marketplace privées sont raccordées à ce contexte via useMarketplaceAuth.
- ProtectedRoute protège les pages de compte et les écrans réservés au rôle administrateur. Les JWT et refresh tokens ne doivent jamais être enregistrés dans le dépôt.
- Le changement de mot de passe appelle l'API dédiée et impose une reconnexion. La rotation et la révocation des sessions sont contrôlées côté serveur.
- AccountDataProvider et useAccountData centralisent les favoris, notifications, état de connexion temps réel et actions associées. FavoriteButton est utilisé à la fois sur les cartes du catalogue et les fiches détaillées ; la collection de favoris est partagée avec l'espace personnel.
- Le bouton favoris est un contrôle distinct du lien de la carte catalogue : son activation ne doit pas ouvrir la fiche.
- Les notifications reçues par Socket.IO et celles récupérées depuis MongoDB sont affichées dans l'espace compte. Les trois messages d'offres connus sont traduits en français à l'affichage, sans modifier les données ni le contrat API.

## Navigation

Les routes d'authentification, d'inscription, du profil, des favoris, des notifications, de l'administration et de la marketplace sont assemblées dans l'application. L'accès à la page d'administration est réservé aux administrateurs et ses actions sont également autorisées côté API.

La navigation desktop conserve les liens de compte et de marketplace. À partir du 17 décembre, le menu se replie sur les écrans de largeur inférieure ou égale à 1 050 px (libellé Menu, état ouvert/fermé, fermeture lors de la navigation, compteur de notifications lorsqu'il est fermé). À 700 px ou moins, les filtres du catalogue sont repliés par défaut et restent accessibles avec leur compteur de critères actifs. Les liens Mes annonces, Mes offres et Ma messagerie sont disponibles dans le profil ; les deux premiers sont aussi accessibles directement dans le menu mobile.

| Routes | Écran |
| --- | --- |
| / | Accueil |
| /catalogue, /vinyles/:id | Catalogue, détail d'un vinyle |
| /annonces/nouvelle, /annonces/:id/modifier, /mes-annonces | Publication et gestion des annonces |
| /offres | Offres envoyées et reçues |
| /connexion, /inscription, /profil, /profil/mot-de-passe | Authentification et profil |
| /favoris, /notifications | Données de compte |
| /administration | Modération (administrateur) |
| /messagerie, /messagerie/:id | Liste des échanges et conversation |

Les changements de Layout, des providers, des routes, du client API et de la feuille de style commune doivent être coordonnés par le binôme.

## Messagerie privée : état de l'intégration

La branche feature/chat-frontend ajoute ChatPage, ContactSellerButton, useChatRoom, chat.api.js, routes et CSS du chat. La fiche du vinyle disponible propose de contacter le vendeur ; l'accès à la conversation nécessite une session authentifiée. L'interface gère les états de chargement, l'absence de conversation et l'indisponibilité du service. Les messages ne sont pas simulés.

Le [contrat implémenté](api-contract.md#messagerie-privée-contrat-implémenté) et la [documentation backend](chat-backend.md) décrivent les cinq routes REST et les salles Socket.IO privées. Le frontend ouvre une connexion socket dédiée pendant l'ouverture d'une conversation, sans modifier celle des notifications. Après reconnexion, il rejoint la salle et recharge l'historique ; les messages sont dédupliqués par _id. La liste peut être rechargée manuellement pour découvrir une nouvelle conversation. Les tests intégrés et la recette à deux comptes sont décrits dans frontend-validation.md.

Le backend contrôle l'identité de l'expéditeur et l'appartenance à la conversation, indépendamment des contrôles visuels. Le contenu des messages est rendu comme texte, sans HTML injecté.

## Développement et validation

Depuis la racine, lancer npm run dev pour le backend ; dans un autre terminal, cd frontend, npm ci (si nécessaire) puis npm run dev -- --port 5173 --strictPort. Interface : http://localhost:5173 ; API locale : http://localhost:3000.

Pour la version conteneurisée, suivre le [guide Docker](docker-frontend.md) ; l'interface est disponible à http://localhost:8080.

```powershell
cd frontend
npm run lint
npm run build
```

Les tests backend continuent d'être exécutés depuis la racine, selon le [rapport des tests](tests.md).

## Historique de l'intégration

La base commune a été initialisée sur integration/frontend, puis les modules ont été développés sur feature/frontend-marketplace et feature/frontend-account. L'intégration des modules et de l'authentification, la configuration Docker/CI et le raccordement des favoris ont été regroupés dans integration/frontend-auth. Le commit de fusion 5bf0500 a passé la CI backend et frontend. La branche de finition feature/chat-frontend contient le commit 2790af5 (interface de chat et contrat proposé), puis 87f9ceb (navigation, filtres responsive et raccourcis). Les vérifications locales du 17 décembre sont détaillées dans [la validation frontend](frontend-validation.md).

La fusion finale cc8e262 réunit feature/chat-frontend et feature/chat-backend (145285a). L'interface et le backend sont raccordés sans modifier les fonctionnalités de compte et de marketplace.
