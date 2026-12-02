# Recherche Technique : Minuteur Focus plein écran, écran Break et enregistrement des séances

**Feature**: `005-focus-timer-sessions`  
**Date**: 2026-12-02  
**Statut**: Validé  

Ce document recense les choix d'architecture technique, les analyses de dépendances et les décisions de conception pour le système de concentration en temps réel de 20H-FLE : minuteur immersif plein écran, écran de pause structurée (Break), machine à états finis, persistance résiliente sans dérive temporelle, synchronisation multi-onglets, amélioration progressive et enregistrement idempotent vers l'objectif des 20 heures. Chaque choix est confronté aux principes fondamentaux de la Constitution du projet.

---

## 1. Évolution du Schéma SQLite, Migration et Garantie d'Idempotence

- **Contexte** : Les exigences FR-006, FR-017, FR-019 et la Clarification Q1 imposent de faire évoluer la table relationnelle `practice_sessions` pour stocker le temps de pratique à la seconde près (`duration_seconds`), tout en conservant `duration_minutes` pour la compatibilité avec les consultations existantes. De plus, FR-017 et SC-003 exigent une garantie d'idempotence stricte à 100 % au moyen d'un identifiant unique de session (`client_session_id`) pour interdire toute duplication lors de soumissions multiples ou renvois de formulaire.
- **Décision** :
  - Enrichir la table existante `practice_sessions` dans `src/db/schema.ts` via une migration idempotente au démarrage :
    ```sql
    -- Ajout des nouvelles colonnes si inexistantes
    ALTER TABLE practice_sessions ADD COLUMN duration_seconds INTEGER;
    ALTER TABLE practice_sessions ADD COLUMN client_session_id TEXT;

    -- Création d'un index d'unicité partiel garantissant l'idempotence stricte
    CREATE UNIQUE INDEX IF NOT EXISTS idx_practice_sessions_client_session_id
    ON practice_sessions(client_session_id)
    WHERE client_session_id IS NOT NULL;
    ```
  - *Rétrocompatibilité des données* :
    - Pour les séances manuelles antérieures où `duration_seconds` est `NULL`, la valeur équivalente est dérivée par `duration_seconds = duration_minutes * 60`.
    - Pour les nouvelles séances manuelles saisies hors minuteur, `duration_seconds` est initialisé à `duration_minutes * 60`.
  - *Calcul de la durée dérivée en minutes* :
    - Lors de l'enregistrement depuis le minuteur Focus, la durée source de vérité est `duration_seconds`.
    - La colonne `duration_minutes` est renseignée par `Math.round(duration_seconds / 60)`, avec un minimum garanti de 1 minute dès lors que `duration_seconds >= 30` secondes (et 0 si strictement inférieur).
  - *Garantie d'idempotence au niveau serveur* :
    - Le client transmet un UUID v4 (`client_session_id`) généré dès l'initialisation du minuteur.
    - Lors de la requête `POST /competences/:id/focus/enregistrer`, le serveur vérifie la présence de ce `client_session_id`. Si une séance portant ce même identifiant existe déjà, la requête est considérée comme un doublon réussi (idempotent) : aucune nouvelle ligne n'est insérée, aucun cumul supplémentaire n'est ajouté, et une redirection `HTTP 303` est immédiatement renvoyée vers `/competences/:id`.
  - *Seuil de déblocage du badge unifié* :
    - Le cumul de temps pour la compétence est désormais calculé sur la somme des secondes : `totalSeconds = SUM(COALESCE(duration_seconds, duration_minutes * 60))`.
    - Le badge des 20 heures est automatiquement attribué de façon immuable dès que `totalSeconds >= 72000` (soit 20 heures = 20 × 3600 secondes).
