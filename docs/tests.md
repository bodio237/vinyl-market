# Rapport de validation du backend commun

Dernière exécution observée avant la mise à jour finale de Swagger : branche integration/final-backend, commit ababf72.

| Suite | Résultat |
| --- | --- |
| npm test (dont profil, tokens et Socket.IO) | 73/73 |
| check-notifications.js | 8/8 |
| check-wishlist-admin.js | 14/14 |
| Total des scénarios | 95/95 |

Aucun échec observé. La suppression physique et le nettoyage des favoris associés ont été vérifiés. Les huit scénarios de notification incluent la persistance, le temps réel, la confidentialité et les modifications autorisées. Les tests de profil et de rotation des refresh tokens passent avec Mongoose 9.13.4.

Deux tests supplémentaires (documentation et limitation du refresh) sont ajoutés après ce résultat. Relancer les trois suites pour actualiser les chiffres. La CI distante, le Docker reconstruit après fusion et Bruno sous Docker restent à confirmer.
