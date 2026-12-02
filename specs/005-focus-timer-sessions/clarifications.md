# Clarifications de spécification : Minuteur Focus plein écran, écran Break et enregistrement des séances

Ce document recense les ambiguïtés majeures et points de décision identifiés dans la spécification fonctionnelle (`spec.md`) de la feature `005-focus-timer-sessions`. Chaque question est accompagnée d'une réponse par défaut proposée et de son impact technique, fonctionnel et de test pour guider l'implémentation et la planification sans modifier le fichier de spécification d'origine.

---

### Question 1 : Évolution du schéma SQLite, migration de `duration_seconds` et garantie d'idempotence (FR-006, FR-017, FR-019, Key Entities)

- **Question** : Comment la table `practice_sessions` doit-elle être modifiée pour stocker `duration_seconds` et l'identifiant d'idempotence `client_session_id`, comment convertir les séances existantes sans perte de données, et comment unifier les règles de calcul et de déblocage du badge (72 000 secondes vs 1 200 minutes) ?
- **Pourquoi c'est important** : Actuellement, la table `practice_sessions` ne comporte que `duration_minutes INTEGER`. L'exigence FR-006 impose d'enregistrer le temps effectif à la seconde près (`duration_seconds`) tout en conservant `duration_minutes` pour la compatibilité avec l'existant. Par ailleurs, FR-017 et SC-003 exigent une garantie d'idempotence stricte à 100 % via un identifiant unique de session pour interdire tout doublon en cas de clics multiples ou de renvoi de formulaire, et FR-019 fixe le seuil du badge à 72 000 secondes. Sans précision, les séances historiques risquent d'avoir des valeurs nulles ou incohérentes, la conversion de `duration_seconds` en `duration_minutes` pourrait diverger selon la règle d'arrondi adoptée, et l'absence d'un index d'unicité au niveau de la base de données ne permettrait pas de garantir l'intégrité face à des requêtes concurrentes.
- **Réponse par défaut proposée** :
  1. *Évolution du schéma SQLite* : Ajouter les colonnes `duration_seconds INTEGER` et `client_session_id TEXT` à la table `practice_sessions`. Dans la fonction `initSchema()`, exécuter une migration DDL idempotente :
     - `ALTER TABLE practice_sessions ADD COLUMN duration_seconds INTEGER;`
     - `ALTER TABLE practice_sessions ADD COLUMN client_session_id TEXT;`
     - Créer un index unique partiel : `CREATE UNIQUE INDEX IF NOT EXISTS idx_practice_sessions_client_session_id ON practice_sessions(client_session_id) WHERE client_session_id IS NOT NULL;`.
  2. *Rétrocompatibilité des séances historiques* : Pour toutes les séances préexistantes où `duration_seconds` est `NULL`, la valeur par défaut est calculée rétroactivement par `duration_seconds = duration_minutes * 60`. Pour les nouvelles séances manuelles (hors minuteur), `duration_seconds` est également initialisé à `duration_minutes * 60`.
  3. *Calcul de `duration_minutes` pour les séances de concentration* : Lors de l'enregistrement depuis le minuteur Focus, la durée source de vérité est `duration_seconds`. La valeur stockée dans `duration_minutes` est dérivée selon la règle d'arrondi standard `Math.round(duration_seconds / 60)`, avec un minimum de 1 minute dès lors que `duration_seconds >= 30` secondes.
  4. *Garantie d'idempotence au niveau du serveur* : Le `client_session_id` (généré côté client sous forme d'UUID v4 au lancement du minuteur) est transmis lors de la soumission. Si une séance portant ce `client_session_id` existe déjà en base, le serveur intercepte la contrainte d'unicité ou effectue une vérification préalable, ne crée aucun doublon, n'incrémente pas le cumul et renvoie immédiatement une redirection HTTP 303 idempotente vers la page de la compétence.
  5. *Unification du calcul de progression et du badge* : Le calcul de progression s'appuie désormais sur la somme des secondes : `totalSeconds = SUM(COALESCE(duration_seconds, duration_minutes * 60))`. Le cumul en minutes pour l'affichage reste calculé via `Math.round(totalSeconds / 60)`. Le badge des 20 heures est attribué de manière immuable dès que `totalSeconds >= 72000` (soit 20 heures complètes).
- **Impact** : Assure une précision temporelle rigoureuse à la seconde sans perte d'information, préserve l'intégrité de l'historique existant, verrouille l'idempotence au niveau du moteur de stockage SQLite, et unifie l'attribution des badges entre saisies manuelles et sessions chronométrées.

