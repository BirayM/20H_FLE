# Modèle de Données : Habillage et système de design des pages existantes

**Feature**: `003-design-system-styling`  
**Date**: 2026-12-02  
**Périmètre de persistance** : Aucune persistance en base de données pour cette fonctionnalité d'habillage et de présentation visuelle (le schéma SQLite `users` et `sessions` existant demeure inchangé). Ce document modélise les structures de données en mémoire des gabarits SSR, les contrats de jetons CSS, les états des composants d'interface et la typologie des actifs statiques distribués.

---

## 1. Modèle du Gabarit Partagé (`LayoutOptions` / `LayoutModel`)

Modélise les paramètres transmis au gabarit unifié `renderLayout` dans `src/views/common/layout.ts` pour générer le document HTML5 complet avec son en-tête contextuel et le chargement des feuilles de style.

### Définition TypeScript

```typescript
export interface LayoutUserContext {
  /**
   * Adresse e-mail de l'utilisateur authentifié (destinée à l'affichage ou au contexte de session).
   */
  readonly email: string;
}

export interface LayoutOptions {
  /**
   * Titre de la page (inséré dans la balise <title> et suffixé par " - 20H-FLE" si absent).
   */
  readonly title: string;

  /**
   * Contenu HTML principal inséré dans la balise <main>.
   */
  readonly content: string;

  /**
   * Contexte d'authentification de l'utilisateur courant.
   * `null` ou `undefined` si visiteur anonyme.
   */
  readonly currentUser?: LayoutUserContext | null;

  /**
   * Jeton de sécurité anti-CSRF pour sécuriser l'action POST /deconnexion de l'en-tête.
   * Requis lorsque currentUser est présent.
   */
  readonly csrfToken?: string;

  /**
   * Langue du document (défaut 'fr', conforme BCP 47).
   */
  readonly lang?: "fr";
}
```

### Règles de validation et de rendu

| Propriété | Type | Présence | Contraintes et Comportement |
| :--- | :--- | :--- | :--- |
| `title` | `string` | Obligatoire | Doit être non vide. Est assaini via `escapeHtml()`. Si `title` ne se termine pas par `"20H-FLE"`, le gabarit ajoute `" - 20H-FLE"`. |
| `content` | `string` | Obligatoire | Fragment HTML représentant le corps principal de la vue. Ne doit comporter aucun script client. |
| `currentUser` | `LayoutUserContext \| null` | Optionnel | Détermine le mode d'affichage de la barre de navigation : si défini, affiche le mode connecté (Accueil, Compte, Déconnexion) ; si nul/absent, affiche le mode visiteur (Accueil, S'inscrire, Se connecter). |
| `csrfToken` | `string` | Optionnel (Requis si connecté) | Jeton cryptographique injecté dans le champ caché `<input type="hidden" name="_csrf" value="...">` du formulaire de déconnexion. |
| `lang` | `"fr"` | Optionnel | Fixé à `"fr"` pour garantir la conformité d'accessibilité (Principe V). |

---

## 2. Modèle des Éléments de Navigation (`NavigationState`)

Modélise les états discrets de l'en-tête du site selon la session de l'utilisateur.

### États de navigation

```typescript
export type NavigationMode = "anonymous" | "authenticated";

export interface NavigationLink {
  readonly label: string;
  readonly href: string;
}

export interface NavigationAction {
  readonly label: string;
  readonly action: string;
  readonly method: "POST";
  readonly csrfToken: string;
}
```

### Matrice des états de navigation

| État | Mot-symbole | Liens textuels | Action de formulaire |
| :--- | :--- | :--- | :--- |
| **Anonyme (Visiteur)** | `<a href="/" class="site-brand">20H-FLE</a>` | `[ { label: "Accueil", href: "/" }, { label: "S'inscrire", href: "/inscription" }, { label: "Se connecter", href: "/connexion" } ]` | Aucune |
| **Authentifié** | `<a href="/" class="site-brand">20H-FLE</a>` | `[ { label: "Accueil", href: "/" }, { label: "Compte", href: "/compte" } ]` | Formulaire `POST /deconnexion` avec bouton secondaire « Se déconnecter » |

---

## 3. Schéma des Jetons de Design CSS (`DesignTokens`)

Représente les variables CSS immuables définies dans `design/tokens.css`, constituant l'unique source de vérité pour le style.

```typescript
export interface DesignTokens {
  couleurs: {
    creme: "#F6F0E5";
    charbon: "#282820";
    orange: "#E47B49";
    sauge: "#B2BD99";
    sable: "#D5B58F";
    charbonDoux: "#5E5C52";
    brunMascotte: "#7A5236";
    brunMascotteFonce: "#5A3A25";
  };
  roles: {
    fond: "var(--creme)";
    texte: "var(--charbon)";
    texteSecondaire: "var(--charbon-doux)";
    accent: "var(--orange)";
    texteSurAccent: "var(--charbon)";
    repos: "var(--sauge)";
    trait: "var(--sable)";
  };
  typographie: {
    policeInterface: '"Manrope", system-ui, sans-serif';
    policeChiffres: '"JetBrains Mono", ui-monospace, monospace';
    tailleChronoFocus: "clamp(96px, 15vw, 232px)";
    tailleChronoPause: "112px";
    tailleTitre: "44px";
    tailleTexte: "18px";
    tailleInterface: "16px";
    tailleIndication: "12px";
  };
  espacements: {
    espace1: "8px";
    espace2: "16px";
    espace3: "28px";
    espace4: "40px";
    espace5: "56px";
    espace6: "72px";
  };
  formesEtMouvement: {
    rayonBouton: "4px";
    dureeTransition: "150ms";
  };
}
```

