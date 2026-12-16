# Base commune du frontend VinylMarket

Proposition à confirmer ensemble avant la séparation des branches.

- React + Vite, JavaScript, React Router, CSS partagé et Lucide.
- Frontend local : http://localhost:5173 ; API locale : http://127.0.0.1:3000.
- Proxy Vite pour /api, /uploads, /health et /socket.io (WebSocket inclus).
- Le proxy de développement n'est pas une configuration de production. Le déploiement final reste à définir.
- Partie A : frontend/src/features/marketplace ; routes dans routes.jsx de ce dossier.
- Partie B : frontend/src/features/account ; routes dans routes.jsx de ce dossier.
- Composants communs : frontend/src/components ; styles : frontend/src/styles.
- apiRequest dans frontend/src/lib/api.js retourne { data, status, headers }. Il accepte token, body JSON ou FormData, et signal. Les en-têtes sont disponibles pour la pagination. Les erreurs HTTP ont une propriété status.
- Danielle définit le contexte d'authentification partagé (utilisateur, access token, refresh, connexion, déconnexion) et le communique à Pricilia avant l'intégration des pages privées. Ne pas inscrire de JWT ou de mot de passe dans le dépôt. Prévoir une seule rotation simultanée et ne pas relancer une écriture automatiquement sans en vérifier les effets.
- Les pages provisoires ne constituent pas des fonctionnalités terminées. Les contrôles d'accès visuels restent à implémenter ; le backend reste responsable des autorisations.
- Les changements de Layout, du client API et de la feuille de style commune doivent être coordonnés.
- Branches prévues : integration/frontend, feature/frontend-marketplace, feature/frontend-account.

Démarrage : depuis la racine npm run dev ; dans un autre terminal, cd frontend puis npm run dev. Vérification du frontend : npm run build dans frontend. Les tests backend continuent à être exécutés à la racine.
