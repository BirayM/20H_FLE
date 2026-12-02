# Implementation Plan: Habillage et système de design des pages existantes

**Branch**: `003-design-system-styling` | **Date**: 2026-12-02 | **Spec**: [specs/003-design-system-styling/spec.md](spec.md)

**Input**: Feature specification from `/specs/003-design-system-styling/spec.md` et clarifications techniques validées dans `/specs/003-design-system-styling/clarifications.md`.

## Summary

Appliquer l'identité visuelle et le système de design épuré (« Less interface. More focus ») formalisé dans `design/DESIGN.md` et `design/tokens.css` à l'intégralité des pages actuelles du site (`/`, `/inscription`, `/connexion`, `/compte`, `/404`, `/403`). L'implémentation repose sur le serveur Express existant en rendu exclusivement côté serveur (SSR-First, 0% JavaScript client pour le style et l'affichage), une feuille de style applicative unique `public/css/app.css` consommant exclusivement les variables CSS de `design/tokens.css` (avec 0 valeur hexadécimale en dehors de ce fichier), l'auto-hébergement complet des polices Manrope et JetBrains Mono en WOFF2 local sans aucun CDN ni domaine externe, un gabarit commun unifié `renderLayout` avec en-tête sobre et navigation contextuelle selon session (avec déconnexion sécurisée POST + anti-CSRF), des formulaires accessibles avec libellés visibles et erreurs contrastées (charbon sur crème à 11,5:1 rehaussé d'un filet orange), des boutons aux transitions douces strictement neutralisées sous `prefers-reduced-motion: reduce`, et un design fluide sans défilement horizontal jusqu'à 360 px de large.

## Technical Context

**Language/Version**: TypeScript 5.x / 7.x (`strict: true`, `noUncheckedIndexedAccess: true`, `moduleResolution: "NodeNext"`), Node.js >= 20 LTS

**Primary Dependencies**:
- Runtime : `express` (framework web serveur minimal mandaté par la Constitution, utilisation du middleware natif `express.static`), `better-sqlite3` (existant).
- Dev : `@types/better-sqlite3`, `@types/express`, `@types/node`, `@types/supertest`, `supertest`, `tsx`, `typescript`, `vitest`.
- *Note sur les dépendances* : Aucune nouvelle dépendance runtime ni dev n'est ajoutée au projet (respect strict du Principe I Simplicité et Frugalité).

**Storage**: Aucun changement de stockage de données (schéma relationnel SQLite existant pour `users` et `sessions`). Les polices locales et feuilles de style sont stockées sur le système de fichiers sous `public/` et `design/`.

**Testing**: Vitest (`npm test`) avec Supertest pour les tests HTTP et d'intégrité de la charte. Nouveau fichier de tests `tests/styling.test.ts` vérifiant l'absence totale de domaines externes (SC-002), l'absence de valeurs hexadécimales sauvages hors `design/tokens.css` (SC-003), la distribution statique des styles et polices, ainsi que le passage réussi de 100% des tests existants (SC-008).

**Target Platform**: Linux, macOS, Windows (Node.js 20 LTS) et tout navigateur web moderne conforme aux standards W3C (HTML5, CSS Custom Properties, Flexbox, WOFF2).

**Project Type**: Service web avec rendu côté serveur (SSR-First) et distribution d'actifs statiques locaux.

**Performance Goals**:
- Temps de réponse des pages SSR < 50ms en local.
- Zéro requête HTTP externe : First Contentful Paint (FCP) instantané sans latence DNS/CDN tierce.
- Poids de la feuille applicative `app.css` < 10 Ko. Polices au format WOFF2 optimisées et mises en cache avec l'en-tête `Cache-Control: public, max-age=31536000, immutable`.

**Constraints**:
- Rendu 100% côté serveur sans framework frontend (Principe III).
- 0% JavaScript client pour le style, la navigation et les formulaires (SC-005, Principe III).
- Source unique de vérité CSS : `design/tokens.css` (Principe VII, FR-007).
- 0 valeur hexadécimale (`#[0-9a-fA-F]{3,8}`) dans le code de l'application en dehors de `design/tokens.css` (SC-003, FR-008).
- 0 domaine externe dans les pages servies (SC-002, FR-005).
- Couleur orange strictement bannie en couleur de texte (FR-010).
- Contraste WCAG AA >= 4,5:1 pour tous les textes (SC-004, FR-016).
- Transitions visuelles restreintes aux boutons, durée nulle (0 ms) sous `prefers-reduced-motion: reduce` (SC-007, FR-017).
- Interface responsive jusqu'à 360 px de largeur d'écran sans défilement horizontal (SC-005, FR-018).

