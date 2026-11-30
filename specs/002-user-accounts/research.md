# Recherche Technique : Comptes Utilisateurs (Inscription, Connexion, Déconnexion)

**Feature**: `002-user-accounts`  
**Date**: 2026-11-30  
**Statut**: Validé  

Ce document recense les choix technologiques, les décisions d'architecture et les arbitrages de conception pour l'implémentation de la gestion des comptes utilisateurs (inscription, authentification, déconnexion, persistance SQLite, protection CSRF, sessions sécurisées et accessibilité universelle). Chaque décision est confrontée aux principes de la Constitution du projet 20H-FLE.

---

## 1. Moteur de Persistance SQLite et Accès aux Données

- **Contexte** : L'exigence FR-013 et la Constitution (Stack Technique) imposent la persistance locale des données dans une base de données SQLite désignée par la variable d'environnement `DATABASE_PATH`. Node.js 20 LTS ne dispose pas d'un module SQLite natif stable (le module expérimental `node:sqlite` n'étant disponible qu'à partir de Node.js 22.5). Il est nécessaire de choisir une solution d'accès aux données pérenne, robuste et performante.
- **Décision** : Adopter la bibliothèque `better-sqlite3` (avec ses définitions `@types/better-sqlite3` en `devDependencies`).
  - L'accès s'effectue via des requêtes SQL préparées (`db.prepare(...)`) exécutées de façon synchrone.
  - La gestion du schéma est assurée par un module d'initialisation léger exécutant le script DDL `CREATE TABLE IF NOT EXISTS` au démarrage (`src/db/schema.ts`).
  - Pour les tests automatisés, la base est instanciée soit en mémoire (`:memory:`), soit via un fichier temporaire isolé détruit à la fin des tests, garantissant une étanchéité totale avec la base locale de développement (FR-020).
- **Raison d'être** :
  - `better-sqlite3` est la référence absolue pour SQLite sous Node.js : API synchrone rapide, simple d'utilisation, absence de complexité asynchrone superflue pour SQLite (qui est un moteur de fichier local).
  - Fournit des binaires précompilés fiables pour toutes les plateformes prises en charge (Linux, macOS, Windows) sans compilation locale requise lors d'un `npm install` standard.
  - Permet un typage strict et prévient à 100% les injections SQL grâce aux requêtes préparées avec liaison de paramètres (`stmt.run(...)`, `stmt.get(...)`).
  - Strictement aligné sur le mandat de la Constitution : « *Persistance : SQLite local avec accès typé, fichiers de base exclus de Git.* »
- **Alternatives considérées** :
  - *`sqlite3` (driver asynchrone classique)* : Rejeté car son API basée sur des callbacks ou des wrappers de promesses est plus verbeuse, plus lente et plus sujette à des complexités de gestion de concurrence pour un moteur mono-processus.
  - *ORM lourd (Prisma, TypeORM, Drizzle)* : Rejeté en vertu du Principe I (KISS, YAGNI) ; pour deux tables (`users` et `sessions`), un ORM introduirait une lourdeur disproportionnée, des dépendances massives et une opacité contraire aux objectifs pédagogiques du projet.
  - *`sql.js` (SQLite compilé en WebAssembly)* : Rejeté car il nécessite d'écrire manuellement l'intégralité du tampon mémoire sur disque à chaque transaction, ce qui nuit aux performances et à la fiabilité des écritures concurrentes.

---

## 2. Hachage Cryptographique des Mots de Passe

- **Contexte** : FR-014, SC-003 et le Principe IV (Sécurité Défensive) imposent que les mots de passe ne soient jamais stockés ni journalisés en clair, mais hachés au moyen d'un algorithme robuste et éprouvé. La Clarification Q4 traite de ce choix.
- **Décision** : Utiliser la primitive native `crypto.scrypt` intégrée au module standard `node:crypto` de Node.js 20 LTS, sans aucune dépendance externe.
  - **Sel** : 16 octets aléatoires générés cryptographiquement via `crypto.randomBytes(16)`.
  - **Paramètres de dérivation scrypt** : Coût par défaut de Node.js (`N=16384`, `r=8`, `p=1`, `keylen=64`).
  - **Format de stockage** : Chaîne normalisée composée du sel et de la clé dérivée encodés en hexadécimal, séparés par un deux-points : `<salt_hex>:<hash_hex>`.
  - **Vérification** : Dérivation de la clé pour le mot de passe soumis avec le sel stocké, suivie d'une comparaison en temps constant au moyen de `crypto.timingSafeEqual` pour neutraliser les attaques par canal auxiliaire temporel (*timing attacks*).
