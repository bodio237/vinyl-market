# Raccordement à la session commune

Les pages vendeur utilisent `useMarketplaceAuth`, un adaptateur de `useAuth()` (Partie B, commit 8d268d6). Toutes les requêtes privées utilisent `request()` du contexte commun. Aucun stockage de jeton indépendant. Le renouvellement des jetons est géré par Danielle. Les écritures ne sont pas rejouées automatiquement après un 401. Le changement de compte réinitialise les composants privés ; les opérations en plusieurs étapes vérifient l'identité de session avant chaque requête.

Routes : /annonces/nouvelle, /annonces/:id/modifier, /mes-annonces. API : GET /api/records/mine, POST /api/records, PATCH et DELETE /api/records/:id, POST /api/records/:id/cover (multipart cover). Une annonce enregistrée n'est pas recréée si l'upload échoue. Le backend reste responsable des droits.

À valider en navigateur : connexion, restauration de session, création avec pochette, modification, suppression autorisée, refus des opérations interdites, déconnexion et changement de compte.