**Scale/Scope**: 6 vues et gabarits SSR harmonisés, 1 feuille CSS applicative (`public/css/app.css`), 4 fichiers de polices locales WOFF2, 1 suite de tests d'intégrité de la charte.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principe Constitutionnel | Exigence | Statut & Justification |
| :--- | :--- | :--- |
| **I. Simplicité et Frugalité (KISS, YAGNI, Dépendances Justifiées)** | Réduire les dépendances au strict minimum. Justifier chaque ajout. Refuser la complexité prématurée. | **CONFORME** : Zéro nouvelle dépendance npm runtime ou dev ajoutée. Utilisation exclusive du middleware natif `express.static` d'Express 5 et de CSS natif standard sans préprocesseur ni framework externe. |
| **II. Tests Automatisés Obligatoires (NON-NÉGOCIABLE)** | 100% de la logique couverte par `npm test` via Vitest et Supertest. | **CONFORME** : Suite de tests automatisés dédiée (`tests/styling.test.ts`) validant la distribution statique, l'absence de domaines externes (SC-002), l'absence de couleurs hexadécimales sauvages (SC-003), et le maintien à 100% de succès de tous les tests existants. |
| **III. Rendu Serveur & Amélioration Progressive (SSR-First)** | Rendu SSR via Express. 0 framework frontend, 0 CDN. Fonctionnement complet sans JavaScript client. | **CONFORME** : 100% des styles, composants boutons, navigation et formulaires fonctionnent sur du HTML5 sémantique et du CSS natif pur. Zéro script client dans le gabarit. |
| **IV. Sécurité Défensive & Protection des Données (Security by Design)** | Protection anti-CSRF sur toute route POST, validation stricte, zéro secret commité. | **CONFORME** : L'action de déconnexion unifiée intégrée dans l'en-tête de navigation demeure un formulaire sécurisé `POST /deconnexion` muni du jeton `_csrf` masqué obligatoire. |
| **V. Accessibilité Universelle & Standardisation Temporelle** | Formulaires avec `<label>`, contrastes conformes (>= 4,5:1), navigation clavier, focus visible. | **CONFORME** : Libellés explicites (`for`), indicateurs de focus `:focus-visible` nets de 2 px, contrastes élevés (11,5:1 pour charbon sur crème, 5,1:1 pour charbon sur orange), erreurs associées via ARIA (`role="alert"`, `aria-describedby`). |
| **VI. Code Lisible & Documentation du « Pourquoi »** | TypeScript en mode strict (`strict: true`), noms explicites, documentation des intentions. | **CONFORME** : Vues structurées et typées sans `any`, enrichissement de `LayoutOptions` avec typage strict, documentation explicite du rôle des classes CSS et de l'en-tête. |
| **VII. Direction Artistique & Système de Design** | Respect scrupuleux de `design/DESIGN.md` et `tokens.css`. Polices auto-hébergées, zéro CDN. Orange banni en texte. Respect de `prefers-reduced-motion`. | **CONFORME** : `design/tokens.css` est l'unique source des jetons. Polices Manrope et JetBrains Mono hébergées en local au format WOFF2. Transitions limitées aux boutons et durée ramenée à 0 ms en réduction de mouvement. Pas de cartes arrondies ni d'ombres. |

**Résultat de la porte (Gate)** : **SUCCÈS (Toutes les portes passent sans violation)**.

## Project Structure

### Documentation (this feature)

```text
specs/003-design-system-styling/
├── spec.md              # Spécification fonctionnelle validée
├── clarifications.md    # Clarifications techniques (CSS, polices, navigation, erreurs, tests)
├── checklists/
│   └── requirements.md  # Checklist de conformité de la spécification
├── plan.md              # Plan d'implémentation (ce document)
├── research.md          # Étude technique et justification des choix d'architecture (Phase 0)
├── data-model.md        # Modèles des gabarits SSR, jetons, boutons et actifs statiques (Phase 1)
├── quickstart.md        # Guide de démarrage et scénarios exécutables de validation (Phase 1)
└── contracts/
    ├── http-styling.yaml # Contrat OpenAPI 3.1 des actifs statiques et routes stylées
    └── http-styling.md   # Spécifications détaillées des flux HTTP, en-têtes et structures HTML
```

### Source Code (repository root)

```text
public/
├── css/
│   └── app.css             # Feuille de style applicative (consomme var(--...), 0 hexadécimal)
└── fonts/
    ├── manrope-latin-400-normal.woff2
    ├── manrope-latin-600-normal.woff2
    ├── manrope-latin-800-normal.woff2
    └── jetbrains-mono-latin-300-normal.woff2

src/
├── app.ts                  # Montage d'express.static('public') et distribution de /tokens.css
├── server.ts               # Serveur HTTP (existant)
├── views/
│   ├── home.ts             # Page d'accueil refactorisée utilisant renderLayout
│   ├── register.ts         # Page d'inscription stylée avec formulaire accessible
│   ├── login.ts            # Page de connexion stylée avec formulaire accessible
│   ├── account.ts          # Page de compte épurée (présentation sans boîte fermée ni ombre)
│   ├── not-found.ts        # Page 404 unifiée sous le gabarit commun
│   ├── forbidden.ts        # Page 403 unifiée sous le gabarit commun
│   └── common/
│       ├── layout.ts       # Gabarit commun enrichi (en-tête, mot-symbole, nav contextuelle, liens CSS)
│       └── csrf.ts         # Helper de rendu du champ masqué _csrf

tests/
├── styling.test.ts         # Tests d'intégrité de la charte (zéro domaine externe, zéro hexadécimal sauvage, actifs statiques)
├── account.test.ts         # Tests existants (non-régression)
├── app.test.ts             # Tests existants (non-régression)
├── auth.test.ts            # Tests existants (non-régression)
├── config.test.ts          # Tests existants (non-régression)
├── csrf.test.ts            # Tests existants (non-régression)
├── db.test.ts              # Tests existants (non-régression)
├── password.test.ts        # Tests existants (non-régression)
├── server.test.ts          # Tests existants (non-régression)
└── smoke.test.ts           # Tests existants (non-régression)
```

**Structure Decision**: Architecture web Express SSR-First conservée avec ajout d'un répertoire standard `public/` pour les feuilles de style et polices WOFF2 locales servies par `express.static`. Les vues dans `src/views/` délèguent systématiquement leur rendu à `src/views/common/layout.ts` qui intègre l'en-tête et charge `/tokens.css` et `/css/app.css`.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

*Aucune violation : Toutes les portes de la Constitution sont rigoureusement respectées sans dérogation technique ni ajout de dépendance tierce.*
