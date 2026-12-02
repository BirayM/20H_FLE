# Recherche Technique : Compétences, Séances et Progression vers 20 Heures

**Feature**: `004-skills-sessions-progress`  
**Date**: 2026-12-02  
**Statut**: Validé  

Ce document consigne les choix technologiques, les décisions d'architecture logicielle et les arbitrages de conception pour l'implémentation du cœur métier de l'application 20H-FLE : la gestion des compétences d'apprentissage, la consignation manuelle des séances de pratique, le calcul mathématique de la progression vers le cap des 20 heures, la détection et l'immutabilité du badge d'accomplissement, ainsi que l'accessibilité universelle en rendu serveur pur (SSR-First). Chaque choix est confronté aux principes fondamentaux de la Constitution du projet.

---

## 1. Moteur de Persistance SQLite, Schéma Relationnel et Intégrité Référentielle

- **Contexte** : Les exigences FR-003, FR-007, FR-008, FR-010, FR-017, FR-018 et la Clarification Q1 imposent de persister les compétences, leurs séances de travail et les badges d'accomplissement dans la base SQLite locale gérée par `better-sqlite3`. La suppression d'une compétence doit détruire en cascade ses séances et son badge (FR-007).
- **Décision** :
  - Enrichir le DDL dans `src/db/schema.ts` avec trois nouvelles tables relationnelles :
    1. `skills` : `id TEXT PRIMARY KEY`, `user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE`, `name TEXT NOT NULL`, `description TEXT`, `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`. Index `idx_skills_user_id` sur `user_id`.
    2. `practice_sessions` : `id TEXT PRIMARY KEY`, `skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE`, `duration_minutes INTEGER NOT NULL`, `session_date TEXT NOT NULL`, `notes TEXT`, `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`. Index `idx_practice_sessions_skill_id` sur `skill_id` et `idx_practice_sessions_date` sur `session_date`. La table est nommée `practice_sessions` pour éliminer toute collision de nommage avec la table d'authentification existante `sessions`.
    3. `badges` : `id TEXT PRIMARY KEY`, `skill_id TEXT NOT NULL UNIQUE REFERENCES skills(id) ON DELETE CASCADE`, `unlocked_at TEXT NOT NULL`, `created_at TEXT NOT NULL`. La contrainte d'unicité `UNIQUE(skill_id)` garantit au niveau du moteur SQLite qu'une compétence ne peut jamais posséder plus d'un badge.
  - L'activation systématique de `PRAGMA foreign_keys = ON;` (déjà présente dans `schema.ts`) assure la suppression automatique et propre en cascade de l'ensemble des séances et du badge lorsqu'une compétence est supprimée.
  - Zéro nouvelle dépendance npm requise : réutilisation exclusive de `better-sqlite3` et de requêtes préparées synchrones typées.
- **Raison d'être** :
  - Respecte scrupuleusement le Principe I (Simplicité, KISS) et la Stack Technique de la Constitution.
  - Garantit l'intégrité relationnelle native sans risque d'enregistrements orphelins.
  - L'accès synchrone typé de `better-sqlite3` prévient les injections SQL par l'utilisation stricte de paramètres liés (`stmt.run(...)`, `stmt.get(...)`, `stmt.all(...)`).
- **Alternatives considérées** :
  - *Stocker les séances ou le badge dans un champ JSON textuel sur la table `skills`* : Rejeté car cela compliquerait les requêtes d'agrégation (`SUM`), l'indexation temporelle des séances, la pagination éventuelle de l'historique et l'application des contraintes d'unicité SQLite.
  - *Gestion manuelle des suppressions en code applicatif sans contrainte de clé étrangère* : Rejeté car risquerait de laisser des séances ou des badges orphelins en base en cas d'interruption du processus ou d'erreur inattendue.
  - *Introduction d'un ORM (Drizzle, Prisma)* : Rejeté formellement en vertu du Principe I de la Constitution ; l'écriture directe de requêtes SQL préparées en TypeScript strict est limpide, performante et sans surcoût de dépendances.

---

## 2. Précision des Durées, Unité de Stockage et Calcul de Cumul

