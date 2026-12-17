# VinylMarket — Validation du frontend et recette du chat

## Périmètre et état au 17 décembre 2026

- Branche intégrée : `integration/chat-final` (cc8e262), frontend et backend de messagerie fusionnés.
- Base intégrée : `5bf0500` (marketplace, compte et favoris), puis `0f97290` (traduction des notifications).
- `2790af5` : frontend de messagerie et proposition de contrat API.
- `87f9ceb` : menu responsive, filtres repliables du catalogue et raccourcis de compte. Commit publié sur GitHub ; arbre de travail propre après le push.

Le rapport distingue les observations historiques et les essais réalisés après intégration du backend de chat. Voir également [tests.md](tests.md).

## Vérifications techniques

| Vérification | Résultat observé |
| --- | --- |
| Build React/Vite après amélioration responsive | Réussi (Vite 8.4.3, 2 289 modules transformés) |
| Lint frontend | 0 erreur, 0 avertissement, 36 fichiers |
| Reconstruction Docker | Images API et frontend construites |
| État Docker après reconstruction | API, MongoDB et frontend healthy |
| git diff --cached --check avant commit | Aucun problème signalé |
| Publication du commit 87f9ceb | Réussie sur origin/feature/chat-frontend |
| GitHub Actions | Deux workflows verts sur 5bf0500 ; vérifier le statut du dernier commit |

Le build Docker du frontend du 17 décembre affiche un bundle JavaScript de 384,36 kB (118,86 kB gzip) et une feuille CSS de 29,41 kB (6,18 kB gzip). Ces valeurs ne mesurent pas la performance réelle d'une page.

## Recette fonctionnelle : observations disponibles

| Fonction | Observation |
| --- | --- |
| Authentification, profil et changement du mot de passe | Vérifiés pendant l'intégration des interfaces |
| Catalogue, annonces et offres | Consultation des fiches, modification et suppression d'annonces de test et parcours de refus d'offre vérifiés avant cette étape |
| Favoris | Ajout de Rumours depuis la fiche et affichage dans les favoris vérifiés |
| Notifications | Nouvelle offre et refus affichés ; traduction française vérifiée ; indicateur de connexion Socket.IO observé |
| Administration | Masquage d'une annonce et affichage de l'action de restauration observés pendant la recette admin |
| Fiche vinyle et accès au chat | Bouton Contacter le vendeur visible ; création et ouverture du chat vérifiées sur Kind of Blue après fusion |
| Catalogue mobile | Test d'émulation Chrome iPhone 16, 393 × 852 px : cartes en colonne, filtre replié par défaut, menu compact visible |
| Espace vendeur et offres mobile | Affichage Mes annonces, Mes offres et actions adapté à la largeur testée |
| Messagerie mobile | Page visible avant intégration ; recette du fil complet sur petit écran non documentée |
| Compteur de notifications mobile | Badge visible dans le bouton Menu en session connectée |

Les essais mobiles sont effectués dans un émulateur de navigateur, pas sur un appareil physique. Les captures ne couvrent pas tous les navigateurs ni toutes les dimensions. L'ouverture/repli de filtres avec application et réinitialisation effectives, les raccourcis du profil sur desktop et le fil complet mobile restent à vérifier explicitement. Les échanges de chat ont été observés dans les deux fenêtres desktop après fusion. Les essais manuels ne sont pas comptés comme des tests backend automatisés.

## Reproduire la recette avant fusion finale

Depuis la racine du dépôt, après configuration du fichier .env :

```powershell
cd frontend
npm ci
npm run lint
npm run build
cd ..
docker compose -f compose.yaml -f compose.frontend.yaml up -d --build --wait
docker compose -f compose.yaml -f compose.frontend.yaml ps
curl.exe -i http://localhost:8080/health
```

