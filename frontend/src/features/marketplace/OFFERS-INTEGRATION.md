# Offres : raccordement à la session commune

Même adaptateur que SELLER-INTEGRATION.md : `useOutletContext()?.marketplaceAuth`, avec `token` et éventuellement `user` (id ou _id). À harmoniser avec Danielle. Aucune session indépendante. Le serveur vérifie toutes les autorisations, y compris les offres sur ses propres annonces.

API : POST /api/records/:id/offers avec amount ; GET /api/offers/sent et /received ; PATCH /api/offers/:id/accept ou /reject. Pas de relance automatique d’écriture. Pas de paiement réel.

À tester avec deux comptes : créer une offre, vérifier les listes, refuser une offre, accepter une autre, vérifier le statut sold et le rejet des autres offres en attente, interdire un achat sur sa propre annonce et un nouvel achat sur une annonce vendue. Tester les erreurs 401/403/409, la déconnexion et le renouvellement des jetons.
