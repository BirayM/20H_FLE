# Guide de Démarrage et de Validation Rapide : Minuteur Focus plein écran, écran Break et enregistrement des séances

**Feature**: `005-focus-timer-sessions`  
**Date**: 2026-12-02  
**Statut**: Validé  

Ce guide présente les scénarios exécutables de bout en bout permettant de vérifier le bon fonctionnement du minuteur de concentration immersif, de l'écran de pause Break asymétrique, du mode Deep Focus, de la synchronisation multi-onglets, de la résilience temporelle sans dérive et de l'enregistrement idempotent vers les 20 heures. Pour les détails du schéma de stockage et des routes HTTP, consulter le [Modèle de Données](data-model.md) et les [Contrats d'Interface HTTP](contracts/http-api.md).

---

## 1. Prérequis Système

- **Node.js** : version 20 LTS ou supérieure (`node -v` >= 20.0.0).
- **npm** : version 10 ou supérieure (`npm -v`).
- **Configuration locale** : Copier `.env.example` vers `.env` si nécessaire :
  ```bash
  cp .env.example .env
  ```

---

## 2. Procédure de Compilation et Lancement

Depuis la racine du dépôt :

```bash
# Compilation du script client Vanilla TypeScript unique vers public/js/focus-timer.js
npm run build:client

# Vérification du typage strict sur l'ensemble du projet
npm run typecheck

# Lancement du serveur en environnement de développement local
npm run dev
```

L'application est accessible localement sur `http://localhost:3000`.

---

## 3. Scénarios de Validation Opérationnelle

### Scénario 1 : Contrôle de typage strict TypeScript

- **Objectif** : Vérifier que l'intégralité du code (serveur, client Vanilla TypeScript, modèles et vues) satisfait le compilateur TypeScript en mode strict (`strict: true`) sans `any` implicite (Principe VI de la Constitution).
- **Commande** :
  ```bash
  npm run typecheck
  ```
- **Résultat attendu** :
  - Code de sortie `0`.
  - Aucune erreur de compilation.

---

### Scénario 2 : Exécution de la suite de tests automatisés

- **Objectif** : Valider 100% des règles métier, transitions de la machine à états, intégrité du schéma SQLite, calcul de non-dérive et idempotence de soumission (FR-001 à FR-024, Principe II).
- **Commande** :
  ```bash
  npm test
  ```
- **Résultat attendu** :
  - 100% des tests unitaires et d'intégration HTTP réussissent.
  - La suite valide notamment :
    1. L'accès restreint à l'espace Focus (`GET /competences/:id/focus`) avec rejet HTTP 404 pour les compétences tierces ou inexistantes (FR-020).
    2. L'idempotence stricte à 100% lors de soumissions multiples de `POST .../enregistrer` (SC-003, FR-017).
    3. Le rejet HTTP 422 pour les séances inférieures à 60 secondes.
    4. L'attribution automatique et atomique du badge des 20 heures dès que le cumul de secondes atteint ou dépasse 72 000 secondes (FR-019).
    5. Le bon rejet HTTP 403 en l'absence de jeton anti-CSRF valide.

---

### Scénario 3 : Conduite d'une séance Focus immersive plein écran (US-1, FR-001, FR-002)

- **Objectif** : Valider l'expérience plein écran sans barres de navigation globales avec le chronomètre monumental.
- **Procédure** :
  1. Se connecter avec un compte utilisateur valide (`POST /connexion`).
  2. Accéder à la page d'une compétence existante (`GET /competences/:id`).
  3. Cliquer sur le bouton principal proéminent « Démarrer une session Focus ».
- **Résultats attendus** :
  - L'écran Focus s'affiche dans une disposition `100vw × 100dvh` immersive.
  - L'en-tête global et le pied de page du site sont masqués.
  - La zone haute affiche le mot-symbole discret « PAWSE », le titre de la compétence, la pastille d'état dynamique (« En cours ») et la bascule « Deep Focus ».
  - La zone centrale affiche le chronomètre géant en police JetBrains Mono Light calibré avec `--taille-chrono-focus`.
  - La zone basse présente le rappel du cumul et le trio de boutons d'action : `Pause` (orange), `Prendre une pause` et `Terminer`.

---

### Scénario 4 : Contrôle au clavier et mise en pause sans dérive (US-1, FR-003, FR-004)

- **Objectif** : Vérifier la bascule fluide marche/pause via bouton et barre d'espace.
- **Procédure** :
  1. Durant la session active du Scénario 3, appuyer sur la touche `Espace` du clavier.
  2. Constater l'arrêt instantané du chronomètre à la seconde près.
  3. Le bouton principal devient « Reprendre » et la pastille d'état indique « En pause ».
  4. Appuyer à nouveau sur la barre `Espace`.
- **Résultats attendus** :
  - Le chronomètre reprend exactement là où il s'était arrêté sans saut ni dérive.
  - Aucune seconde n'est accumulée pendant la durée de la pause.

---

### Scénario 5 : Pause structurée (Break) avec illustration mascotte (US-2, FR-008, FR-009)

- **Objectif** : Valider l'écran Break asymétrique et la sanctuarisation du temps de travail (SC-002).
- **Procédure** :
  1. Depuis l'écran Focus, cliquer sur « Prendre une pause ».
  2. L'interface bascule en composition asymétrique :
     - 60% fond crème avec chronomètre dédié à la pause et message invitant au repos.
     - 40% fond vert sauge (`var(--sauge)`) avec la mascotte officielle endormie sur socle sable (`sommeil.svg`).
  3. Laisser s'écouler 30 secondes de repos.
  4. Cliquer sur « Reprendre le travail ».
- **Résultats attendus** :
  - L'interface revient sur l'écran Focus.
  - Le chronomètre de travail n'a pas bougé pendant la pause : 0 seconde de repos n'a été ajoutée au travail (SC-002).
  - Sur écran de largeur < 768 px, la composition s'adapte en une colonne verticale fluide sans ascenseur horizontal.

---

### Scénario 6 : Mode Deep Focus (US-2, FR-010, FR-011)

- **Objectif** : Valider l'épuration visuelle maximale et l'immunité au survol souris.
- **Procédure** :
  1. Sur l'écran Focus, appuyer sur la touche `D` ou cliquer sur le bouton « Deep Focus ».
  2. Constater la disparition de l'en-tête et du pied de page : seuls le chronomètre monumental et un bouton discret de sortie restent visibles.
  3. Déplacer la souris sur l'écran : le mode Deep Focus ne se désactive pas.
  4. Appuyer sur la touche `Échap` ou la touche `D`.
- **Résultats attendus** :
  - L'écran complet est immédiatement restauré avec une transition fluide.

---

### Scénario 7 : Résilience aux rechargements (`F5`) et synchronisation multi-onglets (US-3, FR-012, FR-013, FR-014)

- **Objectif** : Prouver la non-dérive temporelle et la cohérence inter-onglets native sans serveur distant.
- **Procédure** :
  1. Lancer une session Focus.
  2. Ouvrir le même lien dans un second onglet du même navigateur.
  3. Constater que les deux onglets affichent le même temps synchronisé.
  4. Dans le premier onglet, cliquer sur « Pause ».
  5. Observer immédiatement le second onglet : il bascule en pause sans intervention.
  6. Recharger la page du premier onglet via la touche `F5`.
- **Résultats attendus** :
  - Après rechargement, la session est restaurée à la seconde près sans aucune perte d'information (SC-004).
  - Aucune session concurrente n'est créée.

---

### Scénario 8 : Récapitulatif, saisie de notes et enregistrement idempotent (US-3, FR-015, FR-016, FR-017)

- **Objectif** : Valider la fin de séance, la restitution du bilan et la protection absolue contre les doublons.
- **Procédure** :
  1. Après avoir accumulé au moins 60 secondes de travail effectif, cliquer sur « Terminer ».
  2. L'écran `SESSION_REVIEW` s'affiche avec la durée nette (ex: `0 h 01 min 15 s`) et le nouveau cumul calculé.
  3. Renseigner dans le champ de notes : `Exercice de prononciation des voyelles nasales`.
  4. Cliquer rapidement deux fois de suite sur « Enregistrer ma séance ».
- **Résultats attendus** :
  - La requête est traitée de façon strictement idempotente : une seule ligne est insérée en base (SC-003).
  - Le stockage temporaire `localStorage` est immédiatement purgé (FR-018).
  - Redirection vers `GET /competences/:id` : la séance apparaît dans l'historique et le cumul est mis à jour.

---

### Scénario 9 : Déblocage automatique du badge des 20 heures (US-3, FR-019, SC-007)

- **Objectif** : Vérifier que l'atteinte du seuil de 72 000 secondes débloque instantanément le badge.
- **Procédure** :
  1. Pratiquer sur une compétence cumulant 19h55 (71 700 secondes).
  2. Conduire une session Focus de 10 minutes (600 secondes) et la valider.
- **Résultats attendus** :
  - Le nouveau cumul atteint 72 300 secondes (supérieur au seuil de 72 000 secondes / 20 heures).
  - Le badge « Débutant en [nom de la compétence] » est instantanément attribué et visible sur la page avec la mascotte et la date d'obtention.

---

### Scénario 10 : Accessibilité a11y et dégradation sans JavaScript (US-4, FR-022, FR-024, SC-008)

- **Objectif** : Valider la politesse des annonces vocales et l'alternative sans script.
- **Procédure** :
  1. Activer un inspecteur d'accessibilité : vérifier que `#focus-announcer` reçoit des messages lors des bascules d'état (pause, reprise, fin), mais ne reçoit AUCUN message à la seconde près.
  2. Vérifier que le titre de l'onglet (`document.title`) affiche dynamiquement `HH:MM:SS - [Compétence]`.
  3. Désactiver entièrement JavaScript dans les paramètres du navigateur et rafraîchir la page `GET /competences/:id/focus`.
- **Résultats attendus** :
  - Le bandeau `<noscript>` s'affiche chaleureusement.
  - Le bouton direct invite l'utilisateur à consigner sa pratique via le formulaire manuel classique (`#ajouter-seance`).
