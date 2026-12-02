# Implementation Plan: Minuteur Focus plein écran, écran Break et enregistrement des séances

**Branch**: `005-focus-timer-sessions` | **Date**: 2026-12-02 | **Spec**: [specs/005-focus-timer-sessions/spec.md](spec.md)

**Input**: Feature specification from `/specs/005-focus-timer-sessions/spec.md` et clarifications techniques validées dans `/specs/005-focus-timer-sessions/clarifications.md`.

## Summary

Fournir à chaque apprenant connecté un environnement immersif de concentration en temps réel occupant tout le viewport (`100vw × 100dvh`), débarrassé des barres globales de navigation, avec un chronomètre monumental lisible à distance (`--taille-chrono-focus`), une gestion d'alternance avec un écran de pause structurée (Break) asymétrique (60% crème / 40% vert sauge) arborant l'illustration officielle de la mascotte endormie sur socle sable (`sommeil.svg`), un mode Deep Focus épuré insensible au survol du curseur, et une machine à états finis à 4 états (`FOCUS_RUNNING`, `PAUSED_MANUAL`, `BREAK_RUNNING`, `SESSION_REVIEW`).

L'implémentation repose sur le serveur Express existant en SSR (gabarit `layoutFocus` avec secours `<noscript>`), un script client Vanilla TypeScript unique compilé localement (`src/client/focus-timer.ts` vers `public/js/focus-timer.js` via `tsc -p tsconfig.client.json`, 0 framework frontend, 0 CDN), une précision temporelle absolue sans dérive basée sur des horodatages réels (`Date.now()`), une persistance et synchronisation multi-onglets native (`localStorage` + `window.onstorage`), et un enregistrement final strictement idempotent via `client_session_id` (index unique partiel SQLite) avec actualisation du cumul à la seconde près et déblocage automatique du badge des 20 heures dès 72 000 secondes. Aucune nouvelle dépendance externe n'est introduite.

## Technical Context

**Language/Version**: TypeScript 5.x / 7.x (`strict: true`, `noUncheckedIndexedAccess: true`, `moduleResolution: "NodeNext"`), Node.js >= 20 LTS.

**Primary Dependencies**:
- Runtime : `express` (framework web serveur minimal mandaté par la Constitution), `better-sqlite3` (moteur SQLite local synchrone typé).
- Dev : `@types/better-sqlite3`, `@types/express`, `@types/node`, `@types/supertest`, `supertest`, `tsx`, `typescript`, `vitest`.
- *Note sur les dépendances* : Aucune nouvelle dépendance runtime ni dev n'est ajoutée au projet (respect strict du Principe I Simplicité et Frugalité et de la consigne utilisateur).

**Storage**: SQLite local persistant (`better-sqlite3`) géré via `DATABASE_PATH` avec intégrité référentielle activée (`PRAGMA foreign_keys = ON;`). Évolution idempotente du DDL (`src/db/schema.ts`) :
- Ajout des colonnes `duration_seconds INTEGER` et `client_session_id TEXT` à la table relationnelle `practice_sessions`.
- Création de l'index d'unicité partiel `CREATE UNIQUE INDEX IF NOT EXISTS idx_practice_sessions_client_session_id ON practice_sessions(client_session_id) WHERE client_session_id IS NOT NULL;`.
- Rétrocompatibilité : calcul rétroactif de `duration_seconds = duration_minutes * 60` pour les séances historiques.
- Pour les tests automatisés, la base est isolée en mémoire (`:memory:`), garantissant une herméticité complète.

**Testing**: Vitest (`npm test`) avec Supertest pour les tests d'intégration HTTP SSR et SQLite in-memory. Couverture automatisée exhaustive :
- Accès restreint à l'espace Focus (`GET /competences/:id/focus`) avec rejet HTTP 404 pour les compétences tierces ou inexistantes (FR-020).
- Idempotence stricte à 100% lors de soumissions multiples de `POST /competences/:id/focus/enregistrer` (SC-003, FR-017).
- Validation stricte des durées : rejet HTTP 422 si durée < 60 secondes.
- Sommation unifiée des secondes et attribution automatique et atomique du badge des 20 heures dès que le cumul atteint 72 000 secondes (FR-019).
- Rejet HTTP 403 en l'absence de jeton anti-CSRF valide.
- Validation des transitions de la machine à états et de la non-comptabilisation du temps de pause.

**Target Platform**: Linux, macOS, Windows (Node.js 20 LTS) et tout navigateur web moderne conforme aux standards W3C (HTML5 accessible, CSS Custom Properties, API localStorage et storage event).

**Project Type**: Application web monolithique modulaire SSR-First avec script client Vanilla TypeScript unique dédié au minuteur.

