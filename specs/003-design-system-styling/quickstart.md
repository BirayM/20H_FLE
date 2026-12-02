# Guide de Démarrage et de Validation Rapide : Habillage et Système de Design

**Feature**: `003-design-system-styling`  
**Date**: 2026-12-02  
**Statut**: Validé  

Ce guide détaille les scénarios exécutables de validation de bout en bout de l'habillage et du système de design des pages existantes (source unique des jetons, polices auto-hébergées, gabarit commun avec navigation contextuelle, accessibilité des formulaires, boutons avec neutralisation cinétique, responsive 360 px et intégrité de la charte). Pour les spécifications exhaustives des structures de données et des en-têtes HTTP, consulter le [Modèle de données](data-model.md) et les [Contrats d'interface HTTP](contracts/http-styling.md).

---

## 1. Prérequis Système

- **Node.js** : version 20 LTS ou supérieure (`node -v` >= 20.0.0).
- **npm** : version 10 ou supérieure (`npm -v`).
- **Dépendances installées** :
  ```bash
  npm install
  ```

---

## 2. Scénarios de Validation Opérationnelle

### Scénario 1 : Contrôle de conformité TypeScript en mode strict

- **Objectif** : Vérifier que l'ensemble du code TypeScript (vues enrichies, middlewares et tests) respecte le typage strict sans `any` implicite ni erreur de compilation (Principe VI).
- **Commande** :
  ```bash
  npm run typecheck
  ```
- **Résultat attendu** :
  - Code de sortie `0`.
  - Aucune erreur de typage n'est signalée.

---

### Scénario 2 : Exécution de la suite de tests automatisés et non-régression

- **Objectif** : Valider que 100% des tests préexistants continuent de passer avec succès et que les nouveaux tests d'intégrité de la charte graphique réussissent (FR-019, SC-008, Principe II).
- **Commande** :
  ```bash
  npm test
  ```
- **Résultat attendu** :
  - 100% des fichiers de tests réussissent (au moins 10 fichiers de test avec `styling.test.ts`).
  - Zéro régression sur l'authentification, les sessions, les comptes et la protection CSRF.

---

### Scénario 3 : Contrôle d'intégrité zéro couleur hexadécimale sauvage (SC-003, FR-008)

- **Objectif** : S'assurer qu'aucune valeur de couleur hexadécimale n'est présente dans les fichiers sources de l'application ou les feuilles de style en dehors de `design/tokens.css` (Principe VII).
- **Procédure de validation rapide via commande shell** :
  ```bash
  # Recherche d'occurrences hexadécimales dans src/ et public/
  grep -rnE "#[0-9a-fA-F]{3,8}\b" src/ public/
  ```
- **Résultat attendu** :
  - Aucun résultat n'est retourné (code de sortie `1`).
  - Seul `design/tokens.css` contient des déclarations hexadécimales (ex: `#F6F0E5`, `#282820`, `#E47B49`).

---

### Scénario 4 : Contrôle d'auto-hébergement strict et zéro domaine externe (SC-002, FR-005)

- **Objectif** : Vérifier que toutes les pages et styles sont distribués localement sans aucune dépendance vers un domaine ou CDN externe (Google Fonts, CDN JS/CSS, etc.).
- **Procédure de validation rapide via commande shell** :
  ```bash
  # Démarrer le serveur en arrière-plan
  npm run dev &
  PID=$!
  sleep 1

  # Vérification des liens externes sur les pages clés
  curl -s http://localhost:3000/ | grep -E "(https?://|//)"
  curl -s http://localhost:3000/inscription | grep -E "(https?://|//)"
  curl -s http://localhost:3000/css/app.css | grep -E "(https?://|//)"

  # Arrêt du processus
  kill $PID
  ```
- **Résultat attendu** :
  - 0 référence externe trouvée dans le HTML rendu et dans `app.css`.
  - Toutes les polices Manrope et JetBrains Mono sont chargées depuis `/fonts/...`.