- **Raison d'être** :
  - Respecte scrupuleusement le Principe I (Simplicité, KISS, zéro nouvelle dépendance) et IV (Sécurité défensive et intégrité des données).
  - L'index unique partiel SQLite verrouille l'idempotence au niveau du moteur de base de données, éliminant tout risque de *race condition* lors de clics rapides concurrents.
  - La préservation de `duration_minutes` garantit que toutes les requêtes et vues existantes (historique, fiches compétences) continuent de fonctionner sans régression.
- **Alternatives considérées** :
  - *Créer une table séparée `focus_sessions` distincte de `practice_sessions`* : Rejeté car cela obligerait à fusionner deux tables relationnelles à chaque consultation d'historique, à dupliquer la logique d'agrégation et de cascade de clés étrangères, violant le principe KISS.
  - *Gérer l'idempotence uniquement en session HTTP ou cache mémoire côté serveur* : Rejeté car fragile (perte d'état au redémarrage du serveur ou en environnement multi-processus) et incapable d'offrir une garantie absolue au niveau du stockage physique.

---

## 2. Précision Temporelle sans Dérive et Calcul par Horodatages Réels

- **Contexte** : Les exigences FR-006, FR-007, FR-012 et SC-001 imposent que 100 % du temps de travail consigné corresponde à la durée d'effort réel à la seconde près, avec une dérive temporelle strictement égale à zéro, y compris après des heures de pratique, des mises en veille du système, des passages en arrière-plan d'onglets ou des rafraîchissements de page (`F5`).
- **Décision** :
  - Bannir formellement le comptage de secondes par simple incrémentation périodique (`seconds++` dans un `setInterval(..., 1000)`). Les temporisateurs JavaScript (`setInterval`, `setTimeout`) sont notoirement throttlés par les navigateurs dès qu'un onglet passe en arrière-plan ou que l'ordinateur se met en veille (délai bridé à 1000 ms, voire plusieurs minutes).
  - Adopter l'architecture du calcul par *horodatages réels et accumulateur de segments* :
    1. L'état conserve `workAccumulatedSeconds` (durée validée des segments de travail passés) et `breakAccumulatedSeconds` (durée validée des pauses passées).
    2. Lorsqu'un segment de travail démarre ou reprend (`FOCUS_RUNNING`), on enregistre `currentSegmentStartTime = Date.now()`.
    3. Le temps de travail effectif instantané est calculé dynamiquement par la formule déterministe :
       $$\text{durée}_{\text{travail}} = \text{workAccumulatedSeconds} + \left\lfloor \frac{\text{Date.now}() - \text{currentSegmentStartTime}}{1000} \right\rfloor$$
    4. Lors de tout changement d'état (mise en pause manuelle `PAUSED_MANUAL` ou bascule vers l'écran de pause `BREAK_RUNNING`) :
       $$\text{workAccumulatedSeconds} \mathrel{+}= \left\lfloor \frac{\text{Date.now}() - \text{currentSegmentStartTime}}{1000} \right\rfloor$$
       Le pointeur `currentSegmentStartTime` est réinitialisé ou transféré au nouveau segment (ex. segment de pause).
    5. Pendant tout le temps passé en `PAUSED_MANUAL` ou `BREAK_RUNNING`, `workAccumulatedSeconds` reste strictement statique : zéro seconde de pause n'est additionnée au travail (FR-007, SC-002).
    6. Le composant d'affichage utilise un timer régulier (toutes les 250 ms ou via `requestAnimationFrame`) uniquement pour rafraîchir l'interface avec la valeur calculée par la formule déterministe ci-dessus.
- **Raison d'être** :
  - Garantit une précision absolue à la seconde près (dérive = 0 ms cumulées), même si l'onglet reste en arrière-plan pendant 4 heures ou si la machine sort de veille.
  - La persistance de ces valeurs horodatées permet une restauration instantanée et exacte après un rafraîchissement (`F5`).
