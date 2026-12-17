# VinylMarket — Exécution de l'application complète avec Docker

## Architecture des conteneurs

La configuration compose.yaml lance MongoDB et l'API Node.js. Le fichier compose.frontend.yaml ajoute le service frontend : un build React/Vite produit les fichiers statiques, servis par Nginx. Celui-ci transmet les routes /api, /uploads, /health, /api-docs, /api-docs.json et /socket.io/ au service api (port interne 3000). Les routes React disposent d'un fallback vers index.html ; les erreurs de l'API restent des erreurs HTTP.

```text
Navigateur -> localhost:8080 -> frontend (Nginx/React)
                                  |
                                  | API REST + Socket.IO
                                  v
                              api:3000 -> mongo:27017

Accès hôte directs : API 3001 ; MongoDB 27018.
```

Les services utilisent les volumes de la configuration Compose pour conserver leurs données. Le fichier .dockerignore de la racine exclut notamment les dépendances et builds locaux du frontend ; le frontend possède son propre contexte de build.

## Démarrage

Prérequis : Docker Desktop (moteur Docker démarré), Git, fichier .env configuré comme dans le [README](../README.md). Depuis la racine du dépôt :

```powershell
docker compose -f compose.yaml -f compose.frontend.yaml config --quiet
docker compose -f compose.yaml -f compose.frontend.yaml up -d --build --wait
docker compose -f compose.yaml -f compose.frontend.yaml ps
```

- Application : http://localhost:8080/
- API directe : http://localhost:3001/
- Swagger : http://localhost:3001/api-docs/
- MongoDB : 127.0.0.1:27018

Le port 8080 correspond à la version Docker compilée. Le port 5173 correspond au serveur de développement Vite. Les deux sont des origines distinctes ; une nouvelle connexion est nécessaire.

## Données de démonstration

La base Docker est distincte de celle utilisée en local via WSL. Les annonces ajoutées en local ne sont pas automatiquement transférées.

```powershell
docker compose -f compose.yaml -f compose.frontend.yaml exec api node scripts/seed.js --demo
docker compose -f compose.yaml -f compose.frontend.yaml exec api node scripts/seed-admin.js --demo
```

La première commande ajoute les comptes et annonces de démonstration en préservant les données déjà présentes. La seconde crée explicitement le compte administrateur s'il est absent, avec un mot de passe aléatoire privé. Les mots de passe modifiés ne sont pas automatiquement réinitialisés.

## Vérifications

```powershell
curl.exe -i http://127.0.0.1:8080/health
curl.exe -i http://127.0.0.1:8080/catalogue
curl.exe -i http://127.0.0.1:8080/api/records
curl.exe -i http://127.0.0.1:8080/api/route-inexistante
curl.exe -i "http://127.0.0.1:8080/socket.io/?EIO=4&transport=polling"
```

Résultats attendus : santé 200 JSON, catalogue 200 HTML, API catalogue 200 JSON, route inexistante 404 JSON, handshake Engine.IO 200. Le handshake seul ne valide pas les événements authentifiés.

Lors de la validation du 16 décembre 2026, les trois conteneurs étaient healthy, la santé HTTP 200 et le parcours de connexion, les annonces, favoris, offres, profil, notifications et administration ont été vérifiés dans le navigateur. Les tests de notification temps réel et de confidentialité réussissent également dans la suite automatisée du backend. Voir le [rapport des tests](tests.md). Le 17 décembre, la reconstruction Docker après amélioration responsive a également réussi et les trois services étaient healthy ; voir [la validation frontend](frontend-validation.md). Après fusion sur integration/chat-final, les trois services ont de nouveau été déclarés healthy ; /health via Nginx a répondu 200, et le chat a été vérifié entre deux comptes distincts.

## Rebuild et dépannage

Après une modification du code :

```powershell
docker compose -f compose.yaml -f compose.frontend.yaml up -d --build --wait
```

Actualiser ensuite le navigateur (Ctrl + F5 sous Windows).

Si le moteur Docker ne répond pas, démarrer Docker Desktop puis vérifier son état avec docker info. Si le navigateur refuse la connexion, vérifier le port 8080, l'état des conteneurs et leurs journaux :

```powershell
docker compose -f compose.yaml -f compose.frontend.yaml ps
docker compose -f compose.yaml -f compose.frontend.yaml logs --tail=80 api frontend
```

## Arrêt et limites

```powershell
docker compose -f compose.yaml -f compose.frontend.yaml stop
```

Ne pas utiliser down -v pour conserver les données. Ne pas déployer cette configuration HTTP locale sur Internet sans adapter la sécurité (TLS, secrets, exposition des ports, sauvegardes et exploitation).

## Intégration continue

Le workflow Frontend CI installe les dépendances verrouillées avec Node.js 24, lance le lint et construit le bundle. Le workflow Backend CI vérifie les suites Node.js, les scripts d'intégration, le chat et l'audit npm. Les deux workflows ont réussi sur le commit d’intégration 5bf0500. Vérifier les deux workflows du commit de livraison après publication. Ils ne remplacent pas les essais de l'application dans le navigateur ni la configuration d'un environnement de production.
