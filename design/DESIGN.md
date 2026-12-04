# Direction artistique et système d'interface — PAWSE

Direction artistique : **Swiss Editorial** — ambitieuse, calme et exigeante.  
Signature officielle : **Le progrès se construit.**

Principe directeur : moins de décoration, plus de sens, de structure et de hiérarchie visuelle. L'interface soutient une pratique régulière et intentionnelle sans jamais détourner l'attention du travail.

> **Documents associés :**
> - Charte de marque, philosophie et voix éditoriale : [`design/BRAND.md`](./BRAND.md)
> - Spécifications de l'emblème PAWSE : [`design/brand/brand-guidelines.md`](./brand/brand-guidelines.md)
> - Variables CSS normatives : [`design/tokens.css`](./tokens.css)

---

## 1. Principes de composition

- **Grilles suisses strictes** : alignements rigoureux, rythmes mesurés, compositions parfois asymétriques lorsque la hiérarchie éditoriale le justifie.
- **Alignement à gauche majoritaire** : titres, textes courants, formulaires, métadonnées et structures de lecture s'ancrent sur une ligne de force claire à gauche.
- **Exploitation intelligente de toute la surface** : le minimalisme consiste à retirer le superflu, pas à enfermer tout le contenu dans une colonne étroite entourée de vide inutile.
- **Typographie et chiffres structurants** : les écarts d'échelle typographique et les mesures temporelles portent la hiérarchie visuelle avant tout contenant décoratif.
- **Séparateurs fins et annotations discrètes** : privilégier les filets en sable (`--trait`), l'espacement structuré et les repères discrets plutôt que l'accumulation de cartes.

### Interdits visuels

- Interfaces SaaS génériques et tableaux de bord administratifs surchargés.
- Accumulation systématique de cartes arrondies.
- Dégradés, glassmorphism et ombres portées décoratives.
- Icônes ou ornements sans fonction directe.
- Espaces vides disproportionnés sans intention éditoriale.
- Multiplication des couleurs, des polices ou des rayons d'arrondi.
- Mascotte omniprésente, félicitations excessives, culpabilisation ou gamification agressive.

---

## 2. Couleurs (voir `design/tokens.css`, source unique)

| Rôle | Token | Valeur | Usage |
|---|---|---|---|
| Fond principal | `--creme` / `--fond` | `#F6F0E5` | Fond principal et surfaces. |
| Charbon | `--charbon` / `--texte` | `#282820` | Texte principal, structure, bordures fortes et contraste. |
| Orange | `--orange` / `--accent` | `#E47B49` | Actions principales, progression importante et état actif (usage rare). |
| Sauge | `--sauge` / `--repos` | `#B2BD99` | Repos, pause structurée et récupération. |
| Sable | `--sable` / `--trait` | `#D5B58F` | Séparateurs fins, éléments secondaires, socle de pause. |
| Texte secondaire | `--charbon-doux` / `--texte-secondaire` | `#5E5C52` | Annotations, dates, indications complémentaires. |

### Contraintes de contraste et discipline

- Le crème domine ; le charbon porte l'ensemble des textes principaux.
- L'orange reste une couleur d'accent rare, jamais omniprésente.
- **Jamais d'orange en couleur de texte** sur fond crème (contraste insuffisant `2,6:1`).
- **Texte sur aplat orange toujours en charbon** (`5,1:1`), jamais en blanc.
- Aucune couleur ni police en dur en dehors de `design/tokens.css`. Pas de nouvelle couleur sans validation.
- Les dérivés `--brun-mascotte` (`#7A5236`) et `--brun-mascotte-fonce` (`#5A3A25`) restent réservés à l'illustration existante `design/mascot/sommeil.svg`.

---

## 3. Typographie

Exclusivement les deux familles auto-hébergées déjà présentes (aucun CDN, aucune requête externe, aucune nouvelle police) :

- **Manrope** (`--police-interface`) : titres éditoriaux (`800`), structure et actions (`600`), texte courant (`400`).
- **JetBrains Mono** (`--police-chiffres`) : minuteur, durées, cumuls, pourcentages et repères chiffrés (`300` à `400`, chiffres tabulaires `tabular-nums`).

### Hiérarchie attendue

- **Titres éditoriaux** : contraste d'échelle affirmé, approche légèrement resserrée (`--approche-titre`).
- **Titres de section** : hiérarchie structurée sans surcharge visuelle.
- **Texte courant** : sobre, lisible, longueur de ligne maîtrisée (`--largeur-lecture`).
- **Annotations** : discrètes (`12` à `14 px`), éventuellement en petites capitales espacées (`--approche-annotation`).
- **Chiffres monumentaux** : utilisés comme éléments graphiques principaux pour le minuteur et les mesures clés.

---

## 4. Composants

