# Contrats d'Interface HTTP et Présentation Visuelle

**Feature**: `003-design-system-styling`  
**Date**: 2026-12-02  
**Statut**: Validé  

Ce document formalise les contrats d'interface exposés par l'application pour les actifs statiques de design (feuilles de styles et polices locales), ainsi que les contrats de structure HTML et de métadonnées respectés par 100% des pages rendues côté serveur.

---

## 1. Contrats des Actifs Statiques (Feuilles de Styles & Polices)

### 1.1 Source Unique des Jetons : `GET /tokens.css`

Expose la feuille de style immuable déclarant l'ensemble des variables personnalisées `:root`.

- **Méthode HTTP** : `GET`
- **Chemin** : `/tokens.css`
- **En-têtes de réponse attendus** :
  - `Content-Type: text/css; charset=utf-8`
  - `Cache-Control: public, max-age=3600`
- **Statut HTTP** : `200 OK`
- **Contrat de contenu** :
  - Déclare les couleurs `--creme`, `--charbon`, `--orange`, `--sauge`, `--sable`, `--charbon-doux`, `--brun-mascotte`, `--brun-mascotte-fonce`.
  - Déclare les rôles `--fond`, `--texte`, `--texte-secondaire`, `--accent`, `--texte-sur-accent`, `--repos`, `--trait`.
  - Déclare les variables de typographie, d'espacements et de formes.
  - Comporte la media query `@media (prefers-reduced-motion: reduce) { :root { --duree-transition: 0ms; } }`.
  - Est l'unique fichier autorisé à contenir des codes hexadécimaux (`#...`).

---

### 1.2 Feuille de Style Applicative : `GET /css/app.css`

Expose l'ensemble des règles de style globales et de composants appliquant les jetons.

- **Méthode HTTP** : `GET`
- **Chemin** : `/css/app.css`
- **En-têtes de réponse attendus** :
  - `Content-Type: text/css; charset=utf-8`
  - `Cache-Control: public, max-age=3600`
- **Statut HTTP** : `200 OK`
- **Contrat de contenu et règles d'intégrité** :
  - Déclare les règles `@font-face` pour `Manrope` (400, 600, 800) et `JetBrains Mono` (300/400) pointant exclusivement sur des chemins relatifs locaux (`/fonts/...`).
  - Déclare les styles globaux (`body`, `main`, `h1`, etc.) en consommant `var(--...)`.
  - Déclare les composants `.btn`, `.btn-primary`, `.btn-secondary`.
  - Déclare les styles de formulaire (labels, inputs, `.field-error`, `:focus-visible`).
  - **Interdiction absolue** : 0 valeur hexadécimale (`#[0-9a-fA-F]{3,8}`).
  - **Interdiction absolue** : 0 référence externe (`http://`, `https://`, `//`).

---

### 1.3 Polices Typographiques Locales : `GET /fonts/{fontName}.woff2`

Expose les fichiers de polices binaires au format WOFF2 hébergés localement.

- **Méthode HTTP** : `GET`
- **Chemins autorisés** :
  - `/fonts/manrope-latin-400-normal.woff2`
  - `/fonts/manrope-latin-600-normal.woff2`
  - `/fonts/manrope-latin-800-normal.woff2`
  - `/fonts/jetbrains-mono-latin-300-normal.woff2`
- **En-têtes de réponse attendus** :
  - `Content-Type: font/woff2`
  - `Cache-Control: public, max-age=31536000, immutable`
- **Statut HTTP** : `200 OK`

---

## 2. Contrat du Gabarit HTML5 Partagé (`renderLayout`)

Toutes les pages HTML servies par l'application (`/`, `/inscription`, `/connexion`, `/compte`, `/health` en HTML si applicable, 404, 403) respectent obligatoirement la structure standard suivante :

```html
<!DOCTYPE html>
<html lang="fr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{title} - 20H-FLE</title>
    <link rel="stylesheet" href="/tokens.css">
    <link rel="stylesheet" href="/css/app.css">
  </head>
  <body>
    <header class="site-header">
      <div class="header-inner">
        <a href="/" class="site-brand">20H-FLE</a>
        <nav class="site-nav" aria-label="Navigation principale">
          <!-- Navigation contextuelle selon état de session -->
        </nav>
      </div>
    </header>

    <main class="site-main">
      <!-- Contenu spécifique de la vue -->
    </main>

    <footer class="site-footer">
      <hr class="separator">
      <p class="footer-note">20H-FLE &mdash; Pratique autonome du français.</p>
    </footer>
  </body>
</html>
```

### Règles d'intégrité HTML
1. **0 domaine externe (SC-002)** : Aucun attribut `href`, `src`, `@import` ou `url()` ne contient `http://`, `https://` ou `//`.
2. **0 JavaScript navigateur (SC-005, Principe III)** : Aucune balise `<script>` n'est émise.
3. **Langue** : Attribut `lang="fr"` présent sur la racine `<html>`.
4. **Feuilles de style** : Ordre strict `<link rel="stylesheet" href="/tokens.css">` suivi de `<link rel="stylesheet" href="/css/app.css">`.

