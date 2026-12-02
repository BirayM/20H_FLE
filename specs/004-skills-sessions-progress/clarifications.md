# Clarifications de spécification : Compétences, séances et progression vers 20 heures

Ce document recense les ambiguïtés et points de décision identifiés dans la spécification fonctionnelle (`spec.md`) de la feature `004-skills-sessions-progress`. Chaque question est accompagnée d'une réponse par défaut proposée et de son impact technique, fonctionnel et de test pour guider l'implémentation et la planification sans modifier le fichier de spécification d'origine.

---

### Question 1 : Modélisation relationnelle SQLite et persistance du badge d'accomplissement (FR-017, FR-018, Key Entities)

- **Question** : Comment les entités Compétence, Séance et Badge doivent-elles être représentées dans le schéma SQLite, et comment le badge est-il persisté pour garantir son unicité par compétence et son immutabilité même si des séances sont supprimées ou la compétence renommée ?
- **Pourquoi c'est important** : Les critères FR-017 et FR-018 stipulent qu'un badge « Débutant en [nom de la compétence] » est attribué dès l'atteinte des 20 heures, qu'il ne peut être attribué qu'une seule fois par compétence, et qu'il reste définitivement acquis avec sa date d'obtention même si le cumul d'heures repasse sous les 20 heures. La spécification liste « Badge d'accomplissement » parmi les entités clés avec son propre identifiant, mais ne précise pas si le badge doit faire l'objet d'une table dédiée (ex. `badges` avec contrainte d'unicité `UNIQUE(skill_id)`) ou de colonnes directes sur la table des compétences (`badge_unlocked_at`), ni si l'intitulé du badge est recalculé dynamiquement lors de l'affichage en cas de renommage ultérieur de la compétence.
- **Réponse par défaut proposée** :
  1. Schéma de données : Créer une table `skills` (`id TEXT PRIMARY KEY`, `user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE`, `name TEXT NOT NULL`, `description TEXT`, `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`) avec un index `idx_skills_user_id`. Créer une table `practice_sessions` (`id TEXT PRIMARY KEY`, `skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE`, `duration_minutes INTEGER NOT NULL`, `session_date TEXT NOT NULL`, `notes TEXT`, `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`) avec un index `idx_practice_sessions_skill_id` (nommée `practice_sessions` pour éviter toute collision avec la table d'authentification existante `sessions`).
  2. Persistance du badge : Créer une table dédiée `badges` (`id TEXT PRIMARY KEY`, `skill_id TEXT NOT NULL UNIQUE REFERENCES skills(id) ON DELETE CASCADE`, `unlocked_at TEXT NOT NULL`, `created_at TEXT NOT NULL`). La contrainte `UNIQUE(skill_id)` garantit au niveau du moteur SQLite qu'une compétence ne peut jamais posséder plus d'un badge.
  3. Comportement au renommage : L'intitulé du badge est généré dynamiquement à l'affichage sous la forme `Débutant en ${skill.name}`. Si la compétence est renommée, le badge reflète fidèlement l'intitulé courant tout en conservant scrupuleusement sa date d'obtention d'origine `unlocked_at`.
- **Impact** : Évite toute ambiguïté ou conflit de schéma avec la table d'authentification `sessions`, garantit l'intégrité référentielle en cascade lors de la suppression d'une compétence (FR-007), assure l'immutabilité et l'unicité stricte du badge (FR-018, SC-004), et simplifie les requêtes de contrôle d'éligibilité.

---

### Question 2 : Modalités de saisie, conversion et bornes de validation de la durée des séances (FR-008, FR-009, FR-010, Assumptions)

- **Question** : Quels champs de saisie HTML doivent être présentés dans le formulaire pour consigner la durée d'une séance sans JavaScript, comment sont-ils convertis en minutes entières côté serveur, et quelles sont les limites minimales et maximales acceptées ?
- **Pourquoi c'est important** : Les critères FR-008, FR-009 et FR-010 imposent une durée strictement positive enregistrée en minutes entières pour éliminer tout risque d'imprécision d'arrondi décimal, et la section *Assumptions* évoque soit une saisie directe en minutes soit des sélecteurs heures/minutes. Sans clarification, l'utilisateur pourrait être contraint de convertir de tête des durées usuelles (ex. devoir saisir 150 minutes au lieu de 2h30), ou à l'inverse renseigner des durées démesurées (ex. 99 999 minutes) faute de borne maximale explicite.
- **Réponse par défaut proposée** :
  1. Interface du formulaire : Proposer deux champs numériques standard distincts dans le formulaire HTML : heures (`<input type="number" name="hours" min="0" max="24" step="1" value="0">`) et minutes (`<input type="number" name="minutes" min="0" max="59" step="1" value="30">`).
  2. Conversion et validation côté serveur : Le serveur calcule la durée totale en minutes : `totalMinutes = (hours * 60) + minutes`.
  3. Règles de validation :
     - La durée totale calculée DOIT être strictement supérieure à zéro (`totalMinutes >= 1`).
     - La durée totale maximale pour une séance individuelle est bornée à 24 heures consécutives (`totalMinutes <= 1440`).
     - Toute saisie non numérique, négative ou excédant les bornes autorisées est rejetée avec le code HTTP 422 et un message d'erreur clair en français sous le champ concerné.
- **Impact** : Offre une expérience de saisie naturelle et intuitive pour l'apprenant sans exiger de calcul mental ni de JavaScript côté client (Constitution III), élimine définitivement les erreurs d'arrondis décimaux dans les cumuls (FR-010, SC-002), et protège la base de données contre les saisies aberrantes.

---

### Question 3 : Format, validation temporelle et politique d'antériorité de la date des séances (FR-008, FR-009, Edge Cases, Constitution V)

- **Question** : Quel format de date doit être utilisé dans le formulaire d'enregistrement de séance, comment est-il validé côté serveur pour exclure les dates futures et les millésimes erronés, et comment est assuré le respect du fuseau horaire UTC ?
- **Pourquoi c'est important** : La section *Edge Cases* indique que les séances antérieures ou du jour sont autorisées mais que les dates futures aberrantes ou les formats non reconnus doivent être rejetés. Le Principe V de la Constitution impose en outre que toutes les dates soient stockées et traitées en UTC. La spécification ne formalise pas la borne inférieure autorisée dans le passé (ex. un apprenant peut-il consigner une séance datée de 1970 ou d'il y a 10 ans ?) ni le composant de saisie dans les formulaires sans script client.
- **Réponse par défaut proposée** :
  1. Composant HTML : Utiliser un champ natif `<input type="date" name="session_date">` pré-rempli par défaut avec la date courante du jour au format ISO standard `YYYY-MM-DD`.
  2. Validation côté serveur :
     - La valeur transmise doit respecter rigoureusement la syntaxe ISO 8601 `YYYY-MM-DD` et correspondre à une date calendaire valide (rejet des dates inexistantes).
     - La date de la séance ne doit pas être postérieure à la date du jour en UTC (`sessionDate <= todayUTC`), interdisant formellement toute séance dans le futur.
     - Une borne d'antériorité maximale raisonnable est fixée à 5 ans dans le passé (ou postérieure au 1er janvier 2020), rejetant les fautes de frappe de millésime tout en permettant un rattrapage historique réaliste.
