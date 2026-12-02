# Recherche Technique : Habillage et système de design des pages existantes

**Feature**: `003-design-system-styling`  
**Date**: 2026-12-02  
**Statut**: Validé  

Ce document recense les études techniques, analyses comparatives et décisions d'architecture retenues pour habiller l'ensemble des pages existantes de l'application conformément à la charte graphique (`design/DESIGN.md`), aux jetons de design (`design/tokens.css`) et aux principes fondamentaux de la Constitution (notamment le Principe I Simplicité, le Principe III SSR-First, le Principe V Accessibilité et le Principe VII Direction Artistique).

---

## 1. Organisation des feuilles de style et application des jetons de design

### Contexte
Les critères FR-001, FR-007, FR-008 et SC-003 exigent que toutes les couleurs, polices, espacements et arrondis proviennent exclusivement de `design/tokens.css`, chargé par toutes les pages, sans qu'aucune couleur hexadécimale n'apparaisse dans les feuilles de style ou gabarits en dehors de ce fichier.  
Cependant, `design/tokens.css` est un dictionnaire pur de déclarations de variables personnalisées `:root` (couleurs, typographie, espacements). Il ne contient aucune règle de style pour les balises HTML (`body`, `header`, `nav`, `main`, `h1`, `form`, `button`, `input`, etc.).

### Décision
- Conserver `design/tokens.css` dans son rôle de source unique, déclarative et immuable des variables de design `:root`.
- Créer une feuille de style applicative dédiée `public/css/app.css` qui consomme exclusivement ces variables via `var(--...)`.
- Lier les deux feuilles de style dans l'en-tête `<head>` du gabarit commun partagé (`renderLayout`) :
  ```html
  <link rel="stylesheet" href="/tokens.css">
  <link rel="stylesheet" href="/css/app.css">
  ```
- Bannir rigoureusement toute valeur hexadécimale (`#[0-9a-fA-F]{3,8}`) de `public/css/app.css`, des vues TypeScript (`src/views/**/*.ts`) et de tout autre fichier de l'application.

### Rationale
- Séparation nette des responsabilités : les jetons représentent le contrat de marque immuable, tandis que `app.css` applique ces jetons aux composants HTML concrets.
- Élimine tout CSS "inline" (`style="..."`) ou dispersé dans les chaînes de template TypeScript, facilitant la maintenabilité et la lisibilité du code (Principe VI).
- Permet une validation automatisée simple et déterministe de la règle zéro hexadécimal (SC-003) via une simple expression régulière sur le répertoire des styles applicatifs et des vues.

### Alternatives considérées
- *Concaténer directement les règles CSS dans `design/tokens.css`* : Rejeté car cela altérerait le fichier de charte validé et mélangerait le dictionnaire de jetons avec les règles de mise en page.
- *Utiliser un préprocesseur CSS (Sass, Less, Tailwind, PostCSS)* : Rejeté formellement en vertu du Principe I (Simplicité et Frugalité) et de la consigne utilisateur ; le CSS natif moderne avec variables CSS (`custom properties`), flexbox et media queries répond à 100% des besoins sans aucun outil de compilation supplémentaire.
- *Injecter des balises `<style>` dynamiques dans les composants TypeScript* : Rejeté car cela alourdit chaque payload HTML, empêche la mise en cache HTTP par le navigateur et complique l'audit de conformité.

---

## 2. Emplacement et distribution HTTP des fichiers statiques et polices

### Contexte
Les critères FR-001, FR-005, SC-001 et SC-002 imposent que toutes les pages chargent la feuille de style, que les polices Manrope et JetBrains Mono soient servies localement, et qu'aucune requête externe vers un CDN ou domaine tiers ne soit émise.  
Actuellement, l'application Express dans `src/app.ts` ne sert aucun fichier statique.