- **Alternatives considérées** :
  - *Web Worker pour isoler le timer du thread principal* : Inutile et surdimensionné. Bien qu'un Web Worker soit moins throttlé par certains navigateurs, il n'empêche pas le throttling complet lors de la veille machine et ajoute une complexité asynchrone non requise. La formule par horodatages absolus (`Date.now()`) résout le problème à la racine sans aucun thread supplémentaire.
  - *Tick par ping serveur via WebSockets* : Formellement proscrit par la Constitution et les hypothèses du projet (pas de communication distante requise pendant le chronométrage, fonctionnement hors ligne toléré).

---

## 3. Machine à États Finis et Gestion des Transitions

- **Contexte** : FR-005 formalise que la session de concentration doit être strictement régie par une machine à états finis comportant quatre états mutuellement exclusifs :
  1. `FOCUS_RUNNING` : chronométrage actif du travail.
  2. `PAUSED_MANUAL` : suspension temporaire courte, chronomètre figé.
  3. `BREAK_RUNNING` : pause structurée de décompression avec son propre chronomètre.
  4. `SESSION_REVIEW` : récapitulatif de fin de séance avant validation.
- **Décision** :
  - Implémenter un contrôleur d'état déterministe modélisé selon la matrice de transition stricte suivante :

    | État Source | Événement Déclencheur | Action / Calcul Métier | État Cible |
    | :--- | :--- | :--- | :--- |
    | `FOCUS_RUNNING` | `PAUSE_TOGGLE` (Bouton ou `Espace`) | Clôturer segment actif, incrémenter `workAccumulatedSeconds` | `PAUSED_MANUAL` |
    | `FOCUS_RUNNING` | `TAKE_BREAK` (Bouton Pause structurée) | Clôturer segment actif, incrémenter `workAccumulatedSeconds`, démarrer segment pause | `BREAK_RUNNING` |
    | `FOCUS_RUNNING` | `FINISH_SESSION` (Bouton Terminer) | Clôturer segment actif, incrémenter `workAccumulatedSeconds` | `SESSION_REVIEW` |
    | `PAUSED_MANUAL` | `PAUSE_TOGGLE` (Bouton ou `Espace`) | Démarrer nouveau segment de travail avec `Date.now()` | `FOCUS_RUNNING` |
    | `PAUSED_MANUAL` | `TAKE_BREAK` (Bouton Pause structurée) | Démarrer nouveau segment de pause avec `Date.now()` | `BREAK_RUNNING` |
    | `PAUSED_MANUAL` | `FINISH_SESSION` (Bouton Terminer) | Figer définitivement les cumuls | `SESSION_REVIEW` |
    | `BREAK_RUNNING` | `RESUME_WORK` (Bouton Reprendre) | Clôturer segment pause, incrémenter `breakAccumulatedSeconds`, démarrer segment travail | `FOCUS_RUNNING` |
    | `BREAK_RUNNING` | `FINISH_DAY` (Bouton Terminer la journée) | Clôturer segment pause, incrémenter `breakAccumulatedSeconds` | `SESSION_REVIEW` |
    | `SESSION_REVIEW`| `RESUME_WORK` (Si durée < 60s) | Reprendre le travail en `FOCUS_RUNNING` | `FOCUS_RUNNING` |
    | `SESSION_REVIEW`| `SUBMIT_SESSION` | Soumission du formulaire `POST /focus/enregistrer` | Redirection HTTP |
    | `SESSION_REVIEW`| `ABANDON_SESSION` | Suppression de la clé locale, redirection vers `/competences/:id` | Sortie |

  - Toute transition non répertoriée dans cette matrice est explicitement rejetée par la machine à états pour éviter tout comportement corrompu.
  - La gestion des raccourcis clavier applique un filtre strict :
    - Touche `Espace` : permute `FOCUS_RUNNING` $\leftrightarrow$ `PAUSED_MANUAL` uniquement si le focus n'est pas situé sur un élément interactif de type `HTMLTextAreaElement` ou `HTMLInputElement` (pour éviter d'interférer avec la saisie de texte).
    - Touche `D` : permute l'activation/désactivation du mode Deep Focus.
    - Touche `Échap` : quitte immédiatement le mode Deep Focus sans altérer l'état temporel de la séance.
