# Spécification Détaillée des Contrats d'Interface : Comptes Utilisateurs

**Feature**: `002-user-accounts`  
**Date**: 2026-11-30  
**Statut**: Validé  

Ce document formalise les contrats d'interface HTTP (routes, requêtes, réponses, en-têtes, cookies et formulaires HTML) et le contrat d'interface système (variables d'environnement) pour la gestion des comptes utilisateurs, de l'authentification et des sessions.

---

## 1. Contrats d'Interface HTTP

### 1.1. Consultation de la Page d'Accueil (`GET /`)

- **Objectif** : Affiche la page d'accueil en intégrant dynamiquement l'état d'authentification du visiteur (FR-006).
- **Méthode** : `GET`
- **Chemin** : `/`
- **En-têtes de requête** : `Cookie: session_id=<id>` (optionnel).
- **Réponses HTTP** :
  - **Cas Authentifié** (`session_id` valide en base) :
    - **Statut** : `200 OK`
    - **En-tête** : `Content-Type: text/html; charset=utf-8`
    - **Contenu HTML** :
      - Message de confirmation : « Connecté en tant que `<email>` ».
      - Lien vers l'espace personnel : `<a href="/compte">Mon compte</a>`.
      - Formulaire de déconnexion sécurisé :
        ```html
        <form method="POST" action="/deconnexion">
          <input type="hidden" name="_csrf" value="<csrfToken>">
          <button type="submit">Se déconnecter</button>
        </form>
        ```
  - **Cas Anonyme** (sans session ou session expirée) :
    - **Statut** : `200 OK`
    - **En-tête** : `Content-Type: text/html; charset=utf-8`
    - **Contenu HTML** : Liens vers `<a href="/inscription">S'inscrire</a>` et `<a href="/connexion">Se connecter</a>`.

---

### 1.2. Page du Formulaire d'Inscription (`GET /inscription`)

- **Objectif** : Présente le formulaire de création de compte accessible au clavier et aux aides techniques (FR-001, FR-018).
- **Méthode** : `GET`
- **Chemin** : `/inscription`
- **Réponse HTTP 200 OK** :
  - **En-tête** : `Content-Type: text/html; charset=utf-8`
  - **En-tête optionnel** : `Set-Cookie: session_id=...` (si nouvelle session visiteur pour le jeton CSRF).
  - **Contenu HTML** :
    ```html
    <form method="POST" action="/inscription" novalidate>
      <input type="hidden" name="_csrf" value="<csrfToken>">
      
      <div>
        <label for="email">Adresse e-mail</label>
        <input type="email" id="email" name="email" required autocomplete="email">
      </div>

      <div>
        <label for="password">Mot de passe</label>
        <input type="password" id="password" name="password" required minlength="10" autocomplete="new-password">
        <small>Au moins 10 caractères.</small>
      </div>

      <button type="submit">Créer mon compte</button>
    </form>
    ```

---

### 1.3. Soumission du Formulaire d'Inscription (`POST /inscription`)

- **Objectif** : Traite la création d'un nouveau compte utilisateur (FR-001 à FR-005).
- **Méthode** : `POST`
- **Chemin** : `/inscription`
- **En-tête de requête** : `Content-Type: application/x-www-form-urlencoded`
- **Corps de la requête** :
  - `email` : Adresse e-mail (string, obligatoire).
  - `password` : Mot de passe (string, obligatoire, >= 10 caractères).
  - `_csrf` : Jeton secret de session (string, obligatoire).
- **Réponses HTTP** :
  - **Succès (Redirection 303 See Other)** :
    - **Statut** : `303 See Other`
    - **En-tête `Location`** : `/`
    - **En-tête `Set-Cookie`** : `session_id=<token>; Path=/; HttpOnly; SameSite=Lax; [Secure]`
    - **Effet de bord** : Compte inséré dans la table `users`, session authentifiée insérée dans `sessions`.
  - **Erreur de Protection Anti-CSRF (403 Forbidden)** (FR-016) :
    - Déclenchée si `_csrf` est manquant, non concordant ou session expirée.
    - **Statut** : `403 Forbidden`
    - **En-tête** : `Content-Type: text/html; charset=utf-8`
    - **Contenu HTML** : Page d'erreur expliquant l'expiration de la requête et invitant à recharger le formulaire.
  - **Erreur de Validation de Saisie (422 Unprocessable Entity)** (FR-002, FR-003, FR-004) :
    - Déclenchée si :
      - Syntaxe e-mail invalide : message « L'adresse e-mail n'est pas valide. »
      - Longueur mot de passe < 10 caractères : message « Le mot de passe doit comporter au moins 10 caractères. »
      - Adresse e-mail déjà enregistrée (insensible à la casse) : message « Cette adresse e-mail est déjà utilisée. »
    - **Statut** : `422 Unprocessable Entity`
    - **En-tête** : `Content-Type: text/html; charset=utf-8`
    - **Contenu HTML** : Formulaire réaffiché avec les messages d'erreur positionnés à côté des champs :
      ```html
      <div>
        <label for="email">Adresse e-mail</label>
        <input type="email" id="email" name="email" value="saisie@precedente.com" aria-describedby="email-error" aria-invalid="true">
        <span id="email-error" role="alert" class="error-message">Cette adresse e-mail est déjà utilisée.</span>
      </div>
      <div>
        <label for="password">Mot de passe</label>
        <!-- Mot de passe TOUJOURS vidé (FR-004) -->
        <input type="password" id="password" name="password" required minlength="10">
      </div>
      ```

---

### 1.4. Page du Formulaire de Connexion (`GET /connexion`)

- **Objectif** : Présente le formulaire d'authentification (FR-007).
- **Méthode** : `GET`
- **Chemin** : `/connexion`
- **Paramètre de requête** : `returnTo` (optionnel, ex: `?returnTo=/compte`).
- **Réponse HTTP 200 OK** :
  - **En-tête** : `Content-Type: text/html; charset=utf-8`
  - **Contenu HTML** :
    ```html
    <form method="POST" action="/connexion" novalidate>
      <input type="hidden" name="_csrf" value="<csrfToken>">
      <input type="hidden" name="returnTo" value="<returnTo>">

      <div>
        <label for="email">Adresse e-mail</label>
        <input type="email" id="email" name="email" required autocomplete="email">
      </div>

      <div>
        <label for="password">Mot de passe</label>
        <input type="password" id="password" name="password" required autocomplete="current-password">
      </div>

      <button type="submit">Se connecter</button>
    </form>
    ```

---

### 1.5. Soumission du Formulaire de Connexion (`POST /connexion`)

- **Objectif** : Authentifie l'apprenant et établit sa session persistante (FR-007, FR-008, FR-009).
- **Méthode** : `POST`
- **Chemin** : `/connexion`
- **Corps de la requête** : `email`, `password`, `_csrf`, `returnTo` (optionnel).
- **Réponses HTTP** :
  - **Succès (Redirection 303 See Other)** :
    - **Statut** : `303 See Other`
    - **En-tête `Location`** : Valeur validée de `returnTo` si chemin local strict (commençant par `/` et pas `//`), sinon `/`.
    - **En-tête `Set-Cookie`** : `session_id=<token>; Path=/; HttpOnly; SameSite=Lax; [Secure]`
    - **Effet de bord** : Session authentifiée persistée dans `sessions`.
  - **Erreur Anti-CSRF (403 Forbidden)** : Idem 1.3.
  - **Échec d'Authentification (422 Unprocessable Entity)** (FR-009) :
    - Déclenchée si le compte n'existe pas ou si le mot de passe ne correspond pas.
    - **Statut** : `422 Unprocessable Entity`
    - **En-tête** : `Content-Type: text/html; charset=utf-8`
    - **Contenu HTML** : Formulaire réaffiché avec message d'erreur unifié neutre :
      ```html
      <div role="alert" class="form-error">
        Identifiants incorrects.
      </div>
      ```

---

### 1.6. Déconnexion de l'Utilisateur (`POST /deconnexion`)

- **Objectif** : Clore la session de l'utilisateur côté serveur et révoquer le cookie client (FR-010).
- **Méthode** : `POST`
- **Chemin** : `/deconnexion`
- **Corps de la requête** : `_csrf` (jeton anti-CSRF).
- **Réponses HTTP** :
  - **Succès (Redirection 303 See Other)** :
    - **Statut** : `303 See Other`
    - **En-tête `Location`** : `/`
    - **En-tête `Set-Cookie`** : `session_id=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`
    - **Effet de bord** : Suppression de l'enregistrement de session dans la table `sessions` de SQLite.
  - **Erreur Anti-CSRF (403 Forbidden)** : Rejet de la requête si le jeton `_csrf` est invalide.

---

### 1.7. Consultation de la Page Protégée (`GET /compte`)

- **Objectif** : Espace personnel réservé aux membres connectés (FR-011, FR-012, US-4).
- **Méthode** : `GET`
- **Chemin** : `/compte`
- **Réponses HTTP** :
  - **Cas Utilisateur Authentifié** :
    - **Statut** : `200 OK`
    - **En-têtes obligatoires** :
      - `Content-Type: text/html; charset=utf-8`
      - `Cache-Control: no-cache, no-store, must-revalidate` (FR-011)
      - `Pragma: no-cache`
      - `Expires: 0`
    - **Contenu HTML** : Document HTML5 affichant l'adresse e-mail du compte, la date de création du compte, et un formulaire de déconnexion.
  - **Cas Utilisateur Anonyme / Non Connecté** :
    - **Statut** : `303 See Other`
    - **En-tête `Location`** : `/connexion?returnTo=/compte`
    - **Effet** : Redirection transparente vers la mire de connexion en conservant l'intention d'accès.

---

## 2. Spécification des Attributs du Cookie de Session (`session_id`)

Conformément à FR-015 et au Principe IV de la Constitution :

| Attribut | Valeur | Rôle de sécurité |
| :--- | :--- | :--- |
| **Nom** | `session_id` | Identifiant standard de cookie applicatif. |
| **Valeur** | 64 caractères hexadécimaux | 32 octets aléatoires cryptographiques (`crypto.randomBytes(32)`). |
| **HttpOnly** | `true` (présent) | Rend le cookie inaccessible via `document.cookie` côté navigateur (protection XSS). |
| **SameSite** | `Lax` | Restreint l'envoi du cookie aux navigations de premier niveau sûres (protection CSRF). |
| **Secure** | Conditionnel | Présent (`true`) en environnement `NODE_ENV === 'production'` ; absent en développement local HTTP. |
| **Path** | `/` | Accessible sur l'ensemble de l'arbre d'URL du site. |
| **Max-Age** | `1209600` (14 jours) | Durée de vie glissante en secondes (`14 * 24 * 3600`). |

---

## 3. Contrat d'Interface Système et Ligne de Commande (CLI)

Configuration lue au démarrage dans `src/config/env.ts` :

| Variable | Type | Requis en Production | Valeur par défaut en Dev/Test | Description & Règles de validation |
| :--- | :--- | :--- | :--- | :--- |
| `PORT` | Entier | Non | `3000` | Port d'écoute réseau TCP (`1` à `65535`). |
| `NODE_ENV` | Chaîne | Non | `development` | Environnement (`development`, `production`, `test`). |
| `DATABASE_PATH` | Chaîne | Non | `./data/20h-fle.db` | Chemin du fichier de base SQLite local. En test, accepte `:memory:`. Les dossiers parents sont créés si inexistants. |
| `SESSION_SECRET` | Chaîne | **OUI** (FR-017) | Clé par défaut en dev avec log d'alerte | Secret fort pour la signature/génération des sessions. Si vide ou absent en production, **le serveur refuse de démarrer avec exit code 1**. |
