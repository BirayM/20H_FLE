---
description: "Task list for 005-focus-timer-sessions feature implementation"
---

# Tasks: Minuteur Focus plein écran, écran Break et enregistrement des séances

**Input**: Design documents from `/specs/005-focus-timer-sessions/`  
**Prerequisites**: [plan.md](plan.md) (required), [spec.md](spec.md) (required for user stories), [research.md](research.md), [data-model.md](data-model.md), [contracts/http-api.md](contracts/http-api.md), [contracts/http-api.yaml](contracts/http-api.yaml), [quickstart.md](quickstart.md), [clarifications.md](clarifications.md)  
**Tests**: Inclus et obligatoires (mandatés par le Principe II de la Constitution et exigés par l'utilisateur avec l'approche TDD : les tâches de tests sont systématiquement placées avant les tâches de code correspondantes et doivent échouer avant l'implémentation).  
**Organization**: Tâches découpées par user story afin de garantir une implémentation incrémentale et des tests indépendants pour chaque phase.

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]** : Tâche exécutable en parallèle (fichiers distincts, aucune dépendance non résolue)
- **[Story]** : Identifiant de la user story cible ([US1], [US2], [US3], [US4]) — requis uniquement pour les phases de user stories
- Les chemins de fichiers exacts sont systématiquement inclus dans les descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Préparation de l'outillage de compilation TypeScript client et mise à jour des scripts de construction sans ajout de nouvelle dépendance (respect strict du Principe I et III de la Constitution)

- [ ] T001 [P] Créer la configuration TypeScript dédiée au client dans tsconfig.client.json avec les options exactes : « target: "ES2022", module: "ES2022", moduleResolution: "NodeNext", lib: ["ES2022", "DOM", "DOM.Iterable"], strict: true, noUncheckedIndexedAccess: true, skipLibCheck: true, outDir: "public/js", include: ["src/client/**/*"] »
- [ ] T002 Mettre à jour package.json pour intégrer les scripts de build et de vérification du client : « "build:client": "tsc -p tsconfig.client.json" », « "build": "npm run build:client && tsc -p tsconfig.build.json" », et actualiser « "typecheck": "tsc --noEmit && tsc -p tsconfig.client.json --noEmit" »

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Évolution du schéma SQLite (`practice_sessions`), modèles de données avec précision en secondes, garantie d'idempotence et calcul d'agrégation vers le badge des 20 heures

**⚠️ CRITICAL**: Aucune user story ne peut débuter tant que cette phase fondamentale n'est pas intégralement achevée et validée.

### Tests for Foundation (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [ ] T003 [P] Écrire les tests unitaires pour la migration SQLite et l'index d'idempotence dans tests/db.test.ts (vérifiant l'ajout des colonnes duration_seconds INTEGER et client_session_id TEXT à practice_sessions, la création de l'index unique partiel idx_practice_sessions_client_session_id sur practice_sessions(client_session_id) WHERE client_session_id IS NOT NULL, et la conversion rétrocompatible duration_seconds = duration_minutes * 60 pour les enregistrements où duration_seconds est NULL)
- [ ] T004 [P] Écrire les tests unitaires pour les calculs de progression en secondes et le seuil de badge à 72 000s dans tests/skills.test.ts (vérifiant TARGET_FOCUS_SECONDS = 72_000, TARGET_FOCUS_MINUTES = 1_200, la sommation totalSeconds = SUM(COALESCE(duration_seconds, duration_minutes * 60)), le calcul de remainingSeconds, remainingMinutes, percentage, clampedPercentage, et le déblocage du badge dès que totalSeconds >= 72000)

### Implementation for Foundation

