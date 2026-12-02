# Modèle de Données : Minuteur Focus plein écran, écran Break et enregistrement des séances

**Feature**: `005-focus-timer-sessions`  
**Date**: 2026-12-02  
**Statut**: Validé  

Ce document formalise les entités de données, l'évolution du schéma relationnel SQLite, les types TypeScript stricts pour le serveur et le client, la machine à états finis, les règles de validation et le cycle de vie de la session de concentration en temps réel.

---

## 1. Évolution du Schéma Relationnel SQLite (DDL)

La table `practice_sessions` existante évolue pour intégrer la précision en secondes (`duration_seconds`) et l'identifiant d'idempotence client (`client_session_id`).

```sql
-- Migration idempotente exécutée dans src/db/schema.ts
ALTER TABLE practice_sessions ADD COLUMN duration_seconds INTEGER;
ALTER TABLE practice_sessions ADD COLUMN client_session_id TEXT;

-- Index d'unicité partiel pour interdire formellement tout doublon (FR-017, SC-003)
-- Ne s'applique que sur les enregistrements possédant un client_session_id non nul
CREATE UNIQUE INDEX IF NOT EXISTS idx_practice_sessions_client_session_id
ON practice_sessions(client_session_id)
WHERE client_session_id IS NOT NULL;
```

### Table Relationnelle Finale `practice_sessions`

| Colonne | Type SQL | Nullable | Contraintes & Clés | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `TEXT` | `NOT NULL` | `PRIMARY KEY` | Identifiant unique de la séance (UUID v4 serveur). |
| `skill_id` | `TEXT` | `NOT NULL` | `REFERENCES skills(id) ON DELETE CASCADE` | Compétence associée. Suppression en cascade. |
| `duration_minutes` | `INTEGER` | `NOT NULL` | $\ge 0$ | Durée dérivée en minutes (compatibilité consultations existantes). |
| `duration_seconds` | `INTEGER` | `NULL` (legacy) | $\ge 0$ | Durée exacte en secondes de la séance (source de vérité). |
| `client_session_id`| `TEXT` | `NULL` (manuel) | `UNIQUE (index partiel)` | Identifiant d'idempotence généré par le minuteur client. |
| `session_date` | `TEXT` | `NOT NULL` | `ISO 8601 (YYYY-MM-DD)` | Date calendaire en UTC de la séance. |
| `notes` | `TEXT` | `NULL` | Longueur $\le 1000$ | Notes réflexives ou d'apprentissage facultatives. |
| `created_at` | `TEXT` | `NOT NULL` | `ISO 8601 UTC` | Horodatage d'insertion initiale en base. |
| `updated_at` | `TEXT` | `NOT NULL` | `ISO 8601 UTC` | Horodatage de dernière modification. |

---

## 2. Entités Métier et Types TypeScript Côté Serveur

### 2.1. Modèle Séance de Pratique Enrichi (`PracticeSession`)

```typescript
export interface PracticeSession {
  readonly id: string;
  readonly skillId: string;
  readonly durationMinutes: number;
  readonly durationSeconds?: number | null;
  readonly clientSessionId?: string | null;
  readonly sessionDate: string;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}
```

### 2.2. Payload de Soumission d'une Séance Focus (`FocusSessionInput`)

```typescript
export interface FocusSessionInput {
  /**
   * Jeton unique d'idempotence généré côté navigateur au format UUID v4.
   */
  readonly clientSessionId: string;

  /**
   * Durée nette de travail effectif cumulée en secondes (hors pauses).
   * Doit être un entier supérieur ou égal à 60.
   */
  readonly durationSeconds: number;

  /**
   * Notes d'apprentissage réflexives facultatives (max 1000 caractères).
   */
  readonly notes?: string | null;

  /**
   * Jeton secret anti-CSRF validé par le middleware csrfProtection.
   */
  readonly csrfToken: string;
}
```

### 2.3. Calcul d'Agrégation et Déblocage du Badge

```typescript
export interface SkillProgressDetailed {
  readonly totalSeconds: number;
  readonly totalMinutes: number;
  readonly remainingSeconds: number;
  readonly remainingMinutes: number;
  readonly percentage: number;
  readonly clampedPercentage: number;
  readonly isBadgeUnlocked: boolean;
}

/**
 * Seuil constant pour l'obtention du badge d'accomplissement (20 heures).
 * 20 heures * 60 minutes * 60 secondes = 72 000 secondes.
 */
export const TARGET_FOCUS_SECONDS = 72_000;
export const TARGET_FOCUS_MINUTES = 1_200;
```

---

## 3. Modèle d'État Client et Machine à États Finis

