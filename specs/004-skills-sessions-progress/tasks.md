---
description: "Task list for 004-skills-sessions-progress feature implementation"
---

# Tasks: Compétences, Séances et Progression vers 20 Heures

**Input**: Design documents from `/specs/004-skills-sessions-progress/`  
**Prerequisites**: [plan.md](plan.md) (required), [spec.md](spec.md) (required for user stories), [research.md](research.md), [data-model.md](data-model.md), [contracts/http-api.md](contracts/http-api.md), [contracts/http-api.yaml](contracts/http-api.yaml), [quickstart.md](quickstart.md), [clarifications.md](clarifications.md)  
**Tests**: Inclus et obligatoires (mandatés par le Principe II de la Constitution et exigés par l'utilisateur avec l'approche TDD : les tâches de tests sont systématiquement placées avant les tâches de code correspondantes et doivent échouer avant l'implémentation).  
**Organization**: Tâches découpées par user story afin de garantir une implémentation incrémentale et des tests indépendants pour chaque phase.

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]** : Tâche exécutable en parallèle (fichiers distincts, aucune dépendance non résolue)
- **[Story]** : Identifiant de la user story cible ([US1], [US2], [US3], [US4], [US5], [US6]) — uniquement pour les phases de user stories
- Les chemins de fichiers exacts sont systématiquement inclus dans les descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Documentation des routes de compétences et séances, et préparation de l'environnement de développement sans ajout de nouvelle dépendance (respect strict du Principe I de la Constitution)

- [ ] T001 Mettre à jour README.md avec la documentation des nouvelles fonctionnalités de compétences, séances manuelles, progression vers 20 heures et badge d'accomplissement

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Persistance relationnelle SQLite (`skills`, `practice_sessions`, `badges`), modèles fondamentaux, calculs arithmétiques de progression et intégration de la navigation dans le gabarit commun

**⚠️ CRITICAL**: Aucune user story ne peut débuter tant que cette phase fondamentale n'est pas intégralement achevée et validée.

