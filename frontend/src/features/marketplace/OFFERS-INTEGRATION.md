# Offres : raccordement à la session commune

Les composants utilisent `useMarketplaceAuth` et la méthode `request()` de Danielle. Aucun stockage de jeton indépendant. Les écritures ne sont pas rejouées automatiquement après un 401. Le serveur vérifie toutes les autorisations, y compris les offres sur ses propres annonces. Pas de paiement réel.

API : POST /api/records/:id/offers avec amount ; GET /api/offers/sent et /received ; PATCH /api/offers/:id/accept ou /reject.

À tester avec deux comptes : créer une offre, vérifier les listes, refuser une offre, accepter une autre, vérifier le statut sold et le rejet des autres offres en attente, interdire un achat sur sa propre annonce et un nouvel achat sur une annonce vendue. Tester les erreurs 401/403/409, la déconnexion et le renouvellement des jetons.
