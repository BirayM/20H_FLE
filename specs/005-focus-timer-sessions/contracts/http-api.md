# Spécification Détaillée des Contrats d'Interface HTTP

**Feature**: `005-focus-timer-sessions`  
**Date**: 2026-12-02  
**Statut**: Validé  

Ce document décrit en détail les contrats des routes HTTP pour l'espace de concentration plein écran, l'écran de pause Break, la transition vers le récapitulatif de fin de séance et l'enregistrement idempotent avec attribution du badge des 20 heures.

---

## 1. Principes Généraux et Sécurité

### 1.1. Authentification et Cloisonnement des Données

- **Session requise** : Toutes les routes associées au minuteur Focus requièrent une session utilisateur active vérifiée via le cookie sécurisé `session_id`.
- **Visiteurs anonymes** : Toute requête non authentifiée est interceptée par le middleware `authGuard` et redirigée par un code `HTTP 303 See Other` vers `/connexion?returnTo=<url_demandee>`.
- **Cloisonnement absolu (FR-020)** : L'accès à une compétence est strictement restreint à son utilisateur propriétaire (`user_id`). Si la compétence n'existe pas ou appartient à un tiers, le serveur renvoie impérativement un code `HTTP 404 Not Found` sans divulguer d'information sur les ressources tierces.

### 1.2. Protection Anti-CSRF et Idempotence

- **Protection Anti-CSRF** : La route `POST /competences/:id/focus/enregistrer` requiert obligatoirement le champ masqué `_csrf` contenant le jeton CSRF de la session. Tout jeton manquant ou invalide provoque une réponse `HTTP 403 Forbidden`.
- **Garantie d'idempotence stricte (FR-017, SC-003)** : La soumission transmet `client_session_id` (UUID v4 généré au lancement de la session). En cas de clics multiples, de réémission de formulaire ou de latence réseau, le serveur intercepte la duplication sans lever d'exception, ne crée aucun doublon en base, n'incrémente aucun cumul supplémentaire, et renvoie une redirection `HTTP 303 See Other` vers la fiche de la compétence.

### 1.3. Architecture SSR et Amélioration Progressive

- Le serveur génère le document HTML initial via un gabarit dédié (`layoutFocus`) sans barres de navigation globales.
- Un unique script statique compilé localement (`public/js/focus-timer.js`) prend en charge les interactions dynamiques du chronomètre.
- En cas de JavaScript désactivé ou indisponible (FR-024, SC-008), une balise sémantique `<noscript>` s'affiche et offre un guidage vers la saisie manuelle.

---

## 2. Matrice Exhaustive des Routes

| Méthode | Chemin d'URL | Description | Statuts HTTP | Règle CSRF |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/competences/:id/focus` | Espace immersif plein écran (Focus, Break, Review) | 200, 303 (si anonyme), 404 | Non requis |
| `POST` | `/competences/:id/focus/enregistrer` | Enregistrement définitif et idempotent de la séance | 303 (succès / rejeu), 422, 403, 404 | Requis (`_csrf`) |

---

## 3. Détail des Points d'Entrée

### 3.1. `GET /competences/:id/focus`

- **Objectif** : Restituer l'environnement de travail immersif occupant l'intégralité du viewport (`100vw × 100dvh`), sans barres de navigation globales (FR-001).
- **En-têtes de réponse** :
  - `Content-Type: text/html; charset=utf-8`
  - `Cache-Control: no-cache, no-store, must-revalidate`
- **Données injectées dans le gabarit** :
  - `skill.id` : Identifiant de la compétence.
  - `skill.name` : Intitulé de la compétence.
  - `csrfToken` : Jeton secret anti-CSRF pour le formulaire de fin de séance.
  - `progress` : Cumul actuel et progression vers 20h pour calculs de projection.
