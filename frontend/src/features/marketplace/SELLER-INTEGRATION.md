# Raccordement à la session commune

Les pages vendeur utilisent `useOutletContext()` et lisent `context.marketplaceAuth.token`. Proposition d'adaptateur à valider avec Danielle : dans le Layout commun, utiliser `<Outlet context={{ marketplaceAuth: { token: accessToken } }} />` en conservant les autres valeurs éventuelles du contexte. `accessToken` désigne le JWT réel issu du système de session de Danielle, pas une constante. Si elle a déjà défini un hook partagé, remplacer seulement l'adaptateur `useMarketplaceToken` par ce hook. Ne jamais créer une seconde session.

Sans jeton, les pages privées n’envoient aucune requête protégée et le formulaire de publication reste non soumettable. Le backend contrôle les droits. Les réponses 401/403/409 sont affichées ; pas de réexécution automatique des écritures. L'intégration du renouvellement et des protections de navigation sera validée avec la partie B.

Routes : /annonces/nouvelle, /annonces/:id/modifier, /mes-annonces. API : GET /api/records/mine, POST /api/records, PATCH et DELETE /api/records/:id, POST /api/records/:id/cover (multipart cover). Une annonce enregistrée n'est pas recréée si l'upload échoue.
