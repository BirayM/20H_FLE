# Modèle de Données : Compétences, Séances et Progression vers 20 Heures

**Feature**: `004-skills-sessions-progress`  
**Date**: 2026-12-02  
**Statut**: Validé  

Ce document formalise les entités de données, le schéma relationnel SQLite, les types TypeScript stricts, les règles de validation et le cycle de vie des états pour la gestion des compétences d'apprentissage, l'historique des séances de pratique, l'attribution du badge d'accomplissement et le calcul mathématique de la progression vers l'objectif constant de 20 heures.

---

## 1. Schéma Relationnel SQLite (DDL)

La persistance repose sur le fichier de base SQLite local configuré via la variable d'environnement `DATABASE_PATH` et initialisé au démarrage via `src/db/schema.ts`.

```sql
-- Activation obligatoire des clés étrangères pour garantir l'intégrité référentielle en cascade
PRAGMA foreign_keys = ON;

-- Table des compétences d'apprentissage (FR-003, FR-007)
CREATE TABLE IF NOT EXISTS skills (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

-- Index pour accélérer la sélection des compétences par apprenant (FR-002, FR-005)
CREATE INDEX IF NOT EXISTS idx_skills_user_id ON skills(user_id);

-- Table des séances de pratique manuelle (FR-008, FR-010, FR-011)
-- Nommée practice_sessions pour éviter toute collision avec la table d'authentification "sessions"
CREATE TABLE IF NOT EXISTS practice_sessions (
    id TEXT PRIMARY KEY NOT NULL,
    skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
    duration_minutes INTEGER NOT NULL,
    session_date TEXT NOT NULL,
    notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

-- Index pour accélérer le filtrage et l'agrégation chronologique par compétence
CREATE INDEX IF NOT EXISTS idx_practice_sessions_skill_id ON practice_sessions(skill_id);
CREATE INDEX IF NOT EXISTS idx_practice_sessions_date ON practice_sessions(session_date);

-- Table des badges d'accomplissement (FR-017, FR-018)
CREATE TABLE IF NOT EXISTS badges (
    id TEXT PRIMARY KEY NOT NULL,
    skill_id TEXT NOT NULL UNIQUE REFERENCES skills(id) ON DELETE CASCADE,
    unlocked_at TEXT NOT NULL,
    created_at TEXT NOT NULL
);

-- Index unique garantissant qu'une compétence ne possède au maximum qu'un seul badge (FR-018)
CREATE UNIQUE INDEX IF NOT EXISTS idx_badges_skill_id ON badges(skill_id);
```

---

## 2. Entités Métier et Types TypeScript

### 2.1. Entité Compétence (`Skill`)

Représente un savoir-faire linguistique que l'apprenant souhaite développer (ex: « Expression orale B2 », « Compréhension écrite »).

```typescript
export interface Skill {
  /**
   * Identifiant unique immuable de la compétence (UUID v4 généré via crypto.randomUUID()).
   */
  readonly id: string;

  /**
   * Identifiant du compte utilisateur propriétaire (clé étrangère vers users.id).
   */
  readonly userId: string;

  /**
   * Intitulé explicite et épuré de la compétence (1 à 120 caractères).
   */
  readonly name: string;

  /**
   * Description pédagogique ou note d'intention facultative (0 à 1000 caractères).
   */
  readonly description: string | null;

  /**
   * Horodatage UTC ISO 8601 de création de la compétence (Principe V).
   */
  readonly createdAt: string;

  /**
   * Horodatage UTC ISO 8601 de dernière mise à jour des métadonnées.
   */
  readonly updatedAt: string;
}
```

### 2.2. Entité Séance de Pratique (`PracticeSession`)

Représente une unité de temps de travail manuel consignée par l'apprenant pour une compétence donnée.