---

### Question 2 : Routage HTTP, navigation et cycle de soumission du récapitulatif de fin de séance (FR-001, FR-005, FR-015, FR-016, FR-020)

- **Question** : Quels sont les chemins d'URL exacts pour accéder à l'espace de concentration et pour soumettre la séance finalisée, comment l'état `SESSION_REVIEW` s'articule-t-il entre l'interface plein écran et le serveur Express, et comment les accès non autorisés sont-ils traités ?
- **Pourquoi c'est important** : La spécification détaille la composition plein écran de l'écran Focus sans barres de navigation et l'état `SESSION_REVIEW` avec champ de notes facultatif, mais ne formalise ni la route Express de consultation, ni le point d'ancrage dans la page de la compétence, ni l'endpoint POST d'enregistrement définitif, ni le code HTTP en cas d'accès à une compétence inexistante ou appartenant à un autre utilisateur (FR-020).
- **Réponse par défaut proposée** :
  1. *Matrice des routes HTTP Express* :
     - `GET /competences/:id/focus` : route d'accès à l'espace de concentration immersif plein écran (`100vw × 100dvh`). Cette vue utilise un gabarit dédié (`layoutFocus`) sans l'en-tête ni le pied de page globaux du site (FR-001), et injecte dans la page le jeton anti-CSRF, le titre de la compétence, l'identifiant et les cumuls actuels.
     - `POST /competences/:id/focus/enregistrer` : route de traitement de fin de séance recevant `client_session_id`, `duration_seconds`, `notes` (facultatif) et `_csrf`. En cas de succès, le serveur purge côté client via une réponse appropriée et effectue une redirection HTTP 303 vers la vue détaillée `GET /competences/:id`.
  2. *Contrôle d'accès et sécurité (FR-020)* :
     - Si l'utilisateur n'est pas authentifié : redirection HTTP 303 vers `/connexion?returnTo=/competences/:id/focus`.
     - Si la compétence n'existe pas ou appartient à un autre utilisateur : renvoi d'une réponse HTTP 404 (Not Found) sans divulgation d'information sur les ressources tierces, en conformité stricte avec la politique de cloisonnement du projet.
  3. *Transition vers l'état `SESSION_REVIEW`* : Le passage en `SESSION_REVIEW` s'opère côté client dans le DOM de l'écran plein écran lors du clic sur « Terminer » : le chronomètre se fige définitivement, l'affichage bascule sur le bilan récapitulatif (durée de travail nette formatée, nouveau cumul prévisionnel, progression vers 20h) et présente un formulaire HTML standard contenant un champ `<textarea name="notes" maxlength="1000">`, les champs cachés (`_csrf`, `client_session_id`, `duration_seconds`) et le bouton d'enregistrement définitif.
  4. *Intégration dans l'interface de la compétence* : La page de détail `GET /competences/:id` enrichit son bloc d'action principal avec un lien d'accès proéminent : `<a href="/competences/${skill.id}/focus" class="btn btn-primary">Démarrer une session Focus</a>`.
- **Impact** : Fournit un contrat d'interface HTTP complet et vérifiable par tests Supertest, garantit la protection CSRF sur l'enregistrement des séances, sécurise l'accès aux seules compétences de l'utilisateur connecté, et assure une transition fluide et accessible vers le récapitulatif.

---

### Question 3 : Mécanisme de persistance locale, synchronisation multi-onglets et élimination des dérives temporelles (FR-012, FR-013, FR-014, SC-001, SC-004)