- **Raison d'être** :
  - Préserve l'intégrité de la session contre toute manipulation illogique (ex. impossible d'être à la fois en travail et en pause).
  - Rend le comportement prévisible et intégralement testable par des tests unitaires déterministes.
- **Alternatives considérées** :
  - *Multiples booléens (`isRunning`, `isPaused`, `isBreak`, `isReview`)* : Rejeté car vecteur d'états incohérents (ex. `isRunning = true` ET `isBreak = true`).

---

## 4. Persistance Locale Résiliente et Synchronisation Multi-Onglets NATIVE

- **Contexte** : FR-012, FR-013, FR-014, SC-004 imposent une restauration parfaite de la session en cas d'actualisation (`F5`) ou réouverture d'onglet, une synchronisation instantanée entre plusieurs onglets ouverts sur la même compétence, et une récupération gracieuse en cas d'altération du stockage local.
- **Décision** :
  - Utiliser l'API standard `window.localStorage` avec un espace de nommage strict par compétence :
    $$\text{clé} = \texttt{pawse\_focus\_\{skillId\}}$$
  - Structure de l'état sérialisé en JSON :
    ```typescript
    interface LocalFocusState {
      sessionId: string;                      // UUID v4 unique de session
      skillId: string;                        // ID de la compétence associée
      state: 'FOCUS_RUNNING' | 'PAUSED_MANUAL' | 'BREAK_RUNNING' | 'SESSION_REVIEW';
      workAccumulatedSeconds: number;         // Secondes de travail effectif cumulées
      breakAccumulatedSeconds: number;        // Secondes de repos cumulées
      currentSegmentStartTime: number | null; // Date.now() en millisecondes
      lastUpdatedAt: number;                  // Date.now() de dernière sauvegarde
    }
    ```
  - *Synchronisation multi-onglets en temps réel* :
    - Écouter l'événement standard `window.addEventListener("storage", (e) => { ... })`.
    - Lorsqu'un autre onglet modifie l'état (ex: mise en pause, reprise, bascule en pause break), l'événement `storage` se déclenche immédiatement dans tous les autres onglets de la même origine.
    - L'onglet passif analyse le nouvel état, met à jour son instance locale et synchronise son interface sans divergences ni conflits.
  - *Résilience et auto-réparation (FR-014)* :
    - Tout appel à `localStorage.getItem` est enveloppé dans un bloc `try/catch`.
    - Une fonction de validation de schéma vérifie la conformité des types et des plages de valeurs (ex: nombres positifs, état valide parmi les 4 états de l'énumération, correspondance stricte du `skillId`).
    - Si le contenu est corrompu, tronqué ou invalide : la clé locale corrompue est immédiatement purgée via `localStorage.removeItem(...)`, et une nouvelle session propre est instanciée avec confirmation visuelle discrète pour l'utilisateur.
  - *Purge définitive à l'enregistrement ou à l'abandon (FR-018)* :
    - Dès que l'utilisateur valide l'enregistrement ou clique sur « Abandonner la séance », `localStorage.removeItem(key)` est immédiatement invoqué pour laisser l'environnement client immaculé.
- **Raison d'être** :
  - 100% natif dans tous les navigateurs modernes, zéro dépendance externe, latence de synchronisation inter-onglets quasi nulle (< 5 ms).
  - Résout élégamment la synchronisation sans recourir à un serveur WebSocket lourd ou à du polling HTTP inutile.
- **Alternatives considérées** :
  - *IndexedDB* : Rejeté car asynchrone, complexe d'accès, et totalement surdimensionné pour stocker un objet d'état de 100 octets.
  - *BroadcastChannel API* : Très performant pour le message-passing, mais ne fournit pas de persistance en cas de rechargement complet de la page (`F5`). `localStorage` offre à la fois la persistance durable et la diffusion via `window.onstorage`.

---

## 5. Architecture, Compilation et Amélioration Progressive du Script Client

- **Contexte** : Le Principe III de la Constitution stipule :
  - Rendu serveur obligatoire (SSR-First).
  - Le JavaScript/TypeScript côté navigateur est STRICTEMENT RESTREINT au minuteur interactif.
  - Tout script client DOIT être écrit en TypeScript sans framework frontend, compilé localement en un fichier statique unique servi en local, sans aucun recours à des CDN externes.
  - Amélioration progressive obligatoire : fonctionnement garanti avec JavaScript désactivé.
- **Décision** :
  - *Fichier source* : `src/client/focus-timer.ts` (TypeScript pur, accès direct au DOM standard, zéro dépendance runtime frontend).
  - *Configuration TypeScript client dédiée* : `tsconfig.client.json` :
    ```json
    {
      "compilerOptions": {
        "target": "ES2022",
        "module": "ES2022",
        "moduleResolution": "NodeNext",
        "lib": ["ES2022", "DOM", "DOM.Iterable"],
        "strict": true,
        "noUncheckedIndexedAccess": true,
        "skipLibCheck": true,
        "outDir": "public/js"
      },
      "include": ["src/client/**/*"]
    }
    ```
  - *Génération du fichier compilé statique* : `public/js/focus-timer.js`.
  - *Scripts npm* :
    - `"build:client": "tsc -p tsconfig.client.json"`
    - `"build": "npm run build:client && tsc -p tsconfig.build.json"`
    - `"typecheck": "tsc --noEmit && tsc -p tsconfig.client.json --noEmit"`
  - *Dégradation progressive gracieuse (FR-024, SC-008)* :
    - Le gabarit serveur de l'écran Focus `renderFocusLayout` injecte une balise sémantique `<noscript>` stylisée selon la direction artistique (fond crème, bordure charbon, texte chaleureux).
    - Si JavaScript est désactivé, le conteneur du minuteur interactif reste masqué et l'élément `<noscript>` informe avec bienveillance l'utilisateur de la nécessité de scripts pour le chronométrage en temps réel, tout en lui fournissant un lien direct et contrasté vers le formulaire manuel existant :
      ```html
      <noscript>
        <div class="noscript-card">
          <p class="noscript-message">
            Le minuteur de concentration immersif requiert l'activation de JavaScript dans votre navigateur.
            Pour enregistrer vos séances sans script, vous pouvez utiliser la consignation manuelle.
          </p>
          <a href="/competences/${skill.id}#ajouter-seance" class="btn btn-primary">
            Consigner une séance manuellement
          </a>
        </div>
      </noscript>
      ```
- **Raison d'être** :
  - Respecte à la lettre les principes I, III et VI de la Constitution.
  - Aucun framework React/Vue/Svelte ni outil de bundling complexe (Webpack/Vite) n'est introduit : simple invocation de `tsc`.
  - 100 % des utilisateurs conservent un accès immédiat à la consignation de leurs séances.
- **Alternatives considérées** :
  - *Intégrer Vite ou esbuild pour bundler le client* : Rejeté formellement en vertu du Principe I (Simplicité et Frugalité). `tsc` natif suffit amplement pour compiler un fichier TypeScript pur en JavaScript ES2022 moderne.

---

## 6. Direction Artistique, Exploitation du Viewport et Expérience Visuelle

- **Contexte** : Principes III et VII de la Constitution, `design/DESIGN.md`, `design/tokens.css` et exigences FR-001, FR-002, FR-008, FR-009, FR-010, FR-011. L'application exige un écran Focus occupant tout le viewport (`100vw × 100dvh`), sans barres globales, un chronomètre monumental lisible à distance, un écran Break asymétrique apaisant (60% crème / 40% vert sauge) avec la mascotte officielle `sommeil.svg`, et un mode Deep Focus immersif.
- **Décision** :
  - *Gabarit dédié sans barres de navigation globales (FR-001)* :
    - Créer `src/views/skills/focus.ts` générant un balisage HTML complet sans le header standard ni le footer du site.
    - Utilisation des variables de `tokens.css` pour l'ensemble des règles de style (zéro hexadécimal codé en dur).
  - *Découpage spatial en 3 zones de l'écran Focus (FR-002)* :
    - **Zone haute** : mot-symbole « PAWSE » en police Manrope, nom de la compétence active, pastille d'état dynamique (« En cours » avec point orange `var(--orange)` ou « En pause » avec point doux `var(--charbon-doux)`), et bouton d'activation du mode Deep Focus.
    - **Zone centrale** : affichage géant du chronomètre utilisant la variable dédiée `--taille-chrono-focus: clamp(96px, 15vw, 232px)` en police auto-hébergée `JetBrains Mono Light`, garantissant une lisibilité optimale à plusieurs mètres de distance.
    - **Zone basse** : rappel du temps cumulé de la compétence, projection vers l'objectif 20h, et trio de commandes accessibles :
      - `Pause` / `Reprendre` (bouton principal orange `var(--orange)`, texte charbon `var(--charbon)`).
      - `Prendre une pause` (bouton secondaire fond sauge `var(--sauge)` ou trait sable `var(--trait)`).
      - `Terminer` (bouton neutre contour charbon `var(--charbon)`).
  - *Composition asymétrique de l'écran Break (FR-008, FR-009)* :
    - Disposition sur écran large ($\ge$ 768 px) en grille asymétrique ou flexbox 2 colonnes :
      - Colonne gauche (~60 %, fond crème `var(--creme)`) : chronomètre spécifique de pause en `--taille-chrono-pause: 112px`, message invitant à la détente (« Prenez un moment pour vous »), progression vers 20h, commandes `Reprendre` et `Terminer la journée`.
      - Colonne droite (~40 %, fond vert sauge `var(--sauge)`) : socle couleur sable (`var(--sable)`) sur lequel repose l'illustration vectorielle de la mascotte officielle endormie (`design/mascot/sommeil.svg` injectée en SVG pur).
    - Disposition sur écran mobile (< 768 px) : bascule fluide en pile verticale (`flex-direction: column-reverse` ou `column`), maintenant la lisibilité intégrale sans défilement horizontal ni troncature.
  - *Mode Deep Focus (FR-010, FR-011)* :
    - Appliqué via la classe CSS `.is-deep-focus` sur le conteneur principal.
    - Masque immédiatement les zones haute et basse avec transition douce (`var(--duree-transition)` neutralisée sous `prefers-reduced-motion`).
    - Ne conserve au centre que les chiffres monumentaux du chronomètre et un contrôle discret de sortie accessible (bouton avec libellé clair pour les lecteurs d'écran).
    - Tolérance au mouvement du curseur : le simple survol de la souris NE SORT PAS du mode Deep Focus (FR-011). Sortie exclusive par `Échap`, touche `D` ou clic sur le bouton de sortie.
- **Raison d'être** :
  - Offre l'expérience visuelle emblématique de PAWSE (« Less interface. More focus. »).
  - Respecte scrupuleusement le design system validé et l'harmonie des contrastes chromatiques.
- **Alternatives considérées** :
  - *Sortie automatique du mode Deep Focus dès que la souris bouge* : Rejeté car source de frustrations et d'interruptions involontaires de concentration (FR-011 interdit explicitement ce comportement).
  - *Utilisation d'images matricielles (PNG) pour la mascotte* : Rejeté car dégradation de qualité sur écrans haute densité (Retina) et incohérence avec l'asset vectoriel existant `sommeil.svg`.

---

## 7. Accessibilité Numérique et Restitution Vocale aux Technologies d'Assistance

- **Contexte** : Principes IV et V de la Constitution, FR-021, FR-022, FR-023, SC-005, SC-006. L'interface doit être entièrement utilisable au clavier, les lecteurs d'écran ne doivent subir aucune pollution sonore à la seconde près, et l'utilisateur doit pouvoir suivre son temps depuis d'autres fenêtres.
- **Décision** :
  - *Zone de restitution vocale polie (`aria-live="polite"`)* :
    - Créer un élément invisible dédié aux technologies d'assistance :
      ```html
      <div id="focus-announcer" class="sr-only" aria-live="polite" aria-atomic="true"></div>
      ```
    - Les chiffres du chronomètre visuel sont balisés avec `aria-hidden="true"` pendant le défilement temps réel afin d'empêcher les lecteurs d'écran (VoiceOver, NVDA, JAWS) d'énoncer chaque seconde.
    - Seules les **transitions d'état majeures** envoient un message textuel à l'announcer :
      - Passage en pause : « Séance en pause manuelle. Temps de travail : X minutes. »
      - Reprise : « Reprise du travail de concentration. »
      - Pause Break : « Pause structurée démarrée. »
      - Récapitulatif : « Séance terminée. Durée totale de travail : X heures Y minutes Z secondes. Récapitulatif affiché. »
  - *Navigation clavier et visibilité du focus (FR-021, SC-005)* :
    - Tous les boutons possèdent des libellés accessibles explicites (`aria-label`).
    - Les contours de focus sont configurés via `outline: 3px solid var(--charbon)` avec `outline-offset: 2px` sous `:focus-visible`.
    - L'appui sur la barre d'espace pour alterner pause/reprise intercepte l'événement (`event.preventDefault()`) uniquement lorsque le focus n'est pas sur un champ de texte.
  - *Mise à jour dynamique de l'onglet du navigateur (FR-023)* :
    - Le titre du document HTML (`document.title`) est actualisé chaque seconde pour refléter le décompte :
      ```typescript
      document.title = `${formattedTime} - ${skillName} | PAWSE`;
      ```
- **Raison d'être** :
  - Garantit une expérience inclusive de premier ordre, sans bruit cognitif ni gêne sonore pour les personnes déficientes visuelles.
  - Offre un confort d'utilisation multitâche éprouvé (suivi visuel du temps depuis la barre d'onglets).
- **Alternatives considérées** :
  - *Annoncer le chronomètre toutes les minutes via aria-live* : Rejeté car cela peut interrompre intempestivement d'autres lectures vocales alors que l'utilisateur est concentré. L'annonce sur action explicite suffit.

---

## 8. Cycle de Soumission, Seuil Minimal de 60s et Traitement de l'Abandon

- **Contexte** : FR-015, FR-016, FR-018, et Clarifications Q2 et Q4. Définir le comportement de fin de séance, la saisie des notes d'apprentissage, le seuil de durée minimale et le mécanisme d'abandon pour éviter de polluer la base de données.
- **Décision** :
  - *Transition vers `SESSION_REVIEW`* :
    - Déclenchée lors du clic sur « Terminer » (écran Focus) ou « Terminer la journée » (écran Break).
    - Le chronomètre se fige définitivement.
    - Si la durée de travail nette accumulée est strictement inférieure à 60 secondes (`duration_seconds < 60`) :
      - Un message d'avertissement bienveillant est affiché : « Une séance de travail nécessite au moins 1 minute de pratique effective pour être enregistrée. »
      - Deux actions sont proposées :
        1. « Reprendre le travail » : retourne en `FOCUS_RUNNING` et poursuit la session courante.
        2. « Abandonner la séance » : purge `localStorage` et redirige vers `/competences/:id` sans aucun appel réseau d'écriture.
    - Si la durée est supérieure ou égale à 60 secondes :
      - L'écran présente le bilan de la séance :
        - Durée exacte formatée en heures, minutes et secondes (ex: `1 h 12 min 34 s`).
        - Nouveau cumul prévisionnel de la compétence.
        - Progression vers le palier des 20 heures.
      - Présentation d'un formulaire HTML standard avec :
        - `<textarea id="notes" name="notes" maxlength="1000" placeholder="Qu'avez-vous appris pendant cette séance ?"></textarea>`
        - Champs cachés : `_csrf`, `client_session_id`, `duration_seconds`.
        - Bouton d'action principale orange : « Enregistrer ma séance ».
        - Lien discret d'annulation/abandon : « Abandonner sans enregistrer ».
  - *Traitement côté serveur (`POST /competences/:id/focus/enregistrer`)* :
    - Validation CSRF stricte (`_csrf`).
    - Validation du `duration_seconds` : entier positif $\ge 60$.
    - Nettoyage et troncature des notes (max 1000 caractères).
    - Insertion idempotente en base via `client_session_id`.
    - Calcul du nouveau cumul de secondes et déblocage du badge si $\ge 72\,000$ secondes.
    - Réponse : Redirection HTTP 303 vers `GET /competences/:id`.
  - *Purge client (FR-018)* :
    - Avant de soumettre le formulaire (ou à la confirmation de la redirection), le script client invoque `localStorage.removeItem(key)` pour éliminer toute donnée temporaire.
- **Raison d'être** :
  - Évite de polluer l'historique et les statistiques avec des micro-séances parasites de quelques secondes dues à des clics accidentels.
  - Permet à l'utilisateur de documenter ses apprentissages immédiatement après l'effort sans friction.
- **Alternatives considérées** :
  - *Enregistrer automatiquement en tâche de fond Ajax sans écran de récapitulatif* : Rejeté car prive l'utilisateur du moment de bilan réflexif, empêche l'ajout de notes d'apprentissage (FR-016), et déroge à la règle SSR-First du projet.

---

## 9. Synthèse des Décisions et Impacts

| Domaine | Décision Principale | Bénéfice Constitutionnel & Technique |
| :--- | :--- | :--- |
| **Schéma SQLite** | Colonnes `duration_seconds` + `client_session_id` avec index unique partiel. | Zéro régression sur l'historique existant, idempotence absolue au niveau du moteur. |
| **Précision Temporelle** | Calcul par horodatages absolus `Date.now()` et accumulateur de segments. | Dérive temporelle strictement égale à zéro (SC-001), résilience au sommeil de la machine. |
| **Machine à États** | 4 états mutuellement exclusifs (`FOCUS`, `PAUSE`, `BREAK`, `REVIEW`). | Élimination totale des incohérences d'état, transitions prévisibles et testables. |
| **Persistance & Sync** | `localStorage` par compétence (`pawse_focus_${skillId}`) et écoute de `storage`. | Synchronisation multi-onglets instantanée sans WebSocket, résilience aux pannes. |
| **Script Client** | TypeScript pur dans `src/client/focus-timer.ts` compilé via `tsc -p tsconfig.client.json`. | Zéro framework, zéro CDN, amélioration progressive avec secours `<noscript>`. |
| **Design & Viewport** | Disposition 100dvh, 3 zones, JetBrains Mono Light, Break asymétrique avec mascotte SVG. | Respect scrupuleux de la DA PAWSE (`tokens.css`, `sommeil.svg`, mode Deep Focus). |
| **Accessibilité** | Balisage sémantique, `aria-live="polite"` limité aux transitions, navigation clavier. | Inclusivité maximale, absence totale de pollution sonore pour les lecteurs d'écran. |
| **Enregistrement & Seuil** | Seuil minimal de 60s, formulaire de récapitulatif SSR avec CSRF, badge débloqué à 72 000s. | Données d'apprentissage propres, bilan valorisant et sécurisation anti-doublon. |
