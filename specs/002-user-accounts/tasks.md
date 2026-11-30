---
description: "Task list for 002-user-accounts feature implementation"
---

# Tasks: Comptes Utilisateurs (Inscription, Connexion, Déconnexion)

**Input**: Design documents from `/specs/002-user-accounts/`  
**Prerequisites**: [plan.md](plan.md) (required), [spec.md](spec.md) (required for user stories), [research.md](research.md), [data-model.md](data-model.md), [contracts/http-api.md](contracts/http-api.md), [contracts/http-api.yaml](contracts/http-api.yaml), [quickstart.md](quickstart.md), [clarifications.md](clarifications.md)  
**Tests**: Inclus et obligatoires (mandatés par le Principe II de la Constitution et exigés par l'utilisateur avec l'approche TDD : les tâches de tests sont systématiquement placées avant les tâches de code correspondantes et doivent échouer avant l'implémentation).  
**Organization**: Tâches découpées par user story afin de garantir une implémentation incrémentale et des tests indépendants pour chaque phase.

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]** : Tâche exécutable en parallèle (fichiers distincts, aucune dépendance non résolue)
- **[Story]** : Identifiant de la user story cible ([US1], [US2], [US3], [US4], [US5]) — uniquement pour les phases de user stories
- Les chemins de fichiers exacts sont systématiquement inclus dans les descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Initialisation des dépendances SQLite et documentation opérationnelle des variables d'environnement

- [X] T001 Installer la dépendance de production better-sqlite3 et la dépendance de développement @types/better-sqlite3 dans package.json
- [X] T002 [P] Mettre à jour le fichier modèle .env.example avec les variables supportées (PORT=3000, NODE_ENV=development, DATABASE_PATH=./data/20h-fle.db, SESSION_SECRET=development_secret_only_change_in_production) sans données sensibles ni secrets réels
- [X] T003 [P] Documenter dans README.md la configuration des variables d'environnement (DATABASE_PATH, SESSION_SECRET, PORT), la persistance SQLite et les commandes d'exploitation

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infrastructure de base, persistance SQLite, hachage cryptographique et middlewares de session / CSRF bloquants pour toutes les user stories

**⚠️ CRITICAL**: Aucune user story ne peut débuter tant que cette phase fondamentale n'est pas intégralement achevée et validée.

### Tests for Foundation (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [X] T004 [P] Écrire les tests unitaires pour la résolution et validation de DATABASE_PATH et SESSION_SECRET dans tests/config.test.ts (vérifiant la valeur par défaut './data/20h-fle.db', la prise en charge de ':memory:', le refus de démarrage avec process.exit(1) et message sur stderr si SESSION_SECRET est absent/vide en production, et l'avertissement en dev/test)
- [X] T005 [P] Écrire les tests unitaires pour l'initialisation de la base SQLite et du schéma DDL dans tests/db.test.ts (vérifiant l'activation de PRAGMA foreign_keys = ON, la création des tables users et sessions, l'index unique insensible à la casse idx_users_email_lower, et les index idx_sessions_expires_at et idx_sessions_user_id)
- [X] T006 [P] Écrire les tests unitaires pour le service cryptographique scrypt dans tests/password.test.ts (vérifiant la dérivation avec sel aléatoire de 16 octets, le format stocké <salt_hex>:<hash_hex>, la vérification en temps constant via crypto.timingSafeEqual, le rejet des mots de passe erronés et la gestion des caractères Unicode)

### Implementation for Foundation