- **Question** : Quel mécanisme de stockage et d'événements navigateur doit être mis en œuvre pour persister l'état et synchroniser plusieurs onglets en temps réel, quelle est la structure de l'état local, et comment garantir une dérive temporelle strictement égale à zéro (SC-001) lors des pauses et des rafraîchissements de page ?
- **Pourquoi c'est important** : Les critères FR-012 et SC-001 exigent une précision absolue sans dérive même après plusieurs heures ou rechargements de page (`F5`), tandis que FR-013 impose la synchronisation en temps réel entre plusieurs onglets sur la même compétence, et FR-014 impose la récupération sans plantage en cas de corruption des données. L'utilisation d'un simple compteur incrémenté par `setInterval` accumulerait des dérives considérables lors des mises en veille du navigateur ou de la bascule d'onglets en arrière-plan.
- **Réponse par défaut proposée** :
  1. *Support de persistance et synchronisation* : Utiliser exclusivement `window.localStorage` combiné à l'écouteur d'événements natif `window.addEventListener("storage", ...)` (zéro dépendance externe, synchronisation instantanée multi-onglets au sein de la même origine). La clé est isolée par compétence : `pawse_focus_${skillId}`.
  2. *Structure du modèle d'état local sérialisé* :
     ```typescript
     interface LocalFocusState {
       sessionId: string;                      // UUID v4 unique généré au démarrage
       skillId: string;
       state: 'FOCUS_RUNNING' | 'PAUSED_MANUAL' | 'BREAK_RUNNING' | 'SESSION_REVIEW';
       workAccumulatedSeconds: number;         // Secondes de travail effectif validées hors segment courant
       breakAccumulatedSeconds: number;        // Secondes de repos validées hors segment courant
       currentSegmentStartTime: number | null; // Date.now() en ms du début du segment actif
       lastUpdatedAt: number;                  // Date.now() en ms de la dernière écriture
     }
     ```
  3. *Calcul temporel sans dérive (SC-001)* : Le temps effectif de travail affiché et cumulé est calculé à partir d'horodatages réels (`Date.now()`) :
     - En état `FOCUS_RUNNING` : `durée = workAccumulatedSeconds + Math.floor((Date.now() - currentSegmentStartTime) / 1000)`.
     - Lors d'une transition vers `PAUSED_MANUAL` ou `BREAK_RUNNING` : le segment actif est clos, la différence `Math.floor((Date.now() - currentSegmentStartTime) / 1000)` est ajoutée à `workAccumulatedSeconds`, et `currentSegmentStartTime` est réinitialisé.
     - En pause ou sur l'écran Break, aucun temps n'est ajouté à `workAccumulatedSeconds` (SC-002).
     - Lors d'un rafraîchissement (`F5`) ou d'une réouverture d'onglet, l'état est rechargé et le temps écoulé est immédiatement recalculé sans perte ni décalage.
  4. *Résilience et assainissement (FR-014)* : Au chargement, la lecture de `localStorage` est encapsulée dans un bloc `try/catch`. Si le JSON est invalide, si la structure est incohérente, ou si `skillId` ne correspond pas à la compétence courante, la clé est automatiquement purgée (`localStorage.removeItem`) et une session neuve est initialisée sans bloquer l'interface.
  5. *Purge définitive (FR-018)* : Dès que le formulaire de fin de séance est soumis ou que la séance est abandonnée, `localStorage.removeItem(pawse_focus_${skillId})` est exécuté.
- **Impact** : Élimine toute dérive temporelle cumulative liée à l'ordonnancement JavaScript (SC-001), permet une synchronisation multi-onglets native sans complexité réseau (WebSockets), et assure une robustesse totale face aux fermetures inopinées de navigateur ou aux corruptions locales.

---

### Question 4 : Seuils de durée minimale, action « Terminer la journée » et modalité d'abandon sans enregistrement (FR-003, FR-008, Edge Cases)

- **Question** : Quelle est la durée minimale de travail requise pour enregistrer une séance de concentration, quel est le comportement exact du bouton « Terminer la journée » sur l'écran Break, et comment l'utilisateur peut-il abandonner une séance sans polluer la base de données ?
- **Pourquoi c'est important** : La section *Edge Cases* indique : « Si l'utilisateur déclenche « Terminer » immédiatement après avoir lancé le minuteur sans avoir accumulé de temps de travail effectif (0 seconde), le système signale qu'une séance doit comporter un temps effectif pour être consignée ou permet d'annuler sans polluer la base de données ». Par ailleurs, l'écran Break (FR-008) comporte un bouton `Terminer la journée` alors que l'écran Focus (FR-003) comporte `Terminer`. Sans décision explicite, on ignore si « Terminer la journée » suit un flux différent et comment traiter les lancements accidentels de quelques secondes.
- **Réponse par défaut proposée** :
  1. *Comportement du bouton « Terminer la journée » (Écran Break)* : Le bouton `Terminer la journée` de l'écran Break partage la même sémantique et le même comportement que le bouton `Terminer` de l'écran Focus : il met fin à la session de travail et bascule directement l'interface vers l'écran de récapitulatif `SESSION_REVIEW`. Son libellé bienveillant et apaisant renforce la tonalité de déconnexion propre à l'écran de pause sans créer de divergence technique.
  2. *Seuil minimal d'enregistrement et gestion des temps insignifiants* :
     - Si le temps de travail accumulé est strictement nul (`duration_seconds === 0`) ou strictement inférieur à 60 secondes (`duration_seconds < 60`) lors de l'appui sur « Terminer » ou « Terminer la journée », le récapitulatif indique clairement qu'une séance nécessite au moins 1 minute de pratique pour être comptabilisée.
     - L'interface présente alors deux boutons explicites : « Reprendre le travail » (retour à l'écran Focus) et « Abandonner la séance ».
  3. *Procédure d'abandon sans pollution de la base* :
     - Un lien ou bouton discret « Abandonner la séance » est accessible sur l'écran Focus et sur l'écran de récapitulatif.
     - En cas d'abandon confirmé, le minuteur s'arrête, la clé `localStorage` de la session est immédiatement supprimée, aucune requête réseau d'enregistrement n'est envoyée au serveur, et l'utilisateur est redirigé proprement vers la page de la compétence `GET /competences/:id`.
