# Rapport d'analyse de spécification : Comptes utilisateurs (inscription, connexion, déconnexion)

**Feature**: `002-user-accounts`  
**Dossier analysé**: `specs/002-user-accounts/`  
**Date**: 2026-11-30  
**Statut**: Validé pour implémentation (0 anomalie critique)  

---

## 1. Synthèse globale

L'analyse croisée et systématique des artefacts de la feature `002-user-accounts` (`spec.md`, `plan.md`, `tasks.md`, `data-model.md`, `contracts/http-api.md`, `contracts/http-api.yaml`, `clarifications.md`, `research.md`, `quickstart.md` et `checklists/requirements.md`) au regard de la Constitution du projet (`.specify/memory/constitution.md`) démontre une **excellente maturité de conception**, une **rigueur architecturale remarquable** et un **alignement complet avec les principes fondateurs**.

- **Conformité constitutionnelle** : 100% (les 6 principes fondamentaux sont rigoureusement respectés).
- **Couverture des exigences fonctionnelles** : 100% (20/20 exigences fonctionnelles FR-001 à FR-020 et 7/7 critères de succès SC-001 à SC-007 sont intégralement rattachés à des tâches concrètes).
- **Ordonnancement et organisation des tâches** : Approche TDD stricte (tests unitaires et d'intégration rédigés et validés échouants avant le code d'implémentation), dépendances de phases clairement séquencées (Foundational bloquant avant les User Stories), et parallélisme (`[P]`) judicieusement exploité.
- **Anomalies critiques** : 0.
- **Points d'attention identifiés** : 8 constats d'amélioration (4 moyens, 4 faibles) portant sur le cycle de vie du serveur, la protection DoS sur les mots de passe volumineux, l'emplacement de la vue d'erreur 403, la validation d'URL `returnTo` face aux antislashs, et la rétention des sessions anonymes.

---

## 2. Tableau d'analyse des constats (Findings)