- **Contexte** : Les exigences FR-010, FR-013, FR-014, FR-015, FR-016, SC-002 et la section Edge Cases imposent d'exclure tout artefact d'arrondi décimal dans les cumuls d'heures et de calculer précisément le temps restant ainsi que le pourcentage d'avancement vers l'objectif constant de 20 heures.
- **Décision** :
  - Stocker la durée de chaque séance sous forme d'un entier représentant le nombre de minutes : `duration_minutes INTEGER NOT NULL`.
  - Le cumul total d'une compétence est calculé par sommation SQL exacte : `SELECT COALESCE(SUM(duration_minutes), 0) AS total_minutes FROM practice_sessions WHERE skill_id = ?`.
  - La cible fixe de 20 heures est représentée par la constante métier `TARGET_MINUTES = 1200` (20 h * 60 min).
  - Calculs métier dérivés :
    - Minutes cumulées : `cumulMinutes = total_minutes`.
    - Minutes restantes : `remainingMinutes = Math.max(0, TARGET_MINUTES - cumulMinutes)`.
    - Pourcentage réel : `percentage = Number(((cumulMinutes / TARGET_MINUTES) * 100).toFixed(1))`.
    - Pourcentage d'affichage graphique (barre de progression) : `clampedPercentage = Math.min(100, (cumulMinutes / TARGET_MINUTES) * 100)`.
    - Formatage textuel convivial : helper `formatDuration(minutes: number): string` produisant des libellés précis tels que `"7 h 30 min"`, `"20 h 00 min"` ou `"0 h 45 min"`.
- **Raison d'être** :
  - Les calculs arithmétiques sur des entiers éliminent totalement les dérives de virgule flottante inhérentes au standard IEEE 754 de JavaScript (`0.1 + 0.2 !== 0.3`).
  - La sommation en base SQLite est quasi instantanée même pour des centaines de séances.
  - Le plafonnement à 100% de la jauge visuelle prévient tout débordement de mise en page CSS lorsque l'utilisateur pratique au-delà de 20 heures (ex: 22h).
- **Alternatives considérées** :
  - *Stockage des durées en fractions d'heures décimales (FLOAT)* : Rejeté car source d'erreurs d'arrondi cumulatives lors de l'addition de multiples séances (ex: 45 min = 0.75 h, 20 min = 0.3333... h).
  - *Stockage en secondes* : Rejeté par souci de frugalité (KISS/YAGNI) ; la précision à la minute est parfaitement adaptée à la pratique de l'apprentissage de langues et évite des conversions inutiles.

---

## 3. Ergonomie de Saisie des Séances et Validation Temporelle

- **Contexte** : FR-008, FR-009, Clarifications Q2 et Q3, et Constitution III (SSR-First sans script client obligatoire). L'utilisateur doit consigner sa pratique avec facilité, sans calcul mental contraignant, et le serveur doit rejeter les données aberrantes (dates futures, durées nulles ou excessives).
- **Décision** :
  - Interface du formulaire : Présentation de deux champs numériques standard distincts :
    - Heures : `<input type="number" id="hours" name="hours" min="0" max="24" step="1" value="0">`.
    - Minutes : `<input type="number" id="minutes" name="minutes" min="0" max="59" step="1" value="30">`.
  - Date : `<input type="date" id="session_date" name="session_date" value="YYYY-MM-DD">` pré-rempli avec la date du jour courante calculée en UTC.
  - Notes : `<textarea id="notes" name="notes" maxlength="1000">` facultatif.
  - Validation côté serveur :
    1. Conversion : `totalMinutes = (parseInt(hours, 10) || 0) * 60 + (parseInt(minutes, 10) || 0)`.
    2. Borne de durée : La durée totale doit être comprise entre 1 et 1440 minutes inclus (`1 <= totalMinutes <= 1440`). Si `totalMinutes <= 0`, message : « La durée de la séance doit être strictement supérieure à zéro. ». Si `totalMinutes > 1440`, message : « La durée d'une séance ne peut pas dépasser 24 heures. ».
    3. Validation de date :
       - Format ISO strict `YYYY-MM-DD` vérifié par regex et validation calendaire `Date`.
       - Non-postériorité : la date de la séance ne doit pas être postérieure à la date du jour UTC (`sessionDate <= todayUTC`). Message : « La date de la séance ne peut pas être située dans le futur. ».
       - Borne historique : la date ne doit pas être antérieure au 1er janvier 2020 (`sessionDate >= "2020-01-01"`). Message : « La date de la séance est trop ancienne. ».
    4. Code HTTP : Réponse `HTTP 422 Unprocessable Entity` avec restitution du formulaire pré-rempli et affichage des messages d'erreur contextualisés en français.