- **Raison d'être** :
  - Zéro dépendance externe dans `package.json`, réduisant la surface d'attaque et simplifiant l'audit de sécurité (Principe I).
  - Algorithme mémoire-dur (*memory-hard*) recommandé par les standards de sécurité (OWASP, NIST) pour résister aux attaques matérielles par force brute (GPU/ASIC).
  - Exécution fiable et standardisée garantie par le moteur Node.js natif.
- **Alternatives considérées** :
  - *`bcrypt` ou `bcryptjs`* : `bcrypt` nécessite une compilation C++ native (`node-gyp`), tandis que `bcryptjs` (en pur JS) est nettement plus lent. `scrypt` natif fournit des garanties de sécurité supérieures ou équivalentes sans dépendance externe.
  - *`argon2`* : Rejeté pour la même raison : nécessite une dépendance externe native compilée, non requise alors que `crypto.scrypt` est standard dans Node.js 20.
  - *`crypto.pbkdf2`* : Moins résistant aux attaques par GPU que `scrypt`.

---

## 3. Gestion et Persistance des Sessions Utilisateur

- **Contexte** : FR-010, FR-013, FR-015 et la Clarification Q1 exigent que les sessions soient persistées après redémarrage du serveur, révocables immédiatement côté serveur et protégées par des cookies aux attributs stricts.
- **Décision** :
  - Stocker les sessions dans une table dédiée `sessions` dans la base SQLite locale.
  - **Identifiant de session** : Jeton cryptographiquement aléatoire de 32 octets (généré via `crypto.randomBytes(32).toString('hex')`, soit 64 caractères hexadécimaux).
  - **Durée de vie (TTL)** : 14 jours glissants (`14 * 24 * 60 * 60 * 1000` ms). À chaque requête authentifiée, l'horodatage `last_active_at` et la date d'expiration `expires_at` sont mis à jour (session glissante).
  - **Déconnexion** : Suppression immédiate de la ligne correspondante dans la table `sessions` (POST `/deconnexion`) et envoi d'un en-tête `Set-Cookie` avec `Max-Age=0` pour effacer le cookie côté navigateur.
  - **Attributs du Cookie de session** (`session_id`) :
    - `HttpOnly` : Empêche formellement la lecture du cookie par tout script client (Principe IV).
    - `SameSite=Lax` : Bloque l'envoi du cookie lors de requêtes transverses tierces non sécurisées tout en préservant la fluidité lors de la navigation entrante.
    - `Secure` : Activé automatiquement lorsque `NODE_ENV === 'production'`.
    - `Path=/` : Valide sur l'ensemble du domaine applicatif.
- **Raison d'être** :
  - Satisfait pleinement l'exigence de persistance après redémarrage (FR-013).
  - Offre un contrôle absolu et déterministe sur la révocation sans s'appuyer sur des magasins mémoire volatils.
  - Évite le recours à des dépendances lourdes (ex: `express-session` + `connect-sqlite3`) en implémentant un middleware de session minimaliste, typé et transparent d'environ 60 lignes.
- **Alternatives considérées** :
  - *Sessions purement en mémoire vive (`MemoryStore`)* : Rejeté formellement car les sessions seraient perdues à chaque redémarrage ou mise à jour du serveur, en violation de FR-013.
  - *Jetons JWT dans des cookies* : Rejeté car les JWT sans état ne permettent pas une révocation unilatérale et immédiate côté serveur lors de la déconnexion sans maintenir une liste noire (ce qui réintroduit un état serveur), et ils exposent inutilement des informations.

---

## 4. Protection Anti-CSRF pour Formulaires SSR sans JavaScript

