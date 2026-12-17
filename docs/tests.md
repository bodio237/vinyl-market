# Tests et validation

Dernière exécution locale : 17 décembre 2026, sur la branche `integration/chat-final`, après intégration du frontend et du backend de messagerie (cc8e262).

## Bilan

| Suite | Tests réussis | Échecs |
| --- | ---: | ---: |
| `npm test` | 85 | 0 |
| Authentification et sécurité | 13 | 0 |
| Notifications | 8 | 0 |
| Favoris et administration | 14 | 0 |
| `npm run test:chat` | 12 | 0 |
| Total cumulé | 132 | 0 |

Les trois scripts d'intégration sont lancés par `npm run test:integration`. Les 9 tests S3 et les 13 vérifications internes du changement de mot de passe sont déjà pris en compte dans la suite Node. Le total de 132 correspond aux compteurs des suites et scripts, pas à une mesure de couverture du code ni à 132 parcours utilisateurs distincts.

## Ce que nous avons testé

- **Marketplace :** création, modification et suppression des annonces, contrôle du propriétaire, recherche, filtres, pagination, upload et suppression des pochettes, acceptation concurrente des offres.
- **Authentification :** JWT invalide ou expiré, hachage du mot de passe et des refresh tokens, rotation et révocation, accès aux profils, protection du rôle administrateur.
- **Sessions :** après modification du mot de passe, les anciens jetons sont refusés et les connexions WebSocket existantes sont fermées.
- **Notifications :** réception en temps réel, conservation en base, confidentialité et lecture.
- **Favoris et administration :** ajout, suppression, absence de doublons, confidentialité, masquage, restauration et nettoyage après suppression physique.
- **Chat :** création unique d'une conversation, persistance des messages, validation du texte, contrôle des participants, isolation des salles Socket.IO, reconnexion et conservation de l'historique. Les tests couvrent aussi les annonces vendues, masquées ou supprimées.

## Vérification de l'application

| Vérification | Résultat |
| --- | --- |
| Lint React | 0 erreur, 0 avertissement (36 fichiers) |
| Build Vite | Réussi, 2 289 modules transformés |
| Docker | MongoDB, API et frontend healthy après reconstruction |
| Health check via Nginx | HTTP 200 |
| Chat entre deux comptes | Messages envoyés et reçus des deux côtés |
| Confidentialité du chat | Accès refusé à un administrateur non participant |
| Bruno | 12/12 requêtes du dossier Integration finale validées lors de la recette backend précédente |

Les essais dans le navigateur complètent les tests automatisés. L'ensemble des 36 requêtes Bruno historiques n'a pas été rejoué sous Docker. Le détail de la recette des interfaces et les vérifications mobiles non encore documentées se trouvent dans [frontend-validation.md](frontend-validation.md).

## Relancer les tests

Avec Node.js 24, MongoDB de test disponible et les variables d'environnement locales configurées, depuis la racine du dépôt :

```powershell
npm ci
npm test
npm run test:integration
npm run test:chat
cd frontend
npm ci
npm run lint
npm run build
cd ..
```

Si MongoDB tourne dans Docker sur le port 27018, utiliser une base réservée aux tests :

```powershell
$env:TEST_MONGO_URL = "mongodb://127.0.0.1:27018"
$env:CHAT_TEST_MONGO_URL = $env:TEST_MONGO_URL
$env:MONGO_URL = "$env:TEST_MONGO_URL/vinylmarket_final_validation"
$env:MONGO_URI = $env:MONGO_URL
```

Exécuter les suites après avoir défini ces variables. Les tests de messagerie créent leur propre base temporaire. Ne pas utiliser une base de production.

Enfin, pour contrôler le démarrage de l'application :

```powershell
docker compose -f compose.yaml -f compose.frontend.yaml up -d --build --wait
docker compose -f compose.yaml -f compose.frontend.yaml ps
curl.exe -i http://localhost:8080/health
```

Les workflows GitHub Actions exécutent les tests backend, les scripts d'intégration, les tests de messagerie, l'audit npm, le lint et le build frontend. Le résultat de la CI du dernier commit doit être vérifié avant fusion dans main.