---

## 3. Contrats de Navigation Contextuelle de l'En-tête

### 3.1 Mode Visiteur Anonyme (`currentUser: null | undefined`)

Inséré dans `<nav class="site-nav" aria-label="Navigation principale">` :

```html
<ul class="nav-list">
  <li><a href="/" class="nav-link">Accueil</a></li>
  <li><a href="/inscription" class="nav-link">S&#039;inscrire</a></li>
  <li><a href="/connexion" class="nav-link">Se connecter</a></li>
</ul>
```

### 3.2 Mode Utilisateur Authentifié (`currentUser: { email: string }`)

Inséré dans `<nav class="site-nav" aria-label="Navigation principale">` :

```html
<ul class="nav-list">
  <li><a href="/" class="nav-link">Accueil</a></li>
  <li><a href="/compte" class="nav-link">Compte</a></li>
  <li>
    <form method="POST" action="/deconnexion" class="nav-logout-form">
      <input type="hidden" name="_csrf" value="{csrfToken}">
      <button type="submit" class="btn btn-secondary nav-logout-btn">Se déconnecter</button>
    </form>
  </li>
</ul>
```

---

## 4. Contrats Spécifiques par Vue

### 4.1 Page d'Accueil (`GET /`)
- **Titre** : `<title>20H-FLE</title>`
- **Visiteur** :
  - Titre `<h1>20H-FLE</h1>`
  - Accroche : présentation sobre
  - Bouton d'action principale invitant à commencer : `<a href="/inscription" class="btn btn-primary">Commencer les 20 heures</a>`
  - Bouton secondaire : `<a href="/connexion" class="btn btn-secondary">J&#039;ai déjà un compte</a>`
- **Connecté** :
  - Message personnalisé : `Bonjour {email}`
  - Bouton principal vers la pratique : `<a href="/compte" class="btn btn-primary">Mon espace apprenant</a>`
  - Aucun formulaire de déconnexion dupliqué dans `<main>` (déconnexion gérée dans l'en-tête).

### 4.2 Page d'Inscription (`GET /inscription` / `POST /inscription`)
- **Titre** : `<title>Inscription - 20H-FLE</title>`
- **Formulaire accessible** : `<form method="POST" action="/inscription" novalidate>`
- **Champs** :
  - E-mail : `<label for="email">Adresse e-mail</label><input type="email" id="email" name="email" ...>`
  - Mot de passe : `<label for="password">Mot de passe</label><input type="password" id="password" name="password" minlength="10" ...>`
- **Soumission** : `<button type="submit" class="btn btn-primary">Créer mon compte</button>`
- **Lien secondaire** : `<p>Vous avez déjà un compte ? <a href="/connexion">Se connecter</a></p>`
- **En cas d'erreur (HTTP 422)** :
  - Les champs fautifs portent `aria-invalid="true"` et `aria-describedby="{id}-error"`.
  - Les erreurs portent `id="{id}-error"` et `role="alert"`.

### 4.3 Page de Connexion (`GET /connexion` / `POST /connexion`)
- **Titre** : `<title>Connexion - 20H-FLE</title>`
- **Formulaire accessible** : `<form method="POST" action="/connexion" novalidate>`
- **Champs** :
  - E-mail : `<label for="email">Adresse e-mail</label><input type="email" id="email" name="email" ...>`
  - Mot de passe : `<label for="password">Mot de passe</label><input type="password" id="password" name="password" ...>`
  - Champ masqué `returnTo`.
- **Soumission** : `<button type="submit" class="btn btn-primary">Se connecter</button>`
- **Lien secondaire** : `<p>Vous n'avez pas encore de compte ? <a href="/inscription">S'inscrire</a></p>`
- **En cas d'erreur globale (HTTP 422)** :
  - Bloc `<div role="alert" class="form-error"><p>{message}</p></div>` au-dessus du formulaire.

### 4.4 Page de Compte (`GET /compte`)
- **Titre** : `<title>Mon compte - 20H-FLE</title>`
- **Contenu** :
  - Titre `<h1>Mon compte</h1>`
  - Liste de définitions sobre `<dl>` : Adresse e-mail et Date d'inscription
  - Liens et navigation : retour à l'accueil via `<a href="/" class="btn btn-secondary">Retour à l'accueil</a>`
  - Aucun formulaire de déconnexion dupliqué dans `<main>`.

### 4.5 Pages d'Erreur (404 Non Trouvé et 403 Requête non autorisée)
- **Titre** : `<title>Page non trouvée - 20H-FLE</title>` / `<title>Requête non autorisée (403) - 20H-FLE</title>`
- **Format** : Même gabarit commun sur fond crème, avec en-tête de navigation et bouton secondaire invitant à revenir à l'accueil (`<a href="/" class="btn btn-secondary">Retour à l'accueil</a>`).