- **Impact** : Prévient la pollution de la base de données SQLite par des micro-séances non significatives (quelques secondes), clarifie l'ergonomie de l'écran Break, et offre une issue de secours naturelle et sans friction pour l'utilisateur en cas d'erreur de manipulation.

---

### Question 5 : Organisation, compilation et dégradation gracieuse du script client Vanilla TypeScript (FR-024, Constitution III, VII)

- **Question** : Où le code source TypeScript du minuteur doit-il résider dans le projet, quelle commande permet de le compiler en un fichier statique unique dans `public/js/focus-timer.js` sans framework, et quelle est la composition exacte du balisage de dégradation sans script (FR-024) ?
- **Pourquoi c'est important** : Le Principe III de la Constitution interdit les frameworks frontend et impose que tout script client soit écrit en TypeScript pur, compilé localement en un fichier statique unique sans CDN externe, avec obligation d'amélioration progressive permettant de consigner le temps même si JavaScript est désactivé. Actuellement, le dossier `public/` ne contient aucun script client (`public/js/` n'existe pas encore) et la configuration TypeScript du projet compile pour un environnement Node.js. Il est nécessaire de cadrer la chaîne de compilation et l'affichage de secours pour les utilisateurs sans script.
- **Réponse par défaut proposée** :
  1. *Architecture des fichiers client* :
     - Le code source TypeScript du minuteur réside dans `src/client/focus-timer.ts`.
     - Le fichier compilé résultant est généré sous `public/js/focus-timer.js` et servi statiquement par Express (`express.static(publicPath)`).
  2. *Pipeline de compilation sans dépendance superflue (Principe I et III)* :
     - Créer une configuration TypeScript dédiée au client `tsconfig.client.json` ciblant ES2022 et le DOM (`"lib": ["ES2022", "DOM"]`, `"module": "ES2022"`, `"strict": true`, `"outFile": "public/js/focus-timer.js"` ou compilation ciblée vers `public/js/`).
     - Ajouter les scripts dans `package.json` : `"build:client": "tsc -p tsconfig.client.json"` et orchestrer `build` complet via `"build": "npm run build:client && tsc -p tsconfig.build.json"`.
     - Intégrer la vérification du code client dans la commande d'assurance qualité `npm run typecheck`.
  3. *Mise en œuvre de la dégradation sans script (FR-024, SC-008)* :
     - La vue serveur `GET /competences/:id/focus` intègre une section sémantique `<noscript>` stylisée selon la charte graphique PAWSE (fond crème, bordure charbon, typographie Manrope).
     - Si JavaScript est désactivé, le conteneur dynamique du minuteur reste masqué et l'élément `<noscript>` affiche un message chaleureux : « Le minuteur interactif immersif requiert l'activation de JavaScript dans votre navigateur. Pour consigner vos heures de travail sans script, vous pouvez utiliser la saisie manuelle. »
     - Un bouton d'action directe au style contrasté invite l'utilisateur à rejoindre le formulaire traditionnel : `<a href="/competences/${skill.id}#ajouter-seance" class="btn btn-primary">Consigner une séance manuellement</a>`.
- **Impact** : Respecte scrupuleusement la Constitution du projet (Principe I, III et VII : zéro framework, zéro CDN, typage strict, SSR prioritaire), garantit une dégradation gracieuse fonctionnelle pour 100 % des utilisateurs sans JavaScript (SC-008), et établit un outillage de build robuste, léger et reproductible.