### Tests for Foundation (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [ ] T002 [P] Écrire les tests unitaires du schéma DDL dans tests/db.test.ts (vérifiant l'activation de PRAGMA foreign_keys = ON, la création des tables skills, practice_sessions et badges avec contraintes ON DELETE CASCADE, les index idx_skills_user_id, idx_practice_sessions_skill_id, idx_practice_sessions_date, et la contrainte d'unicité stricte idx_badges_skill_id sur skill_id)
- [ ] T003 [P] Écrire les tests unitaires pour les calculs de progression, formatage et constantes dans tests/skills.test.ts (vérifiant TARGET_MINUTES = 1200, le helper formatDuration renvoyant 'X h YY min', le calcul de remainingMinutes, le pourcentage arrondi au dixième, le pourcentage graphique borné entre 0% et 100%, et la génération dynamique de l'intitulé de badge 'Débutant en [nom]')

### Implementation for Foundation

- [ ] T004 Enrichir l'initialisation du schéma DDL dans src/db/schema.ts avec les contraintes exactes du data-model : « PRAGMA foreign_keys = ON; Table skills (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, description TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL); Index CREATE INDEX IF NOT EXISTS idx_skills_user_id ON skills(user_id); Table practice_sessions (id TEXT PRIMARY KEY NOT NULL, skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE, duration_minutes INTEGER NOT NULL, session_date TEXT NOT NULL, notes TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL); Index CREATE INDEX IF NOT EXISTS idx_practice_sessions_skill_id ON practice_sessions(skill_id); CREATE INDEX IF NOT EXISTS idx_practice_sessions_date ON practice_sessions(session_date); Table badges (id TEXT PRIMARY KEY NOT NULL, skill_id TEXT NOT NULL UNIQUE REFERENCES skills(id) ON DELETE CASCADE, unlocked_at TEXT NOT NULL, created_at TEXT NOT NULL); Index unique CREATE UNIQUE INDEX IF NOT EXISTS idx_badges_skill_id ON badges(skill_id); »
- [ ] T005 [P] Implémenter le modèle et les requêtes préparées pour les badges dans src/models/badge.ts avec les contraintes exactes du data-model : « id : UUID v4 conforme RFC 4122. Non nul, immuable. skillId : Clé étrangère unique vers skills.id. unlockedAt : Horodatage UTC ISO 8601 exact de franchissement initial des 20 heures. Définitivement conservé même si des séances sont retirées ultérieurement. createdAt : Horodatage UTC ISO 8601 d'enregistrement en base. Fonctions : findBadgeBySkillId, createBadge, hasBadge. »
- [ ] T006 [P] Implémenter les types, helpers de calcul de progression et de formatage dans src/services/skills.ts avec les contraintes du data-model : « TARGET_MINUTES = 1200; totalMinutes = somme exacte en minutes entières (excluant les erreurs d'arrondi décimal); remainingMinutes = Math.max(0, 1200 - totalMinutes); percentage = Number(((totalMinutes / 1200) * 100).toFixed(1)); clampedPercentage = Math.min(100, (totalMinutes / 1200) * 100); formatDuration(minutes: number) renvoie 'X h YY min' (ex: '7 h 30 min', '20 h 00 min', '0 h 45 min'); formatRemaining(minutes: number) renvoie 'X h YY min' ou '0 h restante' si nul; formatBadgeTitle(skillName: string) renvoie 'Débutant en ' + skillName. »
- [ ] T007 Mettre à jour le gabarit partagé HTML5 accessible dans src/views/common/layout.ts pour intégrer le lien de navigation « Compétences » (<a href="/competences" class="nav-link">Compétences</a>) pour tout utilisateur authentifié (currentUser !== null), intercalé entre « Accueil » et « Compte »

**Checkpoint**: Socle fondamental validé — l'implémentation des user stories peut débuter.

---

## Phase 3: User Story 1 - Création et consultation des compétences (Priority: P1) 🎯 MVP

**Goal**: Permettre à un apprenant connecté de créer une compétence sur `/competences/nouvelle` avec validation du nom (1 à 120 car.) et description facultative (<= 1000 car.), de consulter sa liste `/competences` avec résumé de progression, et d'accéder à la fiche détaillée `/competences/:id`.

**Independent Test**: Accéder à `GET /competences/nouvelle`, soumettre le formulaire `POST /competences` avec un nom valide (ex: « Expression orale B1 ») et un jeton `_csrf`, constater la redirection 303 vers `/competences/:id`, puis vérifier que la compétence apparaît dans `GET /competences` avec son état initial (0h investie, 20h restantes). Vérifier les réponses HTTP 422 avec messages en français si nom vide ou trop long, et la redirection HTTP 303 vers `/connexion` pour les utilisateurs non authentifiés.

### Tests for User Story 1 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [ ] T008 [P] [US1] Écrire les tests unitaires pour le modèle de compétences dans tests/skills.test.ts (vérifiant la création avec UUID v4, la recherche par id et userId, la liste des compétences d'un utilisateur ordonnée par createdAt DESC, et le filtrage strict par userId)
- [ ] T009 [P] [US1] Écrire les tests d'intégration HTTP pour les routes GET /competences, GET /competences/nouvelle, POST /competences et GET /competences/:id dans tests/skills.test.ts (vérifiant la redirection 303 vers /connexion si non connecté, la présence du jeton _csrf dans les formulaires, la création valide avec redirection 303 vers /competences/:id, le rejet HTTP 422 avec message « Le nom de la compétence est requis. » si vide après .trim(), le rejet HTTP 422 avec message « Le nom de la compétence ne peut pas dépasser 120 caractères. » si > 120 caractères, le rejet HTTP 422 avec message « La description ne peut pas dépasser 1000 caractères. » si > 1000 caractères, le rejet HTTP 403 si jeton _csrf invalide ou absent, l'état vide sur GET /competences quand aucune compétence n'existe, et la consultation en HTTP 200 avec en-têtes anti-cache no-store)

### Implementation for User Story 1

- [ ] T010 [P] [US1] Implémenter le modèle et les requêtes préparées pour les compétences dans src/models/skill.ts avec les contraintes exactes du data-model : « id : UUID v4 conforme RFC 4122 (/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i). Non nul, immuable. userId : Clé étrangère valide vers users.id. Non modifiable. name : Requis. Après nettoyage des espaces (.trim()) : longueur comprise entre 1 et 120 caractères. Non vide. Erreur si vide : 'Le nom de la compétence est requis.' ; erreur si > 120 : 'Le nom de la compétence ne peut pas dépasser 120 caractères.'. description : Facultatif. Chaîne nettoyée (.trim()). Longueur maximale de 1000 caractères. Stocké comme null si chaîne vide. Erreur si > 1000 : 'La description ne peut pas dépasser 1000 caractères.'. createdAt et updatedAt : Horodatages UTC ISO 8601 (YYYY-MM-DDTHH:mm:ss.sssZ). Fonctions : createSkill, findSkillByIdAndUserId, listSkillsByUserId. »
- [ ] T011 [P] [US1] Créer la vue SSR du formulaire de création de compétence dans src/views/skills/form.ts avec champs <label for="name">, <input type="text" id="name" name="name" required maxlength="120">, <label for="description">, <textarea id="description" name="description" maxlength="1000">, champ masqué _csrf, bouton d'action principale orange « Créer la compétence », et messages d'erreur associés via aria-describedby="name-error" et role="alert"
- [ ] T012 [P] [US1] Créer la vue SSR de la liste des compétences dans src/views/skills/list.ts avec état vide invitant à créer sa première compétence avec bouton vers /competences/nouvelle, et liste des compétences de l'utilisateur affichant pour chacune : intitulé name, cumul formaté, barre visuelle de progression vers 20h (role="progressbar"), temps restant formaté, badge discret si acquis, et lien direct vers /competences/:id
- [ ] T013 [P] [US1] Créer la vue SSR de la fiche détaillée d'une compétence dans src/views/skills/detail.ts avec intitulé, description facultative, chiffres de progression en typographie JetBrains Mono, jauge graphique horizontale, historique initialement vide, et bouton d'action
- [ ] T014 [US1] Implémenter la logique métier de création et consultation des compétences dans src/services/skills.ts (validation stricte des champs name et description, rattachement à userId, initialisation du résumé de progression à 0h investie / 20h restantes / 0% de progression, et requêtes de sélection)
- [ ] T015 [US1] Enregistrer les routes GET /competences, GET /competences/nouvelle, POST /competences et GET /competences/:id dans src/app.ts avec protection par authGuard et csrfMiddleware, application du pattern PRG (redirection 303 en cas de succès), en-têtes anti-cache no-store et gestion des erreurs 422 et 404

**Checkpoint**: User Story 1 (MVP) complètement fonctionnelle et testable de façon autonome.

---

## Phase 4: User Story 2 - Enregistrement manuel et gestion des séances de pratique (Priority: P2)

**Goal**: Permettre à un apprenant de consigner manuellement une séance de pratique pour une compétence (`POST /competences/:id/seances`) avec durée (heures 0-24 et minutes 0-59), date (non future, >= 2020-01-01) et notes facultatives, de consulter son historique chronologique, de modifier une séance (`POST .../seances/:sessionId/modifier`) et de la supprimer (`POST .../seances/:sessionId/supprimer`).

**Independent Test**: Sur une compétence existante, consigner une séance de 1h30 (90 min) à la date du jour avec note, constater son apparition dans l'historique et l'actualisation du cumul. Modifier la durée à 45 min et vérifier le recalcul. Supprimer la séance et vérifier son retrait de l'historique et le retour du cumul à 0. Vérifier les rejets HTTP 422 pour durée nulle/négative, durée > 24h, date future et date < 2020-01-01.

### Tests for User Story 2 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [ ] T016 [P] [US2] Écrire les tests unitaires pour le modèle de séances de pratique dans tests/skills.test.ts (vérifiant la création d'une séance avec UUID v4, la recherche par id, la liste des séances par skillId triée par sessionDate DESC, createdAt DESC, le calcul de la somme totale des minutes en base SQLite, la mise à jour et la suppression)
- [ ] T017 [P] [US2] Écrire les tests d'intégration HTTP pour la gestion des séances dans tests/skills.test.ts (vérifiant POST /competences/:id/seances avec durée valide, conversion heures + minutes en minutes entières, affichage dans l'historique, rejet HTTP 422 avec message « La durée de la séance doit être strictement supérieure à zéro. » si totalMinutes <= 0, rejet HTTP 422 avec message « La durée d'une séance ne peut pas dépasser 24 heures. » si totalMinutes > 1440, rejet HTTP 422 avec message « Le nombre d'heures est invalide. » si hours hors bornes 0-24, rejet HTTP 422 avec message « Le nombre de minutes doit être compris entre 0 et 59. » si minutes hors bornes 0-59, rejet HTTP 422 avec message « La date de la séance ne peut pas être située dans le futur. » si date postérieure à aujourd'hui en UTC, rejet HTTP 422 avec message « La date de la séance est trop ancienne. » si < 2020-01-01, rejet HTTP 422 avec message « Les notes ne peuvent pas dépasser 1000 caractères. » si notes > 1000, modification via GET/POST /competences/:id/seances/:sessionId/modifier, suppression via POST /competences/:id/seances/:sessionId/supprimer avec redirection 303 vers /competences/:id, et protection anti-CSRF HTTP 403)

### Implementation for User Story 2

- [ ] T018 [P] [US2] Implémenter le modèle et les requêtes préparées pour les séances de pratique dans src/models/practice-session.ts avec les contraintes exactes du data-model : « id : UUID v4 conforme RFC 4122. Non nul, immuable. skillId : Clé étrangère valide vers skills.id. Doit appartenir à l'utilisateur actif (HTTP 404 si compétence inexistante ou tiers). hours : min 0, max 24. Erreur : 'Le nombre d'heures est invalide.'. minutes : min 0, max 59. Erreur : 'Le nombre de minutes doit être compris entre 0 et 59.'. durationMinutes : Calculé : hours * 60 + minutes. Doit être strictement positif (>= 1) et <= 1440. Erreur si <= 0 : 'La durée de la séance doit être strictement supérieure à zéro.' ; erreur si > 1440 : 'La durée d'une séance ne peut pas dépasser 24 heures.'. sessionDate : Format ISO strict YYYY-MM-DD. Date calendaire valide. Ne doit pas être postérieure à la date du jour UTC (sessionDate <= todayUTC). Doit être >= '2020-01-01'. Erreur si invalide : 'La date de la séance est requise et doit être valide.' ; erreur si future : 'La date de la séance ne peut pas être située dans le futur.' ; erreur si < 2020-01-01 : 'La date de la séance est trop ancienne.'. notes : Facultatif. Chaîne nettoyée (.trim()). Longueur maximale de 1000 caractères. Stocké comme null si vide. Erreur si > 1000 : 'Les notes ne peuvent pas dépasser 1000 caractères.'. createdAt et updatedAt : Horodatages UTC ISO 8601. Fonctions : createPracticeSession, findPracticeSessionById, listPracticeSessionsBySkillId, updatePracticeSession, deletePracticeSession, sumPracticeMinutesBySkillId. »
- [ ] T019 [P] [US2] Enrichir la vue détaillée src/views/skills/detail.ts avec le formulaire d'enregistrement rapide de séance (champs <input type="number" id="hours" name="hours" min="0" max="24" step="1" value="0">, <input type="number" id="minutes" name="minutes" min="0" max="59" step="1" value="30">, <input type="date" id="session_date" name="session_date"> pré-rempli avec la date du jour UTC, <textarea id="notes" name="notes" maxlength="1000">, jeton _csrf et bouton d'action orange « Enregistrer la séance ») et la section d'historique chronologique affichant date formatée, durée en minutes et heures, notes éventuelles et lien « Modifier »
- [ ] T020 [P] [US2] Créer la vue SSR d'édition et suppression d'une séance dans src/views/skills/session-form.ts avec champs pré-remplis pour les heures (Math.floor(durationMinutes / 60)), les minutes (durationMinutes % 60), la date sessionDate et les notes, bouton « Enregistrer les modifications », lien d'annulation vers /competences/:id, et formulaire distinct sécurisé POST /competences/:id/seances/:sessionId/supprimer avec jeton _csrf et bouton « Supprimer définitivement cette séance »
- [ ] T021 [US2] Implémenter la logique métier de gestion des séances dans src/services/skills.ts (calcul de totalMinutes = hours * 60 + minutes, validation des bornes 1 à 1440 min, validation temporelle de sessionDate en UTC sans date future et >= 2020-01-01, vérification que la compétence parente appartient à l'utilisateur actif, recalcul automatique et immédiat du cumul après insertion, mise à jour ou suppression)
- [ ] T022 [US2] Enregistrer les routes POST /competences/:id/seances, GET /competences/:id/seances/:sessionId/modifier, POST /competences/:id/seances/:sessionId/modifier et POST /competences/:id/seances/:sessionId/supprimer dans src/app.ts avec protection CSRF, vérification d'appartenance (HTTP 404 si non propriétaire), gestion des erreurs HTTP 422 et redirections HTTP 303 vers /competences/:id

**Checkpoint**: User Stories 1 et 2 complètement fonctionnelles et testables indépendamment.

---

## Phase 5: User Story 3 - Suivi du cumul et visualisation de la progression vers 20 heures (Priority: P3)

**Goal**: Fournir une restitution arithmétique rigoureuse sans artefact d'arrondi décimal du cumul d'heures investies, du temps restant par rapport à l'objectif constant de 20 heures (1200 minutes), du pourcentage d'avancement calculé au dixième, et d'une barre de progression graphique graduée de 0 à 100% plafonnée visuellement en cas de dépassement au-delà de 20h.

**Independent Test**: Consigner des séances fractionnées (ex: 45 min + 15 min + 30 min + 90 min = 180 min / 3h00) et constater que le cumul affiche exactement « 3 h 00 min investies », « 17 h 00 min restantes » et « 15,0 % ». Consigner des séances totalisant 22 heures et vérifier que le texte affiche « 22 h 00 min investies », « 0 h restante » et que la barre graphique est plafonnée à 100% sans déborder du conteneur.

### Tests for User Story 3 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [ ] T023 [P] [US3] Écrire les tests unitaires et d'intégration pour le calcul de progression et le rendu de la jauge dans tests/skills.test.ts (vérifiant la sommation arithmétique de séances multiples sans erreur de virgule flottante, le cas 0 minute [0 h 00 min / 20 h 00 min restantes / 0,0% / barre à 0%], le cas intermédiaire 7h30 [7 h 30 min / 12 h 30 min restantes / 37,5% / barre à 37.5%], le cas 20h exactes [20 h 00 min / 0 h restante / 100,0% / barre à 100%], le cas de dépassement 25h [25 h 00 min investies / 0 h restante / barre plafonnée à 100% avec style="width: 100%;"], et la conformité accessibilité role="progressbar", aria-valuenow, aria-valuemin="0", aria-valuemax="20")

### Implementation for User Story 3

- [ ] T024 [P] [US3] Intégrer dans src/services/skills.ts le calcul complet du modèle SkillProgressSummary avec les contraintes exactes du data-model : « skillId : Identifiant de la compétence. totalMinutes : Somme exacte de toutes les séances en minutes entières. targetMinutes : 1200. remainingMinutes : Temps restant en minutes (0 si totalMinutes >= 1200). percentage : Pourcentage arithmétique arrondi au dixième. clampedPercentage : Pourcentage borné entre 0% et 100%. formattedTotal : Cumul formaté (ex: '7 h 30 min', '20 h 00 min', '0 h 45 min'). formattedRemaining : Temps restant formaté (ex: '12 h 30 min', '0 h restante'). isBadgeUnlocked : Indique si le badge a été débloqué. badge : { id, title: 'Débutant en ' + skill.name, unlockedAt, formattedUnlockedDate }. sessionCount : Nombre total de séances. »
- [ ] T025 [US3] Mettre à jour la vue détaillée src/views/skills/detail.ts et la vue liste src/views/skills/list.ts pour afficher la jauge accessible conforme à la charte graphique : conteneur sémantique <div class="progress-bar-container" role="progressbar" aria-valuenow="..." aria-valuemin="0" aria-valuemax="20" aria-label="Progression vers 20 heures"><div class="progress-bar-fill" style="width: ...%;"></div></div>, avec affichage des compteurs en police JetBrains Mono var(--police-chiffres) et sans débordement au-delà de 100%

**Checkpoint**: User Stories 1, 2 et 3 complètement fonctionnelles et testables indépendamment.

---

## Phase 6: User Story 4 - Célébration du cap des 20 heures et attribution pérenne du badge (Priority: P4)

**Goal**: Attribuer automatiquement et de manière immuable le badge « Débutant en [nom de la compétence] » dès que le cumul atteint ou dépasse 1200 minutes (20 heures) pour la première fois, afficher la célébration chaleureuse avec l'illustration officielle de la mascotte (`sommeil.svg`), et conserver définitivement le badge acquis et sa date d'obtention même si le cumul redescend ultérieurement sous 20 heures.

**Independent Test**: Consigner une séance portant le cumul à 1200 minutes (20h), constater l'apparition du bloc de célébration avec la mascotte et le badge avec sa date du jour. Supprimer une séance pour ramener le cumul à 18h : constater que la jauge affiche 18h et 90%, mais que le badge et sa date d'obtention originale restent visibles et acquis. Ajouter des séances supplémentaires au-delà de 20h et vérifier qu'aucun doublon de badge n'est créé. Renommer la compétence et vérifier que l'intitulé du badge devient « Débutant en [nouveau nom] ».

### Tests for User Story 4 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [ ] T026 [P] [US4] Écrire les tests d'intégration pour le déblocage et l'immutabilité du badge dans tests/skills.test.ts (vérifiant l'attribution automatique dès que totalMinutes >= 1200, l'unicité stricte via contrainte SQL UNIQUE(skill_id) empêchant toute duplication lors de séances ultérieures au-delà de 20h, la présence de l'illustration de la mascotte officielle dans le rendu de célébration, la conservation du badge et de unlockedAt d'origine lorsque des séances sont réduites ou supprimées faisant redescendre le cumul < 1200 min, l'adaptation dynamique de l'intitulé « Débutant en [nouveau nom] » après renommage de la compétence, et la présence du badge dans la liste /competences)

### Implementation for User Story 4

- [ ] T027 [P] [US4] Implémenter dans src/services/skills.ts la logique d'attribution et d'immutabilité du badge avec les contraintes exactes du data-model : « Si cumulMinutes >= 1200 et qu'aucun badge n'existe dans badges pour ce skill_id : insertion d'un nouveau badge (id = crypto.randomUUID(), skill_id = skill.id, unlocked_at = new Date().toISOString(), created_at = new Date().toISOString()). Si un badge existe déjà : conservation intacte de unlocked_at sans mise à jour ni duplication. Si cumulMinutes redescend sous 1200 minutes lors d'une suppression ou modification de séance : aucune suppression dans badges, le badge reste acquis à vie. Intitulé du badge dynamique à l'affichage : 'Débutant en ' + skill.name. »
- [ ] T028 [US4] Enrichir la vue détaillée src/views/skills/detail.ts avec le bloc d'accomplissement chaleureux affiché lorsque isBadgeUnlocked === true, intégrant l'illustration de la mascotte officielle design/mascot/sommeil.svg (posée sur sol sable var(--trait)), le libellé « Débutant en [nom de la compétence] », la date d'obtention formatée en français (ex: « Obtenu le 2 décembre 2026 »), et le message d'encouragement officiel

**Checkpoint**: User Stories 1, 2, 3 et 4 complètement fonctionnelles et testables indépendamment.

---

## Phase 7: User Story 5 - Modification et suppression sécurisée des compétences (Priority: P5)

**Goal**: Permettre à un apprenant de modifier l'intitulé et la description d'une de ses compétences (`GET /competences/:id/modifier`, `POST .../modifier`), ou de la supprimer après confirmation explicite sur écran intermédiaire SSR sans JavaScript (`GET /competences/:id/supprimer`, `POST .../supprimer`), entraînant la destruction en cascade de toutes ses séances et de son éventuel badge.

**Independent Test**: Modifier le nom et la description d'une compétence et vérifier l'affichage des nouvelles valeurs. Accéder à `GET /competences/:id/supprimer`, constater l'affichage du récapitulatif (nom, nombre de séances à supprimer, avertissement) et du bouton d'annulation. Tester l'annulation (retour sur la fiche détaillée sans altération). Valider le formulaire de confirmation `POST /competences/:id/supprimer` avec jeton `_csrf` et constater la suppression en cascade de la compétence, de ses séances et de son badge en base, avec redirection 303 vers `/competences`.

### Tests for User Story 5 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [ ] T029 [P] [US5] Écrire les tests unitaires et d'intégration pour la modification et la suppression de compétences dans tests/skills.test.ts (vérifiant GET /competences/:id/modifier avec formulaire pré-rempli, POST /competences/:id/modifier avec mise à jour du nom et de la description, rejet HTTP 422 si nom vide, mise à jour de l'intitulé du badge après renommage, GET /competences/:id/supprimer affichant l'écran de confirmation avec le décompte des séances et le bouton d'annulation, POST /competences/:id/supprimer détruisant la compétence, ses séances et son éventuel badge en cascade SQLite ON DELETE CASCADE, et rejet HTTP 403 si jeton _csrf invalide)

### Implementation for User Story 5

- [ ] T030 [P] [US5] Enrichir le modèle src/models/skill.ts avec les requêtes préparées updateSkill(id, userId, { name, description }) et deleteSkill(id, userId) garantissant le filtrage strict par userId et l'actualisation de updated_at
- [ ] T031 [P] [US5] Créer la vue SSR intermédiaire de confirmation de suppression dans src/views/skills/delete-confirm.ts avec intitulé de la compétence, nombre de séances de pratique qui seront définitivement effacées, avertissement sur le caractère irréversible de l'action, lien d'annulation « Annuler et revenir » vers /competences/:id, et formulaire sécurisé POST /competences/:id/supprimer avec jeton masqué _csrf et bouton « Supprimer définitivement cette compétence »
- [ ] T032 [P] [US5] Mettre à jour la vue de formulaire src/views/skills/form.ts pour supporter le mode modification (isEdit: true), avec pré-remplissage des champs name et description, bouton « Enregistrer les modifications », et lien d'annulation vers /competences/:id
- [ ] T033 [US5] Implémenter les méthodes de modification et de suppression de compétence dans src/services/skills.ts avec vérification de propriété par l'utilisateur connecté et validation du nom (1 à 120 caractères)
- [ ] T034 [US5] Enregistrer les routes GET /competences/:id/modifier, POST /competences/:id/modifier, GET /competences/:id/supprimer et POST /competences/:id/supprimer dans src/app.ts avec protection CSRF, redirections PRG (303), gestion 422 et gestion 404 en cas de tentative d'action sur une ressource tierce

**Checkpoint**: User Stories 1 à 5 complètement fonctionnelles et testables indépendamment.

---

## Phase 8: User Story 6 - Étanchéité absolue des données et ergonomie éditoriale (Priority: P6)

**Goal**: Garantir une étanchéité absolue des données entre comptes utilisateurs (réponse systématique HTTP 404 sans divulgation d'information en cas de tentative d'accès à une compétence ou séance appartenant à un tiers), interdire tout accès non authentifié (redirection 303 vers `/connexion`), et assurer la conformité stricte de la charte graphique (`design/DESIGN.md`, `tokens.css`) et de l'accessibilité au clavier sans aucun JavaScript navigateur.

**Independent Test**: Créer deux comptes A et B. Connecté en tant que B, tenter d'accéder à `GET /competences/:idA`, `POST /competences/:idA/modifier`, `POST /competences/:idA/supprimer`, `POST /competences/:idA/seances`, `GET .../seances/:idSeanceA/modifier`, `POST .../seances/:idSeanceA/supprimer`. Vérifier que chaque tentative renvoie un code HTTP 404 (et non 403). Vérifier la redirection 303 de toutes les routes si non connecté. Vérifier dans `tests/styling.test.ts` le respect des tokens CSS (crème dominant, orange maîtrisé réservé à l'action principale, JetBrains Mono pour les chiffres, zéro CDN).

### Tests for User Story 6 (TDD First) ⚠️

> **NOTE: Rédiger ces tests EN PREMIER et s'assurer qu'ils ÉCHOUENT avant d'implémenter le code**

- [ ] T035 [P] [US6] Écrire les tests d'étanchéité absolue des données et de contrôle d'accès dans tests/skills.test.ts (vérifiant que l'utilisateur B reçoit HTTP 404 sans aucune fuite d'information pour toutes les routes GET et POST ciblant les compétences et séances de l'utilisateur A, et vérifiant la redirection HTTP 303 vers /connexion?returnTo=... pour chaque point d'entrée en accès anonyme)
- [ ] T036 [P] [US6] Écrire les tests de conformité de design et d'accessibilité dans tests/styling.test.ts (vérifiant l'utilisation exclusive des tokens CSS var(--creme), var(--charbon), var(--orange), var(--sauge), var(--trait), var(--police-interface), var(--police-chiffres), l'absence d'orange utilisé comme couleur de texte, la conformité aria-describedby et role="alert" pour les erreurs de formulaire, l'absence de balise script client sur les parcours compétences/séances, et la présence de balises <label for="..."> associées à chaque champ)

### Implementation for User Story 6

- [ ] T037 [US6] Harmoniser et verrouiller les contrôles d'autorisation dans src/services/skills.ts et src/app.ts pour garantir que toute compétence ou séance introuvable ou n'appartenant pas à req.currentUser.id renvoie un code HTTP 404 uniforme sans fuite de métadonnées
- [ ] T038 [P] [US6] Harmoniser les styles CSS et gabarits de toutes les vues src/views/skills/*.ts avec public/css/app.css et design/tokens.css (mise en page aérée, typographie JetBrains Mono pour les durées et pourcentages, bouton principal orange var(--orange), bouton secondaire crème/sable, messages d'alerte accessibles, et zéro couleur en dur)

**Checkpoint**: Toutes les user stories (US1 à US6) sont intégralement implémentées, étanches et conformes.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Vérifications transversales de qualité, conformité constitutionnelle et validation complète

- [ ] T039 [P] Exécuter la vérification de typage strict avec npm run typecheck et s'assurer de l'absence d'erreurs de compilation TypeScript
- [ ] T040 Exécuter l'intégralité de la suite de tests automatisés avec npm test pour s'assurer de 100% de succès sans régression
- [ ] T041 [P] Valider l'ensemble des scénarios opérationnels décrits dans specs/004-skills-sessions-progress/quickstart.md
- [ ] T042 [P] Vérifier l'absence de régression de sécurité, la présence des en-têtes anti-cache no-store sur toutes les pages privées et la conformité anti-CSRF sur toutes les mutations d'état dans src/app.ts

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Démarre immédiatement — aucune dépendance bloquante.
- **Foundational (Phase 2)**: Dépend de la Phase 1. **BLOCAGE STRICT** : aucune User Story ne peut démarrer avant l'achèvement complet et la validation de cette phase fondamentale.
- **User Stories (Phases 3 à 8)**: Toutes dépendent de la Phase 2 (Foundational).
  - **User Story 1 (Phase 3 - P1)** : Peut démarrer dès que la Phase 2 est achevée. Constitue le MVP.
  - **User Story 2 (Phase 4 - P2)** : Dépend de User Story 1 (nécessite des compétences créées pour enregistrer des séances).
  - **User Story 3 (Phase 5 - P3)** : Dépend de User Story 2 (nécessite des séances consignées pour calculer le cumul et afficher la jauge).
  - **User Story 4 (Phase 6 - P4)** : Dépend de User Story 3 (nécessite le calcul de cumul pour franchir le seuil des 20h et attribuer le badge).
  - **User Story 5 (Phase 7 - P5)** : Dépend de User Story 1 et User Story 2 (gestion du cycle de vie complet : modification et suppression avec cascade).
  - **User Story 6 (Phase 8 - P6)** : Dépend de l'ensemble des routes US1 à US5 pour le verrouillage d'étanchéité 404 et l'audit de style.
- **Polish (Phase 9)**: Dépend de l'achèvement de toutes les user stories désirées.

### User Story Dependencies

- **US1 (P1)** : Indépendante des autres stories.
- **US2 (P2)** : S'appuie sur le modèle de compétence de US1.
- **US3 (P3)** : S'appuie sur les séances de US2 pour le calcul de cumul.
- **US4 (P4)** : S'appuie sur la progression de US3 pour déclencher l'attribution de badge.
- **US5 (P5)** : S'appuie sur US1, US2 et US4 pour la cascade de suppression et le renommage.
- **US6 (P6)** : Valide l'étanchéité globale et la conformité design sur toutes les vues de US1 à US5.

### Within Each User Story

- **TDD First** : Les tests unitaires et d'intégration HTTP marqués ⚠️ DOIVENT être rédigés en premier et échouer avant toute implémentation.
- Modèles avant services.
- Services avant contrôleurs / routes.
- Vues modulaires intégrées aux routes avec gestion des erreurs 422 et redirections PRG (303).
- Validation de la story de façon autonome avant de passer à la priorité suivante.

### Parallel Opportunities

- **Phase 2 (Foundational)** : T002 et T003 (tests) peuvent être écrits en parallèle. T005 et T006 peuvent être développés en parallèle une fois T004 complété.
- **Phase 3 (US1)** : T008 et T009 (tests) peuvent être écrits en parallèle. Les vues T011, T012 et T013 peuvent être créées en parallèle du modèle T010.
- **Phase 4 (US2)** : T016 et T017 (tests) peuvent être écrits en parallèle. Les vues T019 et T020 peuvent être développées en parallèle du modèle T018.
- **Phase 7 (US5)** : T030, T031 et T032 peuvent être menées en parallèle une fois les tests T029 écrits.
- **Phase 8 (US6)** : T035 et T036 (tests) peuvent être écrits en parallèle.
- **Phase 9 (Polish)** : T039, T041 et T042 peuvent être exécutées en parallèle.

---

## Parallel Example: User Story 1

```bash
# Rédiger les tests en parallèle pour User Story 1 (TDD) :
Task: "T008 [P] [US1] Écrire les tests unitaires pour le modèle de compétences dans tests/skills.test.ts"
Task: "T009 [P] [US1] Écrire les tests d'intégration HTTP pour les routes GET /competences, GET /competences/nouvelle, POST /competences et GET /competences/:id dans tests/skills.test.ts"

# Créer les composants de présentation en parallèle pour User Story 1 :
Task: "T011 [P] [US1] Créer la vue SSR du formulaire de création de compétence dans src/views/skills/form.ts"
Task: "T012 [P] [US1] Créer la vue SSR de la liste des compétences dans src/views/skills/list.ts"
Task: "T013 [P] [US1] Créer la vue SSR de la fiche détaillée d'une compétence dans src/views/skills/detail.ts"
```

---

## Parallel Example: User Story 2

```bash
# Rédiger les tests en parallèle pour User Story 2 (TDD) :
Task: "T016 [P] [US2] Écrire les tests unitaires pour le modèle de séances de pratique dans tests/skills.test.ts"
Task: "T017 [P] [US2] Écrire les tests d'intégration HTTP pour la gestion des séances dans tests/skills.test.ts"

# Créer les composants de présentation en parallèle pour User Story 2 :
Task: "T019 [P] [US2] Enrichir la vue détaillée src/views/skills/detail.ts avec le formulaire d'enregistrement rapide de séance"
Task: "T020 [P] [US2] Créer la vue SSR d'édition et suppression d'une séance dans src/views/skills/session-form.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Réaliser la Phase 1 (Setup) et la Phase 2 (Foundational - Tables SQLite `skills`, `practice_sessions`, `badges`, modèle `badge`, calculs et navigation).
2. Réaliser la Phase 3 (User Story 1) : Écriture des tests TDD -> Implémentation du modèle `skill.ts` -> Vues `form.ts`, `list.ts`, `detail.ts` -> Logique métier -> Routes Express.
3. **STOP et VALIDATION** : Vérifier que l'apprenant peut créer une compétence et consulter sa liste et son détail de façon 100% autonome.
4. Livrer / Déployer le MVP.

### Incremental Delivery

1. **Socle Fondamental** : Persistance relationnelle intègre (`PRAGMA foreign_keys = ON;`), tables créées avec clés en cascade, modèle de badge et helpers de calcul.
2. **Incrément 1 (MVP - US1)** : Création et consultation des compétences d'apprentissage.
3. **Incrément 2 (US2)** : Consignation manuelle des séances de pratique, historique chronologique, modification et suppression de séances.
4. **Incrément 3 (US3)** : Calcul mathématique exact du cumul en minutes, temps restant sur 20h, et jauge visuelle graduée de 0 à 100% plafonnée.
5. **Incrément 4 (US4)** : Déblocage automatique et pérenne du badge « Débutant en [nom] » dès 1200 minutes (20h) et célébration avec la mascotte officielle.
6. **Incrément 5 (US5)** : Modification d'intitulé et suppression sécurisée avec écran intermédiaire SSR de confirmation explicite.
7. **Incrément 6 (US6)** : Étanchéité absolue (HTTP 404 sans fuite) entre comptes utilisateurs, conformité des tokens CSS et accessibilité clavier.
8. **Phase Finale (Polish)** : Validation typecheck, passage de 100% des tests automatisés et exécution des scénarios du Quickstart.

---

## Notes

- **Format strict** : Chaque tâche respecte `- [ ] [TaskID] [P?] [Story?] Description with file path`.
- **TDD First** : Les tâches de tests précèdent systématiquement les tâches de code correspondantes pour chaque phase.
- **KISS & Frugalité** : Zéro nouvelle dépendance npm runtime ou dev.
- **SSR-First** : 0% JavaScript client pour l'ensemble des parcours fonctionnels (création, saisie, modification, confirmation, suppression).
- **Précision arithmétique** : Durées stockées en minutes entières (`duration_minutes INTEGER`) pour exclure les erreurs d'arrondi décimal.
- **Sécurité défensive** : Protection anti-CSRF obligatoire sur toutes les routes POST modifiant un état (`_csrf`), et étanchéité absolue (réponse HTTP 404 unifiée en cas de ressource inexistante ou tiers).