- **Raison d'être** :
  - L'association heures + minutes est naturelle pour l'apprenant (pas besoin de convertir mentalement 2h30 en 150 min).
  - Fonctionne à 100% sans aucun script JavaScript dans le navigateur.
  - Garantit l'intégrité temporelle et prévient la pollution de la base de données.
- **Alternatives considérées** :
  - *Sélecteur unique de durée en minutes entières* : Rejeté car fastidieux pour des séances longues (ex: calculer 4h15).
  - *Champ de saisie en texte libre avec parsing (« 1h30m »)* : Rejeté car source d'ambiguïtés syntaxiques et d'erreurs utilisateur inutiles.
  - *Composant calendrier interactif JavaScript client* : Proscrit par le Principe III de la Constitution.

---

## 4. Attribution, Persistance et Immutabilité du Badge d'Accomplissement

- **Contexte** : FR-017, FR-018, SC-004 et Clarification Q1. Dès que le cumul atteint ou dépasse 20 heures pour la première fois, le badge « Débutant en [nom de la compétence] » est décerné. Ce badge doit rester définitivement acquis même si des séances sont réduites ou supprimées ultérieurement, et son intitulé doit s'adapter si la compétence est renommée tout en conservant sa date d'obtention initiale.
- **Décision** :
  - Lors de tout ajout ou modification de séance, un service dédié calcule le nouveau cumul de la compétence :
    - Si `cumulMinutes >= 1200`, le système vérifie si un enregistrement existe déjà dans la table `badges` pour cette compétence (`SELECT id FROM badges WHERE skill_id = ?`).
    - Si aucun badge n'existe encore : insertion d'une nouvelle ligne dans `badges` (`id = crypto.randomUUID()`, `skill_id = skill.id`, `unlocked_at = new Date().toISOString()`, `created_at = new Date().toISOString()`).
    - Si un badge existe déjà : aucune action, la date d'obtention originale `unlocked_at` est rigoureusement conservée.
  - Lors de la suppression ou de la réduction de séances faisant retomber le cumul sous 1200 minutes (ex: 18h) :
    - La table `badges` N'EST PAS touchée. Le badge demeure présent et acquis.
    - L'interface affiche le cumul courant (18 h), le temps restant (2 h), mais continue d'arborer fièrement le badge « Débutant en [nom de la compétence] » avec sa date d'obtention d'origine.
  - Intitulé du badge : généré dynamiquement lors du rendu SSR sous la forme `Débutant en ${escapeHtml(skill.name)}`. Ainsi, si la compétence est renommée d'« Écoute B1 » à « Compréhension de l'oral B1 », le badge affiche immédiatement la nouvelle dénomination sans altérer la date d'obtention d'origine `unlocked_at`.
- **Raison d'être** :
  - Traduit la philosophie d'encouragement de 20H-FLE : le travail accompli et le cap des 20 heures atteint ne sont jamais retirés à l'apprenant même s'il réorganise son journal de bord.
  - La contrainte SQL `UNIQUE(skill_id)` verrouille l'unicité au niveau de la persistance.
- **Alternatives considérées** :
  - *Recalculer le statut du badge à la volée sans table dédiée* : Rejeté car si l'utilisateur supprime une séance de test ou réajuste son temps sous 20 heures, son badge disparaîtrait, violant directement FR-018 et SC-004.
  - *Figer le nom de la compétence dans la table `badges` lors de la création* : Rejeté car en cas de faute de frappe corrigée ultérieurement sur le nom de la compétence, le badge afficherait un nom obsolète.

---

## 5. Ergonomie de Confirmation de Suppression en SSR Pur sans JavaScript

