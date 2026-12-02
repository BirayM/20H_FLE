# Rapport d'analyse de spécification : Compétences, séances et progression vers 20 heures

**Feature**: `004-skills-sessions-progress`  
**Dossier analysé**: `specs/004-skills-sessions-progress/`  
**Date**: 2026-12-02  
**Statut**: Validé pour implémentation (0 anomalie critique, 0 anomalie élevée, 3 points d'attention moyens)  

---

## 1. Synthèse globale

L'analyse croisée et systématique des artefacts de la feature `004-skills-sessions-progress` (`spec.md`, `plan.md`, `tasks.md`, `data-model.md`, `contracts/http-api.md`, `contracts/http-api.yaml`, `clarifications.md`, `research.md`, `quickstart.md` et `checklists/requirements.md`) au regard de la Constitution du projet (`.specify/memory/constitution.md`) démontre une **remarquable rigueur de conception**, une **parfaite fidélité à la direction artistique** et un **alignement architectural total avec les principes fondateurs de 20H-FLE**.

- **Conformité constitutionnelle** : 100% (les 7 principes fondamentaux sont rigoureusement respectés : zéro nouvelle dépendance, TDD systématique, architecture SSR-first sans JavaScript client obligatoire, sécurité défensive avec étanchéité absolue 404 et anti-CSRF, respect strict des tokens CSS de `design/tokens.css` et exclusion totale de l'orange en couleur de texte).
- **Couverture des exigences fonctionnelles et critères de succès** : 100% (les 22 exigences fonctionnelles `FR-001` à `FR-022` et les 7 critères de succès `SC-001` à `SC-007` sont formellement couverts par les 42 tâches planifiées).
- **Ordonnancement et organisation des tâches** : Approche TDD stricte (tâches de tests rédigées et validées échouantes avant le code d'implémentation), découpage par user story garantissant un MVP testable dès l'US1, dépendances de phases clairement verrouillées et opportunités de parallélisme (`[P]`) judicieusement identifiées.
- **Anomalies critiques** : 0 (aucun blocage architectural ni violation constitutionnelle).
- **Points d'attention identifiés** : 8 constats d'amélioration (0 critique, 0 élevé, 3 moyens, 5 faibles) portant principalement sur l'échappement HTML de l'intitulé dynamique du badge contre les XSS stockées, la documentation de la date minimale dans OpenAPI, l'accessibilité ARIA de l'erreur de durée combinée heures/minutes, et des précisions de contrats HTTP.

---

## 2. Tableau d'analyse des constats (Findings)

| ID | Catégorie | Sévérité | Emplacement(s) | Résumé | Recommandation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **U1** | Underspecification | **MEDIUM** | `spec.md`: FR-017, FR-018<br>`tasks.md`: T006, T028<br>`data-model.md`: § 2.3 | **Échappement HTML de l'intitulé dynamique du badge contre les failles XSS stockées** : L'intitulé du badge est construit dynamiquement (`'Débutant en ' + skill.name`). Le nom de compétence étant un texte libre saisi par l'utilisateur, si `formatBadgeTitle` concatène la chaîne brute et que la vue `detail.ts` ou `list.ts` l'injecte sans échappement HTML via `escapeHtml()`, une injection de balise ou script (XSS stockée) est possible dans le contexte SSR, enfreignant le Principe IV. | Veiller à ce que `formatBadgeTitle` ou la vue SSR applique systématiquement `escapeHtml(skill.name)` avant concaténation et injection dans le HTML rendu. |
| **I1** | Inconsistency | **MEDIUM** | `contracts/http-api.yaml`: L257-268, L367-374<br>`clarifications.md`: Q3<br>`tasks.md`: T017, T018 | **Omission de la contrainte de date minimale (2020-01-01) dans la spécification OpenAPI** : Dans `clarifications.md` (Q3) et les tâches T017/T018, une règle explicite rejette les dates antérieures au `2020-01-01` avec le message « La date de la séance est trop ancienne. ». En revanche, dans le schéma `contracts/http-api.yaml`, la propriété `session_date` pour `POST /competences/{id}/seances` et `POST .../seances/{sessionId}/modifier` n'indique aucune borne inférieure. | Documenter la contrainte de date minimale `minimum: "2020-01-01"` ou expliciter la règle `>= 2020-01-01` dans la description du champ `session_date` dans `contracts/http-api.yaml`. |
| **U2** | Underspecification | **MEDIUM** | `spec.md`: FR-008, FR-009<br>`tasks.md`: T017, T019<br>`views/skills/detail.ts` | **Attachement des attributs ARIA pour l'erreur de durée combinée heures/minutes** : La durée est saisie via deux champs distincts (`hours` et `minutes`), mais validée sur la somme totale `totalMinutes >= 1`. Si l'utilisateur soumet 0 h et 0 min, l'erreur concerne les deux champs. T019 ne précise pas comment `aria-describedby` doit être relié pour avertir les technologies d'assistance (Principe V). | Regrouper les deux champs `hours` et `minutes` dans un `<fieldset>` sémantique ou associer l'identifiant du message d'erreur `duration-error` via `aria-describedby` sur les deux champs avec `aria-invalid="true"`. |
| **A1** | Ambiguity | **LOW** | `spec.md`: SC-001<br>`quickstart.md`: Scénario 3<br>`tasks.md`: T041 | **Mesure du temps d'exécution utilisateur (< 60s) non automatisable en test unitaire** : SC-001 stipule la création d'une compétence et la consignation d'une séance en moins de 60 secondes. Comme pour les fonctionnalités précédentes, ce critère UX est qualitatif et validé via le scénario opérationnel 3 du `quickstart.md` plutôt que par un test Supertest automatisé. | Consigner formellement que la validation de SC-001 s'appuie sur le déroulement exhaustif du Scénario 3 du guide `quickstart.md`. |
| **I2** | Inconsistency | **LOW** | `spec.md`: US3 AC 4, Edge Cases<br>`tasks.md`: T006, T024<br>`contracts/http-api.md`: § 3.3 | **Légère divergence rédactionnelle sur le libellé du temps restant nul** : `spec.md` mentionne alternativement « 0 heure » (US3 AC 4) et « 0 h restante » (Edge Cases). Dans `tasks.md` T006 et T024, le helper spécifie expressément `formatRemaining` renvoyant `'0 h restante'`. | Conserver la normalisation fixée dans T006 (`0 h restante`), plus compacte et adaptée à l'affichage dans la jauge et la liste. |
| **D1** | Duplication | **LOW** | `spec.md`: FR-008, FR-009, FR-010 | **Redondance structurelle sur la définition, la validation et l'unité des durées de séances** : FR-008 exige « une durée strictement positive », FR-009 réclame la validation côté serveur que « la durée est strictement supérieure à zéro », et FR-010 impose « en minutes entières ». Ces trois items traitent de la même règle sous des angles complémentaires. | Maintenir cette granularité car elle permet un découpage TDD précis (T016 pour le modèle, T017 pour la validation HTTP, T004 pour le schéma DDL). |
| **U3** | Underspecification | **LOW** | `contracts/http-api.md`: § 3.3<br>`tasks.md`: T028<br>`design/mascot/sommeil.svg` | **Modalité d'intégration du SVG de la mascotte officielle dans le rendu SSR** : T028 mentionne l'intégration de la mascotte `design/mascot/sommeil.svg` posée sur un sol sable (`var(--trait)`), mais ne précise pas si le SVG doit être injecté en ligne (`<svg>`) ou via une balise `<img>`. L'injection en ligne évite une requête réseau supplémentaire et garantit l'alignement avec les tokens CSS. | Privilégier l'injection directe du fragment SVG en ligne dans la vue SSR `detail.ts` afin d'éviter tout aller-retour réseau et permettre la gestion des styles locaux. |
| **I3** | Inconsistency | **LOW** | `contracts/http-api.yaml`: L420-425<br>`contracts/http-api.md`: § 2, § 3.6 | **En-tête `Location` sur redirection 303 après suppression de séance dans OpenAPI** : Pour `POST /competences/{id}/seances/{sessionId}/supprimer`, l'en-tête de réponse `Location: /competences/{id}` est documenté dans `contracts/http-api.md` mais omis dans la déclaration YAML d'OpenAPI. | Compléter `contracts/http-api.yaml` en déclarant explicitement le header `Location` sous la réponse `303` de l'opération de suppression de séance. |

---

## 3. Tableau de couverture des exigences (Coverage Summary Table)

| Clé d'exigence | Statut | Tâches associées | Analyse de couverture |
| :--- | :---: | :--- | :--- |
| `FR-001` (Session authentifiée obligatoire) | **Couvert** | T009, T015, T035 | Middleware `authGuard` sur toutes les routes `/competences/*`, redirection 303 vers `/connexion?returnTo=...`. |
| `FR-002` (Contrôle d'accès strict, 404 sans fuite) | **Couvert** | T008, T015, T022, T034, T035, T037 | Filtrage systématique par `user_id` en SQL, réponse HTTP 404 unifiée en cas de ressource inexistante ou appartenant à un tiers. |
| `FR-003` (Création d'une compétence) | **Couvert** | T008, T009, T010, T011, T014, T015 | Formulaire `GET /competences/nouvelle`, traitement `POST /competences`, nom requis et description facultative. |
| `FR-004` (Validation du nom de compétence) | **Couvert** | T009, T010, T011, T014, T015 | Validation `.trim()`, longueur 1-120 car., rejet HTTP 422 avec message en français contextualisé. |
| `FR-005` (Consultation liste et détail) | **Couvert** | T008, T009, T010, T012, T013, T014, T015 | Vues SSR `list.ts` (`GET /competences`) et `detail.ts` (`GET /competences/:id`) avec indicateurs de progression. |
| `FR-006` (Modification d'une compétence) | **Couvert** | T029, T030, T032, T033, T034 | Formulaire pré-rempli `GET .../modifier`, traitement `POST .../modifier`, validation et mise à jour de `updated_at`. |
| `FR-007` (Suppression après confirmation explicite) | **Couvert** | T004, T029, T030, T031, T033, T034 | Écran intermédiaire SSR `GET .../supprimer`, confirmation `POST .../supprimer`, destruction en cascade (`ON DELETE CASCADE`). |
| `FR-008` (Consignation manuelle d'une séance) | **Couvert** | T016, T017, T018, T019, T021, T022 | Formulaire d'ajout rapide dans `detail.ts`, durée (heures + minutes), date ISO et notes facultatives. |
| `FR-009` (Validation durée > 0 et date valide) | **Couvert** | T017, T018, T021, T022 | Validation serveur `totalMinutes >= 1 && <= 1440`, date calendaire non future UTC et >= 2020-01-01, rejet HTTP 422. |
| `FR-010` (Durées en minutes entières sans arrondi) | **Couvert** | T004, T006, T016, T018, T021, T023, T024 | Colonne `duration_minutes INTEGER`, arithmétique entière excluant les dérives IEEE 754 de virgule flottante. |
| `FR-011` (Historique chronologique des séances) | **Couvert** | T016, T017, T018, T019, T022 | Requête triée par `session_date DESC, created_at DESC`, affichage aéré avec dates formatées et durées. |
| `FR-012` (Modification et suppression de séance) | **Couvert** | T016, T017, T018, T020, T021, T022 | Vue `session-form.ts`, modification via `POST .../modifier`, suppression sécurisée via `POST .../supprimer`. |
| `FR-013` (Recalcul automatique et immédiat du cumul) | **Couvert** | T003, T006, T016, T021, T023, T024 | Requête SQL `SUM(duration_minutes)` exécutée immédiatement après chaque insertion, mise à jour ou suppression. |
| `FR-014` (Objectif fixe de 20 heures / 1200 min) | **Couvert** | T003, T006, T023, T024 | Constante métier stricte `TARGET_MINUTES = 1200` dans `src/services/skills.ts`. |
| `FR-015` (Affichage cumul, restant, % et barre 0-20h) | **Couvert** | T003, T006, T012, T013, T023, T024, T025 | Chiffres en JetBrains Mono, helpers de formatage (`formatDuration`, `formatRemaining`), conteneur `role="progressbar"`. |
| `FR-016` (Barre plafonnée à 100%, cumul non limité) | **Couvert** | T003, T006, T023, T024, T025 | `clampedPercentage = Math.min(100, ...)`, style `width: 100%` sans déborder, cumul réel affiché textuellement. |
| `FR-017` (Attribution du badge « Débutant » dès 20h) | **Couvert** | T004, T005, T006, T026, T027, T028 | Insertion dans `badges` dès que `cumulMinutes >= 1200`, horodatage `unlocked_at` UTC ISO 8601, unicité `UNIQUE(skill_id)`. |
| `FR-018` (Immutabilité et pérennité du badge acquis) | **Couvert** | T004, T005, T026, T027, T028 | Aucune suppression dans `badges` si le cumul redescend sous 20h, date originale `unlocked_at` préservée à vie. |
| `FR-019` (Célébration avec mascotte officielle) | **Couvert** | T026, T028 | Bloc d'accomplissement dans `detail.ts` avec mascotte officielle `design/mascot/sommeil.svg` et message chaleureux. |
| `FR-020` (Conformité direction artistique et tokens) | **Couvert** | T007, T011, T012, T013, T019, T020, T025, T028, T031, T032, T036, T038 | Utilisation exclusive des variables de `tokens.css`, crème dominant, orange réservé à l'accent, 0 ombre ni carte. |
| `FR-021` (Accessibilité clavier et 0% JS client) | **Couvert** | T007, T011, T012, T013, T019, T020, T025, T028, T031, T032, T036, T038 | Navigation 100% au clavier, focus visible, 0 balise script client requise pour l'ensemble des parcours. |
| `FR-022` (Protection anti-CSRF sur toute mutation) | **Couvert** | T009, T011, T015, T017, T019, T020, T022, T029, T031, T034, T042 | Jeton masqué `_csrf` obligatoire sur tous les formulaires POST, rejet HTTP 403 en cas d'absence ou invalidité. |
| `SC-001` (Création + 1ère séance en < 60s) | **Couvert** | T041 | Validé opérationnellement via le Scénario 3 du guide `quickstart.md`. |
| `SC-002` (Exactitude mathématique à 100% du calcul) | **Couvert** | T003, T006, T023, T024 | Tests unitaires exhaustifs vérifiant la sommation arithmétique exacte en minutes entières. |
| `SC-003` (Étanchéité absolue / 100% rejets 404) | **Couvert** | T035, T037 | Tests d'intrusion croisés entre deux utilisateurs avec rejet 404 systématique sans fuite. |
| `SC-004` (Badge débloqué à 20h et 100% conservé) | **Couvert** | T026, T027 | Tests d'intégration vérifiant l'attribution dès 1200 min et la conservation lors de réduction à 18h. |
| `SC-005` (Jauge plafonnée à 100% sans débordement) | **Couvert** | T023, T025 | Tests vérifiant le plafonnement graphique strict à 100% pour 22h et 25h de pratique. |
| `SC-006` (100% parcours accessibles clavier et 0 JS) | **Couvert** | T036, T038, T041 | Tests de conformité HTML/CSS et vérification de non-régression sans scripts dans le navigateur. |
| `SC-007` (100% composants conformes aux tokens CSS) | **Couvert** | T036, T038 | Suite `styling.test.ts` contrôlant l'absence d'orange en texte et zéro couleur hexadécimale en dur. |

---

## 4. Alignement Constitutionnel

Aucune dérogation ni violation de la Constitution du projet (`.specify/memory/constitution.md`) n'est relevée. L'alignement avec les 7 principes fondamentaux est **total et exemplaire**.

| Principe Constitutionnel | Statut | Analyse de conformité |
| :--- | :---: | :--- |
| **I. Simplicité et Frugalité (KISS, YAGNI, Dépendances Justifiées)** | **CONFORME** | ZÉRO nouvelle dépendance runtime ou dev ajoutée au projet. Réutilisation exclusive des bibliothèques éprouvées (`express`, `better-sqlite3`, `node:crypto`). Calculs d'agrégation SQL directs sans ORM. |
| **II. Tests Automatisés Obligatoires (NON-NÉGOCIABLE)** | **CONFORME** | Démarche TDD stricte : chaque lot de fonctionnalités débute par des tests automatisés (`tests/skills.test.ts`, `tests/db.test.ts`, `tests/styling.test.ts`) rédigés et vérifiés échouants avant implémentation. 100% exécutables via `npm test`. |
| **III. Rendu Serveur & Amélioration Progressive (SSR-First)** | **CONFORME** | Rendu intégralement exécuté côté serveur via Express. Zéro script client pour l'ensemble des parcours de création, saisie manuelle, consultation, modification, confirmation et suppression. |
| **IV. Sécurité Défensive & Protection des Données (Security by Design)** | **CONFORME** | Jeton anti-CSRF obligatoire sur toutes les routes POST modifiant un état (HTTP 403). Cloisonnement strict des données au niveau SQL (`WHERE user_id = ?`) et rejet HTTP 404 unifié sans fuite de métadonnées. |
| **V. Accessibilité Universelle & Standardisation Temporelle** | **CONFORME** | Formulaires avec `<label for="...">`, erreurs contextualisées via ARIA, navigation intégrale au clavier avec focus visible. Dates calendaires et horodatages traités et stockés rigoureusement en UTC ISO 8601. Jauge accessible avec `role="progressbar"`. |
| **VI. Code Lisible & Documentation du « Pourquoi »** | **CONFORME** | TypeScript en mode strict (`strict: true`, `noUncheckedIndexedAccess: true`). Architecture modulaire limpide (`models/`, `services/`, `views/skills/`). Documentation ciblée du « pourquoi » (immutabilité du badge, cumul entier en minutes). |
| **VII. Direction Artistique & Système de Design** | **CONFORME** | Source unique de vérité `design/tokens.css`, polices auto-hébergées, fond crème dominant, orange banni en couleur de texte, chiffres en JetBrains Mono, intégration de la mascotte officielle `sommeil.svg`, respect de `prefers-reduced-motion`. |

---

## 5. Tâches non rattachées (Unmapped Tasks)

**Aucune tâche orpheline**. L'intégralité des 42 tâches (T001 à T042) est rigoureusement rattachée :
- soit à l'infrastructure partagée et documentation (Phase 1, T001) ;
- soit aux fondations bloquantes de persistance relationnelle et helpers (Phase 2, T002-T007) ;
- soit directement aux User Stories cibles ([US1] T008-T015, [US2] T016-T022, [US3] T023-T025, [US4] T026-T028, [US5] T029-T034, [US6] T035-T038) ;
- soit aux vérifications qualité transversales et contrôles de clôture (Phase 9 - Polish, T039-T042).

---

## 6. Métriques de Spécification

- **Nombre total d'exigences (FR + SC)** : 29 (22 exigences fonctionnelles + 7 critères de succès)
- **Nombre total de tâches planifiées** : 42
- **Taux de couverture des exigences** : 100% (29/29 exigences couvertes par >= 1 tâche)
- **Nombre d'ambiguïtés recensées** : 1 (A1 - faible)
- **Nombre de duplications recensées** : 1 (D1 - faible)
- **Nombre d'incohérences / écarts recensés** : 3 (I1 - moyen, I2 - faible, I3 - faible)
- **Nombre de sous-spécifications recensées** : 3 (U1 - moyen, U2 - moyen, U3 - faible)
- **Nombre d'anomalies critiques** : 0
- **Nombre d'anomalies élevées** : 0

---

## 7. Prochaines Actions (Next Actions)

Le dossier de spécification, d'architecture et de découpage des tâches est **extrêmement robuste, exhaustif et prêt pour l'implémentation** (`/speckit.implement`).

1. **Recommandations préalables lors de l'implémentation** :
   - Prendre en compte le constat **U1** lors de l'écriture de `T006` (`src/services/skills.ts`) et `T028` (`src/views/skills/detail.ts`) : veiller à ce que l'intitulé dynamique du badge bénéficie systématiquement d'un échappement HTML via `escapeHtml(skill.name)` pour prémunir l'application contre les XSS stockées.
   - Prendre en compte le constat **U2** lors de l'écriture de `T019` (`src/views/skills/detail.ts`) : structurer les champs de durée dans un `<fieldset>` accessible ou relier l'erreur `duration-error` via `aria-describedby` sur les deux champs `hours` et `minutes`.
   - Prendre en compte le constat **I1** en complétant si souhaité la documentation OpenAPI de `session_date` avec la borne minimale `2020-01-01`.
   - Prendre en compte le constat **U3** en injectant directement le SVG de la mascotte en ligne dans le rendu SSR.

---

## 8. Proposition de remédiation

Souhaitez-vous que je propose des modifications de remédiation concrètes pour les constats identifiés ci-dessus (notamment U1, U2 et I1) ?