### Décision
- Activer le middleware natif `express.static` dans `src/app.ts` pour servir le répertoire `public/` :
  ```typescript
  import path from "node:path";
  // Distribution des actifs statiques (CSS applicatif, polices WOFF2)
  app.use(express.static(path.join(process.cwd(), "public")));
  ```
- Exposer également `design/tokens.css` à la racine HTTP `/tokens.css` via un middleware dédié ou un point de montage statique ciblé :
  ```typescript
  app.use("/tokens.css", express.static(path.join(process.cwd(), "design", "tokens.css")));
  ```
- Arborescence des fichiers publics créés :
  ```text
  public/
  ├── css/
  │   └── app.css
  └── fonts/
      ├── manrope-latin-400-normal.woff2
      ├── manrope-latin-600-normal.woff2
      ├── manrope-latin-800-normal.woff2
      └── jetbrains-mono-latin-300-normal.woff2
  ```
- Définir des en-têtes HTTP de mise en cache appropriés pour les fichiers statiques immuables (ex: polices) tout en autorisant la revalidation immédiate en développement.

### Rationale
- `express.static` fait partie intégrante d'Express 5 (déjà présent dans les dépendances du projet), n'ajoutant donc aucune nouvelle dépendance runtime (Principe I).
- L'utilisation de `path.join(process.cwd(), ...)` garantit la compatibilité quel que soit le contexte d'exécution (développement avec `tsx`, production compilée avec `dist/server.js`, ou suite de tests `vitest`).
- L'arborescence `public/` est le standard de l'industrie pour les actifs statiques web, garantissant une séparation physique claire entre le code source TypeScript (`src/`) et les ressources servies au navigateur.

### Alternatives considérées
- *Servir les polices en Base64 intégrées dans le CSS* : Rejeté car cela augmenterait la taille du fichier CSS de plus de 150 Ko et bloquerait le rendu initial de la page (FCP critique).
- *Placer les polices dans `design/`* : Rejeté pour préserver `design/` comme répertoire documentaire de référence de l'équipe de conception, et réserver `public/` aux fichiers servis publiquement par le serveur HTTP.

---

## 3. Auto-hébergement des polices Manrope et JetBrains Mono

### Contexte
La direction artistique (`design/DESIGN.md`) et la constitution (Principe VII) imposent l'usage strict de :
- **Manrope** : titres (graisse 800) et interface (graisses 400 et 600).
- **JetBrains Mono** : chronomètre, durées, données chiffrées et temporelles (graisse 300 / Light ou 400).  
Le critère FR-005 et SC-002 interdisent formellement tout appel à des services tiers (ex: Google Fonts).

### Décision
- Intégrer les fichiers binaires des polices au format moderne **WOFF2** sous licence libre SIL Open Font License directement dans le répertoire `public/fonts/`.
- Déclarer les règles `@font-face` au sommet de `public/css/app.css` avec des chemins relatifs locaux :
  ```css
  @font-face {
    font-family: "Manrope";
    font-style: normal;
    font-weight: 400;
    font-display: swap;
    src: url("/fonts/manrope-latin-400-normal.woff2") format("woff2");
  }
  @font-face {
    font-family: "Manrope";
    font-style: normal;
    font-weight: 600;
    font-display: swap;
    src: url("/fonts/manrope-latin-600-normal.woff2") format("woff2");
  }
  @font-face {
    font-family: "Manrope";
    font-style: normal;
    font-weight: 800;
    font-display: swap;
    src: url("/fonts/manrope-latin-800-normal.woff2") format("woff2");
  }
  @font-face {
    font-family: "JetBrains Mono";
    font-style: normal;
    font-weight: 300 400;
    font-display: swap;
    src: url("/fonts/jetbrains-mono-latin-300-normal.woff2") format("woff2");
  }
  ```
- Respecter les définitions de familles de polices définies dans `tokens.css` avec leurs polices système de secours (`system-ui, sans-serif` pour Manrope ; `ui-monospace, monospace` pour JetBrains Mono).