- **Contexte** : FR-007, FR-012, User Story 5, Clarification Q4 et Principes III et V de la Constitution. La suppression d'une compétence entraîne la destruction irréversible de ses séances et de son badge. Une confirmation explicite est requise sans recourir à des boîtes de dialogue JavaScript (`window.confirm()`).
- **Décision** :
  - **Pour la suppression d'une compétence** :
    - Route `GET /competences/:id/supprimer` : affiche une page dédiée de confirmation sobre et claire.
    - Contenu de la vue : intitulé de la compétence, nombre de séances de pratique qui seront définitivement effacées, avertissement explicite, bouton de renoncement (« Annuler et revenir » sous forme de lien `GET /competences/:id`) et bouton de confirmation destructive rouge/charbon (« Supprimer définitivement cette compétence »).
    - Soumission via un formulaire sécurisé `POST /competences/:id/supprimer` muni d'un jeton anti-CSRF valide (`<input type="hidden" name="_csrf" ...>`).
    - Redirection après suppression réussie : HTTP 303 vers `/competences`.
  - **Pour la suppression d'une séance individuelle** :
    - L'écran d'édition de la séance `GET /competences/:id/seances/:sessionId/modifier` propose deux formulaires distincts et explicites :
      1. Formulaire de modification (`POST /competences/:id/seances/:sessionId/modifier`) avec bouton « Enregistrer les modifications ».
      2. Formulaire de suppression sécurisé (`POST /competences/:id/seances/:sessionId/supprimer`) avec jeton anti-CSRF et bouton « Supprimer cette séance ».
    - Redirection après suppression de séance : HTTP 303 vers `/competences/:id`.
- **Raison d'être** :
  - Dégradation gracieuse intégrale et indépendance totale vis-à-vis du JavaScript navigateur.
  - Conforme aux standards d'accessibilité numérique (navigation fluide au clavier, absence de pièges de focus de fenêtres modales).
  - Empêche toute destruction accidentelle de données d'apprentissage.
- **Alternatives considérées** :
  - *Boîte de dialogue `window.confirm()` en script client* : Proscrit formellement par le Principe III de la Constitution.
  - *Paramètre de requête URL `GET /competences/:id/supprimer?confirm=true`* : Proscrit car les suppressions d'état via requête GET constituent une faille de sécurité majeure (CSRF, préchargement de lien par les navigateurs ou robots).

---

## 6. Contrôle d'Accès, Étanchéité Absolue des Données et Codes HTTP

- **Contexte** : FR-001, FR-002, SC-003, Clarification Q5 et Principe IV (Sécurité Défensive). Un utilisateur ne doit en aucun cas pouvoir consulter, modifier ou supprimer les compétences ou séances d'un autre utilisateur.
- **Décision** :
  - Toutes les routes sous `/competences` sont protégées par le middleware `authGuard`. En cas d'utilisateur anonyme (`req.currentUser === null`), redirection immédiate en HTTP 303 vers `/connexion?returnTo=<chemin_actuel>`.
  - Cloisonnement au niveau des requêtes SQL :
    - Sélection de compétence : `SELECT * FROM skills WHERE id = ? AND user_id = ?`.
    - Modification de compétence : `UPDATE skills SET name = ?, description = ?, updated_at = ? WHERE id = ? AND user_id = ?`.
    - Suppression de compétence : `DELETE FROM skills WHERE id = ? AND user_id = ?`.
    - Manipulation de séances : vérification systématique de l'appartenance de la compétence parente à l'utilisateur actif (`INNER JOIN skills s ON s.id = practice_sessions.skill_id WHERE practice_sessions.id = ? AND s.user_id = ?`).
  - Gestion des statuts HTTP lors d'accès non autorisés :
    - Si la compétence ou séance demandée n'existe pas OU si elle appartient à un autre utilisateur : le serveur répond systématiquement par un statut `HTTP 404 Not Found` (avec restitution du gabarit d'erreur 404 unifié).
    - Aucune distinction entre « n'existe pas » et « appartient à autrui », interdisant toute énumération d'identifiants (FR-002, SC-003).
- **Raison d'être** :
  - Élimine tout risque de vulnérabilité de référence directe non sécurisée à un objet (IDOR / BOLA).
  - Assure une étanchéité de niveau militaire pour les données personnelles de travail des apprenants.
- **Alternatives considérées** :
  - *Renvoyer un code HTTP 403 Forbidden en cas de tentative d'accès à une ressource tierce* : Rejeté (Clarification Q5) car le code 403 confirme à un attaquant potentiel que la ressource et l'identifiant existent bel et bien.

---

## 7. Direction Artistique, Respect de `tokens.css` et Représentation de la Mascotte

