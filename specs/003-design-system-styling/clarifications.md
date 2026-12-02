# Clarifications de spécification : Habillage et système de design des pages existantes

Ce document recense les ambiguïtés et points de décision identifiés dans la spécification fonctionnelle (`spec.md`) de la feature `003-design-system-styling`. Chaque question est accompagnée d'une réponse par défaut proposée et de son impact technique, fonctionnel et de test pour guider l'implémentation et les tests automatisés sans modifier le fichier de spécification d'origine.

---

### Question 1 : Organisation des feuilles de style et application des jetons de design (FR-001, FR-007, FR-008, SC-003)

- **Question** : Comment les règles CSS de l'application (sélecteurs globaux, composants boutons, formulaires, mise en page) doivent-elles être organisées et articulées avec le fichier `design/tokens.css` ?
- **Pourquoi c'est important** : Le fichier `design/tokens.css` contient exclusivement des déclarations de variables personnalisées `:root`. Il ne contient aucune règle de style pour les éléments HTML (`body`, `header`, `button`, `input`, etc.). Le critère FR-001 mentionne le chargement de `design/tokens.css`, mais l'application requiert des règles de mise en page et de composants concrètes appliquant ces variables sans enfreindre l'interdiction stricte des couleurs hexadécimales en dur (FR-008, SC-003).
- **Réponse par défaut proposée** : Conserver `design/tokens.css` comme la source unique et immuable des variables de design (couleurs, typographie, espacements). Créer une feuille de style applicative dédiée (ex. `public/css/app.css` ou `design/app.css`) qui est liée après `tokens.css` dans le `<head>` du gabarit commun (`<link rel="stylesheet" href="/tokens.css"><link rel="stylesheet" href="/app.css">`) ou qui importe `tokens.css`. Cette feuille de style définit l'ensemble des règles visuelles (corps de page, en-tête, boutons principaux et secondaires, champs de formulaire, grille/flexbox responsive) en consommant exclusivement les variables `var(--...)`, avec une garantie de 0 valeur hexadécimale.
- **Impact** : Clarifie l'architecture CSS du projet, préserve le rôle pur de dictionnaire de jetons de `tokens.css`, élimine tout recours à du CSS « inline » dispersé dans le code TypeScript et facilite la validation automatisée de SC-003.

---

### Question 2 : Emplacement et distribution HTTP des polices locales et fichiers statiques (FR-001, FR-005, SC-002)

- **Question** : Où les polices typographiques locales (« Manrope » et « JetBrains Mono ») et les feuilles de style doivent-elles être hébergées dans l'arborescence du projet et sous quels chemins d'URL doivent-elles être servies par Express ?
- **Pourquoi c'est important** : Actuellement, le serveur Express dans `src/app.ts` ne configure aucun middleware de fichiers statiques (`express.static`). De plus, FR-005 et SC-002 interdisent formellement toute requête vers un domaine ou CDN tiers. L'emplacement de stockage des polices (fichiers WOFF2) et les routes de distribution statique doivent être définis pour garantir le bon chargement hors-ligne et la compatibilité multi-environnements.
- **Réponse par défaut proposée** : Activer le middleware `express.static` dans `src/app.ts` pour servir un répertoire statique public (ex. `public/` ou `design/`). Les fichiers de police Manrope et JetBrains Mono sont stockés au format binaire optimisé WOFF2 sous licence libre (SIL OFL) dans un sous-dossier dédié (ex. `public/fonts/`). Les déclarations `@font-face` associées sont définies dans la feuille de style applicative avec des chemins d'URL relatifs locaux (ex. `/fonts/manrope-latin-400-normal.woff2`), garantissant 0 requête HTTP externe et un fonctionnement autonome même en réseau isolé.
- **Impact** : Structure l'exposition des actifs statiques par le serveur Express, garantit le respect de la vie privée et de la constitution (Principe III et VII), et assure la reproductibilité intégrale des tests en environnement CI sans accès réseau externe.

---

### Question 3 : Contrat du gabarit commun pour la navigation contextuelle et la déconnexion sécurisée (FR-002, FR-003, User Story 1)

- **Question** : Quelles informations d'authentification et de sécurité le gabarit partagé (`renderLayout`) doit-il recevoir pour afficher l'en-tête de navigation contextuel, et comment l'action de déconnexion est-elle intégrée ?
- **Pourquoi c'est important** : La signature actuelle de `renderLayout` dans `src/views/common/layout.ts` n'accepte que `{ title, content }`. Or, l'exigence FR-003 impose que l'en-tête commun adapte ses liens selon l'état de session (visiteur vs utilisateur connecté) et fournisse l'action « Déconnexion ». Conformément au Principe IV de la Constitution, la déconnexion s'effectue obligatoirement via une requête `POST /deconnexion` protégée par un jeton anti-CSRF.
- **Réponse par défaut proposée** : Enrichir le modèle `LayoutOptions` pour y inclure optionnellement l'utilisateur courant (`currentUser?: { email: string } | null`) et le jeton CSRF (`csrfToken?: string`). L'en-tête du gabarit génère alors :
  - Pour un visiteur anonyme : le mot-symbole « 20H-FLE » et les liens `<a href="/inscription">S'inscrire</a>` et `<a href="/connexion">Se connecter</a>`.
  - Pour un utilisateur authentifié : le mot-symbole « 20H-FLE », le lien `<a href="/">Accueil</a>`, le lien `<a href="/compte">Compte</a>`, et un formulaire `<form method="POST" action="/deconnexion">` contenant le champ caché CSRF et un bouton d'action secondaire sobre « Se déconnecter ».
  Les contrôles de déconnexion dupliqués dans le contenu principal des pages `/compte` et `/` sont retirés au profit de cet en-tête unique.