### Rationale
- Format WOFF2 : offre la compression la plus élevée (jusqu'à 30% plus compact que WOFF standard) et est universellement pris en charge par tous les navigateurs modernes.
- `font-display: swap` : assure que le texte reste immédiatement lisible avec la police système de secours pendant le chargement instantané de la police locale, évitant tout flash de texte invisible (FOIT).
- Zéro dépendance npm : les fichiers WOFF2 sont déposés sous forme d'actifs statiques autonomes, sans package supplémentaire.
- Autonomie complète, conformité RGPD intégrale (zéro fuite d'IP vers un tiers) et fonctionnement 100% garanti hors-ligne (Principe VII et Clarification Q2).

### Alternatives considérées
- *Utiliser les polices système sans importer de polices personnalisées* : Rejeté car la charte graphique et la spécification exigent expressément Manrope et JetBrains Mono pour l'identité de marque.
- *Importer les polices via Google Fonts CDN* : Rejeté formellement car violerait le Principe VII et le critère SC-002 (zéro domaine externe).

---

## 4. Refonte du gabarit commun (`renderLayout`) et navigation unifiée

### Contexte
Actuellement :
- `renderLayout` dans `src/views/common/layout.ts` n'accepte que `{ title, content }`. Il ne produit pas d'en-tête ni de navigation.
- `renderHomePage` (`src/views/home.ts`) et `renderNotFoundPage` (`src/views/not-found.ts`) génèrent chacun leur propre structure HTML complète (`<!DOCTYPE html>...`) de manière autonome sans passer par `renderLayout`.
- Les actions de déconnexion et d'accès aux pages sont dupliquées de façon hétérogène dans le corps de chaque vue.  
L'exigence FR-001, FR-002 et FR-003 impose un gabarit HTML commun partagé par toutes les pages, avec un en-tête sobre affichant le mot-symbole textuel « 20H-FLE » et une zone de navigation adaptée au statut de session.

### Décision
- Enrichir l'interface `LayoutOptions` dans `src/views/common/layout.ts` :
  ```typescript
  export interface LayoutOptions {
    readonly title: string;
    readonly content: string;
    readonly currentUser?: {
      readonly email: string;
    } | null;
    readonly csrfToken?: string;
  }
  ```
- Intégrer l'en-tête commun directement dans `renderLayout` :
  - **Mot-symbole** : un lien textuel sobre `<a href="/" class="site-brand">20H-FLE</a>`.
  - **Navigation visiteur (non connecté)** :
    - Liens : `<a href="/">Accueil</a>`, `<a href="/inscription">S'inscrire</a>`, `<a href="/connexion">Se connecter</a>`.
  - **Navigation utilisateur authentifié** :
    - Liens : `<a href="/">Accueil</a>`, `<a href="/compte">Compte</a>`.
    - Formulaire d'action sécurisé :
      ```html
      <form method="POST" action="/deconnexion" class="nav-logout-form">
        <input type="hidden" name="_csrf" value="...">
        <button type="submit" class="btn btn-secondary">Se déconnecter</button>
      </form>
      ```
- Harmoniser toutes les vues existantes (`renderHomePage`, `renderRegisterPage`, `renderLoginPage`, `renderAccountPage`, `renderNotFoundPage`, `renderForbiddenPage`) pour qu'elles délèguent systématiquement leur rendu à `renderLayout`.
- Retirer les formulaires de déconnexion redondants situés dans le corps principal des pages `/` et `/compte`.

### Rationale
- Centralisation absolue : une seule structure HTML parente pour 100% des pages (DRY).
- Garantit la protection anti-CSRF sur l'action de déconnexion d'en-tête via le champ masqué `_csrf` obligatoire (Principe IV).
- Élimine la duplication de code et garantit qu'aucune page ne s'écarte de la charte visuelle commune.

### Alternatives considérées
- *Laisser chaque vue gérer son propre en-tête* : Rejeté car source de divergences stylistiques et d'oublis de sécurité.
- *Utiliser un lien simple `<a href="/deconnexion">`* : Rejeté formellement car les déconnexions via méthode HTTP GET sont vulnérables aux attaques par pré-chargement et violent le Principe IV de la Constitution (toute mutation d'état exige POST + CSRF).

---

## 5. Accessibilité visuelle, formulaires et absence de couleur rouge

### Contexte
La charte graphique (`design/DESIGN.md`) et `tokens.css` définissent une palette épurée : crème (`#F6F0E5`), charbon (`#282820`), orange (`#E47B49`), sauge (`#B2BD99`) et sable (`#D5B58F`).  
Il n'existe aucune nuance de rouge dans la charte.  
De plus, le critère FR-010 stipule : *« La couleur orange NE DOIT JAMAIS être employée comme couleur de texte sur l'interface »* car son ratio de contraste sur fond crème est de seulement 2,6:1, ce qui enfreint la norme WCAG AA (seuil minimal de 4,5:1).  
Pourtant, les formulaires d'inscription et de connexion doivent présenter des messages d'erreur immédiatement identifiables, lisibles et accessibles (FR-014, SC-004, SC-006).

### Décision
- **Messages d'erreur** :
  - Couleur du texte : couleur charbon standard `var(--texte)` (`var(--charbon)`), offrant un ratio de contraste exceptionnel de 11,5:1 sur fond crème.
  - Mise en valeur typographique et sémantique : graisse accentuée (`font-weight: 600`), corps lisible (`var(--taille-interface)` ou 14 px), attributs `role="alert"` et liaison `aria-describedby` vers l'élément de formulaire.
  - Marqueur visuel fort : bordure latérale gauche épaisse de 3 px couleur orange (`border-left: 3px solid var(--orange)`) accompagnée d'un espacement intérieur (`padding-left: var(--espace-1)`), ou encadrement discret sans fond coloré agressif.
- **Champs de saisie en erreur** :
  - Mise en exergue du champ fautif via une bordure accentuée en couleur charbon de 2 px ou un trait orange, sans dégradation du contraste du texte saisi.
  - Présence de l'attribut standard `aria-invalid="true"`.
- **Indicateur de focus clavier visible (`:focus-visible`)** :
  - Appliquer à tous les éléments interactifs (champs `<input>`, boutons `<button>`, liens `<a>`) un contour contrasté et net :
    ```css
    :focus-visible {
      outline: 2px solid var(--charbon);
      outline-offset: 2px;
    }
    ```
- **Libellés de formulaire** :
  - Balise `<label for="...">` systématiquement visible au-dessus de chaque champ, en graisse 600, associée de façon biunivoque à l'attribut `id` du champ.

### Rationale
- Respecte scrupuleusement la règle fondamentale d'intégrité de la charte : zéro couleur rouge inventée, zéro couleur hexadécimale sauvage.
- Garantit un ratio de contraste largement supérieur à l'exigence de 4,5:1 (11,5:1 pour charbon sur crème, 5,1:1 pour charbon sur orange).
- L'accessibilité universelle (Principe V) est respectée tant pour les utilisateurs voyants (repérage immédiat par le filet orange et la graisse) que pour les utilisateurs de lecteurs d'écran (vocalisation via ARIA).

### Alternatives considérées
- *Ajouter une variable `--rouge: #D32F2F` dans les fichiers CSS* : Rejeté formellement car cela violerait la consigne utilisateur et la Constitution (aucune nouvelle couleur sans validation de la direction artistique).
- *Utiliser du texte orange pour les erreurs* : Rejeté car violerait FR-010 et la conformité WCAG AA (2,6:1 < 4,5:1).

---

## 6. Composants boutons et respect du mouvement (`prefers-reduced-motion`)

### Contexte
La direction artistique définit deux styles stricts de boutons :
- **Bouton principal** : fond orange (`--orange`), texte charbon (`--charbon`), angles à 4 px (`--rayon-bouton`). Au survol : fond charbon, texte crème.
- **Bouton secondaire** : contour charbon de 1,5 px, fond transparent ou neutre. Au survol : fond sable (`--sable`).  
Les critères FR-017 et SC-007 imposent que les transitions soient strictement restreintes aux boutons et que leur durée bascule à 0 ms lorsque la préférence utilisateur `prefers-reduced-motion: reduce` est active.

### Décision
- Implémenter les styles de boutons dans `public/css/app.css` en s'appuyant sur les classes `.btn`, `.btn-primary` et `.btn-secondary` :
  ```css
  .btn {
    display: inline-block;
    padding: var(--espace-1) var(--espace-2);
    font-family: var(--police-interface);
    font-size: var(--taille-interface);
    font-weight: 600;
    line-height: 1.5;
    text-align: center;
    text-decoration: none;
    border-radius: var(--rayon-bouton);
    cursor: pointer;
    transition: background-color var(--duree-transition) ease,
                color var(--duree-transition) ease,
                border-color var(--duree-transition) ease;
  }

  .btn-primary {
    background-color: var(--orange);
    color: var(--texte-sur-accent); /* var(--charbon) */
    border: 1.5px solid var(--orange);
  }
  .btn-primary:hover {
    background-color: var(--charbon);
    color: var(--creme);
    border-color: var(--charbon);
  }

  .btn-secondary {
    background-color: transparent;
    color: var(--charbon);
    border: 1.5px solid var(--charbon);
  }
  .btn-secondary:hover {
    background-color: var(--sable);
    color: var(--charbon);
    border-color: var(--charbon);
  }
  ```
- Exploiter la règle déjà présente dans `design/tokens.css` :
  ```css
  @media (prefers-reduced-motion: reduce) {
    :root { --duree-transition: 0ms; }
  }
  ```
  qui commute automatiquement la variable `--duree-transition` à `0ms`, annulant toute animation temporelle de transition sans nécessiter de code JavaScript.

### Rationale
- Solution 100% déclarative, légère et performante gérée directement par le moteur de rendu du navigateur.
- Respecte l'esprit « Less interface. More focus » en interdisant toute animation superflue sur le reste de la page (menus, accordéons, cartes).
- Répond rigoureusement aux exigences de santé et de confort des utilisateurs sujets aux troubles vestibulaires (Principe V et VII).

### Alternatives considérées
- *Utiliser des animations CSS `@keyframes`* : Rejeté car la charte stipule explicitement « Aucune animation infinie ni pulsation » ; seules des transitions douces d'état de survol sont requises.

---

## 7. Mise en page épurée, responsive mobile (360 px) et exclusion d'artifices

### Contexte
Les critères FR-012, FR-018, SC-005 et la charte imposent :
- Pas de cartes en boîte arrondies répétitives, pas d'ombres portées décoratives (`box-shadow`), pas de verres dépolis (`backdrop-filter`), pas de dégradés.
- Séparateurs limités à un trait fin couleur sable (`--trait` / `--sable`).
- Adaptation fluide jusqu'à 360 px de largeur d'écran sans défilement horizontal (`overflow-x`).

### Décision
- Adopter un modèle de boîte prévisible global :
  ```css
  *, *::before, *::after {
    box-sizing: border-box;
  }
  ```
- Conteneur de page fluide centré :
  ```css
  body {
    background-color: var(--fond);
    color: var(--texte);
    font-family: var(--police-interface);
    font-size: var(--taille-texte);
    line-height: 1.6;
    margin: 0;
    padding: 0;
  }

  .site-header,
  .site-main,
  .site-footer {
    width: 100%;
    max-width: 720px;
    margin: 0 auto;
    padding: var(--espace-2);
  }
  @media (min-width: 640px) {
    .site-header,
    .site-main,
    .site-footer {
      padding: var(--espace-4);
    }
  }
  ```
- Gestion des éléments larges : les champs `<input>`, boutons et conteneurs ont `max-width: 100%`, et les textes longs ou erreurs adoptent `overflow-wrap: break-word` pour éviter tout débordement même avec des adresses e-mail très longues sur un écran de 360 px.
- Séparateurs : `<hr class="separator">` stylisé avec `border: none; border-top: 1px solid var(--trait); margin: var(--espace-3) 0;`.

### Rationale
- Une largeur maximale de 720 px offre une expérience de lecture reposante, aérée et centrée sur l'essentiel, parfaitement alignée avec la philosophie « Less interface. More focus. ».
- Évite les ruptures visuelles sur mobile et simplifie considérablement la maintenance CSS.

### Alternatives considérées
- *Framework CSS externe (Bootstrap, Tailwind)* : Rejeté formellement car violerait la Constitution (Principe I et VII).
- *Grille CSS complexe multi-colonnes* : Rejeté car les pages actuelles sont centrées sur des flux de lecture et des formulaires linéaires simples (KISS).

---

## 8. Stratégie de tests automatisés et d'intégrité de la charte

### Contexte
Les critères FR-019, SC-002, SC-003 et SC-008 imposent une validation automatisée via `npm test` :
- 0 requête HTTP externe (auto-hébergement complet).
- 0 valeur hexadécimale en dehors de `design/tokens.css`.
- 100% de la suite de tests existante passante.  
Conformément à la clarification Q5, le test ne doit pas déclencher de faux positifs sur les fichiers SVG d'illustration de la mascotte (`design/mascot/sommeil.svg`), ni introduire un navigateur lourd (Playwright/Puppeteer) qui alourdirait la CI et violerait la Constitution.

### Décision
- **Test d'intégrité zéro hexadécimal (`styling.test.ts`)** :
  - Scanne récursivement tous les fichiers de style et de gabarits dans `src/` et `public/`.
  - Exclut explicitement `design/tokens.css` (source déclarative légitime autorisée) et le dossier `design/mascot/`.
  - Applique une expression régulière rigoureuse `/#([0-9a-fA-F]{3,8})\b/` pour vérifier qu'aucune valeur de couleur brute n'est présente.
- **Test d'intégrité zéro domaine externe (`styling.test.ts`)** :
  - Utilise `supertest` pour effectuer des requêtes `GET` sur l'ensemble des routes (`/`, `/inscription`, `/connexion`, `/compte`, `/health`, route 404, route 403, `/css/app.css`, `/tokens.css`).
  - Analyse le code HTML renvoyé et le CSS pour vérifier l'absence absolue de préfixes `http://`, `https://` ou `//` dans les balises `<link>`, `<script>`, `<img>`, ainsi que dans les règles CSS `@import` et `url(...)`.
- **Test de distribution des fichiers statiques** :
  - Vérifie que les routes `/tokens.css`, `/css/app.css` et `/fonts/manrope-latin-400-normal.woff2` répondent avec un statut HTTP 200 et les types MIME corrects (`text/css`, `font/woff2`).
- **Tests de non-régression** :
  - S'assurer que tous les tests existants (`auth.test.ts`, `account.test.ts`, `app.test.ts`, `csrf.test.ts`, `db.test.ts`, `password.test.ts`, `server.test.ts`, `smoke.test.ts`) continuent de s'exécuter avec 100% de succès.

### Rationale
- Tests ultrarapides (quelques millisecondes), déterministes et exécutables en local comme en CI sans accès Internet ni dépendance binaire complexe.
- Garantit une conformité pérenne et empêche tout développeur ou contributeur d'insérer des styles sauvages ou des dépendances externes à l'avenir.

### Alternatives considérées
- *Test visuel via capture d'écran automatisée (visual regression testing)* : Rejeté car nécessite un navigateur sans tête lourd, génère des instabilités de rendu selon les plateformes OS et alourdirait inutilement la chaîne de build.
