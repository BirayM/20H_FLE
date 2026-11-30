# Implementation Plan: Comptes Utilisateurs (Inscription, Connexion, Déconnexion)

**Branch**: `002-user-accounts` | **Date**: 2026-11-30 | **Spec**: [specs/002-user-accounts/spec.md](spec.md)

**Input**: Feature specification from `/specs/002-user-accounts/spec.md` et clarifications techniques validées dans `/specs/002-user-accounts/clarifications.md`.

## Summary

Permettre aux apprenants de créer un compte personnel (`/inscription`), de s'authentifier (`/connexion`), de clore leur session (`/deconnexion`) et d'accéder à leur espace personnel réservé (`/compte`), tout en individualisant le suivi de leur pratique du français. L'implémentation repose sur le serveur Express existant en rendu intégralement côté serveur (SSR-First, 0% JavaScript client requis), une persistance locale dans une base SQLite configurée par `DATABASE_PATH` via `better-sqlite3`, un hachage cryptographique robuste des mots de passe sans dépendance externe via `crypto.scrypt`, des cookies de session hautement sécurisés (`HttpOnly`, `SameSite=Lax`, `Secure` en production) et une protection anti-CSRF stricte sur tous les formulaires avec rejet HTTP 403.

## Technical Context

**Language/Version**: TypeScript 5.x / 7.x (`strict: true`, `noUncheckedIndexedAccess: true`, `moduleResolution: "NodeNext"`), Node.js >= 20 LTS

