---
description: "Task list for 003-design-system-styling feature implementation"
---

# Tasks: Habillage et Système de Design des Pages Existantes

**Input**: Design documents from `/specs/003-design-system-styling/`  
**Prerequisites**: [plan.md](plan.md) (required), [spec.md](spec.md) (required for user stories), [research.md](research.md), [data-model.md](data-model.md), [contracts/http-styling.md](contracts/http-styling.md), [contracts/http-styling.yaml](contracts/http-styling.yaml), [quickstart.md](quickstart.md), [clarifications.md](clarifications.md)  
**Tests**: Inclus et obligatoires (mandatés par les Principes II et VII de la Constitution et exigés par l'utilisateur avec l'approche TDD : les tâches de tests sont systématiquement placées avant les tâches de code correspondantes et doivent échouer avant l'implémentation).  
**Organization**: Tâches découpées par user story (US1 à US5) afin de garantir une implémentation incrémentale et des tests indépendants pour chaque phase.

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]** : Tâche exécutable en parallèle (fichiers distincts, aucune dépendance non résolue)
- **[Story]** : Identifiant de la user story cible ([US1], [US2], [US3], [US4], [US5]) — uniquement pour les phases de user stories
- Les chemins de fichiers exacts sont systématiquement inclus dans les descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Mise en place de l'arborescence des répertoires d'actifs statiques et approvisionnement des polices locales WOFF2

- [X] T001 Créer l'arborescence des répertoires d'actifs statiques dans public/css/ et public/fonts/
- [X] T002 [P] Télécharger et positionner les polices locales WOFF2 sous licence libre dans public/fonts/ (manrope-latin-400-normal.woff2, manrope-latin-600-normal.woff2, manrope-latin-800-normal.woff2, jetbrains-mono-latin-300-normal.woff2)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Distribution des fichiers statiques locaux via Express, feuille de style applicative initiale et infrastructure du gabarit partagé bloquantes pour toutes les user stories

**⚠️ CRITICAL**: Aucune user story ne peut débuter tant que cette phase fondamentale n'est pas intégralement achevée et validée.

