# Rapport d'analyse de spécification : Habillage et système de design des pages existantes

**Feature**: `003-design-system-styling`  
**Dossier analysé**: `specs/003-design-system-styling/`  
**Date**: 2026-12-02  
**Statut**: Validé pour implémentation (0 anomalie critique, 1 point d'attention élevé sur la non-régression)  

---

## 1. Synthèse globale

L'analyse croisée et systématique des artefacts de la feature `003-design-system-styling` (`spec.md`, `plan.md`, `tasks.md`, `data-model.md`, `contracts/http-styling.md`, `contracts/http-styling.yaml`, `clarifications.md`, `research.md`, `quickstart.md` et `checklists/requirements.md`) au regard de la Constitution du projet (`.specify/memory/constitution.md`) démontre une **remarquable qualité de conception**, une **fidélité absolue à la direction artistique** et une **très grande maturité d'ingénierie**.

- **Conformité constitutionnelle** : 100% (les 7 principes fondamentaux, notamment le nouveau Principe VII dédié à la Direction Artistique et au Système de Design, sont scrupuleusement respectés : 0 CDN, polices auto-hébergées, zéro couleur hexadécimale en dur hors `tokens.css`, orange banni en couleur de texte, SSR-first sans JavaScript client).
- **Couverture des exigences fonctionnelles** : 100% (19/19 exigences fonctionnelles FR-001 à FR-019 et 8/8 critères de succès SC-001 à SC-008 sont intégralement couverts par des tâches précises).
- **Ordonnancement et organisation des tâches** : Approche TDD rigoureuse (tests unitaires et d'intégration HTTP écrits et constatés échouants avant chaque implémentation), découpage par user story garantissant un MVP dès US1, dépendances de phases cohérentes et identification exhaustive des opportunités de parallélisme (`[P]`).
- **Anomalies critiques** : 0 (aucun blocage architectural ni violation constitutionnelle).
- **Points d'attention identifiés** : 9 constats d'amélioration (1 élevé, 3 moyens, 5 faibles) portant principalement sur un risque de régression de test sur le libellé de salutation de l'accueil, la configuration fine des en-têtes de cache dans `express.static`, la source d'approvisionnement des polices WOFF2 en CI, l'évitement de balises `<main>` imbriquées lors de la refactorisation des vues, et des compléments mineurs dans le schéma OpenAPI.

---

## 2. Tableau d'analyse des constats (Findings)

| ID | Catégorie | Sévérité | Emplacement(s) | Résumé | Recommandation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **I1** | Inconsistency | **HIGH** | `contracts/http-styling.md`: § 4.1<br>`tasks.md`: T018, T020<br>`src/views/home.ts`: L33<br>`tests/auth.test.ts`: L77, L224, L398, L529 | **Risque de régression sur le libellé de salutation de la page d'accueil connectée** : `http-styling.md` § 4.1 indique pour GET `/` connecté un message personnalisé `Bonjour {email}`. Or, la suite existante `tests/auth.test.ts` vérifie formellement dans 4 tests indépendants l'assertion stricte `expect(homeRes.text).toContain("Connecté en tant que " + email)`. Si `home.ts` remplace cette chaîne par uniquement `Bonjour {email}`, ces 4 tests échoueront, violant le critère SC-008 et le Principe II (non-régression). | Conserver la mention `Connecté en tant que {email}` dans la vue d'accueil connectée (ou formuler une phrase combinée, ex. `Bonjour {email} &mdash; Connecté en tant que {email}` ou conserver le paragraphe existant) pour maintenir la conformité avec les tests préexistants. |
| **U1** | Underspecification | **MEDIUM** | `tasks.md`: T006, T003<br>`contracts/http-styling.md`: § 1.1-1.3<br>`plan.md`: § Performance Goals | **Configuration des en-têtes `Cache-Control` dans `express.static` non détaillée dans T006** : Par défaut, `express.static` d'Express émet `Cache-Control: public, max-age=0`. Or, T003 et `contracts/http-styling.md` exigent un contrôle strict : `public, max-age=3600` pour `/tokens.css` et `/css/app.css`, et `public, max-age=31536000, immutable` pour les polices `/fonts/*.woff2`. L'instruction littérale de T006 ne mentionne pas l'option `setHeaders` nécessaire pour différencier ces durées. | Préciser dans T006 la configuration de l'option `setHeaders: (res, path) => ...` sur `express.static` dans `src/app.ts` afin d'appliquer les politiques de cache attendues selon l'extension (`.woff2` vs `.css`). |
| **U2** | Underspecification | **MEDIUM** | `tasks.md`: T002<br>`research.md`: § 3<br>`plan.md`: § Technical Context | **Origine et approvisionnement des binaires WOFF2 non précisés pour l'environnement CI/local** : T002 demande de « Télécharger et positionner les polices locales WOFF2 sous licence libre dans public/fonts/ », sans documenter l'URL source ou le procédé déterministe pour injecter ces 4 fichiers binaires dans un dépôt sans accès externe imprévu. | Documenter dans T002 la source officielle des fichiers WOFF2 (dépôts GitHub Fontsource / Google Fonts OFL) ou fournir une procédure claire d'extraction/génération d'amorces de test valides. |
| **U3** | Underspecification | **MEDIUM** | `contracts/http-styling.md`: § 2<br>`tasks.md`: T011, T012, T016, T017, T020, T021<br>`src/views/` (login, register, account, etc.) | **Risque d'imbrication invalide de balises `<main>` lors de la refactorisation des vues** : Le gabarit `renderLayout` injecte déjà `<main class="site-main">`. Actuellement, les vues existantes (`login.ts`, `register.ts`, `account.ts`, `forbidden.ts`) comportent déjà une balise `<main>` dans leur corps. Si elles transmettent leur fragment HTML sans adaptation, le document générera un balisage invalide `<main class="site-main"><main>...</main></main>`, enfreignant les standards HTML5 et l'accessibilité (Principe V). | Expliciter dans les tâches de refactorisation des vues le retrait de la balise ouvrante et fermante `<main>` de leur chaîne de template afin que seul le conteneur du gabarit subsiste. |
| **I2** | Inconsistency | **LOW** | `contracts/http-styling.yaml`: L68-112<br>`contracts/http-styling.md`: § 1.3<br>`data-model.md`: § 6 | **Omission de l'en-tête `Cache-Control` pour 3 des 4 polices dans la spécification OpenAPI** : Dans `contracts/http-styling.yaml`, seule la police `manrope-latin-400-normal.woff2` déclare l'en-tête de réponse `Cache-Control: public, max-age=31536000, immutable`. Les 3 autres routes de polices (600, 800, JetBrains Mono) omettent cet en-tête alors que `http-styling.md` et `data-model.md` le prescrivent pour toutes. | Compléter `contracts/http-styling.yaml` en ajoutant la définition de l'en-tête `Cache-Control` sur les 3 opérations de distribution de polices concernées. |
| **U4** | Underspecification | **LOW** | `contracts/http-styling.yaml`<br>`contracts/http-styling.md`: § 3.2, § 4.5<br>`tasks.md`: T008, T011, T012 | **Absence des routes d'erreur (404, 403) et de déconnexion dans le contrat OpenAPI** : Le fichier `contracts/http-styling.yaml` ne formalise pas les réponses HTML d'erreur 404 et 403 ni l'action `POST /deconnexion`, pourtant documentées en détail dans `contracts/http-styling.md` et `tasks.md`. | Ajouter dans `contracts/http-styling.yaml` les réponses pour 404, 403 et l'opération `POST /deconnexion` pour aligner rigoureusement la documentation OpenAPI avec les spécifications Markdown. |
| **U5** | Underspecification | **LOW** | `tasks.md`: T003<br>`contracts/http-styling.md`: § 1.3 | **Vérification HTTP partielle des graisses de polices dans T003** : La tâche de test T003 cible expressément `manrope-latin-400-normal.woff2` et `jetbrains-mono-latin-300-normal.woff2`, mais n'explicite pas le test pour les graisses 600 et 800 de Manrope, laissant un risque mineur de non-détection d'une route manquante. | Élargir la description de T003 pour vérifier le code HTTP 200 sur les 4 fichiers de polices distribués. |
| **A1** | Ambiguity | **LOW** | `tasks.md`: T023<br>`spec.md`: FR-010 | **Spécification de l'expression régulière pour le test d'exclusion de l'orange en texte** : T023 impose de vérifier « qu'aucune règle CSS n'attribue var(--orange) à la propriété color ». Comme `background-color` et `border-color` utilisent légitimement `var(--orange)`, une regex imprécise risquerait de déclencher des faux positifs. | Préconiser dans T023 une regex avec assertion négative (ex. `/(?<![a-zA-Z-])color\s*:\s*var\(--orange\)/`) afin de ne cibler strictement que la couleur de texte. |
| **D1** | Duplication | **LOW** | `spec.md`: FR-007, FR-008, SC-003 | **Légère redondance textuelle sur l'interdiction des valeurs hexadécimales** : FR-007 (source unique `tokens.css`), FR-008 (zéro hexadécimal en dur) et SC-003 expriment la même contrainte sous des angles positifs et négatifs. | Conserver cette formulation duale car FR-008 et SC-003 fournissent la règle directement outillable par test automatisé (analyse statique / grep), tandis que FR-007 fixe l'obligation d'usage des tokens. |

---

## 3. Tableau de couverture des exigences (Coverage Summary Table)

| Clé d'exigence | Statut | Tâches associées | Analyse de couverture |
| :--- | :---: | :--- | :--- |
| `FR-001` (Gabarit commun avec `design/tokens.css`) | **Couvert** | T004, T007, T008, T009, T010 | Tests unitaires de `renderLayout`, inclusion de `/tokens.css` et `/css/app.css`, délégation systématique de toutes les vues. |
| `FR-002` (En-tête sobre avec mot-symbole « 20H-FLE ») | **Couvert** | T008, T009, T010 | Balisage `<header class="site-header">`, lien `<a href="/" class="site-brand">20H-FLE</a>`, styles CSS sans fioriture. |
| `FR-003` (Navigation d'en-tête contextuelle selon session) | **Couvert** | T008, T009, T013 | Liens visiteur (Accueil, Inscription, Connexion) ; liens connecté (Accueil, Compte) et formulaire sécurisé `POST /deconnexion`. |
| `FR-004` (Fond crème et texte charbon sur toutes les pages) | **Couvert** | T005, T010, T011, T012, T015, T019, T020, T021 | Variables `--fond: var(--creme)` et `--texte: var(--charbon)` appliquées universellement sur body, main et pages d'erreur 404/403. |
| `FR-005` (Auto-hébergement strict de Manrope et JetBrains Mono) | **Couvert** | T002, T003, T005, T025, T027 | Polices WOFF2 locales dans `public/fonts/`, zéro requête vers Google Fonts ou domaines tiers, validé par Supertest. |
| `FR-006` (Manrope pour titres/UI, JetBrains Mono pour chiffres) | **Couvert** | T005, T019, T021, T027 | Déclarations `@font-face`, `--police-interface` sur body/boutons/titres, `--police-chiffres` sur données numériques et dates. |
| `FR-007` (Toutes valeurs issues exclusivement de `tokens.css`) | **Couvert** | T005, T010, T015, T019, T024, T026 | Consommation stricte de `var(--...)` pour couleurs, espacements (`--espace-*`), arrondis (`--rayon-bouton`) et transitions. |
| `FR-008` (Zéro valeur hexadécimale en dur hors `tokens.css`) | **Couvert** | T005, T025, T026 | Test d'analyse statique par expression régulière sur `src/` et `public/` garantissant 0 occurrence `#[0-9a-fA-F]{3,8}`. |
| `FR-009` (Boutons principaux fond orange, texte charbon, 4px) | **Couvert** | T014, T015, T016, T017, T018, T020 | Classes `.btn .btn-primary`, fond `--orange`, texte `--charbon`, arrondi 4 px, survol fond charbon et texte crème. |
| `FR-010` (Couleur orange bannie en couleur de texte) | **Couvert** | T015, T023, T024 | Respect strict de l'interdiction de `color: var(--orange)`, texte sur aplat orange obligatoirement en `--charbon` (5,1:1). |
| `FR-011` (Boutons secondaires contour charbon 1,5px, survol sable) | **Couvert** | T008, T009, T018, T019, T020, T021 | Classes `.btn .btn-secondary`, contour fin 1,5 px charbon, fond transparent, survol avec fond `--sable`. |
| `FR-012` (Zéro carte, ombre, dégradé ; séparateurs trait sable) | **Couvert** | T009, T010, T019, T021 | Bannières plates, absence totale de `box-shadow` et `border-radius` de boîte, séparateurs `<hr class="separator">` en trait sable 1px. |
| `FR-013` (Formulaires avec libellés visibles liés via `for`) | **Couvert** | T014, T015, T016, T017 | Balises `<label for="email">` et `<label for="password">` systématiquement présentes et visibles au-dessus des champs. |
| `FR-014` (Messages d'erreur lisibles, aria-describedby, role=alert) | **Couvert** | T014, T015, T016, T017 | Attributs `role="alert"`, `aria-describedby="{id}-error"`, `aria-invalid="true"`, texte charbon (11,5:1) rehaussé d'un filet orange. |
| `FR-015` (Indicateur de focus visible au clavier :focus-visible) | **Couvert** | T014, T015 | Règle `:focus-visible` avec contour net de 2 px charbon (`outline: 2px solid var(--charbon); outline-offset: 2px`). |
| `FR-016` (Ratio de contraste >= 4,5:1 WCAG AA sur tous les textes) | **Couvert** | T014, T015, T023, T024 | Charbon sur crème (11,5:1), charbon sur orange (5,1:1), validation CSS d'absence d'orange en couleur de texte. |
| `FR-017` (Transitions limitées aux boutons, 0ms sous reduced-motion)| **Couvert** | T023, T024 | Transitions exclusives à `.btn` sur `var(--duree-transition)` qui commute à `0ms` via la media query `@media (prefers-reduced-motion)`. |
| `FR-018` (Responsive fluide jusqu'à 360 px sans défilement horizontal)| **Couvert** | T023, T024 | Conteneur max-width 720px, éléments à 100%, `overflow-wrap: break-word`, meta viewport 'width=device-width, initial-scale=1.0'. |
| `FR-019` (Tests auto : zéro domaine externe, zéro hex, non-régression)| **Couvert** | T003, T008, T014, T018, T023, T025, T029 | Suite complète `tests/styling.test.ts` et passage avec succès de 100% des tests préexistants via `npm test`. |
| `SC-001` (100% pages partagent layout et chargent tokens.css) | **Couvert** | T004, T008, T011, T012, T016, T017, T020, T021 | Toutes les vues (`/`, `/inscription`, `/connexion`, `/compte`, 404, 403) unifiées sous `renderLayout`. |
| `SC-002` (0 requête HTTP vers un domaine externe) | **Couvert** | T003, T025, T027 | Inspection systématique des réponses HTML et CSS par Supertest (zéro `http://`, `https://`, `//`). |
| `SC-003` (0 occurrence hexadécimale hors tokens.css) | **Couvert** | T025, T026 | Contrôle automatisé par analyse statique de fichiers sous `src/` et `public/`. |
| `SC-004` (100% textes respectent contraste >= 4,5:1) | **Couvert** | T015, T023, T024 | Combinaisons chromatiques garanties mathématiquement et vérifiées par l'absence d'orange en texte. |
| `SC-005` (100% pages sans débordement horizontal à 360 px) | **Couvert** | T023, T024, T030 | Règles CSS fluides, `overflow-wrap`, validation visuelle via Scénario 8 de `quickstart.md`. |
| `SC-006` (100% éléments interactifs avec focus distinct) | **Couvert** | T014, T015, T030 | Règle globale `:focus-visible` et scénario interactif de tabulation dans `quickstart.md`. |
| `SC-007` (Transitions boutons à 0 ms sous reduced-motion) | **Couvert** | T023, T024, T030 | Jeton `--duree-transition` neutralisé à 0 ms, validé par test CSS et scénario de simulation. |
| `SC-008` (100% de succès de la suite existante npm test) | **Couvert** | T029 | Exécution de `npm test` en fin de cycle (63 tests existants + nouveaux tests de style passants). |

---

## 4. Alignement Constitutionnel

Aucune violation de la Constitution du projet (`.specify/memory/constitution.md`) n'est relevée. L'alignement avec les 7 principes fondamentaux est **total et irréprochable**.

| Principe Constitutionnel | Statut | Analyse de conformité |
| :--- | :---: | :--- |
| **I. Simplicité et Frugalité (KISS, YAGNI, Dépendances Justifiées)** | **CONFORME** | Zéro nouvelle dépendance runtime ou dev ajoutée au projet. Utilisation exclusive du middleware natif `express.static` d'Express 5 et de CSS natif standard sans préprocesseur, bundler client ni framework externe. |
| **II. Tests Automatisés Obligatoires (NON-NÉGOCIABLE)** | **CONFORME** | Démarche TDD stricte : chaque phase de tâche commence par la rédaction de tests automatisés (T003-T004, T008, T014, T018, T023, T025) vérifiés échouants avant implémentation. Préservation impérative de 100% des tests existants (`tests/styling.test.ts` s'ajoutant aux 9 fichiers de test actuels). |
| **III. Rendu Serveur & Amélioration Progressive (SSR-First)** | **CONFORME** | Rendu intégralement exécuté côté serveur via Express. Zéro ligne de JavaScript client injectée pour le gabarit, les formulaires ou les styles. Consultation et soumission 100% fonctionnelles sans script navigateur. |
| **IV. Sécurité Défensive & Protection des Données (Security by Design)** | **CONFORME** | L'action de déconnexion unifiée dans l'en-tête de navigation demeure un formulaire sécurisé `POST /deconnexion` muni du jeton masqué `_csrf` obligatoire. Échappement HTML systématique des données dynamiques via `escapeHtml()`. |
| **V. Accessibilité Universelle & Standardisation Temporelle** | **CONFORME** | Formulaires avec libellés explicites `<label for="...">`, indicateurs de focus `:focus-visible` nets de 2 px charbon, contrastes élevés (11,5:1 et 5,1:1 > 4,5:1), erreurs vocalisables via `role="alert"` et `aria-describedby`. |
| **VI. Code Lisible & Documentation du « Pourquoi »** | **CONFORME** | TypeScript strict sans contournement de typage, modèle de gabarit typé `LayoutOptions`, documentation claire des rôles CSS et des composants d'interface dans `research.md` et `data-model.md`. |
| **VII. Direction Artistique & Système de Design** | **CONFORME** | Source unique de vérité `design/tokens.css`, polices Manrope et JetBrains Mono hébergées localement en WOFF2 sans aucun CDN, crème dominant, orange banni en couleur de texte, neutralisation du mouvement via `prefers-reduced-motion: reduce`, zéro carte arrondie ni ombre décorative. |

---

## 5. Tâches non rattachées (Unmapped Tasks)

**Aucune tâche orpheline**. L'intégralité des 30 tâches (T001 à T030) est formellement rattachée :
- soit à l'infrastructure partagée des actifs statiques (Phase 1, T001-T002) ;
- soit aux fondations bloquantes de distribution statique et gabarit (Phase 2, T003-T007) ;
- soit directement aux User Stories cibles ([US1] T008-T013, [US2] T014-T017, [US3] T018-T022, [US4] T023-T024, [US5] T025-T027) ;
- soit aux contrôles transversaux de clôture (Phase 8 - Polish, T028-T030).

---

## 6. Métriques de Spécification

- **Nombre total d'exigences (FR + SC)** : 27 (19 exigences fonctionnelles + 8 critères de succès)
- **Nombre total de tâches** : 30 (réparties en 8 phases incrémentales)
- **Taux de couverture des exigences** : 100% (27/27 exigences couvertes)
- **Nombre d'ambiguïtés recensées** : 1 (A1 - mineure)
- **Nombre de duplications recensées** : 1 (D1 - structurelle et sans risque)
- **Nombre d'incohérences / écarts recensés** : 2 (I1 - élevé sur la non-régression, I2 - mineur)
- **Nombre de sous-spécifications / manques recensés** : 5 (U1 à U3 - moyens, U4 et U5 - mineurs)
- **Nombre d'anomalies critiques** : 0

---

## 7. Prochaines Actions (Next Actions)

Le dossier de spécification de la feature `003-design-system-styling` est **d'une excellente qualité, parfaitement architecturé et prêt pour la phase d'implémentation**.

1. **Recommandations essentielles à appliquer lors de l'implémentation** :
   - **Prise en compte prioritaire de I1 (Non-régression des tests d'authentification)** : Lors de la refactorisation de `src/views/home.ts` (T020), veiller impérativement à inclure la chaîne `Connecté en tant que {email}` dans l'accueil personnalisé (ex: `<p>Connecté en tant que ${userEmail}</p>`) afin de ne pas casser les 4 assertions existantes de `tests/auth.test.ts`.
   - **Prise en compte de U1 (En-têtes de cache statiques)** : Dans `src/app.ts` (T006), configurer `express.static` avec l'option `setHeaders` pour transmettre `public, max-age=3600` sur les fichiers CSS et `public, max-age=31536000, immutable` sur les polices `.woff2`.
   - **Prise en compte de U3 (Évitement de `<main>` imbriqués)** : Dans `src/views/` (T011, T012, T016, T017, T020, T021), retirer les balises `<main>` du contenu de chaque vue puisque `renderLayout` enveloppe déjà le corps dans `<main class="site-main">`.
   - **Prise en compte de A1 (Regex orange en texte)** : Dans `tests/styling.test.ts` (T023), utiliser une regex ciblant strictement la propriété `color` sans capturer `background-color` ou `border-color`.
   - **Prise en compte de U5 (Couverture polices)** : Étendre les assertions de T003 aux 4 fichiers de polices WOFF2.
2. **Commande suivante** :
   - Passer à la phase d'implémentation via la commande `/speckit.implement` (ou `$speckit-implement`).

---

## 8. Offre de remédiation

Souhaitez-vous que je vous propose des modifications concrètes pour les constats identifiés ci-dessus avant de procéder à l'implémentation ?
