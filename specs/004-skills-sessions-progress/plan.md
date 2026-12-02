# Implementation Plan: Compétences, Séances et Progression vers 20 Heures

**Branch**: `004-skills-sessions-progress` | **Date**: 2026-12-02 | **Spec**: [specs/004-skills-sessions-progress/spec.md](spec.md)

**Input**: Feature specification from `/specs/004-skills-sessions-progress/spec.md` et clarifications techniques validées dans `/specs/004-skills-sessions-progress/clarifications.md`.

## Summary

Permettre à chaque apprenant connecté de définir ses compétences d'apprentissage du français (`/competences`), de consigner manuellement ses séances de pratique (`POST .../seances`), de consulter son historique chronologique, de visualiser sa progression mathématique rigoureuse vers l'objectif constant de 20 heures (`1200` minutes) via une barre graduée de 0 à 100%, et de débloquer de manière pérenne et immuable le badge honorifique « Débutant en [nom de la compétence] » célébré avec l'illustration officielle de la mascotte.

L'implémentation repose sur le serveur Express existant en rendu exclusivement côté serveur (SSR-First, 0% JavaScript client requis pour l'ensemble des parcours), une persistance locale dans la base SQLite existante via `better-sqlite3` avec trois nouvelles tables relationnelles (`skills`, `practice_sessions`, `badges`) et clés étrangères en cascade (`ON DELETE CASCADE`), une protection anti-CSRF stricte (`_csrf`), une étanchéité absolue des données entre comptes (réponse HTTP 404 sans divulgation d'information en cas d'accès non autorisé), un écran intermédiaire sécurisé pour la confirmation de suppression, et une stricte fidélité à la charte graphique et aux tokens CSS (`design/tokens.css` et `design/DESIGN.md`). Aucune nouvelle dépendance externe n'est introduite.

## Technical Context

**Language/Version**: TypeScript 5.x / 7.x (`strict: true`, `noUncheckedIndexedAccess: true`, `moduleResolution: "NodeNext"`), Node.js >= 20 LTS

**Primary Dependencies**:
- Runtime : `express` (framework web serveur minimal mandaté par la Constitution), `better-sqlite3` (moteur SQLite local à accès typé synchrone).
- Dev : `@types/better-sqlite3`, `@types/express`, `@types/node`, `@types/supertest`, `supertest`, `tsx`, `typescript`, `vitest`.
- *Note sur les dépendances* : Aucune nouvelle dépendance runtime ni dev n'est ajoutée au projet (respect strict du Principe I Simplicité et Frugalité et de la consigne utilisateur).

**Storage**: SQLite local persistant (`better-sqlite3`) géré via la variable d'environnement `DATABASE_PATH` avec intégrité référentielle activée (`PRAGMA foreign_keys = ON;`). Enrichissement du DDL (`src/db/schema.ts`) avec trois nouvelles tables :
- `skills` : compétences appartenant à un utilisateur (`user_id REFERENCES users(id) ON DELETE CASCADE`).
- `practice_sessions` : séances de pratique manuelles (`duration_minutes INTEGER NOT NULL`, `session_date TEXT`, `notes TEXT`, `skill_id REFERENCES skills(id) ON DELETE CASCADE`).
- `badges` : badges d'accomplissement des 20 heures avec contrainte d'unicité stricte (`skill_id REFERENCES skills(id) ON DELETE CASCADE UNIQUE`).
Pour les tests automatisés, la base est isolée en mémoire (`:memory:`), assurant une herméticité complète avec l'environnement de développement.

**Testing**: Vitest (`npm test`) avec Supertest pour les tests d'intégration HTTP SSR in-memory. Couverture automatisée exhaustive :
- Création, mise à jour et suppression de compétences avec validation des noms (HTTP 422 si vide).
- Enregistrement manuel de séances avec durées strictement positives en minutes (1 à 1440 min) et conversion heures + minutes.
- Validation des dates calendaires (rejet des dates futures en UTC et des années aberrantes).
- Exactitude arithmétique de la sommation des cumuls, calcul du temps restant et plafonnement visuel à 100%.
- Déblocage automatique du badge dès 1200 minutes (20h), célébration avec mascotte et immutabilité de la date d'obtention si le cumul redescend ultérieurement sous 20h.
- Écran intermédiaire de confirmation de suppression en SSR sans JavaScript.
- Étanchéité absolue des données entre utilisateurs tiers (réponse HTTP 404).
- Protection anti-CSRF sur toutes les mutations d'état (HTTP 403).

