# Guide de Démarrage et de Validation Rapide : Compétences, Séances et Progression vers 20 Heures

**Feature**: `004-skills-sessions-progress`  
**Date**: 2026-12-02  
**Statut**: Validé  

Ce guide présente les scénarios exécutables de validation de bout en bout pour vérifier le bon fonctionnement de la gestion des compétences, de l'enregistrement des séances de pratique, de la progression mathématique vers 20 heures, de l'attribution du badge d'accomplissement, de la confirmation de suppression en SSR pur et de l'étanchéité des données. Pour les détails des structures de données et des routes HTTP, consulter le [Modèle de Données](data-model.md) et les [Contrats d'Interface HTTP](contracts/http-api.md).

---

## 1. Prérequis Système

- **Node.js** : version 20 LTS ou supérieure (`node -v` >= 20.0.0).
- **npm** : version 10 ou supérieure (`npm -v`).
- **Configuration locale** : Copier `.env.example` vers `.env` si nécessaire :
  ```bash
  cp .env.example .env
  ```

---

## 2. Procédure d'Installation et Lancement

Depuis la racine du dépôt :

```bash
# Installation des dépendances (aucune nouvelle dépendance ajoutée)
npm install

# Démarrage du serveur en mode développement local
npm run dev
```

L'application est accessible par défaut sur `http://localhost:3000`.

---

## 3. Scénarios de Validation Opérationnelle

### Scénario 1 : Contrôle de typage strict TypeScript

- **Objectif** : Vérifier que l'intégralité du code applicatif, des modèles, services et vues respecte le typage strict (`strict: true`) sans `any` implicite ni erreur de compilation (Principe VI de la Constitution).
- **Commande** :
  ```bash
  npm run typecheck
  ```
- **Résultat attendu** :
  - Code de sortie `0`.
  - Aucune erreur TypeScript.

---

### Scénario 2 : Exécution de la suite de tests automatisés

- **Objectif** : Valider 100% des règles métier, calculs de progression, attributions de badges et contrôles d'accès dans un environnement SQLite mémoire isolé (FR-001 à FR-022, Principe II).
- **Commande** :
  ```bash
  npm test
  ```
- **Résultat attendu** :
  - 100% des tests réussissent sans régression.
  - La suite vérifie :
    1. Création, édition et suppression de compétences avec validation de nom (HTTP 422 si vide).
    2. Enregistrement, modification et suppression de séances avec durées strictement positives (1 à 1440 min).
    3. Rejet des dates futures ou aberrantes (HTTP 422).
    4. Exactitude arithmétique de la sommation des minutes et du pourcentage sans artefact d'arrondi décimal.
    5. Déblocage du badge « Débutant en [nom] » dès 1200 minutes (20h) et conservation immuable si le cumul redescend sous 20h.
    6. Plafonnement de la jauge visuelle à 100% en cas de cumul supérieur à 20h (ex: 22h).
    7. Étanchéité absolue : réponse HTTP 404 lors de toute tentative d'accès à une compétence ou séance d'un tiers.
    8. Protection anti-CSRF : réponse HTTP 403 lors de soumissions POST sans jeton valide.

---

### Scénario 3 : Création d'une compétence et enregistrement de la première séance (US-1 & US-2)

- **Objectif** : Valider le parcours nominal de démarrage d'un apprentissage (SC-001).
- **Procédure manuelle ou automatisée** :
  1. Se connecter avec un compte utilisateur valide (`POST /connexion`).
  2. Cliquer sur le lien « Compétences » dans l'en-tête, puis sur « Ajouter une compétence ».
  3. Remplir le formulaire avec le nom `Compréhension orale B1` et la description `Écoute quotidienne de podcasts FLE`.
  4. Valider le formulaire.
  5. Sur la page détaillée de la compétence nouvellement créée, utiliser le formulaire d'enregistrement rapide pour consigner une séance de `1` heure et `30` minutes à la date du jour avec la note `Épisode Journal en français facile`.
- **Résultats attendus** :
  - Redirection vers `GET /competences/:id`.
  - Affichage : « 1 h 30 min investies », « 18 h 30 min restantes », progression « 7,5 % ».
  - Barre de progression remplie à 7,5%.
  - La séance apparaît dans l'historique chronologique avec date, durée et note.

---

### Scénario 4 : Franchissement du cap des 20 heures et célébration avec la mascotte (US-3 & US-4)

- **Objectif** : Valider l'attribution pérenne du badge « Débutant » et la mise en page de célébration (SC-004, FR-017, FR-019).
- **Procédure** :
  1. Sur la compétence précédente (cumul actuel : 1 h 30 min / 90 min), enregistrer une séance de `18` heures et `30` minutes (1110 min), portant le cumul exactement à `20 h 00 min` (1200 min).
- **Résultats attendus** :
  - La jauge affiche 100% de complétion, `20 h 00 min investies`, `0 h restante`.
  - Un bloc d'accomplissement apparaît avec l'illustration officielle de la mascotte (`sommeil.svg` ou teckel sur sol sable).
  - Le badge « Débutant en Compréhension orale B1 » est mentionné avec la date du jour.
  - Une ligne est persistée de façon unique dans la table `badges`.

---

### Scénario 5 : Immutabilité du badge après réduction du cumul sous 20 heures (US-4, FR-018)

- **Objectif** : Prouver qu'un badge acquis n'est jamais révoqué en cas d'ajustement historique ultérieur.
- **Procédure** :
  1. Depuis l'historique de la compétence du Scénario 4, cliquer sur « Modifier » pour la première séance de 1 h 30 min.
  2. Cliquer sur « Supprimer cette séance » (`POST .../supprimer`).
  3. Le cumul redescend à 18 h 30 min (1110 min).
- **Résultats attendus** :
  - La jauge affiche 18 h 30 min investies et 1 h 30 min restantes (92,5%).
  - Le badge « Débutant en Compréhension orale B1 » **reste affiché et acquis** avec sa date d'obtention initiale d'origine.
  - L'enregistrement dans la table `badges` n'a pas été supprimé.

---

### Scénario 6 : Confirmation explicite de suppression d'une compétence (US-5, FR-007)

- **Objectif** : Valider la prévention des pertes de données accidentelles via écran intermédiaire SSR sans JavaScript.
- **Procédure** :
  1. Depuis la page de la compétence, cliquer sur « Supprimer la compétence ».
  2. Constater la redirection vers `GET /competences/:id/supprimer`.
  3. La page affiche un résumé clair : titre de la compétence, nombre de séances associées à détruire, avertissement irréversible.
  4. Tester le bouton « Annuler et revenir » : retour sans modification sur la page de détail.
  5. Cliquer à nouveau sur « Supprimer » puis valider le formulaire de confirmation définitive.
- **Résultats attendus** :
  - Redirection HTTP 303 vers `/competences`.
  - La compétence n'apparaît plus dans la liste.
  - La compétence, l'ensemble de ses séances et son badge sont définitivement supprimés en base via cascade SQLite.

---

### Scénario 7 : Étanchéité absolue des données entre comptes (US-6, SC-003, FR-002)

- **Objectif** : Prouver qu'aucun utilisateur ne peut accéder ou manipuler les compétences d'un autre utilisateur.
- **Procédure** :
  1. L'utilisateur A crée une compétence (id: `id-competence-A`).
  2. Déconnexion de l'utilisateur A.
  3. Inscription et connexion d'un utilisateur distinct B.
  4. L'utilisateur B tente d'accéder directement à `GET /competences/id-competence-A`.
  5. L'utilisateur B tente de soumettre une séance via `POST /competences/id-competence-A/seances`.
- **Résultats attendus** :
  - Dans tous les cas, le serveur répond par `HTTP 404 Not Found` (et non 403), sans divulguer l'existence de la ressource.
  - Aucune séance n'est ajoutée à la compétence de l'utilisateur A.

---

### Scénario 8 : Accessibilité universelle et fonctionnement sans JavaScript (SC-006, Constitution III & V)

- **Objectif** : Vérifier que 100% des fonctionnalités sont utilisables au clavier et avec JavaScript désactivé.
- **Procédure** :
  1. Désactiver entièrement le JavaScript dans les paramètres du navigateur (ou tester via cURL / Supertest).
  2. Naviguer exclusivement à l'aide des touches `Tab`, `Entrée` et `Espace`.
  3. Parcourir la liste, créer une compétence, enregistrer une séance, modifier une séance, et supprimer une compétence.
- **Résultats attendus** :
  - L'ensemble des formulaires et redirections fonctionne parfaitement.
  - Les indicateurs de focus sont nets et visibles (`:focus-visible`).
  - Aucun script client n'est nécessaire.
