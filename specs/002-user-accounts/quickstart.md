# Guide de Démarrage et de Validation Rapide : Comptes Utilisateurs

**Feature**: `002-user-accounts`  
**Date**: 2026-11-30  
**Statut**: Validé  

Ce guide détaille les scénarios exécutables de validation de bout en bout de la fonctionnalité de comptes utilisateurs (inscription, connexion, déconnexion, espace réservé, sécurité des sessions et protection CSRF). Pour les spécifications exhaustives des structures de données et des en-têtes HTTP, consulter le [Modèle de données](data-model.md) et les [Contrats d'interface HTTP](contracts/http-api.md).

---

## 1. Prérequis Système

- **Node.js** : version 20 LTS ou supérieure (`node -v` >= 20.0.0).
- **npm** : version 10 ou supérieure (`npm -v`).
- **Fichier d'environnement** : Copier `.env.example` vers `.env` pour le développement local :
  ```bash
  cp .env.example .env
  ```

---

## 2. Procédure d'Installation

Depuis la racine du dépôt :

```bash
# Installation des dépendances (incluant better-sqlite3)
npm install
```

---

## 3. Scénarios de Validation Opérationnelle

### Scénario 1 : Contrôle de conformité TypeScript en mode strict

- **Objectif** : Vérifier que l'intégralité du code et des tests respecte le typage strict sans `any` implicite ni erreur de compilation (Principe VI).
- **Commande** :
  ```bash
  npm run typecheck
  ```
- **Résultat attendu** :
  - Code de sortie `0`.
  - Aucune erreur de typage n'est signalée.

---

### Scénario 2 : Exécution de la suite de tests automatisés

- **Objectif** : Valider 100% des cas nominaux, limites et de sécurité en environnement isolé via Vitest et Supertest (FR-020, SC-007, Principe II).
- **Commande** :
  ```bash
  npm test
  ```
- **Résultat attendu** :
  - 100% des tests réussissent sans avertissement.
  - La suite vérifie notamment :
    1. Inscription réussie avec mot de passe de 10+ caractères et redirection vers `/` avec cookie `session_id`.
    2. Rejets d'inscription : e-mail syntaxiquement invalide, mot de passe < 10 caractères, e-mail déjà existant (insensible à la casse) avec réponses HTTP 422.
    3. Connexion réussie et échec unifié (« Identifiants incorrects ») avec réponse HTTP 422.
    4. Déconnexion via POST `/deconnexion` détruisant la session en base et invalidant le cookie (`Max-Age=0`).
    5. Restriction de `/compte` : statut 200 avec en-têtes `Cache-Control: no-store` si authentifié, redirection vers `/connexion?returnTo=/compte` si anonyme.
    6. Rejet systématique HTTP 403 de toute requête POST dépourvue de jeton `_csrf` valide.
    7. Persistance des comptes et sessions après redémarrage du serveur.
    8. Absence totale de mot de passe en clair dans la base SQLite.

---

### Scénario 3 : Parcours d'inscription nominal et connexion automatique

- **Objectif** : Vérifier l'expérience d'un nouvel apprenant créant son compte (User Story 1, SC-001).
- **Procédure manuelle ou via cURL** :
  1. Démarrer le serveur en développement :
     ```bash
     npm run dev
     ```
  2. Ouvrir le navigateur sur `http://localhost:3000/inscription` (ou interroger `GET /inscription`).
  3. Remplir le formulaire avec l'adresse `apprenant@example.com` et un mot de passe sécurisé (ex: `MonSuperMotDePasse123`).
  4. Valider le formulaire (POST).
- **Vérifications** :
  - L'utilisateur est redirigé vers `/` (HTTP 303).
  - La page d'accueil affiche distinctement le texte : `Connecté en tant que apprenant@example.com`.
  - Le cookie `session_id` est positionné avec les attributs `HttpOnly` et `SameSite=Lax`.

---

### Scénario 4 : Parcours de connexion et gestion des identifiants incorrects

- **Objectif** : Vérifier la neutralité des messages d'erreur et la connexion d'un apprenant existant (User Story 2, SC-002).
- **Procédure** :
  1. Se rendre sur `http://localhost:3000/connexion`.
  2. Tenter une connexion avec `inconnu@example.com` et un mot de passe quelconque.
     - **Constat** : Réponse HTTP 422, message unique « Identifiants incorrects » sans divulgation de l'existence de l'e-mail.
  3. Tenter une connexion avec `apprenant@example.com` et un mauvais mot de passe.
     - **Constat** : Message strictement identique « Identifiants incorrects ».
  4. Saisir les bons identifiants `Apprenant@Example.com` (variation de casse) et `MonSuperMotDePasse123`.
     - **Constat** : Redirection vers `/` et confirmation de connexion.

---

### Scénario 5 : Déconnexion et protection contre le retour arrière du navigateur

- **Objectif** : Vérifier la destruction de session côté serveur et la non-disponibilité du cache (User Story 3, FR-011).
- **Procédure** :
  1. Depuis l'état connecté, naviguer sur `http://localhost:3000/compte`.
  2. Cliquer sur le bouton « Se déconnecter » (soumet le formulaire POST `/deconnexion`).
  3. L'utilisateur est redirigé sur `/` en état non connecté.
  4. Cliquer sur le bouton « Précédent » (*Back*) du navigateur pour revenir sur `/compte`.
- **Vérifications** :
  - Le navigateur ré-interroge le serveur en vertu des en-têtes `Cache-Control: no-cache, no-store, must-revalidate`.
  - Le serveur constate l'absence de session active et redirige immédiatement vers `/connexion?returnTo=/compte`.
  - Aucune information personnelle n'est lisible dans la mémoire cache du navigateur.

---

### Scénario 6 : Accès conditionnel à l'espace personnel `/compte` et mémorisation de cible

- **Objectif** : Valider la protection de route et la redirection avec `returnTo` (User Story 4, SC-006).
- **Procédure** :
  1. Ouvrir une session de navigation privée (sans cookie de session).
  2. Tenter d'accéder directement à `http://localhost:3000/compte`.
  3. Constater la redirection immédiate vers `http://localhost:3000/connexion?returnTo=/compte`.
  4. S'authentifier sur le formulaire affiché.
- **Vérifications** :
  - Après validation des identifiants, l'utilisateur est automatiquement réorienté vers `/compte` au lieu de `/`.
  - La page `/compte` affiche l'adresse e-mail du compte connecté.

---

### Scénario 7 : Répudiation des requêtes dépourvues de jeton anti-CSRF

- **Objectif** : Confirmer la protection défensive contre les attaques CSRF (User Story 5, SC-004, FR-016).
- **Procédure cURL** :
  ```bash
  curl -i -X POST http://localhost:3000/inscription \
    -d "email=attaquant@example.com&password=MotDePasseValide123"
  ```
- **Résultat attendu** :
  - Code de statut HTTP `403 Forbidden`.
  - Aucun utilisateur créé dans la base de données.

---

### Scénario 8 : Persistance des données après redémarrage du serveur

- **Objectif** : Confirmer la durabilité des comptes et des sessions dans le fichier SQLite (FR-013).
- **Procédure** :
  1. Créer un compte utilisateur et noter l'adresse e-mail.
  2. Arrêter le processus serveur (`Ctrl+C`).
  3. Relancer le serveur (`npm start` ou `npm run dev`).
  4. Recharger la page d'accueil avec le cookie de session précédemment émis.
- **Résultat attendu** :
  - L'utilisateur est toujours reconnu comme connecté sans devoir ressaisir ses identifiants.
  - La commande `sqlite3 ./data/20h-fle.db "SELECT email FROM users;"` confirme la présence du compte.

---

### Scénario 9 : Verrouillage du démarrage de production sans secret de session

- **Objectif** : Confirmer l'arrêt préventif si `SESSION_SECRET` est absent en production (FR-017).
- **Commande** :
  ```bash
  NODE_ENV=production PORT=3000 DATABASE_PATH="./data/prod.db" node dist/server.js
  ```
- **Résultat attendu** :
  - Le serveur refuse de démarrer.
  - Message d'erreur bloquant sur `stderr` signalant l'absence de `SESSION_SECRET`.
  - Code de sortie du processus égal à `1`.