### 3.1. Énumérations d'États et d'Événements

```typescript
export type FocusState =
  | 'FOCUS_RUNNING'    // Chronométrage actif du travail d'apprentissage
  | 'PAUSED_MANUAL'    // Suspension temporaire, chronomètre de travail figé
  | 'BREAK_RUNNING'    // Pause structurée avec chronomètre dédié et mascotte
  | 'SESSION_REVIEW';  // Récapitulatif de fin de séance avant enregistrement

export type FocusEvent =
  | 'PAUSE_TOGGLE'     // Clic sur Pause/Reprendre ou touche Espace
  | 'TAKE_BREAK'       // Clic sur "Prendre une pause"
  | 'RESUME_WORK'      // Clic sur "Reprendre" (depuis Break ou Review)
  | 'FINISH_SESSION'   // Clic sur "Terminer" (depuis Focus ou Pause)
  | 'FINISH_DAY'       // Clic sur "Terminer la journée" (depuis Break)
  | 'TOGGLE_DEEP_FOCUS'// Clic sur bouton ou touche D
  | 'EXIT_DEEP_FOCUS'  // Touche Échap ou bouton de sortie
  | 'SUBMIT_SESSION'   // Validation du formulaire de récapitulatif
  | 'ABANDON_SESSION'; // Annulation sans enregistrement
```

### 3.2. État Persistant Local (`LocalFocusState`)

Stocké dans `window.localStorage` sous la clé `pawse_focus_${skillId}` :

```typescript
export interface LocalFocusState {
  /**
   * Identifiant unique immuable de la session (UUID v4 généré à l'initialisation).
   */
  sessionId: string;

  /**
   * Identifiant de la compétence active pour étanchéité du stockage local.
   */
  skillId: string;

  /**
   * État courant de la machine à états finis.
   */
  state: FocusState;

  /**
   * Cumul des secondes de travail effectif validées (hors segment en cours).
   */
  workAccumulatedSeconds: number;

  /**
   * Cumul des secondes de repos validées (hors segment en cours).
   */
  breakAccumulatedSeconds: number;

  /**
   * Horodatage Date.now() en millisecondes marquant le début du segment actif
   * (soit de travail en FOCUS_RUNNING, soit de pause en BREAK_RUNNING).
   * Vaut null si la session est en pause manuelle ou en révision.
   */
  currentSegmentStartTime: number | null;

  /**
   * Indicateur d'activation du mode Deep Focus.
   */
  isDeepFocus: boolean;

  /**
   * Horodatage Date.now() de la dernière écriture dans localStorage.
   */
  lastUpdatedAt: number;
}
```

---

## 4. Matrice de Transitions de la Machine à États

Le diagramme suivant régit toutes les mutations valides de la session de concentration :

```text
                  +--------------------------------------------------+
                  |                                                  |
                  v                                                  |
         [ FOCUS_RUNNING ] <=== PAUSE_TOGGLE ===> [ PAUSED_MANUAL ]  |
                 |    \                                   /          |
                 |     \                                 /           |
            TAKE_BREAK  \                               / TAKE_BREAK |
                 |       \                             /             |
                 v        \                           v              |
          [ BREAK_RUNNING ]\                         /               |
                 |          \                       /                |
      FINISH_DAY |           FINISH_SESSION        / FINISH_SESSION  |
                 |            \                   /                  |
                 v             v                 v                   |
                 +---------> [ SESSION_REVIEW ] ---------------------+
                                   |       \
                    SUBMIT_SESSION |        \ ABANDON_SESSION
                                   v         v
                              [ TERMINÉ ] [ ANNULÉ ]
```

### Table des Transitions et Règles d'Exécution

