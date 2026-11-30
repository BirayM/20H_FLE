# Modèle de Données : Comptes Utilisateurs et Sessions

**Feature**: `002-user-accounts`  
**Date**: 2026-11-30  
**Statut**: Validé  

Ce document formalise les entités de données, le schéma relationnel SQLite, les types TypeScript, les règles de validation et le cycle de vie des états pour la gestion des comptes utilisateurs, des sessions persistantes et de la sécurité anti-CSRF.

---

## 1. Schéma Relationnel SQLite (DDL)

La persistance repose sur un fichier SQLite local configuré via la variable d'environnement `DATABASE_PATH` (FR-013).

```sql
-- Activation des clés étrangères pour garantir l'intégrité référentielle
PRAGMA foreign_keys = ON;

-- Table des comptes utilisateurs
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY NOT NULL,
    email TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

-- Index unique insensible à la casse sur l'adresse e-mail (FR-002)
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users(LOWER(email));

-- Table des sessions utilisateurs (authentifiées et pré-authentifiées pour CSRF)
CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    csrf_token TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_active_at TEXT NOT NULL
);

-- Index pour accélérer le nettoyage des sessions expirées et les recherches par utilisateur
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
```

---

## 2. Entités Métier et Types TypeScript

### 2.1. Entité Compte Utilisateur (`UserAccount`)

Représente l'identité d'un apprenant sur la plateforme 20H-FLE.

```typescript
export interface UserAccount {
  /**
   * Identifiant unique immuable du compte (UUID v4 généré via crypto.randomUUID()).
   */
  readonly id: string;

  /**
   * Adresse e-mail normalisée (nettoyée des espaces superflus et en minuscules).
   * Unique dans le système.
   */
  readonly email: string;

  /**
   * Empreinte cryptographique du mot de passe salé au format "<salt_hex>:<hash_hex>".
   * Dérivée via crypto.scrypt (FR-014).
   */
  readonly passwordHash: string;

  /**
   * Horodatage UTC ISO 8601 de création du compte (Principe V).
   */
  readonly createdAt: string;

  /**
   * Horodatage UTC ISO 8601 de dernière mise à jour.
   */
  readonly updatedAt: string;
}
```

#### Règles de validation des attributs utilisateur

| Champ | Type | Contraintes & Règles de validation | Erreur associée (FR-004) |
| :--- | :--- | :--- | :--- |
| `id` | `string` | UUID v4 conforme RFC 4122 (`/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i`). Non nul, immuable. | N/A (généré en interne) |
| `email` | `string` | Syntaxe e-mail valide (`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`). Normalisé en minuscules (`.toLowerCase()`) et sans espaces de bordure (`.trim()`). Longueur max 255 caractères. Unicité stricte en base de données. | « L'adresse e-mail n'est pas valide. » si syntaxe incorrecte.<br>« Cette adresse e-mail est déjà utilisée. » si doublon. |
| `passwordHash` | `string` | Mot de passe source : au moins 10 caractères (`password.length >= 10`), tous caractères Unicode acceptés. Format stocké : 32 caractères hexadécimaux de sel (16 octets) + `:` + 128 caractères hexadécimaux de dérivation (64 octets). Jamais journalisé ni exposé en clair. | « Le mot de passe doit comporter au moins 10 caractères. » |
| `createdAt` | `string` | Horodatage UTC au format ISO 8601 (`YYYY-MM-DDTHH:mm:ss.sssZ`). Immuable. | N/A |
| `updatedAt` | `string` | Horodatage UTC au format ISO 8601. Mis à jour lors de modifications. | N/A |

---

### 2.2. Entité Session Utilisateur (`UserSession`)

Représente une session active ou pré-authentifiée, conservée en base SQLite.

```typescript
export interface UserSession {
  /**
   * Jeton de session opaque cryptographiquement aléatoire de 64 caractères hexadécimaux (32 octets).
   * Sert de valeur pour le cookie "session_id".
   */
  readonly id: string;

  /**
   * Identifiant du compte utilisateur associé, ou null si session visiteur anonyme (CSRF).
   */
  readonly userId: string | null;

  /**
   * Jeton de protection anti-CSRF associé à la session (48 caractères hex, 24 octets).
   */
  readonly csrfToken: string;

  /**
   * Horodatage UTC ISO 8601 d'expiration de la session (14 jours glissants).
   */
  readonly expiresAt: string;

  /**
   * Horodatage UTC ISO 8601 de création de la session.
   */
  readonly createdAt: string;

  /**
   * Horodatage UTC ISO 8601 de dernière activité constatée.
   */
  readonly lastActiveAt: string;
}
```

#### Règles de validation des attributs de session

| Champ | Type | Contraintes & Règles de validation |
| :--- | :--- | :--- |
| `id` | `string` | Chaîne de 64 caractères hexadécimaux (`/^[0-9a-f]{64}$/`). Générée via `crypto.randomBytes(32).toString('hex')`. |
| `userId` | `string \| null` | Clé étrangère pointant vers `users.id` avec `ON DELETE CASCADE`. Nul pour les visiteurs non authentifiés. |
| `csrfToken` | `string` | Chaîne de 48 caractères hexadécimaux (`/^[0-9a-f]{48}$/`). Générée via `crypto.randomBytes(24).toString('hex')`. |
| `expiresAt` | `string` | Date ISO 8601 UTC. Durée par défaut : `Date.now() + 14 * 24 * 60 * 60 * 1000`. Toute session dont `expiresAt <= new Date().toISOString()` est considérée comme inactive et révoquée. |
| `lastActiveAt` | `string` | Date ISO 8601 UTC mise à jour lors de requêtes authentifiées. |