- **Impact** : Empêche l'altération des indicateurs par des séances planifiées dans le futur ou des années aberrantes, standardise la sérialisation des dates en base SQLite, et permet des tests d'intégration HTTP prévisibles et robustes.

---

### Question 4 : Processus et ergonomie de confirmation de suppression en SSR pur sans JavaScript (FR-007, FR-012, US-5, Constitution III)

- **Question** : Comment la demande de confirmation explicite avant la suppression définitive d'une compétence ou d'une séance doit-elle être orchestrée dans une architecture SSR sans boîte de dialogue JavaScript (`window.confirm()`) ?
- **Pourquoi c'est important** : L'exigence FR-007 et le scénario US-5 imposent une confirmation explicite avant toute suppression afin d'éviter la destruction involontaire de données d'apprentissage. Or, le Principe III de la Constitution interdit le recours obligatoire au JavaScript navigateur et exige que toutes les opérations restent pleinement utilisables via des requêtes de formulaire standard.
- **Réponse par défaut proposée** :
  1. Pour la suppression d'une compétence : Le déclenchement de la suppression depuis la vue détaillée ou d'édition mène par un lien `GET /competences/:id/supprimer` vers une vue intermédiaire dédiée de confirmation. Cette page présente un récapitulatif clair de la compétence (titre, nombre de séances associées qui seront définitivement effacées, statut du badge), un bouton d'annulation (« Annuler et revenir » menant à `GET /competences/:id`) et un formulaire sécurisé `POST /competences/:id/supprimer` muni d'un jeton anti-CSRF pour valider la destruction irréversible.
  2. Pour la suppression d'une séance individuelle : La vue d'édition de la séance (`GET /competences/:id/seances/:sessionId/modifier`) propose, en marge du formulaire de mise à jour, un formulaire distinct `POST /competences/:id/seances/:sessionId/supprimer` avec jeton anti-CSRF et libellé d'action explicite (« Supprimer définitivement cette séance »), évitant la multiplication d'écrans intermédiaires pour les petites actions du journal.