- **Contexte** : FR-016, SC-004, le Principe IV (Sécurité Défensive) et la Clarification Q2 imposent le rejet avec le code HTTP 403 de toute soumission de formulaire modifiant un état (POST `/inscription`, POST `/connexion`, POST `/deconnexion`) dépourvue d'un jeton anti-CSRF valide, y compris pour les visiteurs anonymes.
- **Décision** :
  - Chaque session (anonyme ou authentifiée) se voit attribuer un jeton secret CSRF (`csrf_token`) généré via `crypto.randomBytes(24).toString('hex')`.
  - Pour les visiteurs anonymes consultant `/inscription` ou `/connexion`, une session visiteur minimale est initialisée et persistée avec son jeton CSRF.
  - Tout formulaire HTML généré côté serveur intègre un champ masqué standard :
    `<input type="hidden" name="_csrf" value="<token>">`.
  - Lors d'une requête POST, un middleware dédié vérifie la présence de `req.body._csrf` et le compare en temps constant (`crypto.timingSafeEqual`) au jeton enregistré dans la session active.
  - En cas de non-concordance, d'absence de jeton ou d'expiration de session, la requête est rejetée avec un code HTTP 403 et le rendu d'un document HTML d'erreur explicite en français.
- **Raison d'être** :
  - Fournit une protection totale contre les attaques par falsification de requête intersite (CSRF) pour une application 100% HTML sans JavaScript navigateur.
  - Ne nécessite aucune dépendance externe obsolète (comme le package déprécié `csurf`).
  - Standardise le comportement pour l'ensemble des formulaires et simplifie les tests Supertest.
- **Alternatives considérées** :
  - *Bibliothèques tierces CSRF (`csurf`, `tiny-csrf`)* : `csurf` est officiellement déprécié pour failles et abandon de maintenance. Une implémentation maison de 40 lignes adossée à notre table `sessions` est plus sûre, plus lisible et sans dette technique.
  - *Jeton par cookie en clair (Double Submit Cookie)* : Moins robuste contre les attaques de sous-domaines que le stockage du secret côté serveur dans la session.

---

## 5. Rendu des Formulaires, Validation d'Entrée et Accessibilité (a11y)

- **Contexte** : FR-002, FR-003, FR-004, FR-009, FR-018, SC-005, Principes III et V de la Constitution.
- **Décision** :
  - **Validation d'e-mail** : Normalisation préalable (conversion en minuscules via `.toLowerCase()` et suppression des espaces superflus via `.trim()`). Validation de la syntaxe par expression rationnelle robuste conforme aux standards usuels (`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`).
  - **Validation de mot de passe** : Longueur minimale de 10 caractères (`password.length >= 10`), acceptation universelle de tous les caractères Unicode sans troncature.
  - **Code de statut HTTP lors d'erreur de validation** : Conformément à la Clarification Q3, le serveur répond avec le statut `HTTP 422 Unprocessable Entity` en renvoyant le formulaire HTML complet avec les erreurs.
  - **Accessibilité et sémantique HTML** :
    - Chaque champ de saisie dispose d'un élément `<label for="<id>">` explicite.
    - Les messages d'erreur sont placés à proximité immédiate du champ et rattachés via l'attribut `aria-describedby="<id>-error"`.
    - Le conteneur d'erreur comporte `role="alert"` et `aria-live="polite"` pour assurer l'annonce immédiate par les lecteurs d'écran.
    - Lors d'une erreur sur le formulaire d'inscription, l'adresse e-mail saisie est réinjectée dans le champ (`value="..."` échappée en HTML), mais le mot de passe est systématiquement vidé (FR-004).
  - **Message de connexion unifié** : Sur `/connexion`, tout échec (e-mail inexistant ou mot de passe erroné) produit l'unique message « Identifiants incorrects » (FR-009) afin de prévenir l'énumération des comptes.
  - **Contrôle du cache sur les pages privées** : Sur `/compte`, envoi systématique des en-têtes `Cache-Control: no-cache, no-store, must-revalidate` (FR-011) pour empêcher la réapparition des données après déconnexion via l'historique du navigateur.
- **Raison d'être** :
  - Respect scrupuleux des normes d'accessibilité numérique RGAA / WCAG 2.1 niveau AA sans aucune dépendance à JavaScript côté client.
  - Conforme aux standards HTTP modernes (code 422 pour les erreurs de validation).
- **Alternatives considérées** :
  - *Validation côté client en JavaScript* : Proscrit par le Principe III (SSR-First) ; l'application doit fonctionner à 100% avec JavaScript désactivé.
  - *Code 200 lors d'erreurs de formulaire* : Rejeté (Clarification Q3) car empêche les tests d'intégration et les clients automatisés de distinguer le succès de l'échec de validation.

