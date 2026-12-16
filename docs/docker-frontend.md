# Exécution Docker avec le frontend

La configuration existante du backend reste inchangée. Le fichier compose.frontend.yaml ajoute un service Nginx qui sert le build React et transmet les routes /api, /uploads, /health, /api-docs, /api-docs.json et /socket.io/ au service api (port interne 3000). Les routes React disposent d'un fallback vers index.html ; les erreurs de l'API restent des erreurs HTTP.

## Démarrage

Prérequis : Docker Desktop démarré, fichier .env du backend configuré (voir README). Depuis la racine du dépôt :

    docker compose -f compose.yaml -f compose.frontend.yaml config --quiet
    docker compose -f compose.yaml -f compose.frontend.yaml up -d --build --wait
    docker compose -f compose.yaml -f compose.frontend.yaml ps

Application : http://127.0.0.1:8080/

L'API Docker reste accessible sur http://localhost:3001 et Swagger sur http://localhost:3001/api-docs/.

## Données de démonstration

La base MongoDB Docker est distincte de celle utilisée en local via WSL. Les annonces ajoutées en local ne sont pas automatiquement transférées vers Docker. Pour ajouter les comptes et annonces de démonstration existants :

    docker compose -f compose.yaml -f compose.frontend.yaml exec api node scripts/seed.js --demo

Cette commande ne doit pas réinitialiser les mots de passe déjà modifiés. Le catalogue illustré complémentaire pourra être importé séparément après vérification de son script.

## Vérifications

    curl.exe -i http://127.0.0.1:8080/health
    curl.exe -i http://127.0.0.1:8080/catalogue
    curl.exe -i http://127.0.0.1:8080/api/records
    curl.exe -i http://127.0.0.1:8080/api/route-inexistante
    curl.exe -i "http://127.0.0.1:8080/socket.io/?EIO=4&transport=polling"

Attendu : santé 200 JSON, catalogue 200 HTML, API catalogue 200 JSON, route inexistante 404 JSON, handshake Engine.IO 200. Le handshake seul ne valide pas les événements authentifiés : ceux-ci seront testés après intégration des notifications.

Le port 8080 est une origine distincte du port de développement 5173 : une nouvelle connexion est nécessaire. Cette configuration HTTP locale est destinée à la démonstration et non à un déploiement public (TLS, durcissement et exploitation à prévoir).

Arrêt sans supprimer les volumes :

    docker compose -f compose.yaml -f compose.frontend.yaml stop

Ne pas utiliser down -v pour conserver les données.

## CI frontend

Le workflow Frontend CI installe les dépendances verrouillées avec Node.js 24, exécute le lint puis construit le bundle. Il ne remplace pas les tests fonctionnels du navigateur ni la CI backend. Les résultats GitHub Actions et le démarrage Docker doivent être confirmés après publication.