- **Structure HTML et Contrat du DOM** :
  ```html
  <main class="focus-viewport" id="focus-app" data-skill-id="${skill.id}">
    <!-- 1. Restitution accessible pour technologies d'assistance -->
    <div id="focus-announcer" class="sr-only" aria-live="polite" aria-atomic="true"></div>

    <!-- 2. Secours dégradation sans script (FR-024, SC-008) -->
    <noscript>
      <div class="noscript-banner">
        <h2>Minuteur interactif non disponible sans JavaScript</h2>
        <p>Le chronométrage en temps réel immersif requiert l'activation de JavaScript.</p>
        <a href="/competences/${skill.id}#ajouter-seance" class="btn btn-primary">
          Consigner une séance manuellement
        </a>
      </div>
    </noscript>

    <!-- 3. Écran Focus (Travail actif et Pause manuelle) -->
    <section class="focus-screen" id="screen-focus" aria-label="Espace de travail concentré">
      <!-- Zone Haute -->
      <header class="focus-topbar">
        <span class="focus-brand">PAWSE</span>
        <h1 class="focus-skill-title">${escapeHtml(skill.name)}</h1>
        <div class="focus-status" id="focus-status-badge">
          <span class="status-dot"></span>
          <span class="status-label" id="focus-status-text">En cours</span>
        </div>
        <button type="button" class="btn-ghost focus-deep-btn" id="btn-toggle-deep" aria-label="Basculer en mode Deep Focus">
          Deep Focus
        </button>
      </header>

      <!-- Zone Centrale : Chronomètre monumental -->
      <div class="focus-center">
        <time class="focus-chrono" id="focus-chrono-display" aria-hidden="true">00:00:00</time>
      </div>

      <!-- Zone Basse : Rappel objectif et Commandes -->
      <footer class="focus-bottombar">
        <div class="focus-projection" id="focus-projection-text">
          <!-- Progression vers 20h injectée dynamiquement -->
        </div>
        <div class="focus-actions">
          <button type="button" class="btn btn-primary" id="btn-pause-toggle">Pause</button>
          <button type="button" class="btn btn-secondary" id="btn-take-break">Prendre une pause</button>
          <button type="button" class="btn btn-outline" id="btn-finish-focus">Terminer</button>
        </div>
      </footer>
    </section>

    <!-- 4. Écran Break (Pause structurée asymétrique) -->
    <section class="break-screen hidden" id="screen-break" aria-label="Écran de pause structurée">
      <!-- Colonne Repos (~60% crème) -->
      <div class="break-content">
        <span class="break-label">PAUSE STRUCTURÉE</span>
        <h2 class="break-message">Prenez un moment pour respirer</h2>
        <time class="break-chrono" id="break-chrono-display" aria-hidden="true">00:00</time>
        <div class="break-actions">
          <button type="button" class="btn btn-primary" id="btn-resume-work">Reprendre le travail</button>
          <button type="button" class="btn btn-outline" id="btn-finish-day">Terminer la journée</button>
        </div>
      </div>
      <!-- Colonne Mascotte (~40% vert sauge) -->
      <div class="break-mascot-panel">
        <div class="mascot-socle">
          <!-- SVG inline de sommeil.svg -->
        </div>
      </div>
    </section>

    <!-- 5. Écran Review (Récapitulatif et validation) -->
    <section class="review-screen hidden" id="screen-review" aria-label="Récapitulatif de séance">
      <div class="review-card">
        <h2>Bilan de votre séance</h2>
        <!-- Affichage si < 60s -->
        <div class="review-warning hidden" id="review-warning-short">
          <p>Une séance nécessite au moins 1 minute effective pour être enregistrée.</p>
          <button type="button" class="btn btn-primary" id="btn-review-resume">Reprendre</button>
          <button type="button" class="btn btn-ghost" id="btn-review-abandon">Abandonner la séance</button>
        </div>
        <!-- Affichage si >= 60s -->
        <form method="POST" action="/competences/${skill.id}/focus/enregistrer" id="form-save-focus" class="review-form">
          <input type="hidden" name="_csrf" value="${csrfToken}">
          <input type="hidden" name="client_session_id" id="input-client-session-id" value="">
          <input type="hidden" name="duration_seconds" id="input-duration-seconds" value="">

          <div class="review-stats">
            <div class="stat-item">
              <span class="stat-label">Temps d'effort net</span>
              <span class="stat-value" id="review-duration-text">0 h 00 min 00 s</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Nouveau cumul</span>
              <span class="stat-value" id="review-total-text">--</span>
            </div>
          </div>

          <div class="form-group">
            <label for="review-notes">Notes d'apprentissage (facultatif)</label>
            <textarea id="review-notes" name="notes" maxlength="1000" rows="3" placeholder="Qu'avez-vous pratiqué ou retenu ?"></textarea>
          </div>

          <div class="form-actions">
            <button type="submit" class="btn btn-primary" id="btn-submit-focus">Enregistrer ma séance</button>
            <button type="button" class="btn btn-ghost" id="btn-abandon-focus">Abandonner sans enregistrer</button>
          </div>
        </form>
      </div>
    </section>
  </main>
  ```