**Target Platform**: Linux, macOS, Windows (Node.js 20 LTS) et tout navigateur web moderne conforme aux standards W3C (HTML5 accessible, CSS Custom Properties).

**Project Type**: Service web avec rendu côté serveur (SSR-First).

**Performance Goals**:
- Enregistrement d'une compétence et consignation de séance en moins de 60 secondes (SC-001).
- Temps de réponse des pages SSR (`GET /competences`, `GET /competences/:id`) < 50ms en local.
- Calculs d'agrégation SQL instantanés via index dédiés (`idx_practice_sessions_skill_id`).

**Constraints**:
- Rendu 100% côté serveur sans framework frontend (Principe III).
- 0% JavaScript client pour l'ensemble des parcours de création, saisie manuelle, modification, suppression et consultation (SC-006, Principe III).
- Stockage précis des durées en minutes entières (`duration_minutes INTEGER`) pour exclure tout biais d'arrondi décimal (FR-010, SC-002).
- Dates stockées et traitées en UTC ISO 8601 (Principe V).
- Protection anti-CSRF obligatoire sur toutes les routes POST modifiant un état avec rejet HTTP 403 (FR-022).
- Respect rigoureux de la direction artistique (`design/DESIGN.md`) et des tokens (`design/tokens.css`) : crème dominant, orange réservé à l'accent et aux boutons principaux (banni en couleur de texte), séparateurs sable, polices auto-hébergées, zéro valeur hexadécimale en dur (Principe VII).
- Accessibilité numérique : balises `<label for="...">`, erreurs contextualisées via `aria-describedby` et `role="alert"`, navigation fluide au clavier avec focus visible (Principe V).

**Scale/Scope**: 3 nouvelles tables relationnelles SQLite, ~5 vues SSR modulaires, ~1 contrôleur/service métier d'agrégation, ~12 routes Express, tests automatisés complets.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principe Constitutionnel | Exigence | Statut & Justification |
| :--- | :--- | :--- |
| **I. Simplicité et Frugalité (KISS, YAGNI, Dépendances Justifiées)** | Réduire les dépendances au strict minimum. Justifier chaque ajout. Refuser la complexité prématurée. | **CONFORME** : ZÉRO nouvelle dépendance npm runtime ou dev ajoutée. Utilisation exclusive des modules existants (`express`, `better-sqlite3`, `node:crypto`). Calculs d'agrégation arithmétiques directs sans couche d'abstraction superflue ni ORM. |
| **II. Tests Automatisés Obligatoires (NON-NÉGOCIABLE)** | 100% de la logique couverte par `npm test` via Vitest et Supertest. | **CONFORME** : Suite de tests automatisés exhaustive dédiée (`tests/skills.test.ts`) couvrant l'ensemble des critères d'acceptation, des cas limites (cumul exact de 20h, dépassement, baisse de cumul, dates futures, durées nulles) et des contrôles d'accès. |
| **III. Rendu Serveur & Amélioration Progressive (SSR-First)** | Rendu SSR via Express. 0 framework frontend, 0 CDN. Fonctionnement complet sans JavaScript client. | **CONFORME** : 100% des formulaires reposent sur du HTML standard avec méthodes POST et redirections HTTP 303. La saisie manuelle, la modification, la confirmation et la suppression s'exécutent intégralement avec JavaScript désactivé. |
| **IV. Sécurité Défensive & Protection des Données (Security by Design)** | Protection anti-CSRF sur toute route POST, validation stricte, isolation absolue des données. | **CONFORME** : Jeton `_csrf` obligatoire sur toutes les soumissions POST. Contrôle d'accès rigoureux au niveau SQL (`WHERE user_id = ?`) et rejet unifié HTTP 404 en cas de ressource inexistante ou appartenant à un tiers (aucune fuite d'information). |
| **V. Accessibilité Universelle & Standardisation Temporelle** | Formulaires avec `<label>`, erreurs associées ARIA, navigation clavier, dates stockées en UTC. | **CONFORME** : Tous les champs disposent d'un `<label for="...">`. Erreurs reliées via `aria-describedby`. Indicateurs de focus `:focus-visible` nets. Dates stockées en UTC standardisé (`YYYY-MM-DD` / ISO 8601). Jauge accessible avec `role="progressbar"`. |
| **VI. Code Lisible & Documentation du « Pourquoi »** | TypeScript en mode strict (`strict: true`), noms explicites, documentation des intentions. | **CONFORME** : Typage strict sans aucun `any`. Découpage modulaire clair (`src/models/`, `src/services/`, `src/views/skills/`). Commentaires ciblés expliquant le pourquoi métier (ex: immutabilité du badge, cumul en minutes). |
| **VII. Direction Artistique & Système de Design** | Respect de `design/DESIGN.md` et `tokens.css`. Polices auto-hébergées, zéro CDN. Orange banni en texte. Respect de `prefers-reduced-motion`. | **CONFORME** : Utilisation exclusive des variables de `tokens.css` (`var(--creme)`, `var(--charbon)`, `var(--orange)`, `var(--sauge)`, `var(--trait)`). JetBrains Mono pour les chiffres de progression et durées. Intégration de la mascotte officielle pour les 20 heures atteintes. Zéro ombre décorative ni carte encadrée. |