---

## 3. Modèles de Données des Formulaires et DTOs (Data Transfer Objects)

### 3.1. Formulaire d'Inscription (`RegisterDTO` & `RegisterFormState`)

```typescript
export interface RegisterInput {
  readonly email?: string;
  readonly password?: string;
  readonly _csrf?: string;
}

export interface RegisterFieldErrors {
  readonly email?: string;
  readonly password?: string;
}

export interface RegisterFormState {
  readonly values: {
    readonly email: string;
  };
  readonly errors: RegisterFieldErrors;
  readonly csrfToken: string;
}
```

- **Règle de sécurité de restitution** : En cas d'erreur de validation (HTTP 422), `values.email` est réinjecté pour éviter à l'apprenant de ressaisir son adresse, mais la valeur du mot de passe n'est **JAMAIS** renvoyée dans le formulaire (FR-004).

---

### 3.2. Formulaire de Connexion (`LoginDTO` & `LoginFormState`)

```typescript
export interface LoginInput {
  readonly email?: string;
  readonly password?: string;
  readonly _csrf?: string;
  readonly returnTo?: string;
}

export interface LoginFormState {
  readonly values: {
    readonly email: string;
    readonly returnTo: string;
  };
  readonly error?: string; // Toujours "Identifiants incorrects" en cas d'échec (FR-009)
  readonly csrfToken: string;
}
```

- **Règle de neutralité de l'erreur** : Si l'adresse e-mail n'existe pas en base ou si le mot de passe est incorrect, le message d'erreur est strictement identique : `error: "Identifiants incorrects"` (FR-009).
- **Validation du paramètre `returnTo`** : Doit être un chemin absolu local (commence par `/`, ne commence pas par `//`, sans caractères `:` ou protocoles externes). Si invalide, il est réinitialisé à `/` (Clarification Q5).

---

### 3.3. Modèle d'Affichage du Compte (`AccountViewModel`)

```typescript
export interface AccountViewModel {
  readonly user: {
    readonly id: string;
    readonly email: string;
    readonly createdAt: string;
  };
  readonly csrfToken: string;
}
```

---

### 3.4. Modèle d'Affichage de la Page d'Accueil (`HomeViewModel`)

```typescript
export interface HomeViewModel {
  /**
   * Informations de l'utilisateur connecté, ou null si anonyme.
   */
  readonly currentUser: {
    readonly email: string;
  } | null;

  /**
   * Jeton CSRF requis pour le formulaire de déconnexion.
   */
  readonly csrfToken: string;
}
```

---

## 4. Cycle de Vie et Transitions d'États

### 4.1. Cycle de Vie d'un Compte Utilisateur

```text
[ Inexistant ]
      │
      │ Soumission POST /inscription valide (email unique, mdp >= 10 car.)
      ▼
[ Compte Créé (persistance SQLite) ]
      │
      ├── Authentification valide ──► [ Session active associée ]
      │
      └── Suppression (ON DELETE CASCADE) ──► [ Suppression des sessions rattachées ]
```

### 4.2. Cycle de Vie d'une Session

```text
[ Visiteur Anonyme ]
      │
      │ Accès GET /inscription ou GET /connexion
      ▼
[ Session Pré-Auth (userId = null, csrfToken valide) ]
      │
      ├── Soumission POST /connexion ou POST /inscription réussie
      │         │
      │         ▼
      │   [ Session Authentifiée (userId = UserAccount.id, TTL 14 jours glissants) ]
      │         │
      │         ├── Chaque requête authentifiée ──► Renouvellement de expires_at
      │         │
      │         ├── Déconnexion explicite (POST /deconnexion)
      │         │         │
      │         │         ▼
      │         └───► [ Session Détruite en base ] ──► Cookie révoqué (Max-Age=0)
      │
      └── Expiration naturelle (Date.now() > expiresAt) ──► Rejet HTTP, nettoyage
```

---

## 5. Matrice des Règles de Gestion Métier

| Identifiant | Règle Métier | Comportement Système | Statut HTTP |
| :--- | :--- | :--- | :--- |
| **RG-ACC-01** | Unicité de l'e-mail | Comparaison insensible à la casse (`LOWER(email)`). Doublon interdit. | HTTP 422 avec message en français. |
| **RG-ACC-02** | Format de l'e-mail | Expression rationnelle standard. Nettoyage des espaces de bordure. | HTTP 422 avec message relié au champ. |
| **RG-ACC-03** | Longueur mot de passe | Mot de passe >= 10 caractères Unicode. | HTTP 422 avec message explicite. |
| **RG-ACC-04** | Hachage non réversible | `crypto.scrypt` avec sel 16 octets aléatoire. Format `salt:hash`. | N/A (Traitement serveur). |
| **RG-ACC-05** | Confidentialité échec connexion | Message unique « Identifiants incorrects ». Zéro indice sur l'existence du compte. | HTTP 422 avec annonce `role="alert"`. |
| **RG-ACC-06** | Protection Anti-CSRF | Validation en temps constant du champ `_csrf` avec le jeton de la session. | HTTP 403 si absent, invalide ou expiré. |
| **RG-ACC-07** | Restriction de `/compte` | Vérification de la session active en base. Si absent : redirection avec paramètre de retour. | HTTP 303 vers `/connexion?returnTo=/compte`. |
| **RG-ACC-08** | Invalidation au retour arrière | En-têtes `Cache-Control: no-cache, no-store, must-revalidate` sur les pages privées. | HTTP 200 avec headers stricts. |