| État Initial | Événement | Condition de Garde | Calculs et Effets de Bord | Nouvel État |
| :--- | :--- | :--- | :--- | :--- |
| `FOCUS_RUNNING` | `PAUSE_TOGGLE` | Aucune | `workAccumulatedSeconds += elapsed(currentSegmentStartTime)`<br>`currentSegmentStartTime = null` | `PAUSED_MANUAL` |
| `FOCUS_RUNNING` | `TAKE_BREAK` | Aucune | `workAccumulatedSeconds += elapsed(currentSegmentStartTime)`<br>`currentSegmentStartTime = Date.now()` | `BREAK_RUNNING` |
| `FOCUS_RUNNING` | `FINISH_SESSION` | Aucune | `workAccumulatedSeconds += elapsed(currentSegmentStartTime)`<br>`currentSegmentStartTime = null` | `SESSION_REVIEW` |
| `PAUSED_MANUAL` | `PAUSE_TOGGLE` | Aucune | `currentSegmentStartTime = Date.now()` | `FOCUS_RUNNING` |
| `PAUSED_MANUAL` | `TAKE_BREAK` | Aucune | `currentSegmentStartTime = Date.now()` | `BREAK_RUNNING` |
| `PAUSED_MANUAL` | `FINISH_SESSION` | Aucune | Aucune modification de durée | `SESSION_REVIEW` |
| `BREAK_RUNNING` | `RESUME_WORK` | Aucune | `breakAccumulatedSeconds += elapsed(currentSegmentStartTime)`<br>`currentSegmentStartTime = Date.now()` | `FOCUS_RUNNING` |
| `BREAK_RUNNING` | `FINISH_DAY` | Aucune | `breakAccumulatedSeconds += elapsed(currentSegmentStartTime)`<br>`currentSegmentStartTime = null` | `SESSION_REVIEW` |
| `SESSION_REVIEW`| `RESUME_WORK` | `workAccumulatedSeconds < 60` | `currentSegmentStartTime = Date.now()` | `FOCUS_RUNNING` |
| `SESSION_REVIEW`| `SUBMIT_SESSION` | `workAccumulatedSeconds >= 60` | Formulaire POST vers `/enregistrer`<br>`localStorage.removeItem(...)` | *Sortie (Redirection)* |
| `SESSION_REVIEW`| `ABANDON_SESSION`| Aucune | `localStorage.removeItem(...)`<br>Redirection vers `/competences/:id` | *Sortie (Annulation)* |
| *Tout état* | `TOGGLE_DEEP_FOCUS`| Hors saisie texte | `isDeepFocus = !isDeepFocus` | *Même état* |
| *Tout état* | `EXIT_DEEP_FOCUS` | `isDeepFocus === true` | `isDeepFocus = false` | *Même état* |

---

## 5. Règles de Validation Métier et Limites

### 5.1. Durée de Séance (`duration_seconds`)

- **Seuil minimal d'enregistrement** : Strictement $\ge 60$ secondes (1 minute).
  - Si `duration_seconds < 60`, le serveur rejette l'insertion avec le code `HTTP 422 Unprocessable Entity` et le message explicite : « Une séance de travail nécessite au moins 1 minute de pratique effective pour être enregistrée. ».
- **Plafond maximal** : $\le 86\,400$ secondes (24 heures). Rejet `HTTP 422` si dépassement.

### 5.2. Jeton d'Idempotence (`client_session_id`)

- Doit être une chaîne non vide respectant la syntaxe canonique d'un UUID v4 (36 caractères hexadécimaux avec tirets).
- En cas de collision avec un enregistrement existant :
  - Le serveur intercepte la duplication sans lever d'exception.
  - Aucune séance supplémentaire n'est créée.
  - Réponse idempotente immédiate `HTTP 303 See Other` redirigeant vers `/competences/:id`.

### 5.3. Notes Réflexives (`notes`)

- Facultatives (`null` ou chaîne vide acceptés).
- Longueur maximale autorisée : 1000 caractères après suppression des espaces superflus en début et fin de chaîne.

### 5.4. Droits et Contrôle d'Accès

- L'utilisateur DOIT être authentifié (`req.session.userId` présent).
- La compétence visée DOIT exister et appartenir à l'utilisateur courant (`skill.userId === req.session.userId`).
- Toute tentative sur une compétence inexistante ou appartenant à un tiers déclenche une réponse unifiée `HTTP 404 Not Found`.

---

## 6. Cycle de Vie des Données et Purge Locale

1. **Initialisation** :
   - Au chargement de `GET /competences/:id/focus`, le script client recherche `pawse_focus_${skillId}`.
   - Si la clé n'existe pas ou contient des données invalides (JSON syntax error, types incorrects, ID de compétence divergent) : initialisation d'une session neuve en état `FOCUS_RUNNING` avec `currentSegmentStartTime = Date.now()`.
2. **Exécution et Persistance** :
   - À chaque transition d'état et à intervalle régulier, l'état sérialisé est sauvegardé dans `localStorage`.
   - L'événement `window.onstorage` synchronise instantanément les autres onglets ouverts sur la même compétence.
3. **Clôture** :
   - Lors de la transition vers `SESSION_REVIEW`, le minuteur s'arrête.
4. **Purge Définitive (FR-018)** :
   - Lors du clic sur « Enregistrer ma séance » (ou « Abandonner la séance »), la clé `pawse_focus_${skillId}` est immédiatement supprimée du stockage local (`localStorage.removeItem`).
   - L'utilisateur est redirigé vers la fiche de la compétence `GET /competences/:id`.
