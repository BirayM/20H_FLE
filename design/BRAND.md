# Charte de marque — PAWSE

Source de vérité de l'identité de marque **PAWSE**.  
Ce document définit la philosophie, la direction artistique, la voix éditoriale, les fondations visuelles et les règles d'usage de la marque. Les règles d'application d'interface vivent dans [`design/DESIGN.md`](./DESIGN.md), les spécifications techniques de l'emblème dans [`design/brand/brand-guidelines.md`](./brand/brand-guidelines.md), et les variables CSS normatives dans [`design/tokens.css`](./tokens.css).

> **Note de contexte :** le dépôt et certaines routes/vues historiques portent le nom technique **20H-FLE**. L'identité de marque cible est **PAWSE**. Toute évolution éditoriale ou visuelle doit s'aligner sur cette charte sans rompre la compatibilité fonctionnelle ni les contrats existants tant qu'une migration explicite des vues n'est pas planifiée.

---

## 1. Philosophie et positionnement

**Signature officielle :**

> **Le progrès se construit.**

PAWSE n'est pas un simple minuteur ni un outil de productivité générique. C'est un environnement conçu pour aider l'utilisateur à bâtir son identité par une pratique régulière, mesurable et intentionnelle.

L'expression anglaise *« You are what you practice »* peut servir de référence conceptuelle secondaire dans la réflexion produit ou éditoriale, mais elle ne remplace jamais la signature française officielle dans l'interface.

---

## 2. Direction artistique : Swiss Editorial

PAWSE adopte une direction **Swiss Editorial** — ambitieuse, calme et exigeante.  
L'interface traduit cette discipline : moins de décoration, plus de sens, de structure et de hiérarchie visuelle.

### Principes visuels

- **Composition éditoriale** inspirée du design suisse : grilles strictes, alignements rigoureux et compositions volontairement asymétriques lorsque la hiérarchie le justifie.
- **Typographie expressive** fondée sur de forts contrastes d'échelle plutôt que sur la multiplication de couleurs ou d'effets.
- **Chiffres comme éléments graphiques** : les durées, cumuls et mesures importantes structurent la page.
- **Repères discrets** : annotations sobres, séparateurs fins et hiérarchie spatiale maîtrisée.
- **Alignement à gauche majoritaire** pour les titres, textes, métadonnées et structures de lecture.
- **Exploitation intelligente de toute la surface disponible** : minimalisme sans vide périphérique inutile.

### À éviter absolument

- Esthétique SaaS générique ou tableaux de bord administratifs uniformes.
- Accumulation de cartes répétitives là où une grille, un filet et un contraste typographique suffisent.
- Dégradés, glassmorphism et ombres portées systématiques.
- Ornements ou icônes décoratives sans fonction directe.
- Espaces vides disproportionnés confondus avec du minimalisme.
- Multiplication des couleurs, des polices ou des rayons d'arrondi.
- Mascotte omniprésente sur chaque écran.
- Félicitations excessives, culpabilisation ou gamification agressive.

---

## 3. Personnalité et voix éditoriale

### Personnalité

- **Ambitieuse** — elle prend l'apprentissage au sérieux.
- **Calme** — elle apaise l'environnement de travail.
- **Disciplinée** — chaque élément a une raison d'être.
- **Éditoriale** — elle privilégie la clarté, la justesse et le rythme typographique.
- **Intentionnelle** — rien n'est laissé au hasard ni rempli par réflexe.

### Voix et ton

- **Langue principale :** français (`lang="fr"`).
- **Style :** phrases courtes, utiles, naturelles, voix active.
- **Posture :** respectueuse et sobre — ni ton infantilisant, ni enthousiasme artificiel, ni culpabilisation en cas d'interruption ou de séance courte.

| À privilégier | À éviter |
|---|---|
| *« Le progrès se construit. »* | *« Super ! Continue comme ça champion ! »* |
| *« Séance enregistrée. »* | *« Bravo !! Vous avez tout déchiré ! »* |
| *« Une séance requiert au moins 1 minute de pratique. »* | *« Oups, c'est un peu court, réessayez ! »* |
| *« Prenez un moment pour respirer. »* | *« Pause méritée ! Profitez-en bien ! »* |

---

## 4. Palette de couleurs

La palette existante dans [`design/tokens.css`](./tokens.css) est conservée comme base unique. Aucune couleur arbitraire ne doit être introduite en dehors de `tokens.css`.

