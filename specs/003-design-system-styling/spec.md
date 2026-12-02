# Feature Specification: Habillage et système de design des pages existantes

**Feature Branch**: `003-design-system-styling`

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "Habillage : système de design et pages existantes aux couleurs de la charte ## 1. Problème / Besoin Les pages actuelles (accueil, inscription, connexion, compte) sont fonctionnelles mais sans identité. La charte graphique est validée et se trouve dans `design/`. Il faut l'appliquer à tout le site pour que les prochaines fonctionnalités en héritent. ## 2. Utilisateurs concernés Toutes les personnes qui utilisent le site. ## 3. Critères d'acceptation - **Source unique** : toutes les couleurs, polices et espacements viennent de `design/tokens.css`, chargé par toutes les pages. Un test vérifie qu'aucune couleur hexadécimale n'apparaît dans les feuilles de style ou gabarits en dehors de ce fichier. - **Polices** : Manrope et JetBrains Mono sont servies par le site lui-même. Un test vérifie qu'aucune page ne référence de domaine externe. - **Gabarit commun** : toutes les pages partagent une même mise en page avec un en-tête discret (mot-symbole « 20H-FLE », navigation minimale : Accueil, Compte, et Déconnexion si connecté), sur fond crème. - **Pages restylées** : accueil, inscription, connexion et compte respectent `design/DESIGN.md` : hiérarchie typographique forte, beaucoup d'espace vide, boutons principaux orange avec texte charbon, boutons secondaires en contour, pas de cartes arrondies ni d'ombres. - **Formulaires** : libellés visibles, messages d'erreur lisibles et liés à leur champ, focus visible au clavier. - **Contraste** : tous les textes respectent un contraste d'au moins 4,5 : 1 sur leur fond. - **Mouvement** : les transitions ne s'appliquent qu'aux boutons et sont désactivées quand le système demande moins d'animations. - **Mobile** : les pages restent lisibles et utilisables jusqu'à 360 px de large, sans défilement horizontal. - **Non-régression** : tous les tests existants passent. ## 4. Hors périmètre (non inclus) - Nouvelles fonctionnalités, compétences, séances. - Écrans Focus et Break, mascotte, mode Deep Focus (viennent avec le minuteur). - Thème sombre. ## 5. Contraintes - Respecter la constitution et `design/DESIGN.md`. - Si un paquet de polices est ajouté comme dépendance, le justifier dans le plan."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Gabarit commun et navigation unifiée (Priority: P1)

En tant qu'utilisateur (visiteur ou connecté) parcourant le site 20H-FLE, je veux bénéficier d'une mise en page unifiée, épurée et cohérente sur l'ensemble des pages, avec un en-tête discret portant le mot-symbole « 20H-FLE », une navigation claire adaptée à mon statut de connexion, et un fond crème reposant, afin de naviguer sereinement sans être distrait par des artifices visuels.

**Why this priority**: Le gabarit commun constitue le socle visuel et structurel partagé par l'intégralité du site. C'est la fondation indispensable sur laquelle reposent toutes les pages actuelles et futures.

**Independent Test**: Peut être testé de manière autonome en accédant à n'importe quelle page du site (accueil, inscription, connexion, compte) et en vérifiant la présence de l'en-tête discret, du mot-symbole « 20H-FLE », des options de navigation appropriées selon l'état de session, de l'arrière-plan crème et du chargement des styles communs.

**Acceptance Scenarios**:

1. **Given** un visiteur non connecté sur n'importe quelle page du site, **When** la page est chargée, **Then** elle présente un en-tête sobre avec le mot-symbole « 20H-FLE », les liens de navigation « Accueil », « S'inscrire » et « Se connecter », sur un fond crème dominant.
2. **Given** un utilisateur authentifié sur le site, **When** il navigue sur n'importe quelle page, **Then** l'en-tête affiche le mot-symbole « 20H-FLE », le lien « Accueil », le lien « Compte », et l'action « Déconnexion ».
3. **Given** un utilisateur consultant les pages d'erreur (ex: page non trouvée 404 ou accès interdit 403), **When** la page est rendue, **Then** elle s'inscrit dans ce même gabarit commun sur fond crème avec le mot-symbole et les liens de navigation fondamentaux.