- [ ] T005 Enrichir l'initialisation du schéma DDL dans src/db/schema.ts avec la migration idempotente et les contraintes exactes du data-model : « ALTER TABLE practice_sessions ADD COLUMN duration_seconds INTEGER; ALTER TABLE practice_sessions ADD COLUMN client_session_id TEXT; CREATE UNIQUE INDEX IF NOT EXISTS idx_practice_sessions_client_session_id ON practice_sessions(client_session_id) WHERE client_session_id IS NOT NULL; Rétrocompatibilité : UPDATE practice_sessions SET duration_seconds = duration_minutes * 60 WHERE duration_seconds IS NULL; »
- [ ] T006 [P] Mettre à jour le modèle de données des séances dans src/models/practice-session.ts avec les contraintes exactes du data-model : « id: TEXT NOT NULL PRIMARY KEY (UUID v4 serveur); skill_id: TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE; duration_minutes: INTEGER NOT NULL (>= 0, calculé par Math.round(duration_seconds / 60) avec minimum de 1 si duration_seconds >= 30); duration_seconds: INTEGER NULL (legacy >= 0, source de vérité en secondes); client_session_id: TEXT NULL (UUID v4 client, UNIQUE via index partiel); session_date: TEXT NOT NULL ISO 8601 (YYYY-MM-DD UTC); notes: TEXT NULL (longueur <= 1000); created_at: TEXT NOT NULL ISO 8601 UTC; updated_at: TEXT NOT NULL ISO 8601 UTC; fonctions findPracticeSessionByClientSessionId, createFocusPracticeSession, sumPracticeSecondsBySkillId »
- [ ] T007 [P] Mettre à jour le service des compétences dans src/services/skills.ts avec les types et calculs du data-model : « TARGET_FOCUS_SECONDS = 72_000; TARGET_FOCUS_MINUTES = 1_200; interface SkillProgressDetailed { totalSeconds: number; totalMinutes: number; remainingSeconds: number; remainingMinutes: number; percentage: number; clampedPercentage: number; isBadgeUnlocked: boolean; }; sommation unifiée des secondes totalSeconds = sumPracticeSecondsBySkillId(skillId); déblocage automatique du badge dans badges si totalSeconds >= 72_000 et badge non existant »

**Checkpoint**: Socle fondamental validé — l'implémentation des user stories peut débuter.

---

## Phase 3: User Story 1 - Conduite d'une séance de travail concentré en mode Focus plein écran (Priority: P1) 🎯 MVP

**Goal**: Permettre à un apprenant authentifié d'ouvrir l'espace Focus immersif plein écran (100vw × 100dvh) débarrassé des barres globales de navigation depuis la fiche compétence, de démarrer et mettre en pause le chronomètre monumental en JetBrains Mono Light sans aucune dérive temporelle via bouton ou barre d'espace.

**Independent Test**: Accéder à `GET /competences/:id/focus` avec un utilisateur propriétaire : la vue s'affiche en plein écran sans en-tête ni pied de page globaux, affiche le mot-symbole « PAWSE », le nom de la compétence, la pastille d'état dynamique (« En cours ») et le chronomètre monumental à 00:00:00. Un appui sur le bouton Pause ou la barre d'espace fige immédiatement le minuteur, bascule le libellé en « Reprendre » et la pastille en « En pause ». Un second appui reprend le comptage exactement là où il s'était arrêté sans dérive. Vérifier la redirection HTTP 303 vers `/connexion` pour les utilisateurs anonymes et le code HTTP 404 pour les compétences inexistantes ou appartenant à un tiers.

### Tests for User Story 1 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [ ] T008 [P] [US1] Écrire les tests d'intégration HTTP pour la route GET /competences/:id/focus dans tests/focus.test.ts (vérifiant le statut 200 OK pour l'utilisateur propriétaire, la redirection HTTP 303 vers /connexion?returnTo=/competences/:id/focus pour les anonymes, le code HTTP 404 Not Found si compétence inexistante ou appartenant à un tiers, la présence du jeton _csrf, le mot-symbole « PAWSE », le titre de la compétence, l'absence des barres d'en-tête et pied de page globales, et le conteneur principal #focus-app avec attribut data-skill-id)
- [ ] T009 [P] [US1] Écrire les tests d'intégration pour le bouton d'accès au minuteur Focus sur la vue détail dans tests/skills.test.ts (vérifiant la présence du lien a.btn-focus-launch pointant vers /competences/:id/focus dans le bloc d'actions d'en-tête de la fiche compétence)
- [ ] T010 [US1] Écrire les tests unitaires pour la machine à états de travail actif et pause manuelle dans tests/focus.test.ts (vérifiant l'état initial FOCUS_RUNNING, la transition PAUSE_TOGGLE vers PAUSED_MANUAL figeant workAccumulatedSeconds, la reprise vers FOCUS_RUNNING réinitialisant currentSegmentStartTime avec Date.now(), le calcul déterministe durée = workAccumulatedSeconds + Math.floor((Date.now() - currentSegmentStartTime) / 1000) garantissant 0 ms de dérive, et l'inhibition du raccourci Espace lors de la saisie dans un champ de texte)