- [X] T007 Étendre l'interface ServerConfig et la fonction loadConfig dans src/config/env.ts avec les contraintes : « DATABASE_PATH : Chemin du fichier SQLite (ex: './data/20h-fle.db'). Par défaut en local si non spécifié : './data/20h-fle.db' (avec création automatique du répertoire parent si absent). En environnement de test (NODE_ENV === 'test'), possibilité d'utiliser ':memory:'. SESSION_SECRET : Clé de chiffrement/signature des sessions. Règle absolue (FR-017) : si NODE_ENV === 'production' et que SESSION_SECRET est absent ou vide, le serveur écrit une erreur bloquante sur stderr et refuse de démarrer (process.exit(1)). En environnement development ou test, un avertissement est émis si une valeur par défaut de commodité est utilisée. »
- [X] T008 Implémenter le module de connexion SQLite avec better-sqlite3 dans src/db/client.ts (gestion de l'instance synchrone, création récursive des répertoires parents de DATABASE_PATH, et fermeture propre de la connexion)
- [X] T009 [P] Implémenter l'initialisation du schéma DDL dans src/db/schema.ts avec les contraintes : « PRAGMA foreign_keys = ON; Table users (id TEXT PRIMARY KEY NOT NULL, email TEXT NOT NULL, password_hash TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL); Index CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users(LOWER(email)); Table sessions (id TEXT PRIMARY KEY NOT NULL, user_id TEXT REFERENCES users(id) ON DELETE CASCADE, csrf_token TEXT NOT NULL, expires_at TEXT NOT NULL, created_at TEXT NOT NULL, last_active_at TEXT NOT NULL); Index CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at); CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id); »
- [X] T010 Implémenter le service de hachage et de vérification des mots de passe dans src/services/password.ts avec les contraintes du data-model : « Sel : 16 octets aléatoires générés via crypto.randomBytes(16). Paramètres scrypt (N=16384, r=8, p=1, keylen=64). Format stocké : 32 caractères hexadécimaux de sel (16 octets) + ':' + 128 caractères hexadécimaux de dérivation (64 octets). Vérification en temps constant via crypto.timingSafeEqual. Jamais journalisé ni exposé en clair. »
- [X] T011 [P] Implémenter le modèle et les requêtes préparées du compte utilisateur dans src/models/user.ts avec les contraintes du data-model : « id : UUID v4 conforme RFC 4122 (/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i). Non nul, immuable. email : Syntaxe e-mail valide (/^[^\s@]+@[^\s@]+\.[^\s@]+$/). Normalisé en minuscules (.toLowerCase()) et sans espaces de bordure (.trim()). Longueur max 255 caractères. Unicité stricte en base de données. passwordHash : format <salt_hex>:<hash_hex>. createdAt et updatedAt : Horodatage UTC au format ISO 8601 (YYYY-MM-DDTHH:mm:ss.sssZ). »
- [X] T012 [P] Implémenter le modèle et les requêtes préparées de session dans src/models/session.ts avec les contraintes du data-model : « id : Chaîne de 64 caractères hexadécimaux (/^[0-9a-f]{64}$/). Générée via crypto.randomBytes(32).toString('hex'). userId : Clé étrangère pointant vers users.id avec ON DELETE CASCADE. Nul pour les visiteurs non authentifiés. csrfToken : Chaîne de 48 caractères hexadécimaux (/^[0-9a-f]{48}$/). Générée via crypto.randomBytes(24).toString('hex'). expiresAt : Date ISO 8601 UTC. Durée par défaut : Date.now() + 14 * 24 * 60 * 60 * 1000. lastActiveAt : Date ISO 8601 UTC mise à jour lors de requêtes authentifiées. »
- [X] T013 [P] Créer le gabarit partagé HTML5 accessible (lang="fr") dans src/views/common/layout.ts et le helper de rendu du champ masqué anti-CSRF dans src/views/common/csrf.ts
- [X] T014 Implémenter le middleware de session persistante dans src/middlewares/session.ts (extraction du cookie session_id, chargement/création de la session dans SQLite, renouvellement de la validité glissante de 14 jours, et sérialisation du cookie avec HttpOnly, SameSite=Lax, et Secure activé en production)
- [X] T015 Implémenter le middleware de protection anti-CSRF dans src/middlewares/csrf.ts (génération de jeton de session de 48 caractères hexadécimaux, vérification en temps constant du champ _csrf sur requêtes mutantes POST, et renvoi du statut HTTP 403 en cas d'absence ou d'invalidité)
- [X] T016 Enregistrer le parseur de formulaires urlencoded({ extended: false }), le middleware de session et le middleware anti-CSRF dans src/app.ts

**Checkpoint**: Socle fondamental validé — l'implémentation des user stories peut débuter.

---

## Phase 3: User Story 1 - Inscription d'un nouvel utilisateur (Priority: P1) 🎯 MVP

**Goal**: Permettre à un nouvel apprenant de créer son compte personnel sur `/inscription` avec validation d'e-mail et mot de passe (>= 10 caractères), création du compte avec mot de passe haché par scrypt, initialisation d'une session persistante et redirection vers `/` affichant « Connecté en tant que <adresse e-mail> ».

**Independent Test**: Accéder à `GET /inscription`, soumettre le formulaire `POST /inscription` avec un e-mail valide et un mot de passe d'au moins 10 caractères et le jeton `_csrf`, puis vérifier le code HTTP 303 vers `/`, l'émission du cookie `session_id`, la présence du texte « Connecté en tant que <adresse e-mail> » sur la page d'accueil, ainsi que les réponses HTTP 422 avec messages d'erreurs en français positionnés près des champs en cas de données invalides (e-mail erroné, mot de passe < 10 caractères, doublon d'e-mail insensible à la casse).

### Tests for User Story 1 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [X] T017 [P] [US1] Écrire les tests d'intégration HTTP pour le parcours d'inscription dans tests/auth.test.ts (vérifiant GET /inscription avec champ masqué _csrf, soumission POST /inscription valide avec redirection 303 vers /, émission du cookie session_id HttpOnly; SameSite=Lax, rejet HTTP 422 avec message « L'adresse e-mail n'est pas valide. » si syntaxe invalide, rejet HTTP 422 avec message « Le mot de passe doit comporter au moins 10 caractères. » si < 10 caractères, rejet HTTP 422 avec message « Cette adresse e-mail est déjà utilisée. » si doublon insensible à la casse, accessibilité des erreurs via role="alert" et aria-describedby, et non-restitution du mot de passe en clair dans le formulaire réaffiché)

### Implementation for User Story 1

- [X] T018 [P] [US1] Créer la vue SSR du formulaire d'inscription dans src/views/register.ts avec champs <label for="email">, <input type="email" id="email" name="email">, <label for="password">, <input type="password" id="password" name="password">, champ caché _csrf, restitution sécurisée de l'e-mail saisi avec mot de passe toujours vidé conformément à FR-004, et messages d'erreur reliés via aria-describedby et role="alert"
- [X] T019 [US1] Implémenter la logique métier d'inscription dans src/services/auth.ts avec les contraintes : « Normalisation de l'email : minuscules (.toLowerCase()) et sans espaces (.trim()). Validation syntaxique (/^[^\s@]+@[^\s@]+\.[^\s@]+$/). Longueur mot de passe : au moins 10 caractères (password.length >= 10). Unicité insensible à la casse : vérification de l'absence préalable dans users. Hachage via crypto.scrypt. Insertion du compte dans users. Création de la session authentifiée liée à l'utilisateur dans sessions. »
- [X] T020 [US1] Mettre à jour la vue de la page d'accueil dans src/views/home.ts pour accepter le modèle HomeViewModel et afficher « Connecté en tant que <adresse e-mail> » si une session authentifiée est active, ou les liens « S'inscrire » et « Se connecter » si anonyme
- [X] T021 [US1] Enregistrer les routes GET /inscription et POST /inscription, et mettre à jour la route GET / dans src/app.ts pour traiter la création de compte, l'émission du cookie session_id et l'affichage contextuel de la page d'accueil

**Checkpoint**: User Story 1 (MVP) complètement fonctionnelle et testable de façon autonome.

---

## Phase 4: User Story 2 - Connexion d'un utilisateur existant (Priority: P2)

**Goal**: Permettre à un apprenant ayant déjà un compte de s'authentifier sur `/connexion` avec son e-mail et son mot de passe, recevoir un message d'erreur neutre « Identifiants incorrects » (HTTP 422) en cas d'échec sans fuite d'informations, et être redirigé vers sa page d'origine (`returnTo`) ou l'accueil.

**Independent Test**: Accéder à `GET /connexion`, soumettre `POST /connexion` avec des identifiants valides (insensible à la casse de l'e-mail) et vérifier la redirection 303 vers `/` (ou `returnTo` si spécifié) avec cookie `session_id`. Soumettre des identifiants invalides (e-mail inexistant ou mot de passe incorrect) et vérifier le statut HTTP 422 avec l'unique message « Identifiants incorrects » et la réinjection sécurisée de l'e-mail sans mot de passe.

### Tests for User Story 2 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [X] T022 [P] [US2] Écrire les tests d'intégration HTTP pour la connexion dans tests/auth.test.ts (vérifiant GET /connexion avec champ _csrf et champ caché returnTo, soumission POST /connexion valide avec cookie session_id et redirection 303 vers / ou returnTo si chemin local strict, neutralisation des redirections ouvertes non locales ex //evil.com réinitialisées à /, et réponse HTTP 422 avec message neutre uniforme « Identifiants incorrects » quel que soit le motif de l'échec)

### Implementation for User Story 2

- [X] T023 [P] [US2] Créer la vue SSR du formulaire de connexion dans src/views/login.ts avec champs <label for="email">, <label for="password">, champs masqués _csrf et returnTo, bouton de soumission et conteneur d'erreur globale neutre « Identifiants incorrects » avec role="alert"
- [X] T024 [US2] Implémenter la logique métier de connexion dans src/services/auth.ts avec les contraintes : « Recherche de l'utilisateur par e-mail en minuscules. Vérification du mot de passe via crypto.timingSafeEqual sur la clé dérivée scrypt. Si utilisateur non trouvé ou mot de passe non concordant : rejet unifié avec erreur 'Identifiants incorrects' sans indiquer si l'adresse existe (FR-009). Si succès : création de la session persistante liée au user_id. »
- [X] T025 [US2] Enregistrer les routes GET /connexion et POST /connexion dans src/app.ts avec validation de returnTo selon la règle : « Doit être un chemin absolu local (commence par '/', ne commence pas par '//', sans caractères ':' ou protocoles externes). Si invalide, il est réinitialisé à '/' », émission du cookie session_id et redirection vers la destination validée

**Checkpoint**: User Stories 1 et 2 fonctionnelles et testables indépendamment.

---

## Phase 5: User Story 3 - Déconnexion et révocation de session (Priority: P3)

**Goal**: Permettre à un utilisateur connecté de clore sa session via `POST /deconnexion`, entraînant la suppression immédiate de l'enregistrement dans la table `sessions` de SQLite, l'invalidation du cookie côté client (`Max-Age=0`), la redirection vers `/` en état anonyme et la protection contre le retour en arrière du navigateur.

**Independent Test**: Émettre une requête `POST /deconnexion` avec un jeton `_csrf` valide depuis un état connecté, vérifier le statut HTTP 303 vers `/`, la suppression de la ligne dans la table `sessions` de SQLite, l'en-tête `Set-Cookie` d'invalidation (`session_id=; Max-Age=0; Path=/; HttpOnly`), et constater que la consultation ultérieure de `/` ou des pages protégées traite l'utilisateur comme déconnecté.

### Tests for User Story 3 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [X] T026 [P] [US3] Écrire les tests d'intégration HTTP pour la déconnexion dans tests/auth.test.ts (vérifiant la soumission POST /deconnexion avec jeton _csrf valide, la suppression de la session correspondante dans la base SQLite, l'invalidation du cookie avec Set-Cookie contenant Max-Age=0, la redirection 303 vers /, et l'affichage de l'accueil en état non connecté)

### Implementation for User Story 3

- [X] T027 [US3] Implémenter la méthode de révocation de session dans src/services/auth.ts (suppression de l'entrée correspondant à l'identifiant de session dans la table sessions de SQLite)
- [X] T028 [US3] Mettre à jour src/views/home.ts pour intégrer le formulaire de déconnexion accessible (<form method="POST" action="/deconnexion"><input type="hidden" name="_csrf" value="..."><button type="submit">Se déconnecter</button></form>) lorsque l'utilisateur est authentifié
- [X] T029 [US3] Enregistrer la route POST /deconnexion dans src/app.ts appelant la révocation de session, effaçant le cookie session_id avec res.clearCookie (Max-Age=0, HttpOnly, SameSite=Lax) et redirigeant vers /

**Checkpoint**: User Stories 1, 2 et 3 fonctionnelles et validées en isolation.

---

## Phase 6: User Story 4 - Accès à la page réservée `/compte` (Priority: P4)

**Goal**: Restreindre l'accès à la route `/compte` aux seuls utilisateurs disposant d'une session active, afficher l'adresse e-mail et la date de création avec en-têtes stricts de contrôle de cache (`Cache-Control: no-cache, no-store, must-revalidate`), et rediriger tout visiteur non connecté vers `/connexion?returnTo=/compte`.

**Independent Test**: Interroger `GET /compte` sans cookie de session et constater la redirection 303 vers `/connexion?returnTo=/compte`. Interroger `GET /compte` avec une session active valide et constater le statut HTTP 200, la présence des en-têtes anti-cache, l'affichage de l'adresse e-mail du compte, et la présence du bouton de déconnexion.

### Tests for User Story 4 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [X] T030 [P] [US4] Écrire les tests d'intégration HTTP pour la route /compte dans tests/account.test.ts (vérifiant la redirection 303 vers /connexion?returnTo=/compte pour un visiteur non authentifié, le statut 200 avec affichage de l'e-mail pour un utilisateur connecté, la présence des en-têtes de cache Cache-Control: no-cache, no-store, must-revalidate, Pragma: no-cache, Expires: 0, et le bon fonctionnement au retour arrière après déconnexion)

### Implementation for User Story 4

- [X] T031 [P] [US4] Créer le middleware de garde d'authentification dans src/middlewares/auth-guard.ts avec la règle : « Si aucune session authentifiée active n'est associée à la requête, interrompre le traitement et renvoyer une redirection 303 vers /connexion?returnTo=${encodeURIComponent(req.originalUrl)} »
- [X] T032 [P] [US4] Créer la vue SSR de l'espace réservé dans src/views/account.ts avec le modèle AccountViewModel affichant l'adresse e-mail du compte, la date de création, un lien vers l'accueil et le formulaire de déconnexion sécurisé
- [X] T033 [US4] Enregistrer la route GET /compte dans src/app.ts protégée par le middleware authGuard, configurant les en-têtes de contrôle du cache no-cache, no-store, must-revalidate et effectuant le rendu via src/views/account.ts

**Checkpoint**: User Stories 1, 2, 3 et 4 fonctionnelles et testées.

---

## Phase 7: User Story 5 - Protection et intégrité des sessions et des formulaires (Priority: P5)

**Goal**: Garantir la sécurité défensive de l'application : rejet HTTP 403 systématique sur toute tentative de soumission POST sans jeton CSRF valide ou avec jeton falsifié/expiré, validation des attributs du cookie de session (`HttpOnly`, `SameSite=Lax`, `Secure` en production), hachage non réversible des mots de passe sans stockage en clair, et arrêt bloquant du serveur en production sans `SESSION_SECRET`.

**Independent Test**: Soumettre des requêtes POST sans jeton `_csrf` ou avec jeton corrompu vers `/inscription`, `/connexion` et `/deconnexion` et vérifier le rejet 403. Inspecter la table `users` pour attester qu'aucun mot de passe n'est stocké en clair. Simuler un redémarrage serveur et vérifier la persistance des sessions et des comptes. Lancer le serveur en production sans `SESSION_SECRET` et vérifier l'arrêt avec code 1.

### Tests for User Story 5 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [X] T034 [P] [US5] Écrire les tests d'intégration anti-CSRF dans tests/csrf.test.ts (vérifiant le rejet systématique HTTP 403 avec document HTML explicite en français pour toute soumission POST vers /inscription, /connexion et /deconnexion sans champ _csrf, avec jeton falsifié ou avec session expirée, et l'absence d'effet de bord sur les données)
- [X] T035 [P] [US5] Écrire les tests d'intégrité et de persistance des sessions dans tests/auth.test.ts (vérifiant la présence des attributs HttpOnly et SameSite=Lax sur le cookie session_id, l'activation du drapeau Secure lorsque NODE_ENV=production, la persistance des comptes et sessions après réouverture de la base SQLite simulant un redémarrage serveur, et l'absence totale de mots de passe en clair dans la table users)
- [X] T036 [P] [US5] Écrire les tests de démarrage sécurisé en production dans tests/server.test.ts (vérifiant l'arrêt bloquant avec process.exit(1) et émission d'un message explicite sur stderr lorsque NODE_ENV=production et que SESSION_SECRET est absent ou chaîne vide)

### Implementation for User Story 5

- [X] T037 [US5] Créer le gestionnaire de rendu de page d'erreur 403 Forbidden accessible en français dans src/views/not-found.ts (ou vue d'erreur dédiée) informant l'utilisateur que sa session a expiré ou que la requête n'est pas autorisée et l'invitant à réactualiser le formulaire
- [X] T038 [US5] Finaliser la sécurisation du middleware de session dans src/middlewares/session.ts et de l'application dans src/app.ts avec purge automatique des sessions expirées (expires_at <= datetime('now')) et vérification stricte du drapeau Secure en production

**Checkpoint**: L'ensemble des 5 user stories est complètement implémenté, sécurisé et validé.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Validation finale transversale, conformité stricte du typage et exécution des scénarios bout-en-bout

- [X] T039 Exécuter la vérification stricte du typage sur l'ensemble des fichiers TypeScript avec npm run typecheck dans tsconfig.json
- [X] T040 Exécuter l'intégralité de la suite de tests automatisés avec npm test et vérifier 100% de réussite dans tests/
- [X] T041 Valider la compilation de production avec npm run build et vérifier la conformité du dossier dist/ sans aucun fichier de test via tsconfig.build.json
- [X] T042 Exécuter et valider l'ensemble des scénarios de validation opérationnelle décrits dans specs/002-user-accounts/quickstart.md

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)** : Aucune dépendance — peut démarrer immédiatement.
- **Foundational (Phase 2)** : Dépend de la Phase 1 (Setup). **BLOQUE** toutes les user stories.
- **User Stories (Phases 3 à 7)** : Dépendent toutes de l'achèvement complet de la Phase 2 (Foundational).
  - US1 (P1) peut démarrer dès la fin de Phase 2 (priorité MVP).
  - US2 (P2) peut démarrer dès la fin de Phase 2 (s'appuie sur la table `users` et le service d'authentification).
  - US3 (P3) peut démarrer dès que US1 ou US2 est implémentée (dépend de la session authentifiée pour tester la déconnexion).
  - US4 (P4) dépend de la session authentifiée (US1/US2) et de la page de connexion (US2 pour la redirection `returnTo`).
  - US5 (P5) s'exécute après ou en parallèle des formulaires pour consolider les tests d'étanchéité CSRF, les attributs de production et la persistance.
- **Polish (Phase 8)** : Dépend de l'achèvement de toutes les user stories.

### User Story Dependencies

- **User Story 1 (P1)** : Démarre immédiatement après Phase 2. Aucune dépendance envers les autres stories.
- **User Story 2 (P2)** : Démarre après Phase 2. Utilise les comptes créés par US1 pour les tests de connexion mais reste indépendante au niveau des routes.
- **User Story 3 (P3)** : Démarre après US1/US2. Ajoute le bouton de déconnexion sur la vue d'accueil et révoque les sessions actives.
- **User Story 4 (P4)** : Démarre après US2. S'appuie sur la mire `/connexion` pour la redirection `returnTo`.
- **User Story 5 (P5)** : Couvre les cas limites de sécurité et valide le durcissement transversal de l'ensemble des formulaires.

### Within Each User Story (Strict TDD Order)

1. **Tests rédigés en premier** : Chaque suite de tests est rédigée et exécutée pour vérifier son échec avant toute implémentation.
2. **Modèles de données & vues SSR** avant les contrôleurs/routes.
3. **Services métier** avant l'enregistrement dans l'application Express.
4. **Validation autonome** de la user story avant passage à la suivante.

### Parallel Opportunities

- **Phase 1** : T002 (`.env.example`) et T003 (`README.md`) peuvent s'exécuter en parallèle une fois T001 (`package.json`) terminé.
- **Phase 2 (Foundational)** :
  - Les tests T004 (`tests/config.test.ts`), T005 (`tests/db.test.ts`) et T006 (`tests/password.test.ts`) peuvent être rédigés en parallèle.
  - Les modèles T011 (`src/models/user.ts`), T012 (`src/models/session.ts`) et les gabarits T013 (`src/views/common/layout.ts`, `src/views/common/csrf.ts`) peuvent être implémentés en parallèle.
- **Phase 3 (US1)** : Le test T017 (`tests/auth.test.ts`) et la vue T018 (`src/views/register.ts`) peuvent être créés en parallèle.
- **Phase 4 (US2)** : Le test T022 (`tests/auth.test.ts`) et la vue T023 (`src/views/login.ts`) peuvent être créés en parallèle.
- **Phase 5 (US3)** : Le test T026 (`tests/auth.test.ts`) peut être développé en parallèle de la mise à jour de la vue T028 (`src/views/home.ts`).
- **Phase 6 (US4)** : Le test T030 (`tests/account.test.ts`), le middleware T031 (`src/middlewares/auth-guard.ts`) et la vue T032 (`src/views/account.ts`) peuvent être travaillés en parallèle.
- **Phase 7 (US5)** : Les tests de sécurité T034 (`tests/csrf.test.ts`), T035 (`tests/auth.test.ts`) et T036 (`tests/server.test.ts`) peuvent être exécutés et complétés en parallèle.

---

## Parallel Example: User Story 1

```bash
# Rédiger le test HTTP d'intégration pour l'inscription (TDD First) :
Task: "T017 [P] [US1] Écrire les tests d'intégration HTTP pour le parcours d'inscription dans tests/auth.test.ts"

# Créer simultanément la vue SSR du formulaire d'inscription :
Task: "T018 [P] [US1] Créer la vue SSR du formulaire d'inscription dans src/views/register.ts"

# Implémenter le service d'authentification et connecter les routes :
Task: "T019 [US1] Implémenter la logique métier d'inscription dans src/services/auth.ts"
Task: "T020 [US1] Mettre à jour la vue de la page d'accueil dans src/views/home.ts"
Task: "T021 [US1] Enregistrer les routes GET /inscription et POST /inscription dans src/app.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Exécuter Phase 1 : Setup (dépendances SQLite, `.env.example`, `README.md`).
2. Exécuter Phase 2 : Foundational (configuration, connexion SQLite, hachage scrypt, modèles, middlewares session et CSRF).
3. Exécuter Phase 3 : User Story 1 (test T017, vue T018, service T019, vue accueil T020, routes T021).
4. **VALIDER LE MVP** : Vérifier qu'un utilisateur peut créer un compte sur `/inscription` et arriver authentifié sur `/` avec `npm test`.

### Incremental Delivery

1. Setup + Foundational terminés → Socle de données et sécurité opérationnels.
2. Ajout US1 (Inscription) → Test autonome → MVP délivré.
3. Ajout US2 (Connexion & `returnTo`) → Test autonome → Accès des utilisateurs existants opérationnel.
4. Ajout US3 (Déconnexion & révocation) → Test autonome → Contrôle du cycle de vie des sessions.
5. Ajout US4 (Espace protégé `/compte` & anti-cache) → Test autonome → Modèle d'accès réservé établi.
6. Ajout US5 (Sécurité défensive, étanchéité CSRF, arrêt prod sans secret) → Tests de résistance validés.
7. Phase 8 (Polish) → Exécution de `typecheck`, `test`, `build` et vérification des scénarios `quickstart.md`.

### Parallel Team Strategy

Avec plusieurs développeurs :
1. Tous collaborent sur la Phase 1 (Setup) et la Phase 2 (Foundational).
2. Une fois la Phase 2 validée :
   - Développeur A : User Story 1 (Inscription)
   - Développeur B : User Story 2 (Connexion)
3. À l'achèvement de US1 et US2 :
   - Développeur A : User Story 3 (Déconnexion)
   - Développeur B : User Story 4 (Espace `/compte`)
   - Développeur C : User Story 5 (Consolidation CSRF et sécurité opérationnelle)
4. Intégration et validation collective de la Phase 8 (Polish).

---

## Notes

- Tous les tests HTTP s'exécutent en mémoire via Supertest sans écoute socket TCP physique.
- Le mode TDD est rigoureusement appliqué : chaque test doit échouer avant l'implémentation correspondante.
- Aucune donnée technique ni secret ne doit être divulgué ou commité.
- La base SQLite de test utilise `:memory:` ou un fichier temporaire isolé détruit après exécution, garantissant l'étanchéité avec l'environnement de développement.