---

### Scénario 5 : Gabarit commun et navigation unifiée selon l'état de session (US-1, FR-001 à FR-003)

- **Objectif** : Vérifier la présence de l'en-tête discret, du mot-symbole « 20H-FLE » et de la navigation contextuelle selon que l'utilisateur est visiteur ou connecté.
- **Procédure** :
  1. Lancer l'application : `npm run dev`.
  2. Naviguer sur `http://localhost:3000/` en mode visiteur anonyme :
     - Vérifier la présence de l'en-tête avec `<a href="/" class="site-brand">20H-FLE</a>`.
     - Vérifier les liens de navigation : « Accueil », « S'inscrire » et « Se connecter ».
     - Vérifier le fond crème dominant (`--fond` / `--creme`).
  3. Se connecter avec un compte apprenant sur `http://localhost:3000/connexion`.
  4. Constater la mise à jour de la barre d'en-tête sur toutes les pages (`/`, `/compte`) :
     - Liens présents : « Accueil », « Compte ».
     - Action présente : bouton sobre « Se déconnecter » dans un formulaire sécurisé POST avec jeton anti-CSRF masqué.
     - Constater l'absence de formulaire de déconnexion dupliqué dans le corps principal de la page de compte.

---

### Scénario 6 : Formulaires accessibles, lisibilité des erreurs et focus clavier (US-2, FR-013 à FR-016)

- **Objectif** : Valider l'ergonomie, le contraste et l'accessibilité des formulaires d'inscription et de connexion.
- **Procédure** :
  1. Ouvrir `http://localhost:3000/inscription`.
  2. Parcourir les champs à l'aide de la touche `Tabulation` :
     - **Vérification** : Chaque champ et bouton affiche un indicateur de focus nettement visible (`outline: 2px solid var(--charbon)`).
  3. Soumettre le formulaire vide :
     - **Vérification** : La page réaffiche les erreurs (HTTP 422).
     - Le texte de l'erreur est de couleur charbon (contraste 11,5:1 sur fond crème, > 4,5:1 WCAG AA).
     - L'erreur est mise en valeur par un filet vertical orange (`border-left: 3px solid var(--orange)`).
     - Le champ fautif porte `aria-invalid="true"` et `aria-describedby="email-error"`.
     - Le bouton de soumission est un bouton principal orange (`.btn-primary`) avec angles à 4 px.

---

### Scénario 7 : Boutons, transitions et réduction de mouvement (US-4, FR-009, FR-011, FR-017)

- **Objectif** : Vérifier le comportement visuel des boutons et la neutralisation instantanée des animations sous `prefers-reduced-motion`.
- **Procédure** :
  1. Survoler un bouton principal : son fond bascule en charbon et son texte en crème de manière fluide (150 ms).
  2. Survoler un bouton secondaire : son fond bascule en sable de manière fluide (150 ms).
  3. Activer la réduction de mouvement dans le système d'exploitation ou via les outils développeur du navigateur (Émulation `prefers-reduced-motion: reduce`) :
     - **Vérification** : Le changement d'état lors du survol devient instantané (durée de transition = 0 ms).
     - Aucune autre animation n'est présente sur le reste de la page.

---

### Scénario 8 : Réactivité mobile sur écran étroit (US-4, FR-018, SC-005)

- **Objectif** : Valider la lisibilité et l'absence totale de défilement horizontal sur écran ultra-compact de 360 px.
- **Procédure** :
  1. Ouvrir les outils de développement du navigateur et régler la largeur de l'émulateur d'écran à 360 px.
  2. Consulter successivement `/`, `/inscription`, `/connexion`, `/compte` et une page 404.
  3. **Vérifications** :
     - Aucun défilement horizontal n'apparaît (`overflow-x`).
     - Les textes se redisposent avec des marges aérées.
     - Les boutons et champs de formulaire s'adaptent naturellement à la largeur disponible sans troncature ni débordement.