**Résultat de la porte (Gate)** : **SUCCÈS (Toutes les portes passent sans violation)**.

## Project Structure

### Documentation (this feature)

```text
specs/004-skills-sessions-progress/
├── spec.md              # Spécification fonctionnelle validée
├── clarifications.md    # Clarifications techniques (schéma SQLite, saisie heures/minutes, confirmation SSR, routes)
├── checklists/
│   └── requirements.md  # Checklist de conformité de la spécification
├── plan.md              # Plan d'implémentation (ce document)
├── research.md          # Recherche technique et justification des choix (Phase 0)
├── data-model.md        # Schéma SQLite (skills, practice_sessions, badges), types et cycle de vie (Phase 1)
├── quickstart.md        # Guide de démarrage et scénarios de validation exécutables (Phase 1)
└── contracts/
    ├── http-api.yaml    # Contrat d'interface OpenAPI 3.1 (/competences, /seances, etc.)
    └── http-api.md      # Contrats détaillés des routes HTTP, en-têtes et structures HTML
```

### Source Code (repository root)

```text
src/
├── app.ts                          # Déclaration et routage des points d'entrée /competences/*
├── server.ts                       # Démarrage du serveur (existant)
├── db/
│   ├── client.ts                   # Client SQLite better-sqlite3 (existant)
│   └── schema.ts                   # DDL enrichi avec tables skills, practice_sessions, badges
├── models/
│   ├── user.ts                     # Modèle utilisateur (existant)
│   ├── session.ts                  # Modèle session auth (existant)
│   ├── skill.ts                    # Requêtes préparées et types pour les compétences
│   ├── practice-session.ts         # Requêtes préparées et types pour les séances de pratique
│   └── badge.ts                    # Requêtes préparées et types pour les badges d'accomplissement
├── services/
│   └── skills.ts                   # Logique métier : calcul de progression, cumul, attribution de badge, autorisations
├── middlewares/
│   ├── session.ts                  # Middleware de session (existant)
│   ├── csrf.ts                     # Middleware anti-CSRF (existant)
│   └── auth-guard.ts               # Middleware de restriction authentifiée (existant)
└── views/
    ├── common/
    │   └── layout.ts               # Enrichissement du menu de navigation avec le lien "Compétences"
    └── skills/
        ├── list.ts                 # Vue liste des compétences (GET /competences)
        ├── detail.ts               # Vue fiche détaillée, jauge vers 20h, mascotte, historique, ajout rapide
        ├── form.ts                 # Vue formulaire de création et modification de compétence
        ├── delete-confirm.ts       # Vue intermédiaire de confirmation de suppression d'une compétence
        └── session-form.ts         # Vue formulaire de modification et suppression d'une séance

tests/
├── skills.test.ts                  # Suite de tests d'intégration complète pour la feature 004
└── styling.test.ts                 # Vérification de conformité de la charte graphique (existant)
```

**Structure Decision**: Application monolithique modulaire SSR-First en TypeScript strict, respectant scrupuleusement l'architecture établie par les fonctionnalités 001, 002 et 003. Découpage net entre persistance (`models/`), logique métier (`services/`), présentation HTML accessible (`views/skills/`) et routage sécurisé (`app.ts`).

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

*Aucune violation constitutionnelle. Zéro complexité injustifiée, zéro nouvelle dépendance.*