| ID | Catégorie | Sévérité | Emplacement(s) | Résumé | Recommandation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **C1** | Underspecification | **MEDIUM** | `plan.md`: § Source Code (`server.ts`)<br>`tasks.md`: T007, T036, T038<br>`src/server.ts`: L6-30 | **Absence de tâche explicite pour l'intégration de la configuration et du cycle de vie DB dans `server.ts`** : Le document `plan.md` attribue à `src/server.ts` le rôle de point d'entrée exécutable avec initialisation DB et arrêt propre, et T036 teste le refus de démarrage sans `SESSION_SECRET` via `tests/server.test.ts`. Or, aucune tâche d'implémentation dans `tasks.md` ne mentionne explicitement la mise à jour de `src/server.ts` pour appeler `loadConfig()`, initialiser les tables SQLite au lancement, ou fermer la connexion de base de données lors de l'arrêt gracieux (`shutdown`). | Compléter la description de T007 ou T038 (ou ajouter une tâche dédiée) pour inclure la mise à jour de `src/server.ts` : appel à `loadConfig()`, initialisation du schéma SQLite et fermeture propre de la connexion SQLite sur SIGINT/SIGTERM. |
| **C2** | Coverage Gap | **MEDIUM** | `spec.md`: SC-001, SC-002<br>`plan.md`: Performance Goals<br>`tasks.md`: T017, T022, T042 | **Objectifs de latence serveur non instrumentés par des assertions de test** : Le plan spécifie des objectifs de performance précis (POST `/inscription` et POST `/connexion` < 150ms, pages SSR < 50ms) en déclinaison technique des critères SC-001 (< 60s) et SC-002 (< 30s). Cependant, les tests d'intégration HTTP (T017, T022) ne comportent aucune assertion chronométrée pour vérifier ces temps de réponse. | Même si les tests Supertest en mémoire sont naturellement rapides (< 20ms hors dérivation scrypt), documenter un seuil maximal de durée dans les tests d'intégration pour prévenir toute dégradation de performance. |
| **U1** | Underspecification | **MEDIUM** | `plan.md`: § Source Code (`views/`)<br>`tasks.md`: T037<br>`src/views/not-found.ts` | **Ambigüité sur l'emplacement du rendu d'erreur 403 Forbidden (CSRF)** : La tâche T037 suggère d'implémenter le gestionnaire d'erreur 403 « dans src/views/not-found.ts (ou vue d'erreur dédiée) ». Le fichier `not-found.ts` est historiquement dédié à l'erreur 404 (ressource absente). Y mélanger le traitement de 403 Forbidden brouille la responsabilité des modules et s'écarte de la liste des vues établie dans `plan.md`. | Créer explicitement un module de vue dédié `src/views/forbidden.ts` (ou un gabarit d'erreur générique `src/views/error.ts`) réutilisant le layout partagé `src/views/common/layout.ts`, évitant ainsi de surcharger `not-found.ts`. |
| **U2** | Underspecification | **MEDIUM** | `spec.md`: Edge Cases<br>`data-model.md`: § 2.1<br>`tasks.md`: T010, T019 | **Absence de borne supérieure sur la taille du mot de passe (Risque de déni de service CPU via scrypt)** : `spec.md` et `data-model.md` n'imposent qu'une borne inférieure (`password.length >= 10`) tout en acceptant des mots de passe « très longs ». Comme `crypto.scrypt` est un algorithme mémoire-dur et consommateur de calcul, le traitement d'une chaîne arbitrairement démesurée (ex. plusieurs mégaoctets) pourrait bloquer la boucle d'événements Node.js. | Fixer une limite maximale raisonnable de validation pour le mot de passe (ex. 1024 caractères ou 4096 octets) dans `src/services/auth.ts` et `src/models/user.ts` afin de neutraliser tout vecteur d'attaque par déni de service (DoS) conformément aux recommandations OWASP. |
| **I1** | Inconsistency | **LOW** | `spec.md`: FR-017<br>`plan.md`: Constraints<br>`tasks.md`: T004, T007<br>`contracts/http-api.md`: § 3 | **Légère divergence rédactionnelle sur le périmètre d'obligation de `SESSION_SECRET`** : Dans `spec.md` FR-017, il est stipulé d'exiger `SESSION_SECRET` « hors environnement de développement », ce qui pourrait englober l'environnement de test (`NODE_ENV === 'test'`). À l'inverse, `plan.md`, `tasks.md` (T004/T007) et `contracts/http-api.md` restreignent l'arrêt bloquant (`process.exit(1)`) strictement à `NODE_ENV === 'production'` afin de permettre l'exécution fluide et non configurée de `npm test`. | Harmoniser la rédaction de FR-017 pour acter formellement que seul le mode `production` provoque un arrêt immédiat (`process.exit(1)`), tandis que `test` et `development` utilisent une clé de repli avec émission d'un avertissement. |
| **I2** | Inconsistency | **LOW** | `clarifications.md`: Q5<br>`tasks.md`: T022, T025<br>`data-model.md`: § 3.2 | **Filtrage des antislashs (`\`) dans la validation de `returnTo` face aux redirections ouvertes** : La règle de validation de `returnTo` impose un chemin relatif local strict (commençant par `/`, pas `//`, sans `:`). Cependant, certains analyseurs d'URL de navigateurs interprètent les antislashs (ex: `/\evil.com`) comme des URL relatives au protocole, ouvrant un risque potentiel d'Open Redirect. | Compléter la validation de `returnTo` dans `src/app.ts` pour rejeter explicitement tout caractère antislash (`\`) en plus de `//` et des schémas d'URL. |
| **A1** | Ambiguity | **LOW** | `data-model.md`: § 2.2<br>`research.md`: § 4<br>`tasks.md`: T014, T038 | **Durée de rétention identique (14 jours) pour les sessions authentifiées et les sessions pré-authentifiées anonymes** : Une session visiteur anonyme est créée lors de la consultation de `/inscription` ou `/connexion` pour stocker le jeton CSRF. Selon `data-model.md`, toutes les sessions héritent d'une durée d'expiration de 14 jours. L'accumulation de sessions anonymes non converties pourrait gonfler la table `sessions` avant la purge. | Prévoir une durée d'expiration plus courte pour les sessions anonymes (`userId === null`, ex: 2 heures ou 24 heures), ou s'assurer que lors d'une connexion/inscription réussie, la session pré-authentifiée est recyclée ou supprimée. |
| **C3** | Underspecification | **LOW** | `.gitignore`<br>`plan.md`: § Storage<br>`spec.md`: FR-013 | **Fichiers temporaires SQLite secondaires non couverts par `.gitignore`** : `.gitignore` ignore actuellement `*.sqlite` et `*.db`. Lorsque SQLite fonctionne avec un journal de rollback ou en mode WAL (*Write-Ahead Logging*), il génère des fichiers auxiliaires (`*.db-journal`, `*.db-wal`, `*.db-shm`). Par ailleurs, le répertoire de stockage local `./data` n'est pas expressément listé. | Ajouter `*.db-journal`, `*.db-wal`, `*.db-shm` et/ou le dossier `data/` dans `.gitignore` pour prévenir toute inclusion accidentelle de résidus de base de données dans les commits Git. |

---

## 3. Tableau de couverture des exigences (Coverage Summary Table)

| Clé d'exigence | Statut | Tâches associées | Analyse de couverture |
| :--- | :---: | :--- | :--- |
| `FR-001` (Page et formulaire `/inscription`) | **Couvert** | T017, T018, T021 | Route GET `/inscription`, vue SSR accessible avec champs e-mail, mot de passe, jeton caché `_csrf`, tests d'intégration HTTP. |
| `FR-002` (Validation e-mail et unicité insensible à la casse) | **Couvert** | T005, T009, T011, T017, T019 | Regex de validation, normalisation minuscules/trim, index unique SQLite `idx_users_email_lower`, rejet HTTP 422 en cas de doublon. |
| `FR-003` (Exigence mot de passe >= 10 caractères) | **Couvert** | T017, T019 | Règle de longueur minimale stricte dans `auth.ts`, rejet HTTP 422 avec message d'erreur dédié. |
| `FR-004` (Erreurs en français, aria-describedby, mot de passe vidé) | **Couvert** | T017, T018 | Messages d'erreur en français positionnés près des champs, `aria-describedby`, `role="alert"`, restitution de l'e-mail et mot de passe vidé. |
| `FR-005` (Création de compte, session et redirection vers `/`) | **Couvert** | T017, T019, T021 | Insertion SQLite, émission du cookie `session_id`, redirection 303 vers la page d'accueil. |
| `FR-006` (Accueil contextuel « Connecté en tant que » et déconnexion) | **Couvert** | T020, T021, T028 | Modèle `HomeViewModel`, affichage de l'adresse de l'apprenant connecté et intégration du formulaire de déconnexion. |
| `FR-007` (Page et formulaire `/connexion`) | **Couvert** | T022, T023, T025 | Route GET `/connexion`, vue SSR avec e-mail, mot de passe, `_csrf`, champ masqué `returnTo`. |
| `FR-008` (Authentification et redirection d'origine `returnTo`) | **Couvert** | T022, T024, T025 | Comparaison insensible à la casse, vérification scrypt en temps constant, redirection vers la ressource sollicitée ou `/`. |
| `FR-009` (Message d'erreur neutre « Identifiants incorrects ») | **Couvert** | T022, T023, T024 | Message unifié (HTTP 422) empêchant l'énumération des comptes existants, annoncé par `role="alert"`. |
| `FR-010` (Déconnexion POST, destruction session et purge cookie) | **Couvert** | T026, T027, T028, T029 | Route POST `/deconnexion`, suppression en base SQLite, cookie révoqué avec `Max-Age=0`, redirection 303 vers `/`. |
| `FR-011` (En-têtes anti-cache sur pages authentifiées) | **Couvert** | T030, T033 | En-têtes `Cache-Control: no-cache, no-store, must-revalidate`, `Pragma: no-cache`, `Expires: 0` sur `/compte`. |
| `FR-012` (Protection et restriction d'accès à `/compte`) | **Couvert** | T030, T031, T032, T033 | Middleware `authGuard`, affichage de l'e-mail si connecté (200 OK), redirection 303 vers `/connexion?returnTo=/compte` si anonyme. |
| `FR-013` (Persistance SQLite via `DATABASE_PATH`) | **Couvert** | T005, T008, T009, T011, T035 | Client `better-sqlite3`, initialisation DDL, création automatique du dossier parent, persistance après redémarrage. |
| `FR-014` (Hachage scrypt, sel 16 octets, 0 mot de passe en clair) | **Couvert** | T006, T010, T035 | Service `password.ts` avec `crypto.scrypt`, sel aléatoire 16 octets, format `salt:hash`, comparaison `crypto.timingSafeEqual`. |
| `FR-015` (Sécurité du cookie `session_id`) | **Couvert** | T014, T035, T038 | Attributs `HttpOnly`, `SameSite=Lax`, `Secure` conditionné à `NODE_ENV === 'production'`, validité glissante 14 jours. |
| `FR-016` (Protection anti-CSRF sur routes POST avec rejet 403) | **Couvert** | T013, T015, T016, T034 | Champ caché `_csrf`, vérification en temps constant, rejet HTTP 403 systématique en cas d'absence ou invalidité. |
| `FR-017` (Contrôle strict de `SESSION_SECRET` en production) | **Couvert** | T004, T007, T036 | Validation dans `env.ts`, refus de démarrage avec `process.exit(1)` et message sur `stderr` si absent en production. |
| `FR-018` (Accessibilité numérique a11y et 0 JavaScript client) | **Couvert** | T013, T018, T023, T032, T037 | Balises `<label for>`, erreurs reliées (`aria-describedby`, `role="alert"`), navigation clavier, 100% fonctionnel sans JS. |
| `FR-019` (Documentation des variables et `.env.example`) | **Couvert** | T002, T003 | Mise à jour de `.env.example` sans données sensibles, documentation exhaustive de la configuration dans `README.md`. |
| `FR-020` (Suite de tests `npm test` isolée et in-memory) | **Couvert** | T004, T005, T006, T017, T022, T026, T030, T034, T035, T036, T040 | Tests Vitest et Supertest in-memory avec base SQLite `:memory:` ou temporaire, sans pollution dev ni dépendance réseau. |
| `SC-001` (Parcours d'inscription achevé en < 60s) | **Couvert** | T017, T021, T042 | Formulaire direct, flux unifié avec redirection immédiate, validé par tests et scénario `quickstart.md`. |
| `SC-002` (Authentification sur `/connexion` en < 30s) | **Couvert** | T022, T025, T042 | Mire de connexion épurée, redirection directe vers destination, validé par tests et scénario `quickstart.md`. |
| `SC-003` (100% mots de passe hachés, 0 mot de passe en clair) | **Couvert** | T006, T010, T035 | Dérivation cryptographique scrypt systématique avant écriture, tests d'inspection de table vérifiant l'absence de clair. |
| `SC-004` (100% rejets 403 sur requêtes sans jeton CSRF valide) | **Couvert** | T015, T034 | Suite de tests d'intrusion CSRF dédiée (`tests/csrf.test.ts`) couvrant l'ensemble des routes mutantes POST. |
| `SC-005` (100% parcours accessibles au clavier et sans JS) | **Couvert** | T018, T023, T032, T042 | Balisage sémantique HTML5 pur, validation clavier et lecteurs d'écran documentée dans le protocole de recette. |
| `SC-006` (100% accès non authentifiés à `/compte` redirigés) | **Couvert** | T030, T031, T033 | Tests de garde d'authentification vérifiant la redirection 303 sans fuite d'informations. |
| `SC-007` (100% de réussite de la suite `npm test`) | **Couvert** | T040 | Étape de validation transversale finale garantissant le passage au vert de l'ensemble des tests. |

---

## 4. Alignement Constitutionnel

L'analyse ne révèle **aucune dérogation ni violation** des principes fondamentaux de la Constitution du projet (`.specify/memory/constitution.md`).

| Principe Constitutionnel | Statut | Analyse de conformité |
| :--- | :---: | :--- |
| **I. Simplicité et Frugalité (KISS, YAGNI, Dépendances Justifiées)** | **CONFORME** | Une seule dépendance runtime ajoutée (`better-sqlite3`), formellement mandatée par la Constitution pour la persistance locale SQLite sous Node.js 20 LTS. Zéro dépendance pour le hachage (`crypto.scrypt`), zéro dépendance pour les sessions, les cookies et le CSRF (modules natifs `node:crypto`). Aucun ORM superflu. |
| **II. Tests Automatisés Obligatoires (NON-NÉGOCIABLE)** | **CONFORME** | Démarche TDD stricte : les tâches de test (T004-T006, T017, T022, T026, T030, T034-T036) précèdent systématiquement l'implémentation et doivent être constatées échouantes. Exécution unifiée via `npm test` en mémoire (Vitest + Supertest) sans socket physique. |
| **III. Rendu Serveur & Amélioration Progressive (SSR-First)** | **CONFORME** | 100% du rendu exécuté côté serveur via Express. Zéro ligne de JavaScript client nécessaire pour l'inscription, la connexion, la déconnexion et la consultation du compte. Utilisation des formulaires HTML standards avec méthodes POST et redirections HTTP 303. |
| **IV. Sécurité Défensive & Protection des Données (Security by Design)** | **CONFORME** | Mots de passe protégés par scrypt avec sel aléatoire et comparaison en temps constant (`crypto.timingSafeEqual`). Cookies `HttpOnly`, `SameSite=Lax`, et `Secure` en production. Protection anti-CSRF obligatoire sur toutes les routes POST avec rejet HTTP 403. Refus de démarrage bloquant en production sans `SESSION_SECRET`. Base SQLite exclue de Git. |
| **V. Accessibilité Universelle & Standardisation Temporelle** | **CONFORME** | Formulaires accessibles : balises `<label for="...">`, alertes contextualisées (`role="alert"`, `aria-describedby`), navigation fluide au clavier. Dates (`created_at`, `expires_at`, `last_active_at`) systématiquement enregistrées et traitées au format ISO 8601 UTC. |
| **VI. Code Lisible & Documentation du « Pourquoi »** | **CONFORME** | TypeScript en mode strict (`strict: true`, `noUncheckedIndexedAccess: true`). Architecture modulaire claire et découplée (`config/`, `db/`, `models/`, `services/`, `middlewares/`, `views/`). Documentation explicative des choix dans `research.md` et `data-model.md`. |

---

## 5. Tâches non rattachées (Unmapped Tasks)

**Aucune tâche orpheline**. L'intégralité des 42 tâches (T001 à T042) est formellement rattachée :
- soit à la mise en place de l'infrastructure et de la documentation (Phase 1, T001-T003) ;
- soit aux prérequis d'architecture et de sécurité transversaux (Phase 2, T004-T016) ;
- soit directement aux User Stories cibles ([US1] T017-T021, [US2] T022-T025, [US3] T026-T029, [US4] T030-T033, [US5] T034-T038) ;
- soit aux portes de contrôle de qualité transversales de clôture (Phase 8, T039-T042).

---

## 6. Métriques de Spécification

- **Nombre total d'exigences (FR + SC)** : 27 (20 exigences fonctionnelles + 7 critères de succès)
- **Nombre total de tâches** : 42 (réparties en 8 phases incrémentales)
- **Taux de couverture des exigences** : 100% (27/27)
- **Nombre d'ambiguïtés recensées** : 1 (A1 - mineure)
- **Nombre de duplications recensées** : 0
- **Nombre d'incohérences / écarts recensés** : 2 (I1, I2 - mineurs)
- **Nombre de sous-spécifications / manques recensés** : 5 (C1, C2, U1, U2, C3 - moyens à mineurs)
- **Nombre d'anomalies critiques** : 0

---

## 7. Prochaines Actions (Next Actions)

Le dossier de spécification de la feature `002-user-accounts` est **extrêmement complet, cohérent et prêt pour la phase d'implémentation**.

1. **Recommandations préalables à intégrer durant l'implémentation** :
   - **Prise en compte de C1** : Lors de la réalisation de T007 et T038, mettre à jour `src/server.ts` pour appeler `loadConfig()`, initialiser les tables SQLite au lancement (`schema.ts`), et fermer proprement la connexion de base de données lors de la réception des signaux SIGINT/SIGTERM.
   - **Prise en compte de U1** : Créer un fichier de vue dédié `src/views/forbidden.ts` pour le rendu de la page d'erreur HTTP 403 plutôt que de surcharger `src/views/not-found.ts`.
   - **Prise en compte de U2** : Ajouter une borne maximale de sécurité (ex. 1024 caractères) lors de la validation du mot de passe dans `src/services/auth.ts` pour prémunir l'application contre les dénis de service scrypt.
   - **Prise en compte de I2** : Rejeter les antislashs (`\`) dans la vérification de `returnTo` pour consolider la protection anti-redirection ouverte.
   - **Prise en compte de C3** : Compléter `.gitignore` avec les extensions de journaux SQLite (`*.db-journal`, `*.db-wal`, `*.db-shm`) et le dossier `data/`.
2. **Commande suivante** :
   - Passer à la phase d'implémentation via la commande `/speckit.implement` (ou `$speckit-implement`).

---

## 8. Offre de remédiation

Souhaitez-vous que je vous propose des modifications concrètes pour les constats identifiés ci-dessus avant de procéder à l'implémentation ?