- **Impact** : Garantit une dégradation gracieuse intégrale et une navigation 100% accessible au clavier sans dépendance à des dialogues JavaScript (Constitution III et V), protège l'apprenant contre les pertes accidentelles de données majeures, et assure la conformité de la protection anti-CSRF sur toutes les actions destructrices (FR-022).

---

### Question 5 : Matrice des routes HTTP, conventions d'URL et intégration dans la barre de navigation (FR-001, FR-005, FR-020, Constitution VII)

- **Question** : Quels sont les chemins d'URL précis pour la gestion des compétences et des séances, quels codes HTTP doivent être retournés lors des validations ou des accès non autorisés, et comment ces vues s'intègrent-elles dans la navigation globale de l'application ?
- **Pourquoi c'est important** : La spécification détaille les actions de création, consultation, modification et suppression des compétences et séances ainsi que le cloisonnement strict des données entre utilisateurs (FR-002), mais ne formalise pas les routes Express correspondantes, ni les codes HTTP en cas de tentative d'accès à une compétence inexistante ou appartenant à un tiers (404 vs 403), ni le point d'ancrage de la fonctionnalité dans le gabarit partagé (`renderLayout`).
- **Réponse par défaut proposée** :
  1. Matrice des routes Express :
     - `GET /competences` : liste des compétences de l'utilisateur connecté avec résumé de progression.
     - `GET /competences/nouvelle` & `POST /competences` : formulaire et création d'une nouvelle compétence.
     - `GET /competences/:id` : vue détaillée d'une compétence (jauge vers 20h, historique des séances, célébration/badge éventuel et formulaire d'ajout rapide de séance).
     - `GET /competences/:id/modifier` & `POST /competences/:id/modifier` : formulaire et modification d'une compétence.
     - `GET /competences/:id/supprimer` & `POST /competences/:id/supprimer` : écran de confirmation et suppression d'une compétence.
     - `POST /competences/:id/seances` : enregistrement d'une séance de pratique.
     - `GET /competences/:id/seances/:sessionId/modifier` & `POST /competences/:id/seances/:sessionId/modifier` : modification d'une séance.
     - `POST /competences/:id/seances/:sessionId/supprimer` : suppression d'une séance.
  2. Codes de statut HTTP et étanchéité des données :
     - Échec de validation de formulaire : réponse HTTP 422 (Unprocessable Entity) avec restitution des messages d'erreur contextualisés en français.
     - Accès non authentifié : redirection HTTP 303 vers `/connexion?returnTo=...`.
     - Accès à une compétence ou séance inexistante OU appartenant à un autre utilisateur : réponse HTTP 404 (Not Found) sans divulgation d'information sur l'existence de la ressource tierce, garantissant l'étanchéité absolue (FR-002, SC-003).
  3. Navigation globale : Le gabarit commun enrichit son en-tête pour les utilisateurs authentifiés avec un lien direct `<a href="/competences">Compétences</a>` positionné entre « Accueil » et « Compte ».
- **Impact** : Définit un contrat d'interface HTTP complet pour l'implémentation et les tests d'intégration Supertest, standardise les codes HTTP selon les conventions du projet, verrouille la sécurité contre les fuites de métadonnées, et intègre naturellement le cœur métier dans l'expérience utilisateur globale.