Ouvrir http://localhost:8080. Ne pas supprimer les volumes pour préparer les comptes de démonstration ; suivre le [guide Docker](docker-frontend.md). Les bases Docker et locales sont indépendantes.

### Vérifications UI restantes

- [ ] En desktop, vérifier que les liens existants et le bouton Vendre restent accessibles, puis ouvrir le profil et tester les trois nouveaux raccourcis.
- [ ] En mobile (393 px et, si possible, 320 px), ouvrir puis fermer le menu, vérifier les liens et la fermeture après sélection.
- [ ] Rechercher un titre avec les filtres dépliés, appliquer puis réinitialiser ; vérifier les résultats, le compteur de critères et le retour à l'ensemble des annonces.
- [ ] Vérifier connexion/déconnexion, navigation, favoris et offres après fusion des branches.

### Scénarios de recette du chat

Le [contrat implémenté](chat-backend.md) est le point de référence. Utiliser des comptes de test distincts et une annonce disponible appartenant au vendeur.

| ID | Scénario | Résultat attendu |
| --- | --- | --- |
| CHAT-01 | Visiteur non connecté | Accès privé protégé ; aucune conversation créée avant authentification |
| CHAT-02 | Acheteur contacte le vendeur, puis réouvre la même annonce | Une seule conversation pour la même paire et annonce |
| CHAT-03 | Propriétaire essaye de se contacter lui-même | Création refusée côté serveur |
| CHAT-04 | Deux fenêtres : acheteur envoie un texte, vendeur ouvre la conversation | Message persisté et reçu dans l'interface sans rechargement ; un seul affichage |
| CHAT-05 | Le vendeur répond | L'acheteur reçoit le message, avec attribution et conversation correctes |
| CHAT-06 | Actualisation puis reconnexion | Historique conservé, ordre chronologique et absence de doublons |
| CHAT-07 | Troisième compte utilise l'URL de conversation et tente de rejoindre la salle Socket.IO | Accès et abonnement refusés ; aucun contenu privé reçu |
| CHAT-08 | Texte vide, trop long, texte avec balises HTML, identifiants invalides | Rejets conformes au contrat, texte rendu sans exécution de balises ou scripts |
| CHAT-09 | Déconnexion, rotation du JWT ou révocation de session | Salle et requêtes privées correctement sécurisées ; historique relu au besoin |
| CHAT-10 | Annonce vendue, masquée ou supprimée | Comportement conforme à la décision métier finale convenue |
| CHAT-11 | Notifications, offres et favoris après utilisation du chat | Pas de régression des fonctionnalités déjà intégrées |
| CHAT-12 | Utilisation mobile du fil de discussion | Navigation liste/fil, saisie, envoi et retour utilisables |

Résultats après fusion : CHAT-04 et CHAT-05 observés dans deux fenêtres connectées avec demo_buyer et demo_seller sur Kind of Blue. Les deux messages et leur attribution sont visibles de chaque côté, sans doublon visible. CHAT-07 : un compte administrateur non participant ouvre la même URL et reçoit « Cette conversation est indisponible » ; l'exclusion HTTP et Socket.IO est couverte par les tests backend. La suite npm run test:chat compte 12 tests réussis, aucun échec ; elle couvre notamment idempotence, validation, persistance et reconnexion, permissions et cycle de vie des annonces. Les essais manuels de l'ensemble des douze scénarios UI n'ont pas tous été consignés séparément ; le fil mobile reste à contrôler.

## Clôture de l'intégration

- Backend de Danielle (145285a) et frontend fusionnés sans conflit sur cc8e262.
- Build, lint, test:chat et reconstruction Docker intégrés réussis ; /health HTTP 200.
- Mise à jour des documents généraux, ERD V6 et ajout du test de chat au workflow Backend CI.
- Avant fusion dans main : dernière exécution complète des suites, vérification des deux workflows et validation commune du binôme.

Aucun identifiant de session, secret JWT ou mot de passe administrateur n'est documenté ici.