### Contraintes absolues sur les jetons
1. **0 valeur hexadécimale en dur** dans les fichiers d'application (`src/`, `public/`). Seul `design/tokens.css` définit les codes `#...`.
2. **Orange banni du texte** : `--orange` (`#E47B49`) possède un contraste de 2,6:1 sur `--creme` (`#F6F0E5`), non conforme WCAG AA. Il est réservé aux aplats et bordures.
3. **Texte sur orange** : `--charbon` (`#282820`) obligatoire (contraste 5,1:1). Jamais de texte blanc.
4. **Mouvement** : `--duree-transition` commute à `0ms` sous `@media (prefers-reduced-motion: reduce)`.

---

## 4. Modèle des Variantes de Boutons (`ButtonComponent`)

Modélise les classes CSS et styles autorisés pour les éléments d'interaction.

```typescript
export type ButtonVariant = "primary" | "secondary";

export interface ButtonDefinition {
  readonly variant: ButtonVariant;
  readonly className: string;
  readonly background: string;
  readonly color: string;
  readonly border: string;
  readonly borderRadius: "var(--rayon-bouton)";
  readonly hover: {
    readonly background: string;
    readonly color: string;
    readonly border: string;
  };
}
```

### Spécification des styles de boutons

| Variante | Classe CSS | Fond initial | Couleur texte | Bordure | Survol (Hover / Focus) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Principal** | `.btn .btn-primary` | `var(--orange)` | `var(--texte-sur-accent)` (`var(--charbon)`) | `1.5px solid var(--orange)` | Fond: `var(--charbon)`<br>Texte: `var(--creme)`<br>Bordure: `var(--charbon)` |
| **Secondaire** | `.btn .btn-secondary` | `transparent` | `var(--charbon)` | `1.5px solid var(--charbon)` | Fond: `var(--sable)`<br>Texte: `var(--charbon)`<br>Bordure: `var(--charbon)` |

---

## 5. Modèle d'État des Champs de Formulaire et Erreurs (`FormFieldState`)

Modélise la restitution accessible des champs de saisie et des retours d'erreurs (FR-013, FR-014, FR-015, SC-004, SC-006).

### Définition TypeScript

```typescript
export interface FormFieldState {
  readonly id: string;
  readonly name: string;
  readonly label: string;
  readonly type: "text" | "email" | "password";
  readonly value?: string;
  readonly required: boolean;
  readonly autocomplete?: string;
  readonly minlength?: number;
  readonly error?: string;
}
```

### Règles de rendu accessible

1. **Libellé visible** : `<label for="{id}">{label}</label>` obligatoire.
2. **Liaison d'erreur** :
   - Si `error` est présent :
     - Champ : attributs `aria-describedby="{id}-error"` et `aria-invalid="true"`.
     - Message d'erreur : `<div id="{id}-error" role="alert" class="field-error"><span class="error-indicator"></span>{error}</div>`.
   - Si `error` est absent :
     - Pas d'attribut `aria-describedby` ni `aria-invalid`.
3. **Style de l'erreur** :
   - Texte : `color: var(--texte);` (`var(--charbon)`), ratio de contraste 11,5:1.
   - Poids : `font-weight: 600`.
   - Indicateur : liseré gauche épais `border-left: 3px solid var(--orange)` avec `padding-left: var(--espace-1)`.
4. **Indicateur de focus clavier** :
   - `:focus-visible` : `outline: 2px solid var(--charbon); outline-offset: 2px;`.

---

## 6. Modèle de Distribution des Actifs Statiques (`StaticAssetRoute`)

Modélise les ressources statiques servies par Express via `express.static`.

| Route HTTP | Chemin système local | Type MIME | Politique Cache-Control | Rôle |
| :--- | :--- | :--- | :--- | :--- |
| `/tokens.css` | `design/tokens.css` | `text/css; charset=utf-8` | `public, max-age=3600` | Source unique des variables de design `:root` |
| `/css/app.css` | `public/css/app.css` | `text/css; charset=utf-8` | `public, max-age=3600` | Feuille de style applicative globale |
| `/fonts/manrope-latin-400-normal.woff2` | `public/fonts/manrope-latin-400-normal.woff2` | `font/woff2` | `public, max-age=31536000, immutable` | Police Manrope Régulière (corps/interface) |
| `/fonts/manrope-latin-600-normal.woff2` | `public/fonts/manrope-latin-600-normal.woff2` | `font/woff2` | `public, max-age=31536000, immutable` | Police Manrope Demi-Gras (libellés/boutons) |
| `/fonts/manrope-latin-800-normal.woff2` | `public/fonts/manrope-latin-800-normal.woff2` | `font/woff2` | `public, max-age=31536000, immutable` | Police Manrope Gras (titres h1, h2) |
| `/fonts/jetbrains-mono-latin-300-normal.woff2` | `public/fonts/jetbrains-mono-latin-300-normal.woff2` | `font/woff2` | `public, max-age=31536000, immutable` | Police JetBrains Mono (données chiffrées) |
