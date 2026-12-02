# Spécification Détaillée des Contrats d'Interface HTTP

**Feature**: `004-skills-sessions-progress`  
**Date**: 2026-12-02  
**Statut**: Validé  

Ce document décrit en détail les contrats des routes HTTP pour la gestion des compétences d'apprentissage, l'enregistrement des séances de pratique, la consultation de l'historique, la visualisation de la progression vers l'objectif des 20 heures et l'obtention du badge « Débutant ». L'application utilise une architecture de rendu serveur pur (SSR-First) via Express, sans aucun appel Ajax ni framework frontend.

---

## 1. Principes Généraux et Conventions

### 1.1. Sécurité et Authentification

- **Session requise** : Toutes les routes sous `/competences` requièrent une session utilisateur active vérifiée via le cookie sécurisé `session_id`.
- **Accès non authentifié** : Toute requête anonyme est interceptée par le middleware `authGuard` et redirigée avec le code `HTTP 303 See Other` vers `/connexion?returnTo=<url_demandee>`.
- **Protection anti-CSRF** : Toutes les requêtes HTTP `POST` modifiant un état (création, modification, suppression) DOIVENT inclure un champ de formulaire masqué nommé `_csrf` contenant le jeton CSRF de la session. Tout jeton manquant ou invalide provoque une réponse `HTTP 403 Forbidden` (FR-022).
- **Contrôle d'accès et étanchéité des données** : Chaque compétence et séance appartient exclusivement à son utilisateur (`user_id`). Si un utilisateur tente d'accéder (via l'URL ou un formulaire) à une compétence ou une séance inexistante OU appartenant à un tiers, le serveur répond par un code `HTTP 404 Not Found` sans divulguer d'information sur l'existence de la ressource (FR-002, SC-003).

### 1.2. Types de Contenu et En-têtes

- **Rendu HTML** : Toutes les réponses fructueuses ou de validation renvoient un en-tête `Content-Type: text/html; charset=utf-8`.
- **En-têtes de sécurité** : En-têtes anti-cache positionnés sur les espaces privés (`Cache-Control: no-cache, no-store, must-revalidate`).
- **Redirections POST/Redirect/GET (PRG)** : Toute mutation réussie répond avec un code `HTTP 303 See Other` et un en-tête `Location` redirigeant vers la vue cible appropriée.
- **Erreurs de validation** : En cas de saisie invalide (nom vide, durée nulle, date future), le serveur répond avec un code `HTTP 422 Unprocessable Entity` et renvoie la page HTML avec le formulaire pré-rempli et les messages d'erreur contextualisés en français (Clarification Q3 et Q5).

---

## 2. Matrice Exhaustive des Routes

| Méthode | Chemin d'URL | Description | Statuts HTTP | Règle CSRF |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/competences` | Liste des compétences de l'utilisateur avec jauges et badges | 200, 303 (si anonyme) | Non requis |
| `GET` | `/competences/nouvelle` | Formulaire de création d'une compétence | 200, 303 (si anonyme) | Non requis |
| `POST` | `/competences` | Traitement de création d'une compétence | 303 (succès), 422 (invalide), 403 | Requis (`_csrf`) |
| `GET` | `/competences/:id` | Fiche détaillée, barre de progression, historique, formulaire d'ajout | 200, 404 (tiers/absent), 303 | Non requis |
| `GET` | `/competences/:id/modifier` | Formulaire d'édition d'une compétence | 200, 404, 303 | Non requis |
| `POST` | `/competences/:id/modifier` | Traitement de modification d'une compétence | 303, 422, 404, 403 | Requis (`_csrf`) |
| `GET` | `/competences/:id/supprimer` | Écran intermédiaire de confirmation de suppression | 200, 404, 303 | Non requis |
| `POST` | `/competences/:id/supprimer` | Suppression définitive (cascade séances + badge) | 303, 404, 403 | Requis (`_csrf`) |
| `POST` | `/competences/:id/seances` | Ajout d'une séance de pratique | 303, 422, 404, 403 | Requis (`_csrf`) |
| `GET` | `/competences/:id/seances/:sessionId/modifier` | Formulaire d'édition et suppression de séance | 200, 404, 303 | Non requis |
| `POST` | `/competences/:id/seances/:sessionId/modifier` | Traitement de modification d'une séance | 303, 422, 404, 403 | Requis (`_csrf`) |
| `POST` | `/competences/:id/seances/:sessionId/supprimer` | Suppression définitive d'une séance | 303, 404, 403 | Requis (`_csrf`) |

---

## 3. Détail des Points d'Entrée

### 3.1. `GET /competences`
- **Objectif** : Restituer la liste des compétences de l'utilisateur actif.
- **Données affichées pour chaque compétence** :
  - Intitulé de la compétence (`name`).
  - Cumul d'heures investies (ex: "7 h 30 min").
  - Barre visuelle de progression vers 20h (`role="progressbar"`, largeur en %).
  - Temps restant (ex: "12 h 30 min").
  - Badge « Débutant » discret si obtenu.
  - Lien direct vers `/competences/:id`.
- **État vide** : Si aucune compétence n'existe, message d'accueil invitant à créer sa première compétence et bouton d'action principale vers `/competences/nouvelle`.
- **Réponses** :
  - `200 OK` : Rendu du document HTML complet.
  - `303 See Other` : Redirection vers `/connexion?returnTo=/competences`.

### 3.2. `GET /competences/nouvelle` et `POST /competences`
- **Champs du formulaire** :
  - `_csrf` : Jeton masqué obligatoire.
  - `name` : Champ texte `<input type="text" id="name" name="name" required maxlength="120">`.
  - `description` : Zone de texte `<textarea id="description" name="description" maxlength="1000">` (facultatif).
- **Règles de validation POST** :
  - `name` non vide après nettoyage des espaces (`name.trim().length >= 1 && name.trim().length <= 120`).
  - `description` facultative (`<= 1000` caractères).
- **Réponses** :
  - `303 See Other` : En cas de succès, redirection vers `/competences/:id` (fiche détaillée de la nouvelle compétence).
  - `422 Unprocessable Entity` : En cas de champ `name` manquant ou trop long. Le formulaire est réaffiché avec la valeur soumise conservée et un message d'erreur relié via `aria-describedby="name-error"`.
  - `403 Forbidden` : Jeton CSRF absent ou corrompu.

### 3.3. `GET /competences/:id`
- **Objectif** : Vue maîtresse d'une compétence spécifique.
- **Composants intégrés** :
  1. **En-tête de compétence** : Intitulé, description, et liens discrets d'action (« Modifier » vers `/competences/:id/modifier`, « Supprimer » vers `/competences/:id/supprimer`).
  2. **Indicateur de progression vers 20 heures** :
     - Chiffres monumentaux en typographie JetBrains Mono : temps cumulé (ex. `14 h 45 min`) et temps restant (ex. `5 h 15 min`).
     - Pourcentage précis (ex. `73,8 %`).
     - Jauge graphique horizontale : fond crème, remplissage orange (`var(--orange)`), bornée entre 0 et 100% sans déborder.
  3. **Bloc d'accomplissement (si badge obtenu)** :
     - Déclenché dès que cumul >= 20h (1200 min), ou conservé si déjà débloqué dans `badges`.
     - Message de félicitations chaleureux.
     - Mention du badge : « Débutant en [nom de la compétence] » et date d'obtention formatée en français.
     - Illustration de la mascotte officielle (`sommeil.svg` ou teckel assis).
  4. **Formulaire d'enregistrement rapide d'une séance** :
     - Formulaire `POST /competences/:id/seances`.
     - Champs `hours`, `minutes`, `session_date` (par défaut date du jour), `notes`.
     - Bouton d'action principale orange : « Enregistrer la séance ».
  5. **Historique chronologique des séances** :
     - Liste aérée des séances consignées, classées de la plus récente à la plus ancienne.
     - Pour chaque séance : date calendaire formatée (ex: "2 décembre 2026"), durée (ex: "1 h 30 min"), notes éventuelles, lien « Modifier » vers `/competences/:id/seances/:sessionId/modifier`.
- **Réponses** :
  - `200 OK` : Compétence trouvée et affichée.
  - `404 Not Found` : Compétence inexistante ou n'appartenant pas à l'utilisateur connecté.

### 3.4. `GET /competences/:id/modifier` et `POST /competences/:id/modifier`
- **Formulaire de modification** :
  - Pré-rempli avec le nom et la description existants.
  - Bouton « Enregistrer les modifications » et lien d'annulation vers `/competences/:id`.
- **Réponses** :
  - `303 See Other` : Redirection vers `/competences/:id` après mise à jour.
  - `422 Unprocessable Entity` : Nom invalide ou vide.
  - `404 Not Found` : Compétence introuvable ou tiers.

### 3.5. `GET /competences/:id/supprimer` et `POST /competences/:id/supprimer`
- **Écran de confirmation intermédiaire** :
  - Rappelle le nom de la compétence.
  - Avertit de la destruction définitive des N séances de pratique et de l'éventuel badge associé.
  - Bouton secondaire « Annuler et revenir » (`GET /competences/:id`).
  - Formulaire `POST /competences/:id/supprimer` avec jeton `_csrf` et bouton « Supprimer définitivement cette compétence ».
- **Réponses** :
  - `303 See Other` : Redirection vers `/competences` après suppression en cascade.
  - `404 Not Found` : Compétence introuvable ou tiers.

### 3.6. `POST /competences/:id/seances`
- **Données transmises** :
  - `_csrf` : Jeton anti-CSRF.
  - `hours` : Nombre d'heures (0 à 24).
  - `minutes` : Nombre de minutes (0 à 59).
  - `session_date` : Date ISO `YYYY-MM-DD`.
  - `notes` : Texte descriptif facultatif.
- **Règles métier et validation** :
  - Durée totale `totalMinutes = hours * 60 + minutes`. Doit vérifier `1 <= totalMinutes <= 1440`.
  - Date doit vérifier `sessionDate <= todayUTC` et `sessionDate >= "2020-01-01"`.
  - Déblocage automatique du badge si le nouveau cumul atteint 1200 minutes pour la première fois.
- **Réponses** :
  - `303 See Other` : Redirection vers `/competences/:id`.
  - `422 Unprocessable Entity` : Durée nulle, date future ou format invalide.
  - `404 Not Found` : Compétence introuvable ou tiers.

### 3.7. `GET /competences/:id/seances/:sessionId/modifier` et `POST /competences/:id/seances/:sessionId/modifier`
- **Formulaire d'édition de séance** :
  - Pré-rempli avec les heures (`Math.floor(durationMinutes / 60)`), minutes (`durationMinutes % 60`), date calendaire et notes.
  - Formulaire distinct de suppression `POST /competences/:id/seances/:sessionId/supprimer` avec `_csrf`.
- **Réponses** :
  - `303 See Other` : Redirection vers `/competences/:id`.
  - `422 Unprocessable Entity` : Validation de durée ou de date échouée.
  - `404 Not Found` : Compétence ou séance inexistante ou tiers.

### 3.8. `POST /competences/:id/seances/:sessionId/supprimer`
- **Suppression d'une séance** :
  - Détruit l'enregistrement de la séance.
  - Recalcule le cumul instantanément.
  - Le badge éventuel dans `badges` reste conservé même si le cumul retombe sous 20 heures (FR-018).
- **Réponses** :
  - `303 See Other` : Redirection vers `/competences/:id`.
  - `404 Not Found` : Séance introuvable ou tiers.

---

## 4. Intégration dans le Gabarit Global (`renderLayout`)

Dans le gabarit partagé `src/views/common/layout.ts`, pour tout utilisateur authentifié (`currentUser !== null`), un nouveau lien de navigation est inséré :

```html
<ul class="nav-list">
  <li><a href="/" class="nav-link">Accueil</a></li>
  <li><a href="/competences" class="nav-link">Compétences</a></li>
  <li><a href="/compte" class="nav-link">Compte</a></li>
  <li>
    <form method="POST" action="/deconnexion" class="nav-logout-form">
      <input type="hidden" name="_csrf" value="...">
      <button type="submit" class="btn btn-secondary nav-logout-btn">Se déconnecter</button>
    </form>
  </li>
</ul>
```