---

## 6. Variables d'Environnement et Sécurité Opérationnelle

- **Contexte** : FR-013, FR-017, FR-019 et Principe IV (Zéro secret dans le dépôt).
- **Décision** :
  - Étendre le module de configuration `src/config/env.ts` existant pour prendre en charge :
    - `DATABASE_PATH` : Chemin du fichier SQLite (ex: `./data/20h-fle.db`). Par défaut en local si non spécifié : `./data/20h-fle.db` (avec création automatique du répertoire parent si absent). En environnement de test (`NODE_ENV === 'test'`), possibilité d'utiliser `:memory:`.
    - `SESSION_SECRET` : Clé de chiffrement/signature des sessions. Règle absolue (FR-017) : si `NODE_ENV === 'production'` et que `SESSION_SECRET` est absent ou vide, le serveur écrit une erreur bloquante sur `stderr` et refuse de démarrer (`process.exit(1)`). En environnement `development` ou `test`, un avertissement est émis si une valeur par défaut de commodité est utilisée.
  - Mettre à jour `.env.example` et documenter ces variables dans `README.md`.
- **Raison d'être** :
  - Empêche tout déploiement en production avec un secret de session vulnérable ou non initialisé.
  - Préserve une configuration étanche entre développement, test et production.

---

## 7. Structure Modulaire du Code Source

Pour maintenir la lisibilité et l'extensibilité (Principe VI), le code de la fonctionnalité sera structuré comme suit :

```text
src/
├── app.ts                  # Déclaration de l'application Express, enregistrement des middlewares et routeurs
├── server.ts               # Point d'entrée exécutable (démarrage du serveur, validation d'environnement)
├── config/
│   └── env.ts              # Validation et typage des variables d'environnement (PORT, DATABASE_PATH, SESSION_SECRET)
├── db/
│   ├── client.ts           # Connexion better-sqlite3 et helpers d'accès
│   └── schema.ts           # Schéma DDL (tables users, sessions) et migrations
├── models/
│   ├── user.ts             # Requêtes et types du modèle Compte Utilisateur
│   └── session.ts          # Requêtes et types du modèle Session Utilisateur
├── services/
│   ├── password.ts         # Service de hachage scrypt et vérification en temps constant
│   └── auth.ts             # Logique métier d'inscription, connexion, déconnexion
├── middlewares/
│   ├── session.ts          # Lecture de cookie, chargement de session, renouvellement
│   ├── csrf.ts             # Génération de jeton CSRF et validation sur requêtes mutantes
│   └── auth-guard.ts       # Protection de la route /compte (redirection avec returnTo)
└── views/
    ├── home.ts             # Page d'accueil mise à jour (affichage connecté / non connecté)
    ├── register.ts         # Page SSR /inscription avec formulaire et erreurs
    ├── login.ts            # Page SSR /connexion avec formulaire et erreurs
    ├── account.ts          # Page SSR /compte (réservée aux membres)
    ├── not-found.ts        # Page 404 (existante)
    └── common/
        ├── layout.ts       # Enveloppe HTML5 sémantique partagée
        └── csrf.ts         # Helper de champ caché <input type="hidden" name="_csrf">
```

---

## Synthèse des Dépendances Ajoutées

| Dépendance | Type | Rôle | Justification Constitutionnelle (Principe I) |
| :--- | :--- | :--- | :--- |
| `better-sqlite3` | `dependencies` | Moteur d'accès local à la base SQLite | Requis par la Constitution (Stack Technique : Persistance SQLite locale avec accès typé). Absence de module natif stable dans Node 20 LTS. Aucune autre dépendance runtime ajoutée. |
| `@types/better-sqlite3` | `devDependencies` | Définitions de types TypeScript pour `better-sqlite3` | Requis pour respecter le mode strict TypeScript sans `any` (Principe VI). |

Toutes les autres fonctionnalités (hachage des mots de passe, génération aléatoire des identifiants et jetons CSRF, comparaison en temps constant, analyse des cookies, encodage des formulaires) reposent **exclusivement sur les API natives de Node.js 20 LTS (`node:crypto`) et Express 5**, garantissant une frugalité absolue.
