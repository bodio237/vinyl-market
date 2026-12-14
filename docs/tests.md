# Rapport de validation - VinylMarket

Date : 14 décembre 2026. Branche : integration/auth-records.

## Résultat des tests automatisés

Commande : `npm test` — 64 réussis, 0 échec, 0 ignoré (15,61 s lors de la dernière exécution communiquée).

| Domaine | Tests réussis |
|---|---:|
| Authentification et autorisations initiales | 4 |
| Catalogue et transactions | 7 |
| Médias et recherche textuelle | 8 |
| Bus d'événements | 3 |
| Montants | 5 |
| Limites des offres | 4 |
| Sécurité HTTP | 4 |
| Gestion des erreurs | 8 |
| Index MongoDB | 2 |
| Nettoyage des pochettes | 6 |
| Seed | 3 |
| Intégration HTTP | 8 |
| Documentation OpenAPI | 2 |
| **Total** | **64** |

## Reproduction

Démarrer MongoDB. Installer les dépendances avec npm ci, puis lancer npm test. Les tests MongoDB utilisent des bases temporaires ; TEST_MONGO_URL permet de choisir une instance de test (par défaut localhost:27017). Ne pas utiliser une instance de production. Les tests HTTP utilisent un port, un secret JWT et un dossier d'images de test indépendants.

## Scénarios HTTP

Inscription, connexion et profil ; JWT absent, invalide, expiré ou utilisateur supprimé ; vente complète ; autorisations ; filtres et pagination ; multipart ; concurrence (20 décisions simultanées, une seule vente) ; contrat d'événements V1 et isolation des listeners défaillants.

## Vérifications manuelles

- Bruno : 24 requêtes, scénarios locaux précédemment validés manuellement ; parcours Docker complet à vérifier.
- Docker : conteneurs API et MongoDB healthy, seed actualisé exécuté avec --demo ; persistance vérifiée lors d'essais précédents.
- Swagger et OpenAPI Docker : HTTP 200 après reconstruction du 14 décembre 2026. API et MongoDB healthy. Vérification visuelle dans le navigateur à confirmer.

## Périmètre restant

Intégration des dernières fonctionnalités de Danielle (notamment WebSockets, profil modifiable, notifications, favoris et éventuels refresh tokens), vérification des exigences du professeur et tests de non-régression après fusion. Les tests ci-dessus ne démontrent pas que ces fonctionnalités sont terminées.