- **Réponses** :
  - `200 OK` : Rendu du document HTML complet.
  - `303 See Other` : Redirection vers `/connexion?returnTo=/competences/:id/focus` si anonyme.
  - `404 Not Found` : Compétence introuvable ou appartenant à un tiers.

---

### 3.2. `POST /competences/:id/focus/enregistrer`

- **Objectif** : Enregistrer définitivement la séance de travail accomplie de manière immuable et strictement idempotente.
- **En-têtes de requête requis** :
  - `Content-Type: application/x-www-form-urlencoded`
  - `Cookie: session_id=...`
- **Champs de corps de formulaire** :
  - `_csrf` : (Requis) Jeton anti-CSRF secret de session.
  - `client_session_id` : (Requis) UUID v4 unique généré par le minuteur client.
  - `duration_seconds` : (Requis) Entier représentant le nombre de secondes effectives ($\ge 60$ et $\le 86\,400$).
  - `notes` : (Facultatif) Chaîne de caractères de 0 à 1000 caractères.
- **Règles de validation et traitement** :
  1. *Validation CSRF* : Rejet `HTTP 403 Forbidden` si manquant ou invalide.
  2. *Contrôle d'accès* : Vérification que la compétence existe et appartient à l'utilisateur connecté (`user_id`). Rejet `HTTP 404 Not Found` dans le cas contraire.
  3. *Vérification d'idempotence (SC-003)* :
     - Le serveur recherche si une ligne existe déjà dans `practice_sessions` avec ce `client_session_id`.
     - Si la séance existe déjà : **succès idempotent immédiat**. Le serveur ne fait rien de plus et répond directement par une redirection `HTTP 303 See Other` vers `Location: /competences/:id`.
  4. *Validation des données numériques* :
     - `duration_seconds` doit être un entier valide vérifiant `60 <= duration_seconds <= 86400`. Si `duration_seconds < 60`, rejet `HTTP 422 Unprocessable Entity` avec message d'erreur.
  5. *Persistance et dérivation* :
     - Insertion dans `practice_sessions` :
       - `id`: nouveau UUID v4 serveur (`crypto.randomUUID()`)
       - `skill_id`: `id` de la compétence
       - `duration_seconds`: entier validé
       - `duration_minutes`: `Math.round(duration_seconds / 60)` (minimum 1)
       - `client_session_id`: UUID client
       - `session_date`: date du jour courante UTC (`YYYY-MM-DD`)
       - `notes`: nettoyé et tronqué à 1000 caractères, ou `null`
       - `created_at` / `updated_at`: `toISOString()`
  6. *Vérification du Badge des 20 Heures (FR-019)* :
     - Sommation des secondes : `totalSeconds = SUM(COALESCE(duration_seconds, duration_minutes * 60))`.
     - Si `totalSeconds >= 72000` et qu'aucun badge n'existe pour cette compétence dans la table `badges` :
       - Insertion atomique du badge dans `badges` (`unlocked_at = now`).
- **Réponses** :
  - `303 See Other` : Redirection avec en-tête `Location: /competences/:id`.
  - `422 Unprocessable Entity` : Données invalides (durée < 60s, format UUID corrompu).
  - `403 Forbidden` : Jeton anti-CSRF absent ou corrompu.
  - `404 Not Found` : Compétence inexistante ou appartenant à un tiers.

---

## 4. Intégration dans la Fiche Compétence Existante (`GET /competences/:id`)

Pour permettre aux apprenants de lancer l'espace de concentration en un clic, la vue maîtresse `src/views/skills/detail.ts` enrichit son bloc d'action d'en-tête avec un bouton d'action principale dédié :

```html
<div class="skill-header-actions">
  <a href="/competences/${skill.id}/focus" class="btn btn-primary btn-focus-launch">
    Démarrer une session Focus
  </a>
  <a href="/competences/${skill.id}/modifier" class="btn btn-outline">Modifier</a>
  <a href="/competences/${skill.id}/supprimer" class="btn btn-ghost text-danger">Supprimer</a>
</div>
```