**Performance Goals**:
- Dérive temporelle strictement égale à 0 ms, y compris lors des mises en veille machine ou bascules d'onglets (SC-001).
- 0 seconde de pause comptabilisée dans le travail de l'apprenant (SC-002).
- Restauration de l'état à 100% après actualisation (`F5`) ou réouverture d'onglet (SC-004).
- Temps de réponse serveur < 50ms sur les routes `/focus` et `/enregistrer`.
- Taux d'idempotence de 100% face aux multi-clics ou rejeux réseau (SC-003).

**Constraints**:
- Rendu serveur obligatoire (SSR-First) via Express, 0 framework frontend (React/Vue/Svelte interdits), 0 CDN externe (Principe III).
- Script client Vanilla TypeScript pur compilé localement en `public/js/focus-timer.js` via `tsc -p tsconfig.client.json` (Principe III).
- Amélioration progressive : balise sémantique `<noscript>` offrant un guidage bienveillant vers la consignation manuelle si JavaScript est désactivé (FR-024, SC-008).
- Dates et estampilles traitées en UTC standardisé (Principe V).
- Protection anti-CSRF obligatoire sur la route POST d'enregistrement (Principe IV).
- Respect absolu de la direction artistique (`design/DESIGN.md`) et des tokens (`design/tokens.css`) : crème dominant, orange réservé à l'action principale (banni en couleur de texte), chiffres en JetBrains Mono Light, polices auto-hébergées, mascotte officielle `sommeil.svg`, respect de `prefers-reduced-motion` (Principe VII).
- Accessibilité numérique : restitution vocale `aria-live="polite"` restreinte aux seules transitions d'état (zéro annonce à la seconde), navigation clavier complète avec focus visible `:focus-visible` (Principe V, FR-021, FR-022).

