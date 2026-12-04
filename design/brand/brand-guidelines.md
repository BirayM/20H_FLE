# Guide de l'emblème — PAWSE

Spécifications techniques et règles d'application de l'emblème **PAWSE**.  
Ce document complète la charte générale [`design/BRAND.md`](../BRAND.md) et sert de cahier des charges pour le dessin vectoriel maître et ses déclinaisons.

> **Statut de production : EN ATTENTE DE DESSIN ET DE VALIDATION HUMAINE.**  
> Aucun fichier SVG maître n'a été généré de façon approximative. Les fichiers listés dans la section 5 devront être produits à partir d'un tracé vectoriel soigné, vérifié optiquement et validé avant mise en production.

---

## 1. Positionnement du système : *Symbol-Primary*

Le système d'identité de PAWSE est **symbol-primary** :

- **Autonomie du symbole** : l'emblème du teckel doit pouvoir exister et être reconnu **seul** (icône d'application, favicon, repère d'en-tête discret, sceau éditorial).
- **Accompagnement typographique facultatif** : le mot-symbole **PAWSE** (composé en `Manrope`, graisse `800`, approche légèrement ouverte) peut accompagner le symbole dans les supports éditoriaux ou les en-têtes complets.
- **Non-dépendance** : le nom ne doit jamais être indispensable à l'identification du symbole.

---

## 2. Caractéristiques du symbole

Le symbole principal représente un **teckel** traité comme un véritable emblème géométrique et éditorial — et non comme une mascotte illustrée ou animée.

### Exigences de forme

- **Orientation :** profil latéral strict, orienté **vers la droite** (sens de lecture et de progression).
- **Posture :** en mouvement, évoquant la marche régulière et intentionnelle.
- **Style :** **monoline** épuré.
- **Continuité :** une **ligne continue** autant que possible, réduisant les ruptures de tracé au strict nécessaire.
- **Remplissage :** **aucun remplissage** (`fill="none"`).
- **Trait :** épaisseur constante et cohérente sur l'ensemble du dessin.
- **Terminaisons :** extrémités et jonctions arrondies (`stroke-linecap="round"`, `stroke-linejoin="round"`).

### Anatomie synthétique

- **Corps :** allongé et équilibré, signature immédiate de la silhouette du teckel.
- **Pattes :** courtes, suggérant un pas en avant sans surcharge de détail.
- **Tête :** légèrement relevée, attitude calme, attentive et déterminée.
- **Queue :** discrète, dans le prolongement naturel du dos.
- **Sobriété absolue :** aucun collier, aucun œil détaillé caricatural, aucun accessoire, aucune ombre portée.

---

## 3. Grille de construction et proportions de référence

| Paramètre | Spécification de départ | Notes d'ajustement |
|---|---|---|
| **Grille de travail** | `1000 × 600` unités (`viewBox="0 0 1000 600"`) | Permet un placement précis sans décimales complexes. |
| **Ratio indicatif du symbole** | `2,2 : 1` (largeur / hauteur) | À équilibrer optiquement dans la grille `1000 × 600`. |
| **Épaisseur indicative du trait** | `4 %` de la largeur du symbole (~`36` à `40` unités sur une largeur utile de `900`–`1000`) | Ajuster optiquement après les premiers essais sur grand et petit format. |
| **Terminaisons SVG** | `stroke-linecap="round"` et `stroke-linejoin="round"` | Garantit un tracé doux mais rigoureux. |
| **Attributs de couleur** | `stroke="currentColor"` sur le SVG maître (ou jeton dédié) | Facilite les déclinaisons à partir d'un tracé unique. |

> **Ajustement optique obligatoire :** les valeurs `2,2:1` et `4 %` constituent le point de départ géométrique. Les courbes de l'oreille, du dos, du museau et du pas doivent être corrigées à l'œil pour préserver la lisibilité à petite taille comme à grande échelle.

---

## 4. Déclinaisons attendues

**Règle d'unicité :** toutes les déclinaisons doivent provenir du **même dessin maître**. La seule adaptation autorisée sur la version compacte concerne la compensation optique de l'épaisseur du trait (et éventuellement une simplification mineure de courbe si nécessaire sous `24 px`) afin de préserver la netteté.

