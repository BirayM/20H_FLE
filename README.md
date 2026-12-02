# 20H-FLE

Application web d'apprentissage et de suivi de pratique du Français Langue Étrangère (FLE), fondée sur la méthode des 20 heures de pratique délibérée et focalisée.

## Principes du Projet

- **Simplicité et Frugalité** : Dépendances réduites au strict minimum, aucun framework superflu (KISS, YAGNI).
- **Rendu Serveur (SSR-First)** : Rendu 100% côté serveur via Express en français (`lang="fr"`), fonctionnement intégral sans JavaScript côté client.
- **Sécurité Défensive** : Zéro secret commité, désactivation des en-têtes révélateurs (`X-Powered-By`), gestion des erreurs sans fuite d'informations techniques.
- **Tests Automatisés Obligatoires** : 100% de la logique couverte par des tests automatisés exécutables en mémoire via Vitest et Supertest.
- **TypeScript Strict** : Typage statique rigoureux sans `any` ni contournement.

## Architecture

Le socle serveur sépare explicitement la définition applicative du cycle de vie réseau :
- `src/app.ts` : configure l'application Express, les en-têtes de sécurité, les routes (`/`, `/health`) et le gestionnaire 404. Il est exporté sans liaison de port pour permettre les tests Supertest in-memory.
- `src/server.ts` : point d'entrée exécutable pour `npm run dev` et `npm start`. Résout le port d'écoute, démarre `app.listen()` et intercepte proprement les signaux de terminaison (`SIGINT`, `SIGTERM`).
- `src/config/env.ts` : validation stricte et résolution des variables d'environnement (`PORT`, `NODE_ENV`).
- `src/views/` : gabarits SSR purs générant du HTML5 sémantique sans moteur de template lourd.

## Prérequis

- **Node.js** : version 20 LTS ou supérieure (`node -v` >= 20.0.0)
- **npm** : version 10 ou supérieure

## Installation

```bash
# Cloner le dépôt et installer les dépendances
npm install
```

## Configuration

Les paramètres d'exécution sont configurables via les variables d'environnement. Un fichier modèle versionné sans données sensibles est fourni :

```bash
cp .env.example .env
```

| Variable | Défaut | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | Port d'écoute HTTP (entier valide entre 1 et 65535). |
| `NODE_ENV` | `development` | Environnement d'exécution (`development`, `production`, `test`). |
| `DATABASE_PATH` | `./data/20h-fle.db` | Chemin du fichier de persistance SQLite local (`:memory:` en test). |
| `SESSION_SECRET` | *(valeur dev)* | Clé secrète de signature des sessions. **Obligatoire en production** (le serveur refuse de démarrer avec exit code 1 si absent). |

## Persistance SQLite

Les données applicatives (comptes utilisateurs et sessions persistantes) sont conservées dans une base de données SQLite locale configurée par `DATABASE_PATH`.
Le répertoire parent de la base est automatiquement créé si absent.
En environnement de test (`NODE_ENV=test`), une base en mémoire (`:memory:`) ou un fichier temporaire isolé est utilisé afin de garantir l'étanchéité stricte avec l'environnement de développement.

## Commandes d'Exploitation

### Développement

Lance le serveur TypeScript avec redémarrage automatique à chaque modification de code :

```bash
npm run dev
```

### Tests Automatisés

Exécute l'ensemble de la suite de tests automatisés (unitaires et intégration HTTP en mémoire sans écoute TCP physique) :

```bash
npm test
```

### Contrôle du Typage TypeScript

Vérifie l'absence de toute erreur de compilation ou de typage sur l'ensemble du projet :

```bash
npm run typecheck
```

### Compilation du Client Web (Vanilla TypeScript)

Compile le script client unique du minuteur Focus (`src/client/focus-timer.ts`) vers `public/js/focus-timer.js` sans aucun framework :

```bash
npm run build:client
```

### Compilation de Production

Compile le script client puis l'application TypeScript serveur dans le dossier `dist/` :

```bash
npm run build
```

### Démarrage en Production

Exécute le serveur Node.js compilé depuis `dist/server.js` :

```bash
npm start
```

## Points d'Accès HTTP

### Pages Publiques et Authentification
- `GET /` : Page d'accueil servie en HTML5 côté serveur avec attribut `lang="fr"` et titre « 20H-FLE ».
- `GET /health` : Sonde de santé répondant `200 OK` avec `{ "status": "ok" }` et en-tête `Cache-Control: no-cache, no-store, must-revalidate`.
- `GET /inscription`, `POST /inscription` : Création de compte apprenant.
- `GET /connexion`, `POST /connexion` : Authentification et ouverture de session.
- `POST /deconnexion` : Déconnexion sécurisée.
- `GET /compte` : Tableau de bord de l'apprenant connecté.