---

### User Story 2 - Formulaires accessibles et soignés (Inscription et Connexion) (Priority: P2)

En tant que visiteur ou apprenant souhaitant créer un compte ou m'authentifier, je veux interagir avec des formulaires d'inscription et de connexion lisibles, aux libellés visibles, avec des messages d'erreur distincts clairement associés aux champs fautifs et des indicateurs de focus visibles au clavier, afin de saisir mes informations facilement et en toute confiance.

**Why this priority**: L'accès au service dépend de la facilité et de la clarté de l'inscription et de la connexion. Des formulaires ergonomiques, sans encombrement visuel et hautement accessibles sont essentiels pour éviter les abandons et la frustration.

**Independent Test**: Peut être testé de manière autonome en naviguant sur `/inscription` et `/connexion`, en observant la présence des libellés visibles, en soumettant des formulaires invalides pour vérifier l'apparition et la liaison des messages d'erreur, et en parcourant les champs au clavier pour valider la netteté de l'indicateur de focus.

**Acceptance Scenarios**:

1. **Given** un utilisateur sur `/inscription` ou `/connexion`, **When** il consulte le formulaire, **Then** chaque champ de saisie possède un libellé visible et explicite immédiatement associé.
2. **Given** un utilisateur soumettant des informations invalides (ex: mot de passe trop court ou identifiants incorrects), **When** la page se réaffiche avec une erreur, **Then** le message d'erreur est immédiatement lisible, situé à proximité directe du champ concerné, et sémantiquement rattaché à celui-ci pour les aides techniques.
3. **Given** un utilisateur naviguant au clavier à l'aide de la touche Tabulation, **When** il sélectionne successivement les champs, liens et boutons, **Then** chaque élément actif affiche un indicateur de focus nettement visible et contrasté.
4. **Given** un formulaire d'authentification ou d'inscription, **When** l'action principale de soumission est affichée, **Then** elle prend la forme d'un bouton principal couleur orange avec texte en charbon et angles légèrement adoucis (rayon de 4 px).

---

### User Story 3 - Restylage fidèle des pages Accueil et Compte (Priority: P3)

En tant qu'apprenant, je veux que la page d'accueil et la page de compte incarnent la direction artistique « Less interface. More focus » (hiérarchie typographique forte, abondance d'espace vide, absence de cartes arrondies superflues ou d'ombres portées décoratives), afin d'éprouver un confort visuel optimal centré sur l'essentiel.

**Why this priority**: La page d'accueil et la page de compte sont les points de contact réguliers de l'apprenant ; elles doivent concrétiser l'identité éditoriale épurée de 20H-FLE sans reproduire les travers des tableaux de bord administratifs surchargés.

**Independent Test**: Peut être testé de manière autonome en consultant la page d'accueil `/` (en mode visiteur et en mode connecté) et la page `/compte`, puis en validant l'application stricte des styles : typographie Manrope/JetBrains Mono, générosité des espacements, bouton principal orange pour l'action majeure, bouton secondaire en contour fin pour les actions secondaires, et absence totale d'ombres ou de cartes fermées.

**Acceptance Scenarios**:

1. **Given** un visiteur sur la page d'accueil, **When** il découvre la page, **Then** il observe une typographie forte et aérée, un fond crème, un bouton d'action principale orange avec texte charbon invitant à commencer, sans cartes en boîte ni ombrages décoratifs.
2. **Given** un utilisateur connecté sur la page d'accueil ou la page de compte, **When** il visualise son statut ou ses options, **Then** les actions secondaires (comme la déconnexion ou le retour) se présentent sous forme de boutons secondaires avec un contour charbon fin de 1,5 px, réagissant sobrement au survol.
3. **Given** un utilisateur sur la page `/compte`, **When** ses informations personnelles s'affichent, **Then** la présentation privilégie la clarté typographique et l'espace blanc, les séparateurs éventuels consistant en un trait fin couleur sable, sans container encadré décoratif.