- **Bouton principal** : fond orange (`--orange`), texte charbon (`--texte-sur-accent`), rayon `4 px` (`--rayon-bouton`). Survol : fond charbon, texte crème.
- **Bouton secondaire** : fond transparent, contour charbon `1,5 px` (`--filet-fort`). Survol : fond sable (`--sable`), texte charbon.
- **Séparateurs** : filet fin `1 px` (`--filet-fin`) couleur sable (`--trait`).
- **États interactifs** : chaque élément interactif dispose d'états distincts (`repos`, `survol`, `actif`, `focus-visible`, `désactivé`).
- **Textes d'interface** : français concis, calme et utile, aligné sur la voix définie dans `design/BRAND.md`.

---

## 5. Écrans

### Focus / Minuteur

- **Expérience immersive plein écran** (`100vw × 100dvh`) exploitant intelligemment toute la surface disponible.
- **Minuteur monumental** en JetBrains Mono Light, élément visuel dominant de l'écran.
- **Composition éditoriale** avec hiérarchie claire entre compétence active, état de session, temps écoulé et progression.
- **Aucune navigation ni pied de page global** pendant le Focus.
- **Aucun élément superflu** : pas de carte décorative, pas de graphique accessoire, pas d'emblème répété, pas de mascotte pendant l'effort actif.
- **Mode Deep Focus** : masque les informations secondaires tout en restant immédiatement réversible au clavier (`D`, `Échap`) sans jamais piéger l'utilisateur.

### Pause (Break)

- **Univers visuel plus doux et distinct du Focus**, reposant sur la sauge (`--sauge`) et le crème (`--creme`).
- **Composition asymétrique** : colonne de contenu (indication de pause, minuteur de repos, message calme, progression vers 20 h, commandes *Reprendre le travail* et *Terminer la journée*) et zone dédiée en sauge.
- **Présence du teckel** : le visuel existant [`design/mascot/sommeil.svg`](./mascot/sommeil.svg) est pertinent dans cet espace de récupération, posé sur un socle sable (`--sable`).

### Autres pages (Accueil, Compétences, Fiches, Formulaires, Compte)

- Conserver la même identité **Swiss Editorial** sur toutes les pages.
- Privilégier les compositions éditoriales (en-têtes structurés, grilles rigoureuses, séparateurs fins, contrastes typographiques) plutôt que de transformer chaque information en carte.
- Garder une lecture claire, calme et réactive sur l'ensemble des écrans.

---

## 6. Emblème de marque et illustration de pause

- **Emblème PAWSE** : teckel en profil latéral orienté vers la droite, en mouvement, monoline continu sans remplissage, système *symbol-primary*. Les spécifications géométriques et les 4 déclinaisons attendues sont définies dans [`design/brand/brand-guidelines.md`](./brand/brand-guidelines.md). **Le dessin maître SVG reste en attente de validation humaine.**
- **Illustration de pause (`design/mascot/sommeil.svg`)** : réservée aux espaces de pause et de récupération. Elle n'est pas destinée à être omniprésente sur toutes les pages ni affichée pendant une session Focus active.

---

## 7. Animations

- Uniquement fonctionnelles : transitions douces (`--duree-transition`), bascules d'état du minuteur, apparition sobre des écrans secondaires.
- Aucune animation infinie ni pulsation décorative.
- Respect systématique de `@media (prefers-reduced-motion: reduce)`.

---

## 8. Accessibilité et responsive design

### Accessibilité (WCAG 2.2 AA)

- Contrastes conformes sur tous les états (texte ≥ `4,5:1`, grands textes et composants UI ≥ `3:1`).
- Indicateur de focus clavier visible (`:focus-visible`) jamais supprimé.
- Navigation intégrale au clavier, libellés explicites, structure de titres cohérente et régions `aria-live="polite"` non intrusives pour les transitions du minuteur.
- Cibles tactiles confortables (`--cible-tactile-min: 44px`).

### Responsive comme recomposition

Le responsive doit **recomposer la grille et les proportions** selon l'écran, et non simplement réduire la taille des éléments.

**Matrice minimale de validation :**

| Catégorie | Résolution minimale à vérifier | Attendus clés |
|---|---|---|
| Mobile compact | `360 × 800` | Zéro scroll horizontal, hiérarchie lisible, commandes accessibles au pouce, Focus immersif. |
| Mobile standard | `390 × 844` | Recomposition en une colonne fluide, chronomètre calibré sans débordement. |
| Tablette | `768 × 1024` | Passage progressif en grilles structurées, Break équilibré. |
| Petit desktop | `1024 × 768` | Exploitation de la largeur, compositions asymétriques lisibles. |
| Desktop | `1440 × 900` | Grilles éditoriales complètes, marges maîtrisées, Focus monumental. |
| Grand écran | `1920 × 1080` | Contrôle des longueurs de ligne, équilibre des masses sans vide périphérique excessif. |

**Règles transverses :**

- Aucune barre de défilement horizontale involontaire sur aucune résolution.
- Le Focus reste pleinement immersif et équilibré sur toutes les tailles d'écran.