### Compétences, Séances et Progression (Feature 004)
- `GET /competences` : Liste des compétences de l'utilisateur avec jauges de progression vers 20h et badges acquis.
- `GET /competences/nouvelle` : Formulaire de création d'une nouvelle compétence d'apprentissage.
- `POST /competences` : Création d'une compétence (nom requis de 1 à 120 car., description jusqu'à 1000 car.).
- `GET /competences/:id` : Fiche détaillée d'une compétence, chiffres JetBrains Mono, jauge de progression vers 20h (1200 min / 72 000s), bouton d'accès au minuteur Focus, formulaire d'ajout rapide de séance et historique chronologique.
- `GET /competences/:id/modifier` : Formulaire de modification de l'intitulé et de la description d'une compétence.
- `POST /competences/:id/modifier` : Mise à jour des informations de la compétence.
- `GET /competences/:id/supprimer` : Écran intermédiaire de confirmation de suppression (SSR pur sans JavaScript) affichant le nombre de séances qui seront détruites.
- `POST /competences/:id/supprimer` : Suppression définitive de la compétence et de ses séances et badge en cascade SQLite.
- `POST /competences/:id/seances` : Consignation manuelle d'une séance de pratique (durée en heures et minutes, date UTC non future >= 2020-01-01, notes facultatives).
- `GET /competences/:id/seances/:sessionId/modifier` : Formulaire de modification et suppression d'une séance existante.
- `POST /competences/:id/seances/:sessionId/modifier` : Enregistrement des modifications d'une séance.
- `POST /competences/:id/seances/:sessionId/supprimer` : Retrait définitif d'une séance (le badge 20h reste définitivement acquis si déjà débloqué).

### Minuteur Focus Plein Écran, Écran Break et Enregistrement (Feature 005)
- `GET /competences/:id/focus` : Espace immersif plein écran (100vw × 100dvh) sans barres globales de navigation :
  - **Écran Focus** : Chronomètre monumental calibré en JetBrains Mono Light, affichage sans dérive (`Date.now()`), boutons Pause/Reprendre, Prendre une pause et Terminer.
  - **Mode Deep Focus** : Bascule épurée via touche `D` ou bouton dédié ; masque les éléments secondaires sans risque de sortie au survol curseur ; touche `Échap` pour restaurer l'affichage.
  - **Écran Break** : Pause structurée asymétrique (60% crème / 40% vert sauge) avec chronomètre de repos dédié et mascotte apaisante `sommeil.svg` sur socle sable (sanctuarisation stricte du temps de repos : 0s de pause n'est additionnée au cumul de travail).
  - **Écran Review** : Bilan de séance complet (alerte si durée < 60s, stats de travail net et projection).
  - **Raccourcis Clavier** : Touche `Espace` pour Pause/Reprendre (inhibée lors de la frappe dans un champ texte), touche `D` pour Deep Focus, `Échap` pour quitter.
  - **Accessibilité & Résilience** : Restitution vocale polie via `#focus-announcer` (`aria-live="polite"`, `aria-atomic="true"`) restreinte aux bascules d'état (aucun spam à la seconde), chronomètres visuels `aria-hidden="true"`, actualisation continue du titre d'onglet `HH:MM:SS - [Compétence] | PAWSE`, synchronisation multi-onglets via `localStorage` sous `pawse_focus_${skillId}`, et secours `<noscript>` guidant vers la saisie manuelle.
- `POST /competences/:id/focus/enregistrer` : Clôture et enregistrement définitif de la séance Focus :
  - Idempotence absolue (100%) adossée à `client_session_id` (UUID v4 client) et index partiel unique SQLite `idx_practice_sessions_client_session_id`.
  - Validation stricte de la durée (entre 60s et 86 400s).
  - Attribution automatique et pérenne du badge des 20 heures dès que le cumul atteint 72 000 secondes.

- Gestionnaire 404 : Intercepte toute route inexistante ou méthode non gérée (ex: `POST /`, `GET /inconnu`). Répond en JSON si `Accept: application/json`, ou en HTML sécurisé par défaut sans divulgation de traces techniques. Toutes les compétences et séances d'autrui répondent également par une 404 stricte afin de garantir une étanchéité absolue des données.