### Implementation for User Story 1

- [ ] T011 [P] [US1] Créer la vue SSR plein écran et le gabarit dédié dans src/views/skills/focus.ts (générant layoutFocus occupant 100vw × 100dvh sans en-tête ni pied de page du site avec inclusion du script public/js/focus-timer.js, zone haute avec mot-symbole « PAWSE », titre de la compétence, pastille d'état dynamique #focus-status-badge et bouton Deep Focus #btn-toggle-deep, zone centrale avec chronomètre monumental time#focus-chrono-display calibré avec --taille-chrono-focus, zone basse avec projection vers 20h #focus-projection-text et trio de commandes #btn-pause-toggle, #btn-take-break, #btn-finish-focus)
- [ ] T012 [P] [US1] Enrichir la vue détaillée de la compétence dans src/views/skills/detail.ts avec le bouton d'action principale d'accès « Démarrer une session Focus » (<a href="/competences/${skill.id}/focus" class="btn btn-primary btn-focus-launch">Démarrer une session Focus</a>)
- [ ] T013 [US1] Enregistrer la route GET /competences/:id/focus dans src/app.ts avec middleware authGuard, contrôle de propriété de la compétence (HTTP 404 si inexistante ou tiers), injection du jeton anti-CSRF et des projections de progression, et rendu SSR via renderFocusView
- [ ] T014 [US1] Implémenter le cœur de la machine à états et du chronométrage sans dérive dans src/client/focus-timer.ts (gérant les états FOCUS_RUNNING et PAUSED_MANUAL, l'événement PAUSE_TOGGLE via clic sur #btn-pause-toggle ou touche Espace avec event.preventDefault() si focus hors textarea/input, le calcul d'horodatages réels sans dérive durée = workAccumulatedSeconds + Math.floor((Date.now() - currentSegmentStartTime) / 1000), et le rafraîchissement régulier de l'affichage time#focus-chrono-display au format HH:MM:SS)
- [ ] T015 [US1] Compiler le script client Vanilla TypeScript vers public/js/focus-timer.js via npm run build:client

**Checkpoint**: User Story 1 (MVP) complètement fonctionnelle et testable de façon autonome.

---

## Phase 4: User Story 2 - Prise de pause structurée (Break) et mode Deep Focus (Priority: P2)

**Goal**: Permettre à l'apprenant de basculer vers un écran de pause structurée asymétrique (60% crème / 40% vert sauge) avec chronomètre dédié et illustration apaisante de la mascotte endormie (`sommeil.svg`) sur socle sable, en garantissant que zéro seconde de pause n'est comptabilisée dans le travail, ou de basculer en mode Deep Focus épuré insensible au survol souris.

**Independent Test**: Depuis l'écran Focus, cliquer sur « Prendre une pause » : l'affichage bascule sur l'écran Break asymétrique avec son propre chronomètre de repos et l'illustration mascotte ; après 30s de pause, cliquer sur « Reprendre le travail » : le chronomètre de travail n'a pas bougé (0s de repos cumulée). Activer le mode Deep Focus via touche `D` ou bouton dédié : tous les éléments secondaires disparaissent au profit du chronomètre monumental et d'un contrôle de sortie ; le survol de souris ne quitte pas le mode ; l'appui sur `Échap` ou touche `D` restaure l'affichage normal.

### Tests for User Story 2 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [ ] T016 [P] [US2] Écrire les tests unitaires et de rendu pour l'écran Break et le mode Deep Focus dans tests/focus.test.ts (vérifiant la présence de la section #screen-break, de la disposition asymétrique 60/40, de l'illustration SVG inline design/mascot/sommeil.svg sur socle sable, des boutons #btn-resume-work et #btn-finish-day, du chronomètre indépendant time#break-chrono-display, et de la classe .is-deep-focus masquant les zones haute et basse)
- [ ] T017 [US2] Écrire les tests de transitions de machine à états pour la pause Break et l'isolation du temps de repos dans tests/focus.test.ts (vérifiant la transition TAKE_BREAK vers BREAK_RUNNING, la sanctuarisation stricte de workAccumulatedSeconds sans ajout d'aucune seconde de repos [SC-002], la reprise du travail RESUME_WORK vers FOCUS_RUNNING, la transition TOGGLE_DEEP_FOCUS activant isDeepFocus, et la sortie EXIT_DEEP_FOCUS via Échap, touche D ou bouton sans sortie au survol curseur)

### Implementation for User Story 2

- [ ] T018 [P] [US2] Intégrer la section HTML de l'écran Break et la mascotte dans src/views/skills/focus.ts (ajout de la section section.break-screen.hidden #screen-break avec colonne repos ~60% crème contenant le libellé « PAUSE STRUCTURÉE », le message bienveillant « Prenez un moment pour respirer », le chronomètre dédié time#break-chrono-display, les boutons #btn-resume-work et #btn-finish-day, et la colonne accompagnement visuel ~40% vert sauge var(--sauge) avec la mascotte sommeil.svg intégrée en SVG inline sur socle couleur sable var(--sable))
- [ ] T019 [P] [US2] Ajouter les styles CSS pour l'écran Break asymétrique, le responsive mobile et le mode Deep Focus dans public/css/app.css (mise en page grille/flex 60% fond crème var(--creme) / 40% fond vert sauge var(--sauge) sur écran >= 768px, pile verticale continue en une colonne sur mobile < 768px sans défilement horizontal, styles du mode .is-deep-focus masquant les zones haute et basse avec maintien du chronomètre monumental et du bouton de sortie discret, respect de prefers-reduced-motion)
- [ ] T020 [US2] Étendre la machine à états client dans src/client/focus-timer.ts pour gérer l'écran Break et le mode Deep Focus (implémentation de l'état BREAK_RUNNING avec chronomètre indépendant de pause, clôture du segment de pause sans incrémentation de workAccumulatedSeconds lors de RESUME_WORK ou FINISH_DAY, gestion de isDeepFocus via touche D, touche Échap ou clic bouton #btn-toggle-deep, en garantissant qu'aucun mouvement ou survol de souris ne quitte le mode Deep Focus)
- [ ] T021 [US2] Recompiler le script client Vanilla TypeScript vers public/js/focus-timer.js via npm run build:client

**Checkpoint**: User Stories 1 et 2 complètement fonctionnelles et testables indépendamment.

---

## Phase 5: User Story 3 - Récapitulatif, persistance résiliente et enregistrement anti-doublon vers l'objectif 20h (Priority: P3)

**Goal**: Fournir un récapitulatif de fin de séance complet (`SESSION_REVIEW`), persister l'état dans `localStorage` sous `pawse_focus_${skillId}` avec synchronisation multi-onglets via `storage`, récupérer gracieusement en cas de données corrompues, alerter si durée < 60s, et enregistrer définitivement la séance via `POST /competences/:id/focus/enregistrer` de manière strictement idempotente (100%) avec attribution automatique du badge des 20 heures dès 72 000 secondes.

**Independent Test**: Lancer une session, actualiser la page (`F5`) ou ouvrir un second onglet : la session se synchronise et continue sans perte ni dérive. Cliquer sur « Terminer » : le récapitulatif affiche la durée exacte, le cumul mis à jour et la projection. Si durée < 60s, l'alerte propose de reprendre ou abandonner sans écriture. Si durée >= 60s, soumettre le formulaire avec des notes d'apprentissage (max 1000 car.) : la séance est enregistrée, le `localStorage` est purgé, un clic multiple rapide ne crée aucun doublon (redirection 303 idempotente), et si le total atteint 72 000s, le badge est débloqué.

### Tests for User Story 3 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [ ] T022 [P] [US3] Écrire les tests d'intégration HTTP pour la route POST /competences/:id/focus/enregistrer dans tests/focus.test.ts (vérifiant le succès avec redirection HTTP 303 vers /competences/:id, la garantie d'idempotence stricte à 100% sur soumissions multiples avec le même client_session_id [redirection 303 sans doublon en base ni sur-comptabilisation], le rejet HTTP 422 si duration_seconds < 60 avec message « Une séance de travail nécessite au moins 1 minute de pratique effective pour être enregistrée. », le rejet HTTP 422 si duration_seconds > 86400, le rejet HTTP 403 si jeton _csrf manquant ou invalide, le rejet HTTP 404 si compétence inexistante ou tiers, l'assainissement et la troncature des notes à 1000 caractères, et l'attribution automatique atomique du badge des 20 heures dès que totalSeconds >= 72000)
- [ ] T023 [US3] Écrire les tests unitaires pour la persistance localStorage, la synchronisation multi-onglets et l'auto-réparation dans tests/focus.test.ts (vérifiant la sérialisation de LocalFocusState sous la clé pawse_focus_${skillId}, la restauration exacte après rechargement sans dérive temporelle, la synchronisation instantanée via l'événement storage sur window, la gestion défensive et purge automatique en cas de JSON corrompu ou skillId mismatch, et la purge de la clé localStorage lors de SUBMIT_SESSION ou ABANDON_SESSION)