**Primary Dependencies**:
- Runtime : `express` (framework web serveur minimal mandaté par la Constitution), `better-sqlite3` (moteur SQLite local à accès typé synchrone, justifié par l'absence de module SQLite stable dans Node.js 20 LTS).
- Dev : `@types/better-sqlite3`, `@types/express`, `@types/node`, `@types/supertest`, `supertest`, `tsx`, `typescript`, `vitest`.
- *Note* : Le hachage de mot de passe (`crypto.scrypt`), la génération d'identifiants et de jetons aléatoires (`crypto.randomBytes`, `crypto.randomUUID`), la comparaison en temps constant (`crypto.timingSafeEqual`) et la sérialisation des cookies reposent exclusivement sur les modules natifs de Node.js 20 LTS (`node:crypto`).

**Storage**: SQLite local persistant (`better-sqlite3`) géré via la variable d'environnement `DATABASE_PATH` (tables `users` et `sessions`). Les tests automatisés exploitent une base en mémoire (`:memory:`) ou un fichier temporaire isolé détruit après exécution, garantissant l'étanchéité avec l'environnement local de développement (FR-020).

**Testing**: Vitest (`npm test`) avec Supertest pour les tests d'intégration HTTP in-memory sans socket TCP physique. Couverture complète des flux nominaux, des rejets de saisie (HTTP 422), des violations CSRF (HTTP 403), de la persistance après redémarrage et de l'absence de mots de passe en clair.

**Target Platform**: Linux, macOS, Windows (Node.js 20 LTS).

**Project Type**: Service web avec rendu côté serveur (SSR-First).

**Performance Goals**:
- Parcours complet d'inscription en < 60s (SC-001) / temps de réponse serveur POST `/inscription` < 150ms.
- Connexion en < 30s (SC-002) / temps de réponse serveur POST `/connexion` < 150ms.
- Temps de réponse des pages SSR (`GET /inscription`, `GET /connexion`, `GET /compte`) < 50ms en local.

**Constraints**:
- Rendu 100% côté serveur sans framework frontend (Principe III).
- 0 JavaScript navigateur requis pour l'inscription, la connexion, la déconnexion et la consultation de `/compte` (SC-005).
- Mots de passe jamais stockés ni journalisés en clair, hachés via `crypto.scrypt` avec sel 16 octets (FR-014, SC-003, Principe IV).
- Cookie de session `session_id` configuré avec `HttpOnly`, `SameSite=Lax`, et `Secure` en production (FR-015).
- Protection anti-CSRF obligatoire sur toutes les routes POST modifiant un état, avec rejet HTTP 403 (FR-016, SC-004).
- Arrêt bloquant du serveur (`process.exit(1)`) en production si `SESSION_SECRET` est absent ou vide (FR-017).
- Accessibilité numérique : balises `<label>`, erreurs reliées via `aria-describedby`, alertes `role="alert"`, navigation fluide au clavier (FR-018, SC-005).

**Scale/Scope**: ~5 écrans/vues SSR, 2 tables relationnelles SQLite (`users`, `sessions`), gestion de session glissante 14 jours, ~500 lignes de code métier, persistance et sécurité.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principe Constitutionnel | Exigence | Statut & Justification |
| :--- | :--- | :--- |
| **I. Simplicité et Frugalité (KISS, YAGNI, Dépendances Justifiées)** | Réduire les dépendances au strict minimum. Justifier chaque ajout. Refuser la complexité prématurée. | **CONFORME** : Une seule dépendance runtime ajoutée (`better-sqlite3`), explicitement requise par la constitution pour la persistance locale SQLite. Zéro dépendance pour le hachage (utilisation de `node:crypto.scrypt`), zéro dépendance pour les cookies/sessions/CSRF (helpers TypeScript natifs). |
| **II. Tests Automatisés Obligatoires (NON-NÉGOCIABLE)** | 100% de la logique couverte par `npm test` via Vitest et Supertest. | **CONFORME** : Tests automatisés exhaustifs pour l'inscription valide et invalide, l'unicité e-mail insensible à la casse, le hachage des mots de passe, la connexion/déconnexion, la protection CSRF (403), et la persistance SQLite. |
| **III. Rendu Serveur & Amélioration Progressive (SSR-First)** | Rendu SSR via Express. 0 framework frontend, 0 CDN. Fonctionnement complet sans JavaScript client. | **CONFORME** : Formulaires HTML5 purs avec méthodes `POST` et redirections HTTP 303. 100% fonctionnel sans aucun script exécuté dans le navigateur de l'apprenant. |
| **IV. Sécurité Défensive & Protection des Données (Security by Design)** | Mots de passe hachés (scrypt), cookies `HttpOnly`, protection anti-CSRF sur toute route POST, validation stricte, zéro secret commité. | **CONFORME** : `crypto.scrypt` avec sel 16 octets et `timingSafeEqual`. Cookie `session_id` avec `HttpOnly`, `SameSite=Lax`, `Secure` en prod. Champ masqué `_csrf` validé en temps constant (403 si invalide). Blocage au démarrage si `SESSION_SECRET` absent en production. Base SQLite exclue de Git. |
| **V. Accessibilité Universelle & Standardisation Temporelle** | Formulairs avec `<label>`, erreurs vocalisées (`role="alert"`, `aria-describedby`), navigation clavier, dates en UTC ISO 8601. | **CONFORME** : Tous les champs disposent d'un `<label for="...">`. Les messages d'erreur sont reliés aux champs et annoncés aux lecteurs d'écran. Les dates (`created_at`, `expires_at`, `last_active_at`) sont stockées et traitées en UTC ISO 8601. |
| **VI. Code Lisible & Documentation du « Pourquoi »** | TypeScript en mode strict (`strict: true`), noms explicites, documentation des intentions. | **CONFORME** : Architecture découpée (`db/`, `models/`, `services/`, `middlewares/`, `views/`), typage strict sans `any`. |

**Résultat de la porte (Gate)** : **SUCCÈS (Toutes les portes passent sans violation)**.

## Project Structure

### Documentation (this feature)

```text
specs/002-user-accounts/
├── spec.md              # Spécification fonctionnelle validée
├── clarifications.md    # Clarifications techniques (sessions SQLite, CSRF, HTTP 422, scrypt, returnTo)
├── checklists/
│   └── requirements.md  # Checklist de conformité de la spécification
├── plan.md              # Plan d'implémentation (ce document)
├── research.md          # Étude technique et justification des choix d'architecture (Phase 0)
├── data-model.md        # Schéma SQLite (users, sessions), entités TypeScript et cycle de vie (Phase 1)
├── quickstart.md        # Guide de démarrage et scénarios exécutables de validation (Phase 1)
└── contracts/
    ├── http-api.yaml    # Contrat d'interface OpenAPI 3.1 (/inscription, /connexion, /deconnexion, /compte)
    └── http-api.md      # Contrats détaillés des routes HTTP, en-têtes, cookies et variables CLI
```

### Source Code (repository root)

```text
src/
├── app.ts                  # Configuration Express, enregistrement des middlewares et des routes
├── server.ts               # Point d'entrée exécutable (démarrage, initialisation DB, arrêt propre)
├── config/
│   └── env.ts              # Résolution et validation de PORT, DATABASE_PATH, SESSION_SECRET
├── db/
│   ├── client.ts           # Connexion better-sqlite3 et utilitaires d'accès à la base
│   └── schema.ts           # Définition DDL (tables users, sessions, index) et initialisation
├── models/
│   ├── user.ts             # Requêtes préparées et types pour les comptes utilisateurs
│   └── session.ts          # Requêtes préparées et types pour les sessions persistantes
├── services/
│   ├── password.ts         # Service cryptographique (scrypt, sel aléatoire, timingSafeEqual)
│   └── auth.ts             # Logique métier d'inscription, connexion, déconnexion
├── middlewares/
│   ├── session.ts          # Middleware d'extraction et de gestion des cookies de session
│   ├── csrf.ts             # Middleware de protection anti-CSRF (rejet 403)
│   └── auth-guard.ts       # Middleware de restriction de route (/compte avec returnTo)
└── views/
    ├── home.ts             # Vue d'accueil mise à jour (affichage connecté / non connecté)
    ├── register.ts         # Vue SSR /inscription avec formulaire accessible et erreurs
    ├── login.ts            # Vue SSR /connexion avec formulaire accessible et erreurs
    ├── account.ts          # Vue SSR /compte affichant l'e-mail de l'utilisateur
    ├── not-found.ts        # Vue 404 (existante)
    └── common/
        ├── layout.ts       # Enveloppe HTML5 sémantique partagée (lang="fr")
        └── csrf.ts         # Helper de rendu du champ masqué _csrf

tests/
├── auth.test.ts            # Tests d'intégration des flux d'inscription, connexion, déconnexion
├── account.test.ts         # Tests d'intégration de la protection de /compte et retour arrière
├── csrf.test.ts            # Tests d'intégration de la protection anti-CSRF (rejets 403)
├── password.test.ts        # Tests unitaires du hachage scrypt et timingSafeEqual
├── db.test.ts              # Tests unitaires du schéma SQLite et de la persistance
├── app.test.ts             # Tests du socle serveur (existants)
├── config.test.ts          # Tests de configuration d'environnement (PORT, SESSION_SECRET, etc.)
└── smoke.test.ts           # Test de fumée (existant)

.env.example                # Modèle documentant PORT, DATABASE_PATH, SESSION_SECRET
README.md                   # Documentation opérationnelle mise à jour
```

**Structure Decision**: Architecture monolithique modulaire avec séparation nette des couches : base de données (`db/`), persistance et requêtes (`models/`), logique métier cryptographique et d'authentification (`services/`), interception et sécurité HTTP (`middlewares/`), et rendu serveur accessible (`views/`).

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
| :--- | :--- | :--- |
| Ajout de la dépendance `better-sqlite3` et `@types/better-sqlite3` | Fournir une persistance locale SQLite performante, typée et synchrone (exigence FR-013 et Constitution). | Node.js 20 LTS ne dispose pas d'un module SQLite intégré stable (`node:sqlite` n'est disponible qu'à partir de Node.js 22.5). Un ORM lourd (Prisma, TypeORM) violerait le principe KISS/YAGNI. Le driver asynchrone `sqlite3` est plus verbeux, plus lent et complexe pour un moteur fichier local. |