- **Impact** : Unifie l'expérience de navigation sur 100% des pages (accueil, compte, formulaires, pages d'erreurs 404/403), garantit la protection CSRF sur l'action d'en-tête et simplifie les gabarits de pages spécifiques en évitant les doublons visuels.

---

### Question 4 : Traitement visuel accessible des messages d'erreur et du focus clavier (FR-010, FR-014, FR-015, SC-004)

- **Question** : Quels jetons et styles doivent être appliqués aux messages d'erreur de formulaire, aux champs invalides et aux indicateurs de focus clavier, sachant qu'aucune couleur rouge n'existe dans `tokens.css` et que l'orange ne peut pas servir de couleur de texte ?
- **Pourquoi c'est important** : `tokens.css` applique une palette épurée (crème, charbon, orange, sauge, sable) sans nuance de rouge. De plus, FR-010 interdit formellement d'utiliser l'orange en couleur de texte car son contraste sur fond crème n'est que de 2,6:1 (en violation de WCAG AA). L'accessibilité (FR-014, FR-015, SC-004) impose pourtant des erreurs immédiatement repérables et des focus clavier nets avec un contraste supérieur ou égal à 4,5:1.
- **Réponse par défaut proposée** :
  1. Messages d'erreur : le texte des erreurs utilise la couleur charbon (`var(--charbon)` / `var(--texte)`), assurant un contraste élevé de 11,5:1 sur fond crème, associé à une graisse accentuée (`font-weight: 600`), une icône/préfixe textuel distinctif, et un filet d'accentuation latéral orange (`border-left: 3px solid var(--orange)` avec `padding-left: var(--espace-1)`).
  2. Champs de saisie invalides : encadrement avec une bordure contrastée charbon de 2 px ou un liseré orange (`outline: 1px solid var(--orange)`).
  3. Indicateur de focus clavier (`:focus-visible`) : appliquer un contour net et visible de 2 px en couleur charbon avec espacement (`outline: 2px solid var(--charbon); outline-offset: 2px;`) sur tous les éléments interactifs (champs, boutons, liens).
- **Impact** : Respecte l'intégrité de la charte sans introduire de couleur hexadécimale arbitraire non validée, satisfait à 100% les critères d'accessibilité WCAG AA (SC-004) et préserve l'identité visuelle sobre (« Less interface. More focus »).

---

### Question 5 : Périmètre et modalité de vérification des tests automatisés de charte (SC-002, SC-003, FR-019)

- **Question** : Quels répertoires et types de fichiers le test d'absence de valeurs hexadécimales (SC-003) doit-il cibler, et comment le test d'absence de requêtes externes (SC-002) doit-il vérifier les pages servies ?
- **Pourquoi c'est important** : Le dépôt contient déjà des fichiers graphiques vectoriels dans `design/mascot/` (comme `sommeil.svg`) qui contiennent des attributs hexadécimaux (`#7A5236`, `#5A3A25`, etc.). Si le test automatisé analyse récursivement tout le dossier `design/`, il signalera un faux positif bloquant. Pour SC-002, l'introduction d'un navigateur lourd (Playwright/Puppeteer) contreviendrait à la règle de frugalité de la Constitution (Principe I).
- **Réponse par défaut proposée** :
  1. Pour SC-003 (zéro hexadécimal hors `tokens.css`) : le test parcourt l'ensemble des fichiers sources de l'application (`src/**/*.{ts,css,html}` et `public/**/*.{css,html}` ou feuilles de style de production). Il exclut explicitement `design/tokens.css` (définition source autorisée) ainsi que les fichiers multimédias/illustrations du dossier `design/mascot/` (qui relèvent d'une spécification ultérieure).
  2. Pour SC-002 (zéro domaine externe) : le test s'exécute via Supertest sous Vitest en effectuant des requêtes `GET` sur l'ensemble des routes (`/`, `/inscription`, `/connexion`, `/compte`, `/health`, 404) et en inspectant le code HTML rendu et le CSS servi pour s'assurer de l'absence totale de préfixes `http://`, `https://` ou `//` dans les balises `<link>`, `<script>`, `<img>`, ainsi que dans les règles CSS `@import` et `url(...)`.
- **Impact** : Évite les régressions et faux positifs lors de l'exécution de `npm test`, garantit des tests d'intégrité déterministes et ultra-rapides sans dépendance externe lourde, et fournit une validation automatisée incontestable des critères d'acceptation.