**Scale/Scope**: 1 table SQLite modifiée, 1 nouvelle configuration de compilation TypeScript client, 1 script client Vanilla TypeScript, 1 nouvelle vue plein écran modulaire, 2 nouvelles routes Express, 1 enrichissement de la fiche de compétence, suite de tests automatisés complète.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principe Constitutionnel | Exigence | Statut & Justification |
| :--- | :--- | :--- |
| **I. Simplicité et Frugalité (KISS, YAGNI, Dépendances Justifiées)** | Réduire les dépendances au strict minimum. Justifier chaque ajout. Refuser la complexité prématurée. | **CONFORME** : ZÉRO nouvelle dépendance npm runtime ou dev. Utilisation directe de `tsc` pour compiler le client (aucun bundler Vite/Webpack requis). Utilisation de `localStorage` et de `window.onstorage` natifs (aucun WebSocket ni serveur temps réel superflu). |
| **II. Tests Automatisés Obligatoires (NON-NÉGOCIABLE)** | 100% de la logique couverte par `npm test` via Vitest et Supertest. | **CONFORME** : Suite de tests automatisés exhaustive dédiée (`tests/focus.test.ts`) couvrant l'ensemble des parcours : accès sécurisé, rejet 404 tiers, idempotence stricte, seuil 60s, calcul sans dérive, déblocage badge à 72 000s, protection CSRF. |
| **III. Rendu Serveur & Amélioration Progressive (SSR-First)** | Rendu SSR via Express. JS client restreint au strict minimum (minuteur), sans framework ni CDN. Dégradation progressive fonctionnelle. | **CONFORME** : Vue initiale générée en SSR (`layoutFocus`). Script Vanilla TypeScript pur compilé localement (`public/js/focus-timer.js`). Balisage `<noscript>` élégant guidant les utilisateurs sans script vers le formulaire de saisie manuelle traditionnel (FR-024, SC-008). |
| **IV. Sécurité Défensive & Protection des Données (Security by Design)** | Protection anti-CSRF sur toute route POST, validation stricte, isolation absolue des données. | **CONFORME** : Jeton `_csrf` obligatoire sur `POST .../enregistrer`. Contrôle d'accès rigoureux (`WHERE user_id = ?`) et rejet unifié HTTP 404 en cas de ressource inexistante ou appartenant à un tiers. Verrouillage de l'idempotence au niveau du moteur SQLite via index unique. |
| **V. Accessibilité Universelle & Standardisation Temporelle** | Pilotable au clavier, contrastes conformes, annonces ARIA non polluantes, dates et durées en UTC. | **CONFORME** : Annonces vocales via `aria-live="polite"` strictement circonscrites aux changements d'états (zéro annonce à la seconde, FR-022, SC-006). Navigation clavier intégrale avec indicateurs `:focus-visible` nets. Raccourcis `Espace`, `D`, `Échap` sans collision avec les zones de texte. |
| **VI. Code Lisible & Documentation du « Pourquoi »** | TypeScript en mode strict (`strict: true`), noms explicites, documentation des intentions. | **CONFORME** : Typage strict serveur et client (`strict: true`, `noUncheckedIndexedAccess: true`). Structure modulaire claire (`src/client/`, `src/views/skills/focus.ts`). Documentation ciblée expliquant le pourquoi métier (ex: calcul d'horodatages réels contre le throttling de setInterval). |
| **VII. Direction Artistique & Système de Design** | Respect de `design/DESIGN.md` et `tokens.css`. Polices auto-hébergées, zéro CDN. Orange banni en texte. Respect de `prefers-reduced-motion`. | **CONFORME** : Utilisation exclusive des variables de `tokens.css` (`--taille-chrono-focus`, `--taille-chrono-pause`, `--creme`, `--charbon`, `--orange`, `--sauge`, `--trait`). Chiffres en JetBrains Mono Light auto-hébergée. Écran Break asymétrique (60% crème / 40% vert sauge) avec mascotte officielle `sommeil.svg` sur socle sable. Mode Deep Focus immersif. Neutralisation des transitions sous `prefers-reduced-motion`. |

**Résultat de la porte (Gate)** : **SUCCÈS (Toutes les portes passent sans violation)**.

## Project Structure

### Documentation (this feature)

```text
specs/005-focus-timer-sessions/
├── spec.md              # Spécification fonctionnelle validée
├── clarifications.md    # Clarifications techniques (migration SQLite, routes, non-dérive, seuil 60s, client TS)
├── checklists/
│   └── requirements.md  # Checklist de conformité de la spécification
├── plan.md              # Plan d'implémentation (ce document)
├── research.md          # Recherche technique et justification des choix (Phase 0)
├── data-model.md        # Schéma SQLite, types serveur/client, machine à états et cycle de vie (Phase 1)
├── quickstart.md        # Guide de démarrage et scénarios de validation exécutables (Phase 1)
└── contracts/
    ├── http-api.yaml    # Contrat d'interface OpenAPI 3.1 (/focus, /focus/enregistrer)
    └── http-api.md      # Contrats détaillés des routes HTTP, en-têtes et structures DOM
```

### Source Code (repository root)

```text
tsconfig.client.json               # Configuration TypeScript dédiée au client (ES2022, DOM)
package.json                        # Scripts npm enrichis (build:client, typecheck mis à jour)
public/
└── js/
    └── focus-timer.js              # Script client compilé statique unique (généré)
src/
├── app.ts                          # Routage des nouveaux points d'entrée /competences/:id/focus
├── server.ts                       # Démarrage du serveur (existant)
├── client/
│   └── focus-timer.ts              # Script client interactif Vanilla TypeScript (machine à états, DOM, localStorage)
├── db/
│   ├── client.ts                   # Client SQLite better-sqlite3 (existant)
│   └── schema.ts                   # Migration DDL idempotente : duration_seconds + client_session_id + index unique
├── models/
│   ├── skill.ts                    # Modèle compétences (existant)
│   ├── practice-session.ts         # Modèle séances enrichi avec durationSeconds, clientSessionId et sommation secondes
│   └── badge.ts                    # Modèle badges (existant)
├── services/
│   └── skills.ts                   # Logique métier enrichie : sommation secondes, attribution badge >= 72000s
├── middlewares/
│   ├── session.ts                  # Middleware de session (existant)
│   ├── csrf.ts                     # Middleware anti-CSRF (existant)
│   └── auth-guard.ts               # Middleware d'authentification (existant)
└── views/
    ├── common/
    │   └── layout.ts               # Gabarit global (existant)
    └── skills/
        ├── detail.ts               # Fiche compétence enrichie avec le bouton "Démarrer une session Focus"
        └── focus.ts                # Nouvelle vue SSR plein écran (layoutFocus, sections Focus, Break, Review, noscript)

tests/
├── focus.test.ts                   # Suite de tests d'intégration automatisés pour la feature 005
├── skills.test.ts                  # Suite de tests compétences existante (non-régression)
└── styling.test.ts                 # Tests de conformité de la charte graphique
```

**Structure Decision**: Application web monolithique modulaire SSR-First en TypeScript strict. Le serveur Express assure le routage sécurisé, le contrôle d'accès propriétaire, la protection CSRF, la génération du balisage SSR initial et la persistance SQLite idempotente. Un unique module TypeScript client Vanilla (`src/client/focus-timer.ts`) gère la machine à états finis, le chronométrage sans dérive et la synchronisation multi-onglets via `localStorage`, sans aucun framework frontend ni dépendance externe.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

*Aucune violation constitutionnelle. Zéro complexité injustifiée, zéro nouvelle dépendance.*