- **Contexte** : FR-015, FR-019, FR-020, SC-007, `design/DESIGN.md` et Principe VII de la Constitution.
- **Décision** :
  - Palette et tokens :
    - Fond crème : `var(--creme)`.
    - Texte principal : `var(--charbon)`.
    - Textes secondaires et mentions discrètes : `var(--charbon-doux)`.
    - Barre de progression et bouton d'action principale : `var(--orange)`.
    - Repos et accomplissement (cadre badge / succès) : `var(--sauge)`.
    - Séparateurs : `var(--trait)`.
    - Typographies : `var(--police-interface)` pour les intitulés et textes, `var(--police-chiffres)` pour l'affichage numérique des durées, des cumuls et des pourcentages.
    - Zéro valeur hexadécimale codée en dur dans le code de l'application hors de `tokens.css`.
  - Mascotte officielle pour la célébration des 20 heures (FR-019, `DESIGN.md`) :
    - Lorsque le badge est obtenu, la vue détaillée de la compétence affiche un bloc d'accomplissement chaleureux intégrant l'illustration de la mascotte (`design/mascot/sommeil.svg` ou SVG éditorial du teckel conforme) posée sur son sol sable (`var(--trait)` / `var(--sable)`), accompagnée du message d'encouragement officiel.
  - Jauge de progression vers 20 heures :
    - Conteneur HTML sémantique accessible : `<div class="progress-bar-container" role="progressbar" aria-valuenow="${cumulHours}" aria-valuemin="0" aria-valuemax="20" aria-label="Progression vers 20 heures">`.
    - Barre intérieure : fond orange `var(--accent)`, largeur calculée dynamiquement `style="width: ${clampedPercentage}%;"`, transitions respectant `prefers-reduced-motion` (neutralisées sous 0 ms).
- **Raison d'être** :
  - Identité visuelle épurée, calme et fidèle à l'esprit « Less interface. More focus. ».
  - Accessibilité motrice et cognitive conforme aux critères WCAG AA.
- **Alternatives considérées** :
  - *Graphiques circulaires ou bibliothèques de chartes graphiques JS (Chart.js, D3)* : Formellement rejetés en vertu du Principe III et du Principe VII ; la barre horizontale en CSS pur est sobre, légère et accessible.

---

## 8. Organisation du Code Source et Zéro Dépendance Nouvelle

- **Contexte** : Principe I (Simplicité et Frugalité), Principe VI (Code Lisible) et architecture existante de l'application.
- **Décision** :
  - Structuration modulaire dans `src/` :
    - `src/models/skill.ts` : interfaces TypeScript et requêtes préparées pour la table `skills`.
    - `src/models/practice-session.ts` : interfaces TypeScript et requêtes préparées pour `practice_sessions`.
    - `src/models/badge.ts` : interfaces TypeScript et requêtes préparées pour `badges`.
    - `src/services/skills.ts` : logique applicative coordonnant les calculs de progression, l'attribution de badge, et les vérifications d'autorisation.
    - `src/views/skills/` : composants de rendu SSR :
      - `src/views/skills/list.ts` : liste des compétences (`GET /competences`).
      - `src/views/skills/detail.ts` : fiche détaillée, barre de progression, mascotte de célébration, historique des séances et formulaire d'enregistrement rapide (`GET /competences/:id`).
      - `src/views/skills/form.ts` : création et modification d'une compétence (`/competences/nouvelle`, `/competences/:id/modifier`).
      - `src/views/skills/delete-confirm.ts` : écran de confirmation explicite (`GET /competences/:id/supprimer`).
      - `src/views/skills/session-form.ts` : écran d'édition et suppression d'une séance (`GET /competences/:id/seances/:sessionId/modifier`).
  - Intégration dans `src/app.ts` : montage des nouvelles routes en utilisant `authGuard` et `csrfMiddleware`.
  - Intégration dans la navigation globale `src/views/common/layout.ts` : ajout d'un lien `<a href="/competences" class="nav-link">Compétences</a>` dans la barre de navigation pour les utilisateurs connectés.
  - Dépendances : ZÉRO nouvelle dépendance dans `package.json`.
- **Raison d'être** :
  - Homogénéité architecturale parfaite avec les briques déjà éprouvées (`models/user.ts`, `services/auth.ts`, `views/account.ts`).
  - Maintien d'un code source lisible, facilement testable unitairement et sans dette technique.
- **Alternatives considérées** :
  - *Tout injecter dans un seul contrôleur ou fichier de vue géant* : Rejeté pour maintenir la maintenabilité et la clarté du code.