```typescript
export interface PracticeSession {
  /**
   * Identifiant unique immuable de la séance (UUID v4 généré via crypto.randomUUID()).
   */
  readonly id: string;

  /**
   * Identifiant de la compétence associée (clé étrangère vers skills.id).
   */
  readonly skillId: string;

  /**
   * Durée exacte de la séance en minutes entières (strictement positive, 1 à 1440 min).
   */
  readonly durationMinutes: number;

  /**
   * Date calendaire de la séance au format ISO standard "YYYY-MM-DD" (UTC, non future).
   */
  readonly sessionDate: string;

  /**
   * Notes ou descriptif succinct du travail réalisé lors de la séance (0 à 1000 caractères).
   */
  readonly notes: string | null;

  /**
   * Horodatage UTC ISO 8601 de consignation de la séance en base.
   */
  readonly createdAt: string;

  /**
   * Horodatage UTC ISO 8601 de dernière modification de la séance.
   */
  readonly updatedAt: string;
}
```

### 2.3. Entité Badge d'Accomplissement (`Badge`)

Représente la distinction honorifique octroyée de manière immuable dès le franchissement du seuil des 20 heures de pratique.

```typescript
export interface Badge {
  /**
   * Identifiant unique immuable du badge (UUID v4 généré via crypto.randomUUID()).
   */
  readonly id: string;

  /**
   * Identifiant de la compétence honorée (clé étrangère unique vers skills.id).
   */
  readonly skillId: string;

  /**
   * Horodatage UTC ISO 8601 exact de franchissement initial des 20 heures.
   * Définitivement conservé même si des séances sont retirées ultérieurement.
   */
  readonly unlockedAt: string;

  /**
   * Horodatage UTC ISO 8601 d'enregistrement en base.
   */
  readonly createdAt: string;
}
```

### 2.4. Modèle Calculé de Synthèse de Progression (`SkillProgressSummary`)

Agrégation mathématique temps-réel calculée par le service métier pour le rendu de l'interface et de la jauge.

```typescript
export interface SkillProgressSummary {
  /**
   * Identifiant de la compétence.
   */
  readonly skillId: string;

  /**
   * Temps total cumulé en minutes entières (somme exacte de toutes les séances).
   */
  readonly totalMinutes: number;

  /**
   * Objectif constant fixé à 20 heures (1200 minutes).
   */
  readonly targetMinutes: 1200;

  /**
   * Temps restant en minutes pour atteindre l'objectif (0 si totalMinutes >= 1200).
   */
  readonly remainingMinutes: number;

  /**
   * Pourcentage arithmétique d'avancement arrondi au dixième (ex: 37.5, ou 110.0 si dépassement).
   */
  readonly percentage: number;

  /**
   * Pourcentage d'affichage graphique de la barre de progression, borné entre 0% et 100% (FR-016).
   */
  readonly clampedPercentage: number;

  /**
   * Cumul formaté pour l'affichage (ex: "7 h 30 min", "20 h 00 min", "0 h 45 min").
   */
  readonly formattedTotal: string;

  /**
   * Temps restant formaté pour l'affichage (ex: "12 h 30 min", "0 h restante").
   */
  readonly formattedRemaining: string;

  /**
   * Indique si le badge d'accomplissement a été débloqué (pérenne).
   */
  readonly isBadgeUnlocked: boolean;

  /**
   * Métadonnées du badge si attribué, incluant l'intitulé dynamique.
   */
  readonly badge?: {
    readonly id: string;
    readonly title: string; // Ex: "Débutant en Expression orale"
    readonly unlockedAt: string; // Date d'obtention UTC
    readonly formattedUnlockedDate: string; // Ex: "2 décembre 2026"
  };

  /**
   * Nombre total de séances consignées dans l'historique.
   */
  readonly sessionCount: number;
}
```

---

## 3. Règles de Validation des Attributs

### 3.1. Attributs d'une Compétence