| # | Déclinaison | Trait | Fond | Usage principal | Statut |
|---|---|---|---|---|---|
| 1 | **Principale claire** | Charbon (`#282820`) | Crème (`#F6F0E5`) | En-têtes, supports éditoriaux, documents clairs. | En attente |
| 2 | **Inversée sombre** | Crème (`#F6F0E5`) | Charbon (`#282820`) | Surfaces inversées, bannières sombres, badges foncés. | En attente |
| 3 | **Accent éditorial** | Orange (`#E47B49`) | Crème (`#F6F0E5`) | Marquage éditorial ponctuel à échelle lisible (jamais micro-élément). | En attente |
| 4 | **Compacte (Favicon / App Icon)** | Charbon sur crème ou Crème sur charbon | Carré `1:1` centré optiquement | Favicon navigateur (`16 px`, `32 px`), icône d'application (`180 px`, `512 px`). | En attente |

---

## 5. Architecture cible des fichiers (post-validation)

Une fois le dessin maître conçu et validé humainement, les fichiers seront déposés dans `design/brand/` :

```text
design/brand/
├── brand-guidelines.md          # Présent document (spécifications)
├── pawse-emblem-master.svg      # Source maîtresse vectorielle (1000 × 600, currentColor) — À CRÉER
├── pawse-emblem-charcoal.svg    # Déclinaison 1 : Charbon sur crème — À CRÉER
├── pawse-emblem-cream.svg       # Déclinaison 2 : Crème sur charbon — À CRÉER
├── pawse-emblem-orange.svg      # Déclinaison 3 : Orange sur crème — À CRÉER
└── pawse-emblem-compact.svg     # Déclinaison 4 : Version compacte / favicon — À CRÉER
```

---

## 6. Zone de protection, tailles minimales et interdits

### Zone de protection

- Conserver autour de l'emblème une zone libre minimale équivalente à **2× l'épaisseur du trait** sur les quatre côtés (soit `~8 %` de la largeur du symbole).
- Aucun texte, filet ou bord de conteneur ne doit pénétrer cette marge.

### Tailles minimales recommandées

- **Emblème standard (web) :** largeur minimale `40 px`.
- **En dessous de `32 px` :** basculer impérativement sur la **version compacte** (épaisseur compensée optiquement).

### Usages interdits

- Ne pas remplir l'intérieur du tracé monoline.
- Ne pas retourner le teckel vers la gauche.
- Ne pas déformer le ratio hauteur/largeur.
- Ne pas ajouter d'ombre portée, de dégradé, de texture, de collier ou d'élément caricatural.
- Ne pas répéter l'emblème en motif décoratif, notamment dans l'écran Focus.
- Ne pas utiliser l'orange sur un fond autre que le crème (ou hors contraste contrôlé).

---

## 7. Articulation avec `design/mascot/sommeil.svg`

- `design/mascot/sommeil.svg` est une **illustration éditoriale de repos** (teckel endormi, palette brun/crème), distincte de l'emblème monoline de marque.
- Elle reste conservée dans `design/mascot/sommeil.svg` et s'utilise uniquement dans les espaces de **pause / récupération** (ex. écran Break sur fond sauge/sable) et dans les rares moments dédiés validés.
- Elle ne doit **jamais** remplacer l'emblème de marque ni être répétée de façon systématique sur les écrans fonctionnels ou pendant une session Focus active.

---

## 8. Critères de validation humaine avant finalisation

Avant de marquer l'emblème comme finalisé et d'intégrer les SVG dans l'application, vérifier :

- [ ] Reconnaissance immédiate de la silhouette du teckel en mouvement vers la droite sans le nom PAWSE.
- [ ] Continuité et fluidité du trait monoline (`fill="none"`, `round` caps/joins).
- [ ] Équilibre optique des proportions sur la grille `1000 × 600` (autour de `2,2:1` et trait `~4 %`).
- [ ] Lisibilité vérifiée à `16 px`, `32 px`, `48 px`, `120 px` et grand format.
- [ ] Validation des 4 déclinaisons dérivées strictement du dessin maître unique.