### Implementation for User Story 3

- [ ] T024 [P] [US3] Intégrer la section HTML de récapitulatif de séance dans src/views/skills/focus.ts (ajout de la section section.review-screen.hidden #screen-review avec carte de récapitulatif .review-card, bloc d'avertissement durée < 60s #review-warning-short proposant #btn-review-resume et #btn-review-abandon, formulaire POST /competences/:id/focus/enregistrer #form-save-focus avec champs cachés _csrf, client_session_id #input-client-session-id, duration_seconds #input-duration-seconds, affichage du temps net #review-duration-text et du nouveau cumul #review-total-text, champ textarea#review-notes maxlength="1000", bouton submit #btn-submit-focus « Enregistrer ma séance » et bouton #btn-abandon-focus « Abandonner sans enregistrer »)
- [ ] T025 [US3] Implémenter le service d'enregistrement idempotent et de déblocage du badge dans src/services/skills.ts (validation stricte de FocusSessionInput avec clientSessionId au format UUID v4, durationSeconds entier entre 60 et 86400, notes assainies <= 1000 car., vérification d'existence préalable de clientSessionId pour retour idempotent immédiat sans réinsertion, insertion de practice_sessions avec duration_minutes = Math.round(durationSeconds / 60), calcul de totalSeconds = sumPracticeSecondsBySkillId(skillId) et insertion atomique du badge d'accomplissement si totalSeconds >= 72000)
- [ ] T026 [US3] Enregistrer la route POST /competences/:id/focus/enregistrer dans src/app.ts avec middlewares authGuard et csrfProtection, contrôle de propriété de la compétence (HTTP 404 si tiers ou non trouvée), gestion des erreurs HTTP 422 pour durée invalide, appel au service et redirection HTTP 303 See Other vers /competences/:id
- [ ] T027 [US3] Implémenter la persistance locale résiliente, la synchronisation multi-onglets et la clôture de séance dans src/client/focus-timer.ts (gérant le passage à SESSION_REVIEW sur clic #btn-finish-focus ou #btn-finish-day, l'affichage de l'alerte durée < 60s avec reprise ou abandon, la sauvegarde automatique dans localStorage sous la clé pawse_focus_${skillId}, l'écouteur window.onstorage synchronisant l'état entre onglets, la validation défensive réparant l'état corrompu, la purge définitive de localStorage.removeItem lors de la soumission du formulaire ou du clic abandon, et l'injection des valeurs cachées client_session_id et duration_seconds)
- [ ] T028 [US3] Recompiler le script client Vanilla TypeScript vers public/js/focus-timer.js via npm run build:client

**Checkpoint**: User Stories 1, 2 et 3 complètement fonctionnelles et testables indépendamment.

---

## Phase 6: User Story 4 - Accessibilité, restitution aux technologies d'assistance et dégradation sans script (Priority: P4)

**Goal**: Garantir une expérience universelle et accessible : annonces polies (`aria-live="polite"`) restreintes aux seules transitions d'état majeures (0 annonce à la seconde), chronomètres visuels balisés `aria-hidden="true"`, mise à jour dynamique du titre d'onglet `HH:MM:SS - [Compétence] | PAWSE`, pilotage clavier intégral avec focus visible net, et secours sémantique `<noscript>` guidant vers la saisie manuelle si JavaScript est désactivé.

**Independent Test**: Parcourir l'écran avec un lecteur d'écran : aucune annonce vocale répétitive n'est produite à la seconde, seules les bascules d'état (pause, reprise, fin) sont annoncées via `#focus-announcer`. Vérifier que `document.title` s'actualise dynamiquement. Naviguer au clavier seul : chaque contrôle présente un contour de focus contrasté (`outline: 3px solid var(--charbon)`). Désactiver JavaScript dans le navigateur : le bandeau `<noscript>` s'affiche lisiblement avec un bouton renvoyant vers `/competences/:id#ajouter-seance`.

### Tests for User Story 4 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [ ] T029 [P] [US4] Écrire les tests d'accessibilité ARIA, titre dynamique et dégradation sans script dans tests/focus.test.ts (vérifiant la présence du conteneur #focus-announcer avec aria-live="polite" et aria-atomic="true", la présence de aria-hidden="true" sur les chronomètres visuels pour interdire les annonces vocales à la seconde près, la mise à jour du document.title au format « HH:MM:SS - [Compétence] | PAWSE », la présence de la balise <noscript> avec message bienveillant et lien direct vers /competences/:id#ajouter-seance, et les règles CSS d'indicateur de focus visible)

### Implementation for User Story 4

- [ ] T030 [P] [US4] Enrichir le gabarit HTML de src/views/skills/focus.ts avec les attributs d'accessibilité et la balise noscript (ajout de l'élément div#focus-announcer.sr-only avec aria-live="polite" et aria-atomic="true", ajout de aria-hidden="true" sur time#focus-chrono-display et time#break-chrono-display, et intégration du composant noscript contenant le message bienveillant et le lien d'action directe <a href="/competences/${skill.id}#ajouter-seance" class="btn btn-primary">Consigner une séance manuellement</a>)
- [ ] T031 [P] [US4] Ajouter les styles CSS d'accessibilité clavier et de la bannière sans script dans public/css/app.css (application systématique de :focus-visible { outline: 3px solid var(--charbon); outline-offset: 2px; } sur tous les boutons interactifs, styles de la classe utilitaire .sr-only, et mise en forme de la bannière .noscript-banner sur fond crème avec bordure charbon var(--trait) et typographie Manrope)
- [ ] T032 [US4] Implémenter la restitution vocale non polluante et l'actualisation du titre d'onglet dans src/client/focus-timer.ts (mise à jour de #focus-announcer UNIQUEMENT lors des transitions d'état majeures [FOCUS_RUNNING, PAUSED_MANUAL, BREAK_RUNNING, SESSION_REVIEW] sans aucune annonce à la seconde près [FR-022, SC-006], et actualisation continue de document.title sous la forme « ${formattedTime} - ${skillName} | PAWSE » [FR-023])
- [ ] T033 [US4] Recompiler le script client Vanilla TypeScript vers public/js/focus-timer.js via npm run build:client

**Checkpoint**: Toutes les user stories (US1 à US4) sont complètement fonctionnelles, accessibles et testées.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Assurance qualité globale, documentation, validation du typage strict, vérification de conformité design et validation de bout en bout

- [ ] T034 [P] Mettre à jour README.md avec la documentation du minuteur Focus plein écran, de l'écran Break, du mode Deep Focus, des commandes de compilation (npm run build:client) et du workflow d'accessibilité
- [ ] T035 [P] Exécuter la suite de tests automatisés complète via npm test pour valider 100% de couverture et non-régression sur l'ensemble de l'application
- [ ] T036 [P] Exécuter la vérification du typage strict complet via npm run typecheck (validant tsc serveur et tsc -p tsconfig.client.json)
- [ ] T037 Vérifier la conformité de la direction artistique et des tokens CSS (design/DESIGN.md et design/tokens.css) pour les composants Focus, Break et Review (aucun hexadécimal en dur, orange banni en couleur de texte, respect strict de prefers-reduced-motion)
- [ ] T038 Exécuter la validation des scénarios de test de quickstart.md de bout en bout

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)** : Aucune dépendance — initialise `tsconfig.client.json` et les scripts de `package.json`.
- **Foundational (Phase 2)** : Dépend de la Phase 1 — **BLOQUE TOUTES LES USER STORIES** (migration SQLite, modèle `practice_sessions` enrichi, sommation des secondes et badge 20h).
- **User Story 1 (Phase 3 - MVP)** : Dépend de la Phase 2 — délivre le minuteur Focus plein écran, l'accès sécurisé et le chronométrage sans dérive.
- **User Story 2 (Phase 4)** : Dépend de la Phase 2 (et s'intègre sur US1) — délivre l'écran Break asymétrique avec mascotte SVG et le mode Deep Focus.
- **User Story 3 (Phase 5)** : Dépend de la Phase 2 (et s'appuie sur le minuteur US1/US2) — délivre le récapitulatif, la persistance `localStorage`, la synchro multi-onglets et l'enregistrement idempotent avec badge.
- **User Story 4 (Phase 6)** : Dépend de la Phase 2 (et enrichit les écrans US1/US2/US3) — délivre les annonces ARIA polies, le titre dynamique et le secours `<noscript>`.
- **Polish (Phase 7)** : Dépend de l'achèvement de toutes les user stories visées.

### User Story Dependencies

```text
[ Phase 1: Setup ]
        |
        v
[ Phase 2: Foundational ] (DDL SQLite, PracticeSession seconds, Badge 72 000s)
        |
        +----------------------------------------+
        |                                        |
        v                                        |
[ Phase 3: User Story 1 (P1 - MVP) ]             |
  (Focus 100dvh, chrono monumental, spacebar)    |
        |                                        |
        v                                        |
[ Phase 4: User Story 2 (P2) ]                   |
  (Break 60/40, mascotte SVG, Deep Focus)        |
        |                                        |
        v                                        |
[ Phase 5: User Story 3 (P3) ]                   |
  (Review, localStorage, multi-tab, idempotent)  |
        |                                        |
        v                                        |
[ Phase 6: User Story 4 (P4) ] <-----------------+
  (ARIA live transitions, noscript fallback)
        |
        v
[ Phase 7: Polish & Cross-Cutting ]
```

### Within Each User Story

- Les tests automatisés (TDD First) DOIVENT être rédigés en premier et ÉCHOUER avant d'entamer l'implémentation.
- Vues et modèles avant logique métier et services.
- Services avant enregistrement des routes Express.
- Script client interactif et compilation statique en dernier maillon de la story.
- Validation indépendante de chaque story avant de passer à la priorité suivante.

### Parallel Opportunities

- **Phase 1** : `T001` (tsconfig) peut s'exécuter en parallèle de la documentation.
- **Phase 2** :
  - Tests `T003` (`tests/db.test.ts`) et `T004` (`tests/skills.test.ts`) peuvent être rédigés en parallèle.
  - Modèle `T006` (`src/models/practice-session.ts`) et service `T007` (`src/services/skills.ts`) peuvent être implémentés en parallèle une fois `T005` achevé.
- **Phase 3 (US1)** :
  - Tests `T008` (`tests/focus.test.ts`) et `T009` (`tests/skills.test.ts`) peuvent être rédigés en parallèle.
  - Vues `T011` (`src/views/skills/focus.ts`) et `T012` (`src/views/skills/detail.ts`) peuvent être codées en parallèle.
- **Phase 4 (US2)** :
  - Vue `T018` (`src/views/skills/focus.ts`) et styles `T019` (`public/css/app.css`) peuvent être développés en parallèle.
- **Phase 5 (US3)** :
  - Tests HTTP `T022` et vue `T024` peuvent être développés en parallèle.
- **Phase 6 (US4)** :
  - Gabarit `T030` et styles d'accessibilité `T031` peuvent être traités en parallèle.
- **Phase 7** : `T034`, `T035` et `T036` sont parallélisables.

---

## Parallel Execution Examples

### Parallel Example: User Story 1

```bash
# Rédaction parallèle des tests US1 (fichiers distincts) :
Tâche: "T008 [P] [US1] Écrire les tests d'intégration HTTP pour la route GET /competences/:id/focus dans tests/focus.test.ts"
Tâche: "T009 [P] [US1] Écrire les tests d'intégration pour le bouton d'accès au minuteur Focus sur la vue détail dans tests/skills.test.ts"

# Implémentation parallèle des vues US1 (fichiers distincts) :
Tâche: "T011 [P] [US1] Créer la vue SSR plein écran et le gabarit dédié dans src/views/skills/focus.ts"
Tâche: "T012 [P] [US1] Enrichir la vue détaillée de la compétence dans src/views/skills/detail.ts avec le bouton d'action principale d'accès"
```

### Parallel Example: User Story 2

```bash
# Implémentation parallèle du balisage Break et des styles CSS :
Tâche: "T018 [P] [US2] Intégrer la section HTML de l'écran Break et la mascotte dans src/views/skills/focus.ts"
Tâche: "T019 [P] [US2] Ajouter les styles CSS pour l'écran Break asymétrique, le responsive mobile et le mode Deep Focus dans public/css/app.css"
```

### Parallel Example: User Story 3

```bash
# Tests et balisage de récapitulatif en parallèle :
Tâche: "T022 [P] [US3] Écrire les tests d'intégration HTTP pour la route POST /competences/:id/focus/enregistrer dans tests/focus.test.ts"
Tâche: "T024 [P] [US3] Intégrer la section HTML de récapitulatif de séance dans src/views/skills/focus.ts"
```

### Parallel Example: User Story 4

```bash
# Balisage d'accessibilité et feuilles de style en parallèle :
Tâche: "T030 [P] [US4] Enrichir le gabarit HTML de src/views/skills/focus.ts avec les attributs d'accessibilité et la balise noscript"
Tâche: "T031 [P] [US4] Ajouter les styles CSS d'accessibilité clavier et de la bannière sans script dans public/css/app.css"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Exécuter la Phase 1 (Setup : `tsconfig.client.json`, scripts `package.json`).
2. Exécuter la Phase 2 (Foundational : migration DDL `duration_seconds` + index `client_session_id`, sommation en secondes).
3. Exécuter la Phase 3 (User Story 1 : tests d'accès, vue plein écran, minuteur sans dérive, bouton détail).
4. **STOP et VALIDATION INDÉPENDANTE** : Exécuter `npm test` pour valider l'accès sécurisé et le chronométrage interactif autonome. L'application dispose déjà d'un minuteur Focus fonctionnel.

### Incremental Delivery

1. **Incrément 1 (MVP)** : Setup + Foundational + User Story 1 $\rightarrow$ Minuteur plein écran opérationnel.
2. **Incrément 2** : User Story 2 $\rightarrow$ Écran Break asymétrique apaisant avec mascotte SVG endormie et mode Deep Focus épuré.
3. **Incrément 3** : User Story 3 $\rightarrow$ Récapitulatif, synchronisation multi-onglets, persistance résiliente et enregistrement idempotent avec attribution automatique du badge des 20 heures.
4. **Incrément 4** : User Story 4 $\rightarrow$ Accessibilité ARIA polie irréprochable et secours dégradation sans script `<noscript>`.
5. **Incrément 5** : Polish & Assurance Qualité $\rightarrow$ Documentation, passage complet des tests et validation `quickstart.md`.

### Parallel Team Strategy

Pour une équipe travaillant en parallèle :

1. L'équipe finalise conjointement le Setup (Phase 1) et le Socle Fondamental (Phase 2).
2. Une fois le socle validé :
   - Développeur A : prend en charge la vue SSR et les routes serveur (`src/views/skills/focus.ts`, `src/app.ts`, `src/services/skills.ts`).
   - Développeur B : prend en charge la machine à états client, le chronométrage sans dérive et la persistance locale (`src/client/focus-timer.ts`).
   - Développeur C : prend en charge l'intégration CSS du design system, la disposition Break 60/40, le mode Deep Focus et l'accessibilité (`public/css/app.css`, `:focus-visible`, tokens).
3. Les branches s'intègrent et se valident via les tests automatisés hermétiques de `tests/focus.test.ts`.

---

## Notes

- **[P]** marque les tâches touchant des fichiers distincts et exemptes de dépendances non résolues.
- **[Story]** relie sans ambiguïté chaque tâche de réalisation à sa user story ([US1], [US2], [US3], [US4]).
- **TDD First** : Les tâches de tests précèdent systématiquement les tâches d'implémentation correspondantes et doivent échouer avant le codage de la solution.
- **Zéro nouvelle dépendance** : Compilation directe via `tsc`, synchronisation via `localStorage` / `window.onstorage`, persistance via SQLite local existant.
- **Sanctuarisation du temps de pause** : 0 seconde de repos n'est additionnée au cumul de travail.
- **Idempotence absolue** : 100% des rejeux ou multi-clics interceptés au niveau du serveur et de la base de données.
