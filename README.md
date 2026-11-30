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

### Compilation de Production

Compile l'application TypeScript dans le dossier `dist/` en excluant strictement les fichiers de tests :

```bash
npm run build
```

### Démarrage en Production

Exécute le serveur Node.js compilé depuis `dist/server.js` :

```bash
npm start
```

## Points d'Accès HTTP

- `GET /` : Page d'accueil servie en HTML5 côté serveur avec attribut `lang="fr"` et titre « 20H-FLE ».
- `GET /health` : Sonde de santé répondant `200 OK` avec `{ "status": "ok" }` et en-tête `Cache-Control: no-cache, no-store, must-revalidate`.
- Gestionnaire 404 : Intercepte toute route inexistante ou méthode non gérée (ex: `POST /`, `GET /inconnu`). Répond en JSON si `Accept: application/json`, ou en HTML sécurisé par défaut sans divulgation de traces techniques.