| Champ | Type | Contraintes & Règles de validation | Erreur associée (FR-004) |
| :--- | :--- | :--- | :--- |
| `id` | `string` | UUID v4 conforme RFC 4122. Non nul, immuable. | N/A (généré côté serveur) |
| `userId` | `string` | Clé étrangère valide vers `users.id`. Non modifiable. | N/A (extrait de la session authentifiée) |
| `name` | `string` | Requis. Après nettoyage des espaces (`.trim()`) : longueur comprise entre 1 et 120 caractères. Non vide. | « Le nom de la compétence est requis. » si vide.<br>« Le nom de la compétence ne peut pas dépasser 120 caractères. » si > 120. |
| `description` | `string \| null` | Facultatif. Chaîne nettoyée (`.trim()`). Longueur maximale de 1000 caractères. Stocké comme `null` si chaîne vide. | « La description ne peut pas dépasser 1000 caractères. » si > 1000. |
| `createdAt` | `string` | Horodatage UTC ISO 8601 (`YYYY-MM-DDTHH:mm:ss.sssZ`). Immuable. | N/A |
| `updatedAt` | `string` | Horodatage UTC ISO 8601. Mis à jour à chaque modification. | N/A |

### 3.2. Attributs d'une Séance de Pratique

| Champ | Type | Contraintes & Règles de validation | Erreur associée (FR-009, FR-010) |
| :--- | :--- | :--- | :--- |
| `id` | `string` | UUID v4 conforme RFC 4122. Non nul, immuable. | N/A (généré côté serveur) |
| `skillId` | `string` | Clé étrangère valide vers `skills.id`. Doit appartenir à l'utilisateur actif (FR-002). | HTTP 404 si compétence inexistante ou tiers. |
| `hours` | `number` | Champ de formulaire entier : min 0, max 24. | « Le nombre d'heures est invalide. » |
| `minutes` | `number` | Champ de formulaire entier : min 0, max 59. | « Le nombre de minutes doit être compris entre 0 et 59. » |
| `durationMinutes` | `number` | Calculé : `hours * 60 + minutes`. Doit être strictement positif (`>= 1`) et inférieur ou égal à 1440 min (24 heures). | « La durée de la séance doit être strictement supérieure à zéro. » si <= 0.<br>« La durée d'une séance ne peut pas dépasser 24 heures. » si > 1440. |
| `sessionDate` | `string` | Format ISO strict `YYYY-MM-DD`. Date calendaire valide. Ne doit pas être postérieure à la date du jour UTC (`sessionDate <= todayUTC`). Doit être >= `"2020-01-01"`. | « La date de la séance est requise et doit être valide. » si format invalide.<br>« La date de la séance ne peut pas être située dans le futur. » si date future.<br>« La date de la séance est trop ancienne. » si < 2020-01-01. |
| `notes` | `string \| null` | Facultatif. Chaîne nettoyée (`.trim()`). Longueur maximale de 1000 caractères. Stocké comme `null` si vide. | « Les notes ne peuvent pas dépasser 1000 caractères. » si > 1000. |
| `createdAt` | `string` | Horodatage UTC ISO 8601. Immuable. | N/A |
| `updatedAt` | `string` | Horodatage UTC ISO 8601. Mis à jour lors de modification. | N/A |

### 3.3. Attributs d'un Badge d'Accomplissement