| Rôle | Token | Hex | Usage |
|---|---|---|---|
| Fond principal | `--creme` (`--fond`) | `#F6F0E5` | Fond principal et surfaces. |
| Charbon | `--charbon` (`--texte`) | `#282820` | Texte principal, structure, bordures fortes et contraste. |
| Orange | `--orange` (`--accent`) | `#E47B49` | Actions principales et progression importante (usage rare). |
| Sauge | `--sauge` (`--repos`) | `#B2BD99` | Repos, pause structurée et récupération. |
| Sable | `--sable` (`--trait`) | `#D5B58F` | Séparateurs fins, éléments secondaires et socle visuel. |
| Texte secondaire | `--charbon-doux` (`--texte-secondaire`) | `#5E5C52` | Annotations, métadonnées et informations complémentaires. |

### Règles strictes d'utilisation

1. **Dominance du crème et du charbon** : la lisibilité repose d'abord sur le contraste charbon sur crème.
2. **Parcimonie de l'orange** : l'orange est réservé aux actions principales, à la progression majeure et aux repères d'état actifs. Il ne doit jamais devenir omniprésent.
3. **Accessibilité du contraste** :
   - **Jamais** d'orange comme couleur de texte sur fond crème (contraste insuffisant : `2,6:1`).
   - Texte sur aplat orange toujours en **charbon** (`5,1:1`), jamais en blanc.
4. **Dérivés illustrés** : `--brun-mascotte` (`#7A5236`) et `--brun-mascotte-fonce` (`#5A3A25`) restent réservés exclusivement aux illustrations éditoriales existantes (`design/mascot/sommeil.svg`).

---

## 5. Typographie

PAWSE conserve **exclusivement** les deux familles déjà présentes et auto-hébergées (aucun CDN, aucune police additionnelle) :

- **Manrope** (`--police-interface`) : titres éditoriaux (`800`), structure et commandes (`600`), texte courant (`400`).
- **JetBrains Mono** (`--police-chiffres`) : minuteur, durées, cumuls, pourcentages et mesures temporelles (`300` à `400`, chiffres tabulaires `tabular-nums`).

### Hiérarchie typographique

| Niveau | Famille | Graisse | Rôle |
|---|---|---|---|
| **Monumental** | JetBrains Mono | `300` | Minuteur Focus et pause plein écran, chiffres clés à valeur graphique. |
| **Titre éditorial (Display / H1)** | Manrope | `800` | Titre principal de page, fort contraste d'échelle, approche légèrement resserrée. |
| **Titre de section (H2 / H3)** | Manrope | `800` / `600` | Structuration claire des blocs de contenu. |
| **Texte courant** | Manrope | `400` | Lecture sobre, longueur de ligne maîtrisée, interlignage confortable (`1.6`). |
| **Interface & actions** | Manrope | `600` | Navigation, libellés de champs, boutons. |
| **Annotations & métadonnées** | Manrope / JetBrains Mono | `600` / `400` | Indications discrètes, repères de grille, horodatages. |

---

## 6. Système de marque : emblème PAWSE et illustration de pause

PAWSE distingue strictement deux registres graphiques :

1. **L'emblème de marque (système *symbol-primary*)** :
   - Un **teckel en profil latéral orienté vers la droite**, en mouvement (posture de marche), dessiné en **monoline** continu sans remplissage, à extrémités et jonctions arrondies, sans accessoire ni caricature.
   - Le symbole doit être reconnaissable seul ; le nom **PAWSE** peut l'accompagner dans les supports éditoriaux sans être obligatoire.
   - **Statut actuel :** spécifications formalisées dans [`design/brand/brand-guidelines.md`](./brand/brand-guidelines.md) — **dessin maître SVG en attente de réalisation graphique et de validation humaine**.
2. **L'illustration éditoriale de pause (`design/mascot/sommeil.svg`)** :
   - Illustration existante du teckel endormi, réservée aux moments de repos et de récupération (écran Pause / Break).
   - Elle n'est **jamais** affichée pendant le travail actif (écran Focus) et ne doit pas devenir une mascotte omniprésente sur l'ensemble des pages.

---

## 7. Gouvernance documentaire

| Fichier | Rôle |
|---|---|
| `design/BRAND.md` | Identité de marque, philosophie, ton, palette, typographie et principes Swiss Editorial. |
| `design/brand/brand-guidelines.md` | Spécifications géométriques, déclinaisons et règles d'usage de l'emblème PAWSE. |
| `design/DESIGN.md` | Traduction système pour l'interface, les écrans (Focus, Pause, pages secondaires), les composants et le responsive. |
| `design/tokens.css` | Source CSS unique des variables de couleurs, typographie, espacements, grille et transitions. |
| `.opencode/skills/pawse-ui-design/SKILL.md` | Directives opérationnelles appliquées automatiquement lors des conceptions et revues UI. |