---

### User Story 4 - Accessibilité visuelle, réactivité mobile et respect du mouvement (Priority: P4)

En tant qu'utilisateur sur smartphone ou ayant des sensibilités visuelles ou vestibulaires, je veux pouvoir consulter et utiliser l'ensemble des pages sur un écran étroit (jusqu'à 360 px de large) sans défilement horizontal, avec des contrastes textuels élevés (au moins 4,5 : 1) et des transitions désactivées si j'ai demandé la réduction des mouvements, afin de profiter d'une interface accessible et inclusive.

**Why this priority**: L'accessibilité universelle et le confort sur mobile sont des impératifs éthiques et des principes fondamentaux de la charte et de la constitution du projet.

**Independent Test**: Peut être testé de manière autonome en redimensionnant l'affichage à une largeur de 360 px sur chaque page (vérification de l'absence de défilement horizontal et de la lisibilité des textes), en mesurant les ratios de contraste de chaque texte sur son fond (vérification du seuil minimal de 4,5 : 1), et en activant le mode `prefers-reduced-motion` (vérification de la neutralisation des transitions).

**Acceptance Scenarios**:

1. **Given** un utilisateur naviguant sur un terminal mobile d'une largeur d'écran de 360 px, **When** il parcourt les différentes pages du site, **Then** tout le contenu s'adapte sans rupture de mise en page et sans nécessiter de défilement horizontal.
2. **Given** tout élément textuel affiché sur le site (titres, paragraphes, libellés, boutons, liens, messages d'erreur), **When** son contraste est évalué par rapport à sa couleur d'arrière-plan, **Then** le ratio de contraste atteint ou dépasse systématiquement 4,5 : 1 (notamment texte charbon sur fond orange à 5,1 : 1).
3. **Given** un utilisateur ayant configuré son système d'exploitation avec la préférence de réduction de mouvement (`prefers-reduced-motion: reduce`), **When** il survole ou active les boutons de l'interface, **Then** aucune transition temporelle n'est appliquée (durée de transition nulle).
4. **Given** un utilisateur sans restriction de mouvement, **When** il survole un bouton, **Then** la transition visuelle est douce et restreinte exclusivement aux boutons (fond charbon et texte crème pour le bouton principal ; fond sable pour le bouton secondaire).

---

### User Story 5 - Auto-hébergement strict des polices et conformité aux jetons de design (Priority: P5)

En tant que garant technique et respectueux de la vie privée des apprenants, je veux que toutes les polices d'écriture (Manrope et JetBrains Mono) soient hébergées et servies directement par l'application locale, et que l'intégralité des attributs visuels provienne de `design/tokens.css` sans aucune valeur hexadécimale sauvage, afin de garantir l'autonomie du site, l'absence de pistage externe et la maintenabilité pérenne de la charte.

**Why this priority**: L'indépendance vis-à-vis des tiers et la centralisation des styles garantissent la pérennité, la conformité légale (RGPD / zéro CDN) et la stricte application du Principe VII de la Constitution.

**Independent Test**: Peut être testé de manière automatisée par un test d'intégrité qui inspecte les requêtes émises par les pages pour vérifier l'absence d'appels à des domaines externes, et qui analyse l'ensemble des fichiers de style et gabarits pour s'assurer qu'aucune couleur hexadécimale n'est présente hors de `design/tokens.css`.

**Acceptance Scenarios**:

1. **Given** une page quelconque du site chargée par un navigateur ou inspectée par un test, **When** les ressources chargées sont analysées, **Then** 100% des fichiers CSS, polices typographiques et médias proviennent du domaine local du serveur sans aucune requête externe vers un CDN ou service tiers.
2. **Given** l'ensemble des fichiers de styles et gabarits de rendu du projet, **When** une analyse syntaxique est exécutée, **Then** aucune chaîne de couleur hexadécimale (`#...`) n'apparaît en dehors du fichier `design/tokens.css`.
3. **Given** l'application en cours d'exécution hors ligne ou sur un réseau privé fermé, **When** un utilisateur accède au site, **Then** les polices Manrope et JetBrains Mono se chargent correctement et s'affichent sans dépendre d'une connexion Internet externe.

---

### Edge Cases

- **Affichage sur écrans ultra-compacts (360 px)** : Même avec des adresses e-mail longues ou des intitulés d'erreur détaillés, le texte doit passer à la ligne sans tronquer le contenu ni provoquer de débordement horizontal de la fenêtre (`overflow-x`).
- **Absence de JavaScript côté client** : L'intégralité de l'habillage, des formulaires, de la navigation d'en-tête et des retours d'erreurs s'appuie sur du HTML5 sémantique et du CSS natif ; aucun script navigateur n'est requis pour restituer fidèlement la charte graphique.
- **Support des navigateurs avec styles utilisateur ou contraste renforcé** : L'interface doit conserver sa lisibilité et sa cohérence fonctionnelle même si l'utilisateur impose ses propres polices de secours système (`system-ui`, `monospace`).
- **Gestion des états d'erreur HTTP génériques (404, 403, 500)** : Les pages d'erreurs techniques doivent également hériter du gabarit commun sur fond crème afin d'éviter tout choc visuel ou dépaysement pour l'utilisateur.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système DOIT fournir un gabarit HTML commun partagé par toutes les pages du site, intégrant la référence à la feuille de style des jetons `design/tokens.css`.
- **FR-002**: Le gabarit commun DOIT comporter un en-tête sobre affichant le mot-symbole textuel « 20H-FLE » et une zone de navigation minimale.
- **FR-003**: L'en-tête DOIT adapter ses liens selon l'état d'authentification : afficher « Accueil », « S'inscrire » et « Se connecter » pour un visiteur non authentifié ; afficher « Accueil », « Compte » et le formulaire d'action « Déconnexion » pour un utilisateur authentifié.
- **FR-004**: Toutes les pages (accueil, inscription, connexion, compte, 404, 403) DOIVENT adopter l'arrière-plan crème (`--fond` / `--creme`) et la couleur de texte principale charbon (`--texte` / `--charbon`).
- **FR-005**: Le système DOIT servir localement les polices de caractères « Manrope » et « JetBrains Mono » sans émettre la moindre requête vers un domaine ou CDN externe.
- **FR-006**: Le système DOIT utiliser la police Manrope pour les titres et les éléments d'interface, et la police JetBrains Mono pour les données chiffrées et temporelles.
- **FR-007**: Toutes les valeurs de couleurs, de polices, d'espacements et d'arrondis utilisées dans le site DOIVENT provenir exclusivement des variables définies dans `design/tokens.css`.
- **FR-008**: Le système NE DOIT contenir aucune couleur hexadécimale en dur dans les gabarits, feuilles de styles ou vues en dehors du fichier unique `design/tokens.css`.
- **FR-009**: Les boutons d'action principale DOIVENT posséder un fond aplat orange (`--orange`), un texte couleur charbon (`--charbon`), un arrondi de 4 px (`--rayon-bouton`), et basculer sur un fond charbon avec texte crème au survol.
- **FR-010**: La couleur orange NE DOIT JAMAIS être employée comme couleur de texte sur l'interface.
- **FR-011**: Les boutons secondaires DOIVENT arborer un contour fin couleur charbon de 1,5 px, et adopter un fond sable (`--sable`) lors du survol.
- **FR-012**: L'interface NE DOIT intégrer aucune carte arrondie répétitive, aucun ombrage décoratif (drop shadow), aucun effet de verre (glassmorphism), ni aucun dégradé. Les séparateurs autorisés sont restreints à un trait fin couleur sable (`--trait` / `--sable`).
- **FR-013**: Tous les formulaires DOIVENT présenter des libellés visibles explicitement liés à leurs champs de saisie respectifs via l'attribut HTML standard `for`.
- **FR-014**: Tout message d'erreur de formulaire DOIT être affiché lisiblement à proximité immédiate de son champ et lui être associé de manière sémantique et accessible (`aria-describedby` / `role="alert"`).
- **FR-015**: Tout élément interactif (champ de formulaire, lien, bouton) DOIT arborer un indicateur de focus nettement visible lors de la navigation au clavier.
- **FR-016**: Tous les éléments textuels de l'interface DOIVENT respecter un ratio de contraste d'au moins 4,5 : 1 par rapport à leur arrière-plan (conformité WCAG AA).
- **FR-017**: Les transitions animées DOIVENT être strictement limitées aux boutons et avoir une durée nulle lorsque la préférence système `prefers-reduced-motion: reduce` est active.
- **FR-018**: Toutes les pages du site DOIVENT demeurer parfaitement lisibles, utilisables et dépourvues de tout défilement horizontal jusqu'à une largeur d'écran minimale de 360 px.
- **FR-019**: La suite de tests automatisés DOIT vérifier : l'absence d'appels à des domaines externes, l'absence de couleurs hexadécimales en dehors de `design/tokens.css`, ainsi que le passage réussi de 100% des tests préexistants du projet.

### Key Entities *(include if feature involves data)*

- **Gabarit Commun (Shared Layout)** : Structure englobante HTML5 définissant l'en-tête du site (mot-symbole « 20H-FLE » et navigation contextuelle selon session), la zone de contenu principale (`<main>`), le fond crème et l'inclusion de la feuille de style des jetons.
- **Système de Jetons (Design Tokens)** : Ensemble standardisé de variables CSS (`design/tokens.css`) constituant l'unique source de vérité chromatique (crème, charbon, orange, sauge, sable), typographique (Manrope, JetBrains Mono), géométrique (arrondi de 4 px) et cinétique (durée de transition et neutralisation selon accessibilité).
- **Composant Bouton (Button Component / Styles)** : Éléments d'action déclinés en deux variantes strictes : bouton principal (aplat orange, texte charbon) et bouton secondaire (contour charbon 1,5 px), avec comportements de survol et de focus définis.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% des pages existantes (accueil, inscription, connexion, compte, pages d'erreurs) partagent le gabarit commun et chargent la feuille de jetons `design/tokens.css`.
- **SC-002**: 0 requête HTTP vers un domaine externe n'est émise lors de la consultation de n'importe quelle page du site (auto-hébergement intégral des polices et des styles).
- **SC-003**: 0 occurrence de valeur hexadécimale (`#[0-9a-fA-F]{3,8}`) n'existe dans le code source de l'application (feuilles de style et gabarits de vue) en dehors du fichier `design/tokens.css`.
- **SC-004**: 100% des textes affichés respectent un ratio de contraste d'au moins 4,5 : 1 vis-à-vis de leur arrière-plan.
- **SC-005**: 100% des pages s'affichent sans défilement horizontal ni chevauchement textuel sur une fenêtre d'affichage de 360 px de largeur.
- **SC-006**: 100% des éléments interactifs (liens, champs, boutons) présentent un indicateur de focus distinct et clairement repérable au clavier.
- **SC-007**: 100% des transitions visuelles appliquées aux boutons basculent à une durée de 0 ms dès lors que `prefers-reduced-motion: reduce` est actif.
- **SC-008**: 100% des tests automatisés de la suite existante continuent de s'exécuter avec succès (`npm test`).

## Assumptions

- Les polices de caractères requises (Manrope et JetBrains Mono) peuvent être intégrées sous licence libre (SIL Open Font License) directement sous forme de fichiers statiques hébergés ou via un paquet standard sans recours à un CDN.
- Le gabarit commun s'applique également aux pages d'erreurs standard (404 Non Trouvé, 403 Interdit) pour préserver la cohérence graphique du site.
- Les écrans de travail interactifs spécifiques (Focus, Break, Mascotte, Mode Deep Focus) et le thème sombre restent expressément hors périmètre et feront l'objet de leurs spécifications dédiées lors de l'implémentation du minuteur.
- Le moteur de rendu serveur HTML (SSR) Express en TypeScript demeure la seule technologie employée pour produire les vues, sans ajout de bibliothèque frontend cliente.