| Champ | Type | Contraintes & Règles de validation | Règle métier (FR-017, FR-018) |
| :--- | :--- | :--- | :--- |
| `id` | `string` | UUID v4 conforme RFC 4122. Non nul, immuable. | N/A (généré lors de l'attribution initiale) |
| `skillId` | `string` | Clé étrangère unique vers `skills.id`. Contrainte SQL `UNIQUE`. | Un seul badge par compétence à vie. |
| `unlockedAt` | `string` | Horodatage UTC ISO 8601 du premier franchissement des 1200 minutes. | Immuable : jamais écrasé ni effacé même en cas de baisse du cumul. |
| `createdAt` | `string` | Horodatage UTC ISO 8601 de création de l'enregistrement. | Immuable. |

---

## 4. Cycle de Vie, États et Transitions

### 4.1. Cycle de Vie d'une Compétence et de sa Progression

```text
       [ Création POST /competences ]
                     │
                     ▼
        ┌─────────────────────────┐
        │       EN COURS          │  cumul < 1200 min (20 h)
        │   (0 h à 19 h 59 min)   │  badge = non débloqué
        └────────────┬────────────┘  jauge : 0 % à 99.9 %
                     │
                     │ Ajout d'une séance portant cumul >= 1200 min
                     ▼
        ┌─────────────────────────┐
        │   CAP DES 20H FRANCHI   │  cumul >= 1200 min
        │      (ACCOMPLISSEMENT)  │  création irréversible dans `badges`
        └────────────┬────────────┘  célébration avec mascotte
                     │
         ┌───────────┴──────────────────────────────┐
         │                                          │
         ▼ Séance modifiée/supprimée                ▼ Nouvelles séances
   (cumul redescend < 1200 min)              (cumul > 1200 min, ex: 22h)
         │                                          │
         ▼                                          ▼
┌─────────────────────────┐                ┌─────────────────────────┐
│     PRATIQUE RÉDUITE    │                │    PRATIQUE AVANCÉE     │
│   cumul < 1200 min      │                │    cumul > 1200 min     │
│  Badge TOUJOURS ACQUIS  │                │  Badge d'origine intact │
│    avec unlockedAt      │                │   jauge plafonnée 100%  │
└─────────────────────────┘                └─────────────────────────┘
         │                                          │
         └────────────────────┬─────────────────────┘
                              │
                              │ Suppression confirmée POST /competences/:id/supprimer
                              ▼
                     ┌─────────────────┐
                     │   DESTRUCTION   │  Cascade ON DELETE :
                     │   DÉFINITIVE    │  - suppression des séances
                     └─────────────────┘  - suppression du badge
```

### 4.2. Règles Spécifiques de Transition

1. **Création d'une compétence** :
   - État initial : 0 séance, 0 minute investie, 20 h 00 min restantes, 0% de progression.
   - Aucun badge associé.
2. **Ajout d'une séance** :
   - Insertion dans `practice_sessions`.
   - Sommation SQL immédiate de la durée cumulée.
   - Si `totalMinutes >= 1200` et qu'aucun badge n'existe dans `badges` pour cette compétence : création du badge horodaté à l'instant présent (`unlocked_at = nowUTC`).
3. **Modification d'une séance existante** :
   - Mise à jour de la durée, date ou notes.
   - Recalcul immédiat du cumul.
   - Si le cumul atteint ou dépasse 1200 minutes pour la première fois : déblocage du badge. Si déjà débloqué : date `unlocked_at` conservée sans altération.
4. **Suppression d'une séance** :
   - Retrait immédiat de la séance dans `practice_sessions`.
   - Recalcul instantané du cumul.
   - Si le cumul repasse sous 1200 minutes : **le badge N'EST PAS supprimé** de la table `badges`. L'interface continue d'afficher le badge « Débutant en [nom] » avec sa date d'obtention initiale, tandis que le cumul reflète le temps réel restant.
5. **Modification du nom de la compétence** :
   - Mise à jour du nom dans `skills`.
   - L'intitulé du badge à l'affichage devient automatiquement « Débutant en [nouveau nom] » sans modifier `unlocked_at`.
6. **Suppression de la compétence** :
   - Exige la confirmation explicite via écran intermédiaire `GET /competences/:id/supprimer`.
   - Lors de la validation `POST /competences/:id/supprimer` : suppression de la ligne dans `skills`.
   - Grâce à la clause `ON DELETE CASCADE` de SQLite, toutes les séances de `practice_sessions` et le badge de `badges` sont supprimés instantanément de façon atomique.