### Tests for Foundation (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [X] T003 [P] Écrire les tests d'intégration HTTP pour la distribution des actifs statiques dans tests/styling.test.ts (vérifiant que GET /tokens.css répond en statut HTTP 200 avec Content-Type 'text/css; charset=utf-8' et Cache-Control 'public, max-age=3600', que GET /css/app.css répond en statut HTTP 200 avec Content-Type 'text/css; charset=utf-8' et Cache-Control 'public, max-age=3600', et que les polices locales GET /fonts/manrope-latin-400-normal.woff2 et /fonts/jetbrains-mono-latin-300-normal.woff2 répondent en statut HTTP 200 avec Content-Type 'font/woff2' et Cache-Control 'public, max-age=31536000, immutable')
- [X] T004 [P] Écrire les tests unitaires pour le gabarit partagé dans tests/styling.test.ts (vérifiant que renderLayout dans src/views/common/layout.ts accepte LayoutOptions, assainit le titre avec escapeHtml(), suffixe par ' - 20H-FLE' si absent, inclut l'attribut lang='fr', et insère dans le <head> les balises <link rel="stylesheet" href="/tokens.css"> suivie de <link rel="stylesheet" href="/css/app.css"> sans aucune balise script)

### Implementation for Foundation

- [X] T005 [P] Créer la feuille de style applicative initiale dans public/css/app.css avec les déclarations @font-face pointant vers les chemins relatifs locaux /fonts/... et la règle de réinitialisation universelle « *, *::before, *::after { box-sizing: border-box; } » en garantissant 0 valeur hexadécimale
- [X] T006 Configurer la distribution des actifs statiques locaux dans src/app.ts avec le middleware « app.use(express.static(path.join(process.cwd(), "public"))); » et le point de montage des jetons « app.use("/tokens.css", express.static(path.join(process.cwd(), "design", "tokens.css"))); »
- [X] T007 [P] Étendre le modèle LayoutOptions et refactoriser le squelette HTML de renderLayout dans src/views/common/layout.ts avec les contraintes du data-model : « title : string, non vide, assaini via escapeHtml(). Si title ne se termine pas par "20H-FLE", le gabarit ajoute " - 20H-FLE". content : string, fragment HTML représentant le corps principal de la vue sans script client. lang : "fr" par défaut. Ordre d'inclusion des styles : <link rel="stylesheet" href="/tokens.css"> suivi de <link rel="stylesheet" href="/css/app.css">. »

**Checkpoint**: Fondations prêtes — la distribution statique et le gabarit de base sont opérationnels.

---

## Phase 3: User Story 1 - Gabarit commun et navigation unifiée (Priority: P1) 🎯 MVP

**Goal**: Unifier toutes les pages du site sous une même mise en page épurée sur fond crème, avec un en-tête sobre portant le mot-symbole textuel « 20H-FLE » et une navigation minimale adaptée au statut de session (visiteur: Accueil, S'inscrire, Se connecter ; connecté: Accueil, Compte, formulaire POST /deconnexion avec jeton anti-CSRF masqué et bouton secondaire), s'appliquant également aux pages d'erreurs 404 et 403.

**Independent Test**: Accéder à `GET /` en visiteur anonyme et vérifier la présence de l'en-tête avec mot-symbole « 20H-FLE », les liens « Accueil », « S'inscrire » et « Se connecter », et le fond crème. Se connecter et accéder à `GET /` ou `GET /compte` pour vérifier la bascule d'en-tête avec les liens « Accueil », « Compte » et le formulaire `POST /deconnexion` doté du jeton `_csrf` et du bouton secondaire. Vérifier également la présence de ce gabarit sur `GET /404` et lors d'une erreur 403.

### Tests for User Story 1 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [X] T008 [P] [US1] Écrire les tests d'intégration HTTP pour le gabarit commun et la navigation d'en-tête dans tests/styling.test.ts (vérifiant la présence du mot-symbole textuel '<a href="/" class="site-brand">20H-FLE</a>', des liens visiteur 'Accueil', 'S\'inscrire', 'Se connecter' en mode non authentifié, des liens 'Accueil', 'Compte' et du formulaire sécurisé POST /deconnexion avec champ masqué name="_csrf" et bouton secondaire en mode connecté, et le rendu conforme du gabarit sur les pages d'erreur 404 et 403)

### Implementation for User Story 1

- [X] T009 [P] [US1] Implémenter l'en-tête de navigation contextuel et le pied de page sobre dans src/views/common/layout.ts avec les contraintes du data-model et des contrats : « currentUser : LayoutUserContext | null optionnel. csrfToken : string optionnel (requis si connecté). Si anonyme : mot-symbole et liens [ { label: "Accueil", href: "/" }, { label: "S'inscrire", href: "/inscription" }, { label: "Se connecter", href: "/connexion" } ]. Si connecté : mot-symbole, liens [ { label: "Accueil", href: "/" }, { label: "Compte", href: "/compte" } ] et formulaire <form method="POST" action="/deconnexion" class="nav-logout-form"><input type="hidden" name="_csrf" value="..."> avec bouton secondaire <button type="submit" class="btn btn-secondary nav-logout-btn">Se déconnecter</button>. Pied de page : <footer class="site-footer"><hr class="separator"><p class="footer-note">20H-FLE &mdash; Pratique autonome du français.</p></footer> »
- [X] T010 [P] [US1] Définir les règles de style de l'en-tête, du pied de page et de la mise en page globale dans public/css/app.css (.site-header, .header-inner, .site-brand, .site-nav, .nav-list, .nav-link, .nav-logout-form, .site-main, .site-footer, .separator, .footer-note) consommant exclusivement les variables var(--fond), var(--texte), var(--espace-*) et var(--trait) sans aucune valeur hexadécimale
- [X] T011 [P] [US1] Refactoriser la vue d'erreur 404 dans src/views/not-found.ts pour déléguer son rendu à renderLayout avec le titre "Page non trouvée", le mot-symbole et un bouton secondaire de retour vers l'accueil
- [X] T012 [P] [US1] Refactoriser la vue d'erreur 403 dans src/views/forbidden.ts pour déléguer son rendu à renderLayout avec le titre "Requête non autorisée (403)", le mot-symbole et un bouton secondaire de retour vers l'accueil
- [X] T013 [US1] Mettre à jour les routes et gestionnaires d'erreurs dans src/app.ts pour transmettre currentUser et csrfToken au gabarit de mise en page sur l'ensemble des routes et pages d'erreur

**Checkpoint**: User Story 1 (MVP) complètement fonctionnelle et testable de façon autonome.

---

## Phase 4: User Story 2 - Formulaires accessibles et soignés (Inscription et Connexion) (Priority: P2)

**Goal**: Offrir des formulaires d'inscription (`/inscription`) et de connexion (`/connexion`) lisibles, aux libellés visibles explicitement associés (`for`), avec des messages d'erreur sémantiques et contrastés (`role="alert"`, `aria-describedby`, texte charbon à 11,5:1 rehaussé d'un filet orange), un focus clavier net de 2 px charbon, et un bouton principal orange avec texte charbon.

**Independent Test**: Naviguer sur `GET /inscription` et `GET /connexion`, vérifier la présence des libellés visibles liés à chaque champ, soumettre des données invalides pour vérifier l'apparition des erreurs avec `role="alert"`, `aria-describedby` et `aria-invalid="true"`, vérifier au clavier le contour de focus net de 2 px charbon, et vérifier que le bouton de soumission porte les classes `.btn .btn-primary`.

### Tests for User Story 2 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [X] T014 [P] [US2] Écrire les tests d'intégration HTTP pour l'accessibilité des formulaires dans tests/styling.test.ts (vérifiant sur /inscription et /connexion la présence des balises <label for="..."> visibles pour chaque champ input, la présence de l'attribut novalidate sur les formulaires, la liaison des erreurs via aria-describedby="{id}-error" et aria-invalid="true" en cas de rejet HTTP 422, la présence du conteneur d'erreur avec role="alert" et classe field-error ou form-error, et la présence du bouton de soumission principal avec classes btn btn-primary)

### Implementation for User Story 2

- [X] T015 [P] [US2] Implémenter les styles CSS des champs de formulaire, indicateurs de focus et blocs d'erreur dans public/css/app.css avec les contraintes du data-model : « Libellés visibles : display: block, font-weight: 600, margin-bottom: var(--espace-1). Champs de saisie : border: 1.5px solid var(--charbon), border-radius: var(--rayon-bouton), padding: var(--espace-1), font-family: var(--police-interface). Indicateur de focus clavier : :focus-visible { outline: 2px solid var(--charbon); outline-offset: 2px; }. Blocs d'erreur : text color: var(--texte) (var(--charbon)), font-weight: 600, border-left: 3px solid var(--orange), padding-left: var(--espace-1), margin-top: var(--espace-1). Champs en erreur : aria-invalid='true' avec border-color: var(--orange). Bouton principal : background-color: var(--orange), color: var(--texte-sur-accent) (var(--charbon)), border: 1.5px solid var(--orange), border-radius: var(--rayon-bouton). Survol : background-color: var(--charbon), color: var(--creme). »
- [X] T016 [P] [US2] Refactoriser la vue d'inscription dans src/views/register.ts pour déléguer son rendu à renderLayout, intégrer les libellés visibles <label for="email"> et <label for="password">, le bouton <button type="submit" class="btn btn-primary">Créer mon compte</button>, le lien secondaire vers /connexion, et lier sémantiquement les messages d'erreur avec aria-describedby, aria-invalid="true" et role="alert"
- [X] T017 [P] [US2] Refactoriser la vue de connexion dans src/views/login.ts pour déléguer son rendu à renderLayout, intégrer les libellés visibles <label for="email"> et <label for="password">, le champ masqué returnTo, le bouton <button type="submit" class="btn btn-primary">Se connecter</button>, le lien secondaire vers /inscription, et le bloc d'alerte globale role="alert" avec classe form-error pour le message « Identifiants incorrects »

**Checkpoint**: Les formulaires d'authentification et d'inscription sont stylés, accessibles et conformes aux critères de contraste.

---

## Phase 5: User Story 3 - Restylage fidèle des pages Accueil et Compte (Priority: P3)

**Goal**: Incarner la direction artistique « Less interface. More focus » sur la page d'accueil (`/`) et la page de compte (`/compte`) : typographie forte, grands espaces, bouton principal orange pour l'action majeure, boutons secondaires en contour 1,5 px charbon pour les actions secondaires, absence totale de cartes fermées ou d'ombres portées, et suppression des formulaires de déconnexion redondants dans le corps principal.

**Independent Test**: Consulter `GET /` en mode visiteur (vérifier le titre h1 Manrope, l'accroche aérée, le bouton CTA principal orange « Commencer les 20 heures » et le bouton secondaire « J'ai déjà un compte »). Consulter `GET /` et `GET /compte` en mode authentifié (vérifier le message sobre, le bouton principal « Mon espace apprenant », la liste de définitions sobre `<dl>` pour le compte, le bouton secondaire « Retour à l'accueil », et l'absence totale de formulaire de déconnexion dans le `<main>`).

### Tests for User Story 3 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [X] T018 [P] [US3] Écrire les tests d'intégration HTTP pour la page d'accueil et la page de compte dans tests/styling.test.ts (vérifiant sur GET / pour un visiteur la présence du titre h1, du CTA principal avec classe btn btn-primary et du lien secondaire avec classe btn btn-secondary, sur GET / pour un utilisateur connecté la présence de l'accueil personnalisé sans formulaire de déconnexion dans main, et sur GET /compte la présence de la liste de définitions dl, du bouton secondaire Retour à l'accueil, et l'absence absolue de formulaire de déconnexion dans le conteneur main)

### Implementation for User Story 3

- [X] T019 [P] [US3] Implémenter les styles CSS des variantes de boutons secondaires, de la page d'accueil et de la page de compte dans public/css/app.css avec les contraintes du data-model : « Bouton secondaire : .btn .btn-secondary avec background-color: transparent, color: var(--charbon), border: 1.5px solid var(--charbon), border-radius: var(--rayon-bouton). Survol : background-color: var(--sable), color: var(--charbon). Titres : font-family: var(--police-interface), font-weight: 800, color: var(--texte). Liste de définitions : dl, dt, dd sans bordure de carte ni ombre portée, espacements via var(--espace-*), données temporelles ou chiffrées en font-family: var(--police-chiffres). Zéro propriété box-shadow ou border-radius sur des conteneurs de cartes. »
- [X] T020 [P] [US3] Refactoriser la vue de la page d'accueil dans src/views/home.ts pour déléguer son rendu à renderLayout, utiliser les classes de bouton .btn .btn-primary et .btn .btn-secondary, et supprimer le formulaire de déconnexion redondant du corps de la page
- [X] T021 [P] [US3] Refactoriser la vue de compte dans src/views/account.ts pour déléguer son rendu à renderLayout, présenter les informations utilisateur dans une structure de description épurée <dl> sans boîte fermée ni ombre, ajouter le bouton secondaire de retour à l'accueil, et supprimer le formulaire de déconnexion redondant du corps de la page
- [X] T022 [US3] Mettre à jour les contrôleurs de GET / et GET /compte dans src/app.ts pour fournir les données nécessaires au rendu unifié et valider la suppression des duplications d'actions de déconnexion

**Checkpoint**: Les pages d'accueil et de compte sont épurées, conformes à la charte et débarrassées des doublons d'actions.

---

## Phase 6: User Story 4 - Accessibilité visuelle, réactivité mobile et respect du mouvement (Priority: P4)

**Goal**: Garantir une accessibilité universelle conforme WCAG AA (contraste textuel >= 4,5:1), une adaptabilité sans rupture ni défilement horizontal jusqu'à 360 px de largeur d'écran, et la neutralisation stricte des transitions temporelles (0 ms) sous `prefers-reduced-motion: reduce`.

**Independent Test**: Vérifier via tests et inspection CSS que les transitions sont restreintes aux boutons, que la règle `@media (prefers-reduced-motion: reduce)` annule les transitions (--duree-transition: 0ms), que la balise viewport est présente sur toutes les pages, que `max-width: 100%` et `overflow-wrap: break-word` préviennent le débordement horizontal à 360 px, et qu'aucune règle de style n'utilise l'orange comme couleur de texte.

### Tests for User Story 4 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [X] T023 [P] [US4] Écrire les tests d'intégrité CSS et d'accessibilité dans tests/styling.test.ts (vérifiant que public/css/app.css n'applique de transitions qu'aux boutons .btn, que les transitions exploitent var(--duree-transition), qu'aucune règle CSS n'attribue var(--orange) à la propriété color pour respecter FR-010 et le ratio 4,5:1, et que la balise meta viewport 'width=device-width, initial-scale=1.0' est présente sur l'ensemble des réponses HTML)

### Implementation for User Story 4

- [X] T024 [P] [US4] Ajuster les règles de fluidité responsive et de gestion du texte dans public/css/app.css avec les contraintes : « Conteneur principal .site-header, .site-main, .site-footer avec max-width: 720px, margin: 0 auto, padding: var(--espace-2) (et var(--espace-4) dès 640px). Éléments de formulaire et boutons avec max-width: 100%. Textes, libellés et erreurs avec overflow-wrap: break-word pour éviter tout défilement horizontal (overflow-x) jusqu'à 360 px. Règle absolue (FR-010) : --orange banni en couleur de texte (color), texte sur aplat orange obligatoirement en var(--charbon). Transitions strictement réservées aux propriétés background-color, color et border-color de .btn avec durée var(--duree-transition). »

**Checkpoint**: Les pages sont 100% fluides sur 360 px, les contrastes WCAG AA sont garantis et la réduction de mouvement est honorée.

---

## Phase 7: User Story 5 - Auto-hébergement strict des polices et conformité aux jetons de design (Priority: P5)

**Goal**: Assurer l'indépendance technologique, l'absence absolue de requêtes vers des domaines externes (zéro CDN, zéro Google Fonts) et la stricte conformité aux jetons de design en garantissant 0 valeur hexadécimale sauvage dans le code source de l'application hors de `design/tokens.css`.

**Independent Test**: Exécuter le test automatisé d'analyse statique vérifiant qu'aucune couleur hexadécimale n'apparaît dans `src/` et `public/` en dehors de `design/tokens.css` (et hors `design/mascot/`), et que les requêtes Supertest sur toutes les routes ne contiennent aucun domaine externe (`http://`, `https://`, `//`).

### Tests for User Story 5 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [X] T025 [P] [US5] Écrire les tests d'intégrité de la charte graphique et d'absence de domaines externes dans tests/styling.test.ts (vérifiant par analyse statique de fichiers qu'aucune valeur hexadécimale #[0-9a-fA-F]{3,8} n'apparaît dans src/ et public/ en dehors de design/tokens.css, et vérifiant par inspection HTTP Supertest sur /, /inscription, /connexion, /compte, /health, 404, 403, /tokens.css et /css/app.css qu'aucun domaine externe http://, https:// ou // n'est référencé dans les balises link, script, img, @import ou url())

### Implementation for User Story 5

- [X] T026 [P] [US5] Vérifier et assainir l'ensemble des fichiers CSS et TypeScript dans public/css/app.css et src/views/ pour garantir qu'aucune valeur hexadécimale n'y subsiste et que 100% des couleurs, polices et espacements référencent exclusivement les variables var(--...) de design/tokens.css
- [X] T027 [P] [US5] Valider la configuration des polices locales WOFF2 et des déclarations @font-face dans public/css/app.css pour garantir que toutes les sources pointent exclusivement vers /fonts/... et fonctionnent de façon autonome sans connexion Internet

**Checkpoint**: Auto-hébergement local complet et intégrité absolue de la charte validés sans domaines externes ni valeurs hexadécimales sauvages.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Contrôle de conformité TypeScript strict, passage de 100% des tests de non-régression et validation du guide de démarrage rapide

- [X] T028 [P] Exécuter le contrôle de typage strict npm run typecheck pour valider l'absence d'erreurs de compilation TypeScript sur l'ensemble du projet
- [X] T029 Exécuter la suite complète de tests automatisés npm test pour valider 100% de succès sur tous les fichiers de tests (tests préexistants et tests/styling.test.ts) sans régression (SC-008, FR-019)
- [X] T030 Valider les scénarios opérationnels du guide de démarrage rapide dans specs/003-design-system-styling/quickstart.md

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)** : Aucune dépendance — démarre immédiatement (création des dossiers `public/` et polices locales).
- **Foundational (Phase 2)** : Dépend de la Phase 1 — BLOQUE l'ensemble des user stories (configuration statique Express, feuille `app.css` de base et signature `renderLayout`).
- **User Stories (Phases 3 à 7)** : Dépendent toutes de la complétion intégrale de la Phase 2.
  - US1 (Gabarit commun & navigation) : Socle visuel prioritaire (MVP).
  - US2 (Formulaires accessibles) : Dépend de US1 (s'intègre dans le gabarit).
  - US3 (Restylage Accueil & Compte) : Dépend de US1 et US2 (utilise les boutons et la navigation unifiée).
  - US4 (Accessibilité, responsive 360 px, reduced-motion) : S'applique transversalement aux composants créés dans US1-US3.
  - US5 (Auto-hébergement & zéro hexadécimal) : Valide l'intégrité globale des livrables de l'ensemble des stories.
- **Polish (Phase 8)** : Dépend de l'achèvement de toutes les user stories.

### User Story Dependencies

- **User Story 1 (P1)** : Démarre immédiatement après Phase 2. Aucune dépendance envers les autres stories.
- **User Story 2 (P2)** : Démarre après Phase 2 (bénéficie du gabarit commun US1).
- **User Story 3 (P3)** : Démarre après US1/US2. Utilise les styles de boutons et l'en-tête commun pour éliminer les doublons de déconnexion.
- **User Story 4 (P4)** : Démarre après Phase 2 et consolide l'accessibilité responsive et motrice des vues US1-US3.
- **User Story 5 (P5)** : Clôture l'audit d'intégrité automatisé sur 100% des fichiers générés.

### Within Each User Story (Strict TDD Order)

1. **Tests rédigés en premier** : Chaque suite de tests est rédigée et exécutée pour vérifier son échec avant toute implémentation.
2. **Feuille de styles applicative & composants CSS** avant les vues SSR.
3. **Vues SSR** déléguant systématiquement à `renderLayout`.
4. **Contrôleurs et routes Express** connectant les modèles de vue.
5. **Validation autonome** de la user story avant passage à la suivante.

### Parallel Opportunities

- **Phase 1** : T001 (`public/css/`, `public/fonts/`) et T002 (`public/fonts/*.woff2`) peuvent s'exécuter de façon autonome.
- **Phase 2 (Foundational)** :
  - Les tests T003 (actifs statiques) et T004 (gabarit partagé) dans `tests/styling.test.ts` peuvent être rédigés en parallèle.
  - La feuille `public/css/app.css` (T005) et le gabarit `src/views/common/layout.ts` (T007) peuvent être implémentés en parallèle une fois les tests écrits.
- **Phase 3 (US1)** :
  - La vue 404 (T011), la vue 403 (T012) et les styles d'en-tête (T010) peuvent être travaillés en parallèle.
- **Phase 4 (US2)** :
  - La vue d'inscription (T016) et la vue de connexion (T017) peuvent être refactorisées en parallèle.
- **Phase 5 (US3)** :
  - La page d'accueil (T020) et la page de compte (T021) peuvent être refactorisées en parallèle.
- **Phase 7 (US5)** :
  - L'assainissement hexadécimal (T026) et la vérification des polices locales (T027) peuvent s'exécuter en parallèle.

---

## Parallel Example: User Story 1

```bash
# 1. Rédiger le test HTTP d'intégration de l'en-tête et du gabarit commun (TDD First) :
Task: "T008 [P] [US1] Écrire les tests d'intégration HTTP pour le gabarit commun et la navigation d'en-tête dans tests/styling.test.ts"

# 2. Implémenter simultanément la structure de l'en-tête et les règles CSS associées :
Task: "T009 [P] [US1] Implémenter l'en-tête de navigation contextuel et le pied de page sobre dans src/views/common/layout.ts"
Task: "T010 [P] [US1] Définir les règles de style de l'en-tête, du pied de page et de la mise en page globale dans public/css/app.css"

# 3. Refactoriser en parallèle les pages d'erreur 404 et 403 sous le gabarit commun :
Task: "T011 [P] [US1] Refactoriser la vue d'erreur 404 dans src/views/not-found.ts"
Task: "T012 [P] [US1] Refactoriser la vue d'erreur 403 dans src/views/forbidden.ts"
```

---

## Parallel Example: User Story 2

```bash
# 1. Rédiger les tests d'accessibilité des formulaires (TDD First) :
Task: "T014 [P] [US2] Écrire les tests d'intégration HTTP pour l'accessibilité des formulaires dans tests/styling.test.ts"

# 2. Refactoriser en parallèle les vues d'inscription et de connexion :
Task: "T016 [P] [US2] Refactoriser la vue d'inscription dans src/views/register.ts"
Task: "T017 [P] [US2] Refactoriser la vue de connexion dans src/views/login.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Exécuter Phase 1 : Setup (dossiers `public/` et polices WOFF2 locales).
2. Exécuter Phase 2 : Foundational (distribution statique Express, `app.css` initial, contrat `LayoutOptions`).
3. Exécuter Phase 3 : User Story 1 (test T008, layout T009, styles T010, vues 404/403 T011-T012, routes T013).
4. **VALIDER LE MVP** : Vérifier que toutes les pages héritent du gabarit crème avec mot-symbole et navigation contextuelle avec `npm test`.

### Incremental Delivery

1. Setup + Foundational terminés → Distribution statique et gabarit unifié opérationnels.
2. Ajout US1 (Gabarit commun & navigation) → Test autonome → MVP délivré.
3. Ajout US2 (Formulaires d'inscription et connexion accessibles) → Test autonome → Saisie ergonomique et contrastée.
4. Ajout US3 (Restylage épuré Accueil & Compte) → Test autonome → Direction artistique incarnée, doublons supprimés.
5. Ajout US4 (Accessibilité WCAG AA, 360 px, respect du mouvement) → Test autonome → Résilience mobile et confort visuel.
6. Ajout US5 (Intégrité zéro domaine externe et zéro hexadécimal sauvage) → Test autonome → Conformité absolue de la charte.
7. Phase 8 (Polish) → Exécution de `typecheck`, `test` global et validation du `quickstart.md`.

### Parallel Team Strategy

Avec plusieurs développeurs :
1. L'équipe réalise ensemble la Phase 1 (Setup) et la Phase 2 (Foundational).
2. Une fois la Phase 2 validée :
   - Développeur A : User Story 1 (Gabarit commun et navigation)
   - Développeur B : User Story 2 (Formulaires accessibles)
3. À l'achèvement de US1 et US2 :
   - Développeur A : User Story 3 (Restylage Accueil et Compte)
   - Développeur B : User Story 4 (Fluidité 360 px et réduction de mouvement)
   - Développeur C : User Story 5 (Tests d'intégrité de la charte et auto-hébergement)
4. Intégration et validation collective de la Phase 8 (Polish).

---

## Notes

- Conformément à la Constitution (Principe III), aucun code JavaScript client n'est injecté dans les gabarits ou vues HTML.
- Conformément au Principe VII, `design/tokens.css` est l'unique source de vérité chromatique et typographique : aucune valeur hexadécimale n'est tolérée dans `public/css/app.css` ni dans `src/`.
- La couleur orange (`--orange`) est strictement réservée aux aplats et bordures de boutons d'action principale et aux filets d'accentuation ; elle n'est jamais utilisée en couleur de texte.
- Le mode TDD est rigoureusement appliqué : chaque test doit être rédigé et échouer avant l'implémentation correspondante.
- Les polices Manrope et JetBrains Mono sont servies en local via `public/fonts/` sans aucun recours à Google Fonts ou un CDN tiers.
