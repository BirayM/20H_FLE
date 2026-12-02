# Rapport d'analyse de spécification : Minuteur Focus plein écran, écran Break et enregistrement des séances

**Feature**: `005-focus-timer-sessions`  
**Dossier analysé**: `specs/005-focus-timer-sessions/`  
**Date**: 2026-12-02  
**Statut**: Validé pour implémentation (0 anomalie critique, 0 anomalie élevée, 3 points d'attention moyens, 4 points faibles)  

---

## 1. Synthèse globale

L'analyse croisée et systématique des artefacts de la feature `005-focus-timer-sessions` (`spec.md`, `plan.md`, `tasks.md`, `data-model.md`, `contracts/http-api.md`, `contracts/http-api.yaml`, `clarifications.md`, `research.md`, `quickstart.md` et `checklists/requirements.md`) au regard de la Constitution du projet (`.specify/memory/constitution.md`) démontre une **remarquable cohérence d'ingénierie**, une **fidélité totale à la charte visuelle PAWSE** et une **parfaite adéquation avec les principes fondateurs de 20H-FLE**.

- **Conformité constitutionnelle** : 100 % (les 7 principes fondamentaux sont rigoureusement respectés : zéro nouvelle dépendance npm, compilation client directe par `tsc` sans bundler, TDD systématique avec tests en échec préalable, architecture SSR-First avec secours `<noscript>`, sécurité défensive avec étanchéité 404, protection anti-CSRF, idempotence stricte via index SQLite partiel, polices auto-hébergées, JetBrains Mono Light, respect strict des tokens CSS de `design/tokens.css` et exclusion totale de l'orange en couleur de texte).
- **Couverture des exigences fonctionnelles et critères de succès** : 100 % (les 24 exigences fonctionnelles `FR-001` à `FR-024` et les 8 critères de succès `SC-001` à `SC-008` sont formellement couverts par les 38 tâches planifiées).
- **Ordonnancement et organisation des tâches** : Approche TDD stricte (tâches de tests systématiquement rédigées et validées échouantes avant le code d'implémentation), découpage par user story garantissant un MVP autonome dès l'US1, dépendances fondamentales de persistance et modèle verrouillées en amont (Phase 2), et opportunités de parallélisme (`[P]`) clairement documentées.
- **Anomalies critiques** : 0 (aucun blocage architectural, aucune régression sur l'existant, aucune violation constitutionnelle).
- **Points d'attention identifiés** : 7 constats d'amélioration (0 critique, 0 élevé, 3 moyens, 4 faibles) portant principalement sur la configuration de compilation client (`rootDir`), la propagation de `duration_seconds` sur les séances manuelles, le comportement du raccourci clavier `Espace` face aux boutons, et des précisions contractuelles d'erreur HTTP.

---

## 2. Tableau d'analyse des constats (Findings)

| ID | Catégorie | Sévérité | Emplacement(s) | Résumé | Recommandation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **U1** | Underspecification | **MEDIUM** | `tasks.md`: T001<br>`tsconfig.client.json`<br>`clarifications.md`: Q5 | **Défaut de configuration explicite de `rootDir` dans `tsconfig.client.json` pour la compilation client** : T001 spécifie `outDir: "public/js"` et `include: ["src/client/**/*"]` sans expliciter `rootDir: "src/client"`. Selon le comportement de `tsc`, la structure de dossier source peut être préservée dans la sortie, générant `public/js/client/focus-timer.js` au lieu du fichier unique attendu `public/js/focus-timer.js`. | Ajouter expressément `"rootDir": "src/client"` dans `tsconfig.client.json` afin de garantir que `src/client/focus-timer.ts` compile directement et de manière déterministe en `public/js/focus-timer.js`. |
| **U2** | Underspecification | **MEDIUM** | `tasks.md`: T006<br>`models/practice-session.ts`<br>`clarifications.md`: Q1<br>`research.md`: § 1 | **Omission de la mise à jour explicite de `createPracticeSession` et `updatePracticeSession` pour les séances manuelles** : `clarifications.md` (Q1) et `research.md` (§ 1) stipulent que pour les séances manuelles, `duration_seconds` est initialisé à `duration_minutes * 60`. Or, T006 mentionne `createFocusPracticeSession` mais omet d'expliciter la mise à jour des fonctions existantes de saisie manuelle. Sans cela, les nouvelles séances manuelles inséreraient `duration_seconds = NULL`. | S'assurer lors de la réalisation de T006 que `createPracticeSession` et `updatePracticeSession` renseignent également la colonne `duration_seconds = durationMinutes * 60` pour préserver l'uniformité du stockage SQLite. |
| **U3** | Underspecification | **MEDIUM** | `tasks.md`: T010, T014<br>`spec.md`: FR-004, US1 AC 4<br>`src/client/focus-timer.ts` | **Inhibition du raccourci `Espace` lors du focus clavier sur un bouton interactif** : T010 et T014 prévoient l'inhibition de la barre d'espace sur `textarea` et `input`. Or, dans un navigateur, appuyer sur `Espace` lorsqu'un bouton a le focus déclenche l'activation native de ce bouton (`click`). Si l'utilisateur est focalisé au clavier sur « Prendre une pause » ou « Terminer » et appuie sur Espace, cela déclencherait à la fois l'action du bouton et la bascule de pause globale (`PAUSE_TOGGLE`). | Dans le gestionnaire d'événement clavier de `focus-timer.ts`, ignorer la touche Espace si `event.target` est un élément interactif (`input`, `textarea`, `button`, `select`). |
| **I1** | Inconsistency | **LOW** | `contracts/http-api.yaml`: L100-112<br>`contracts/http-api.md`: § 3.2<br>`tasks.md`: T026 | **Précision du rendu de l'erreur HTTP 422 lors d'une durée invalide sur `POST .../enregistrer`** : Le schéma OpenAPI déclare une réponse 422 renvoyant `text/html`. Côté client, une durée < 60s est interceptée par l'écran Review (`#review-warning-short`), rendant une soumission < 60s exceptionnelle (rejeu manuel ou contournement script). La spécification ne formalise pas si l'erreur 422 renvoie une page d'erreur SSR ou re-restitue la vue Focus. | Retourner une page d'erreur HTML accessible avec code 422 ou re-rendre la vue Focus en signalant l'invalidité des données. |
| **A1** | Ambiguity | **LOW** | `clarifications.md`: Q1<br>`tasks.md`: T006<br>`data-model.md`: § 5.1 | **Redondance du seuil d'arrondi de 30 secondes face au seuil minimal de 60 secondes** : La clarification Q1 et la tâche T006 mentionnent un minimum de 1 minute si `duration_seconds >= 30`. Or, la validation métier rejette strictement toute séance de moins de 60 secondes (`HTTP 422`). Par conséquent, aucune séance de moins de 60 secondes n'est jamais persistée en base depuis le minuteur. | Conserver la formule `Math.round(duration_seconds / 60)` pour la robustesse intrinsèque du modèle, tout en notant que le filtre 422 garantit toujours `duration_seconds >= 60`. |
| **A2** | Ambiguity | **LOW** | `contracts/http-api.md`: § 3.1<br>`tasks.md`: T018<br>`design/mascot/sommeil.svg` | **Modalité d'injection du SVG de la mascotte officielle dans l'écran Break** : `contracts/http-api.md` indique `<!-- SVG inline de sommeil.svg -->` et T018 mentionne « sommeil.svg intégrée en SVG inline sur socle couleur sable ». L'injection directe des balises `<svg>` au lieu d'une balise `<img>` évite une requête réseau supplémentaire, garantit le fonctionnement hors-ligne et permet d'utiliser les tokens CSS sur les éléments SVG. | Privilégier l'injection directe du balisage `<svg>` inline dans la vue SSR `src/views/skills/focus.ts`. |
| **D1** | Duplication | **LOW** | `spec.md`: FR-017, SC-003<br>`clarifications.md`: Q1<br>`data-model.md`: § 1, § 5.2<br>`research.md`: § 1 | **Multiples descriptions de l'idempotence stricte à 100% via `client_session_id`** : Le mécanisme d'idempotence est décrit sous plusieurs angles dans `spec.md`, `clarifications.md`, `data-model.md` et `research.md`. | Maintenir cette granularité car elle garantit que l'idempotence est comprise et appliquée uniformément au niveau du client, du service HTTP et du schéma SQLite. |

---

## 3. Tableau de couverture des exigences (Coverage Summary Table)

| Clé d'exigence | Statut | Tâches associées | Analyse de couverture |
| :--- | :---: | :--- | :--- |
| `FR-001` (Écran immersif plein écran 100vw × 100dvh) | **Couvert** | T008, T011, T013 | Vue plein écran `layoutFocus` sans barres globales, viewport bloqué à 100vw × 100dvh. |
| `FR-002` (Structure en 3 zones sans espace vide) | **Couvert** | T008, T011 | Zone haute (PAWSE, compétence, pastille, Deep Focus), zone centrale (chrono géant), zone basse (actions, cumul). |
| `FR-003` (Commandes d'action accessibles) | **Couvert** | T011, T014 | Trio de boutons Pause/Reprendre (orange), Prendre une pause, Terminer. |
| `FR-004` (Raccourci clavier barre d'espace) | **Couvert** | T010, T014 | Écouteur global `keydown` alternant marche/pause avec inhibition hors contrôles de texte. |
| `FR-005` (Machine à états finis à 4 états) | **Couvert** | T010, T014, T017, T020, T027 | États `FOCUS_RUNNING`, `PAUSED_MANUAL`, `BREAK_RUNNING`, `SESSION_REVIEW` mutuellement exclusifs. |
| `FR-006` (Précision à la seconde et durée dérivée) | **Couvert** | T003, T005, T006, T022, T025 | Colonne `duration_seconds` en base (source de vérité) et calcul de `duration_minutes`. |
| `FR-007` (Sanctuarisation du temps de pause) | **Couvert** | T010, T014, T017, T020 | `workAccumulatedSeconds` non incrémenté lors des états `PAUSED_MANUAL` et `BREAK_RUNNING` (0s de repos cumulée). |
| `FR-008` (Écran Break asymétrique avec mascotte) | **Couvert** | T016, T018, T019 | Composition 60% crème (chrono repos, messages) / 40% vert sauge (`sommeil.svg` sur socle sable). |
| `FR-009` (Adaptation responsive mobile de Break) | **Couvert** | T019 | Grille CSS basculant en une colonne verticale continue sur écran < 768px sans défilement horizontal. |
| `FR-010` (Mode Deep Focus épuré) | **Couvert** | T016, T017, T019, T020 | Classe `.is-deep-focus` masquant les zones haute et basse pour ne laisser que le chronomètre monumental. |
| `FR-011` (Sortie Deep Focus Échap/D, insensible au survol) | **Couvert** | T016, T017, T020 | Gestion explicite des touches `Échap` et `D`, maintien du mode au survol ou déplacement de la souris. |
| `FR-012` (Persistance locale résiliente sans dérive) | **Couvert** | T023, T027 | Stockage dans `localStorage` sous `pawse_focus_${skillId}`, calcul par horodatages absolus `Date.now()`. |
| `FR-013` (Synchronisation multi-onglets en temps réel) | **Couvert** | T023, T027 | Écouteur natif `window.onstorage` propageant les transitions d'état entre tous les onglets ouverts. |
| `FR-014` (Récupération gracieuse en cas de corruption) | **Couvert** | T023, T027 | Bloc `try/catch` à la désérialisation, assainissement défensif et purge automatique si JSON corrompu. |
| `FR-015` (Écran de récapitulatif SESSION_REVIEW) | **Couvert** | T022, T024, T027 | Affichage durée nette d'effort, nouveau cumul calculé et projection d'heures restantes vers 20h. |
| `FR-016` (Champ de notes réflexives facultatif) | **Couvert** | T022, T024, T025, T026 | Champ `<textarea name="notes" maxlength="1000">`, assainissement serveur et persistance. |
| `FR-017` (Idempotence stricte via client_session_id) | **Couvert** | T003, T005, T006, T022, T025, T026 | UUID v4 client, index d'unicité partiel SQLite, interception des doublons avec redirection 303 sans doublon. |
| `FR-018` (Purge intégrale des données locales) | **Couvert** | T023, T027 | Exécution de `localStorage.removeItem(key)` dès la soumission du formulaire ou l'abandon de la séance. |
| `FR-019` (Actualisation cumul et badge dès 72 000s) | **Couvert** | T004, T007, T022, T025 | Sommation en secondes `SUM(COALESCE(...))` et insertion atomique du badge dès que totalSeconds >= 72000. |
| `FR-020` (Contrôle d'accès strict, rejet 404 tiers) | **Couvert** | T008, T013, T022, T026 | Vérification `skill.userId === req.session.userId`, réponse 404 unifiée sans fuite de métadonnées. |
| `FR-021` (Pilotage clavier et indicateur de focus visible) | **Couvert** | T010, T014, T020, T029, T031, T037 | Tous les boutons atteignables par tabulation, style `:focus-visible` net (outline 3px solid var(--charbon)). |
| `FR-022` (Restitution vocale restreinte aux transitions) | **Couvert** | T029, T030, T032 | Conteneur `#focus-announcer` avec `aria-live="polite"`, chronomètres visuels dotés de `aria-hidden="true"`. |
| `FR-023` (Titre d'onglet dynamique HH:MM:SS) | **Couvert** | T029, T032 | Mise à jour continue de `document.title` sous la forme « HH:MM:SS - [Compétence] \| PAWSE ». |
| `FR-024` (Secours noscript avec lien vers saisie manuelle) | **Couvert** | T029, T030, T031 | Balise sémantique `<noscript>` sur fond crème invitant l'utilisateur vers la consignation manuelle. |
| `SC-001` (Temps d'effort réel à la seconde, 0s de dérive) | **Couvert** | T010, T014, T035 | Calcul déterministe via horodatages absolus `Date.now()`, vérifié par tests unitaires chronométrés. |
| `SC-002` (0 seconde de pause comptabilisée au cumul) | **Couvert** | T017, T020, T035 | Tests automatisés validant l'étanchéité stricte entre temps de repos et `workAccumulatedSeconds`. |
| `SC-003` (100% d'idempotence sur soumissions multiples) | **Couvert** | T003, T022, T025, T035 | Tests Supertest envoyant deux requêtes concurrentes avec le même `client_session_id` (0 doublon). |
| `SC-004` (100% restauration d'état après F5 ou réouverture) | **Couvert** | T023, T027, T035 | Tests unitaires de sérialisation / désérialisation locale et reprise exacte de session. |
| `SC-005` (100% commandes manipulables au clavier) | **Couvert** | T029, T031, T037 | Contrôle de focusabilité, raccourcis et absence de piège au clavier. |
| `SC-006` (Annonces vocales restreintes aux transitions) | **Couvert** | T029, T030, T032 | Vérification du balisage ARIA interdisant les annonces vocales cadencées à chaque seconde. |
| `SC-007` (Attribution badge 20h dès 72 000 secondes) | **Couvert** | T004, T007, T022, T025 | Tests vérifiant l'attribution atomique du badge à 72 000s et la conservation en cas de suppression de séance. |
| `SC-008` (100% guidage sans script vers saisie manuelle) | **Couvert** | T029, T030, T031 | Test de rendu HTML vérifiant la présence et la visibilité du bloc `<noscript>`. |

---

## 4. Alignement Constitutionnel

L'alignement de la feature `005-focus-timer-sessions` avec les 7 principes fondamentaux de la Constitution du projet (`.specify/memory/constitution.md`) est **total, rigoureux et sans dérogation**.

| Principe Constitutionnel | Statut | Analyse de conformité |
| :--- | :---: | :--- |
| **I. Simplicité et Frugalité (KISS, YAGNI, Dépendances Justifiées)** | **CONFORME** | ZÉRO nouvelle dépendance npm ajoutée au projet. Compilation TypeScript du client via `tsc` directement sans bundler lourd (Webpack/Vite). Synchronisation multi-onglets native via `localStorage` et `window.onstorage` (aucun WebSocket superflu). |
| **II. Tests Automatisés Obligatoires (NON-NÉGOCIABLE)** | **CONFORME** | Approche TDD systématique : chaque phase comporte ses tâches de tests (`tests/focus.test.ts`, `tests/db.test.ts`, `tests/skills.test.ts`) rédigées et validées échouantes avant le développement. 100% exécutables via `npm test`. |
| **III. Rendu Serveur & Amélioration Progressive (SSR-First)** | **CONFORME** | Architecture SSR prioritaire (`layoutFocus`). JavaScript client strictement limité au minuteur interactif en Vanilla TypeScript pur compilé localement (`public/js/focus-timer.js`). Secours `<noscript>` guidant vers la saisie manuelle fonctionnelle sans script. |
| **IV. Sécurité Défensive & Protection des Données (Security by Design)** | **CONFORME** | Jeton anti-CSRF obligatoire sur `POST /competences/:id/focus/enregistrer` (rejet 403). Cloisonnement strict (`WHERE user_id = ?`) et rejet 404 unifié sans fuite. Idempotence verrouillée au niveau du moteur SQLite via index unique partiel. |
| **V. Accessibilité Universelle & Standardisation Temporelle** | **CONFORME** | Annonces vocales `aria-live="polite"` circonscrites aux seules transitions d'état majeures (0 pollution sonore à la seconde, `aria-hidden="true"` sur les compteurs). Navigation clavier intégrale avec `:focus-visible`. Horodatages traités en UTC. |
| **VI. Code Lisible & Documentation du « Pourquoi »** | **CONFORME** | TypeScript en mode strict (`strict: true`, `noUncheckedIndexedAccess: true`). Machine à états finis explicite et déterministe. Documentation claire de la formule d'horodatages réels contre le throttling de `setInterval`. |
| **VII. Direction Artistique & Système de Design** | **CONFORME** | Utilisation exclusive des tokens de `tokens.css` (`--taille-chrono-focus`, `--creme`, `--charbon`, `--orange`, `--sauge`, `--sable`). Orange strictement réservé aux actions principales (jamais en couleur de texte). Chiffres en JetBrains Mono Light auto-hébergée. Mascotte officielle `sommeil.svg` sur socle sable. Respect de `prefers-reduced-motion`. |

---

## 5. Tâches non rattachées (Unmapped Tasks)

**Aucune tâche orpheline**. L'intégralité des 38 tâches (T001 à T038) est clairement ordonnancée et rattachée :
- soit à l'infrastructure partagée et configuration de compilation (Phase 1, T001-T002) ;
- soit au socle relationnel bloquant et modèles de persistance (Phase 2, T003-T007) ;
- soit directement aux User Stories cibles ([US1] T008-T015, [US2] T016-T021, [US3] T022-T028, [US4] T029-T033) ;
- soit à l'assurance qualité transversale, typage strict et conformité design (Phase 7 - Polish, T034-T038).

---

## 6. Métriques de Spécification

- **Nombre total d'exigences (FR + SC)** : 32 (24 exigences fonctionnelles + 8 critères de succès)
- **Nombre total de tâches planifiées** : 38
- **Taux de couverture des exigences** : 100 % (32/32 exigences couvertes par >= 1 tâche)
- **Nombre d'ambiguïtés recensées** : 2 (A1 - faible, A2 - faible)
- **Nombre de duplications recensées** : 1 (D1 - faible)
- **Nombre d'incohérences / écarts recensés** : 1 (I1 - faible)
- **Nombre de sous-spécifications recensées** : 3 (U1 - moyen, U2 - moyen, U3 - moyen)
- **Nombre d'anomalies critiques** : 0
- **Nombre d'anomalies élevées** : 0

---

## 7. Prochaines Actions (Next Actions)

Le dossier de spécification de la feature `005-focus-timer-sessions` est **complet, solide et prêt pour l'implémentation** (`/speckit.implement`).

1. **Recommandations pratiques lors de l'implémentation** :
   - **T001 (`tsconfig.client.json`)** : Ajouter `"rootDir": "src/client"` dans le fichier de configuration pour s'assurer que `tsc` compile vers `public/js/focus-timer.js` sans sous-dossier `client/`.
   - **T006 (`src/models/practice-session.ts`)** : Veiller à ce que `createPracticeSession` et `updatePracticeSession` initialisent ou mettent à jour `duration_seconds = durationMinutes * 60` pour les saisies manuelles.
   - **T014 (`src/client/focus-timer.ts`)** : Vérifier que le gestionnaire d'événement de la touche `Espace` exclut formellement les éléments interactifs (`input`, `textarea`, `button`, `select`) pour éviter toute activation accidentelle.
   - **T018 (`src/views/skills/focus.ts`)** : Injecter le SVG de la mascotte `sommeil.svg` en ligne directement dans le balisage SSR de l'écran Break.

---

## 8. Proposition de remédiation

Souhaitez-vous que je propose des suggestions concrètes d'ajustement pour les points d'attention relevés ci-dessus (notamment U1, U2 et U3) avant de lancer l'implémentation ?
