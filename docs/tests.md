# VinylMarket — Rapport de validation du backend

Dernière validation locale : 14 décembre 2026, branche integration/final-backend, après a92e578 et ajout des tests S3.

## Résultats observés

| Vérification | Résultat |
| --- | --- |
| npm test | 84/84, aucun échec ni test ignoré |
| dont tests spécifiques S3 | 9/9 (déjà compris dans les 84) |
| scripts/check-notifications.js | 8/8 (validation précédente du backend intégré) |
| scripts/check-wishlist-admin.js | 14/14 (validation précédente du backend intégré) |
| Authentification et sécurité (check-auth.js) | 13/13 |
| Total cumulé | 119 scénarios réussis |
| Docker API et MongoDB | healthy lors du dernier build |
| Swagger sous Docker | HTTP 200 |
| OpenAPI | 24 chemins, 29 opérations |
| GitHub Actions | workflow réussi sur b962614 |
| Bruno | 12/12 requêtes Integration finale sous Docker ; parcours de vente manuel réussi selon le retour de test |

Les 35 scénarios complémentaires sont comptés séparément de npm test. Les neuf tests S3 n'ont modifié aucun service métier. Ce bilan n'est pas une mesure de couverture de code.

## Scénarios S3

Injection d'opérateurs MongoDB dans le mot de passe ; contrôle du vendeur à la création et à la modification ; interdiction des changements directs de statut ; attribution du rôle administrateur impossible à l'inscription ; confidentialité des offres et données privées ; ObjectId invalide ; protection des annonces vendues ; accès anonyme aux routes privées.

## Reproduction

Avec MongoDB actif et les variables d'environnement locales configurées :

```sh
npm ci
npm test
npm run test:integration
```

Les tests utilisent des bases temporaires. Ne pas utiliser une base de production.

```sh
docker compose up -d --build --wait
```

Swagger : http://localhost:3001/api-docs/.

CI et Bruno Docker validés sur les scénarios ci-dessus. La totalité des 36 requêtes Bruno n’a pas été rejouée sous Docker. Aucun secret ni mot de passe administrateur n'est inclus dans ce rapport.

CI GitHub Actions : workflow réussi sur le commit `b962614`.

## Validation du changement de mot de passe

Commande :

    node --test tests/passwordChange.test.js

Resultat observe : 13 verifications reussies
dans un test automatise d'integration.

Les scenarios couvrent l'authentification,
la validation du mot de passe, le hachage bcrypt,
la persistance MongoDB, la revocation des tokens,
la deconnexion WebSocket et la reconnexion.
