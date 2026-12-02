# Feature Specification: Compétences, séances et progression vers 20 heures

**Feature Branch**: `004-skills-sessions-progress`

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "Cœur métier : compétences, séances et progression vers 20 heures ## 1. Problème / Besoin L'application permet actuellement aux utilisateurs de créer un compte et de suivre leur activité, mais elle ne permet pas encore de gérer concrètement les compétences qu'ils souhaitent développer. Cette fonctionnalité constitue le cœur de 20H-FLE : permettre à chaque utilisateur de suivre le temps consacré à une compétence et de visualiser sa progression vers les 20 premières heures de pratique. ## 2. Utilisateurs concernés Tous les utilisateurs disposant d'un compte et souhaitant suivre leur progression dans une ou plusieurs compétences. ## 3. Critères d'acceptation ### Gestion des compétences - Un utilisateur connecté peut créer une compétence avec un nom et une description facultative. - Il peut consulter la liste de ses compétences et accéder au détail de chacune. - Il peut modifier le nom et la description d'une compétence. - Il peut supprimer une compétence après confirmation. - Chaque compétence appartient exclusivement à son utilisateur. Un utilisateur ne peut jamais consulter ou modifier les données d'un autre. ### Gestion des séances - Depuis une compétence, l'utilisateur peut enregistrer une séance manuellement. - Une séance contient une durée, une date et une description facultative. - La durée doit être strictement positive. - L'utilisateur peut consulter l'historique des séances d'une compétence. - Il peut modifier ou supprimer une séance. - Toute modification ou suppression entraîne le recalcul automatique du temps cumulé. - Les durées sont enregistrées de manière suffisamment précise pour éviter les erreurs d'arrondi dans les cumuls. ### Progression vers les 20 heures - Chaque compétence possède un objectif fixe de 20 heures. - Le temps cumulé est calculé à partir de toutes les séances enregistrées. - La progression est présentée visuellement, avec une barre allant de 0 à 20 heures. - L'interface affiche le temps déjà investi, le temps restant et le pourcentage de progression. - Lorsque le cumul atteint ou dépasse 20 heures, l'application affiche un message de félicitations et attribue le badge « Débutant en [nom de la compétence] ». - Le badge comporte une date d'obtention. - Le badge est attribué une seule fois et reste acquis même si une séance est ensuite modifiée ou supprimée. - Le cumul peut continuer à augmenter au-delà de 20 heures, sans dépasser visuellement 100 % sur la barre de progression. ### Expérience utilisateur et direction artistique - Toutes les pages respectent `design/DESIGN.md` et utilisent les tokens de `design/tokens.css`. - L'interface conserve l'identité visuelle de 20H-FLE : crème dominant, charbon pour les textes, orange maîtrisé, sauge et sable en couleurs complémentaires. - Les écrans doivent être soignés et cohérents avec les pages déjà habillées dans l'Issue A. - La présentation des compétences et de leur progression doit rester éditoriale, aérée et lisible, sans reproduire un dashboard SaaS générique. - La mascotte intervient aux moments pertinents, notamment lors de l'atteinte des 20 heures, en utilisant les illustrations disponibles dans `design/mascot/`. - L'ensemble reste responsive et accessible au clavier. ### Sécurité et données - Toutes les opérations nécessitent une session valide. - Les contrôles d'accès sont effectués côté serveur. - Les données d'une compétence et de ses séances ne peuvent être manipulées que par leur propriétaire. - Les entrées utilisateur sont validées côté serveur. - Les données sont conservées dans SQLite. ### Tests - `npm test` couvre la création, la consultation, la modification et la suppression des compétences. - Les tests vérifient l'isolation des données entre utilisateurs. - Les tests couvrent la création, la modification et la suppression des séances. - Les tests vérifient le calcul du cumul et de la progression. - Les tests couvrent les cas de seuil : avant 20 heures, exactement 20 heures et au-delà de 20 heures. - Les tests vérifient l'attribution unique et la conservation du badge. - Les tests vérifient qu'une séance invalide ou une opération non autorisée est refusée. ## 4. Hors périmètre (non inclus) - Minuteur en temps réel. - Écrans Focus et Break. - Mode Deep Focus. - Notifications et rappels. - Partage public des badges. - Statistiques avancées et graphiques d'évolution. - Auto-évaluation du niveau réel de compétence. ## 5. Contraintes - Respecter la constitution du projet. - Respecter strictement la direction artistique définie dans `design/`. - Conserver la stack existante : TypeScript, Express et SQLite. - Justifier toute nouvelle dépendance dans le plan. - Préserver les fonctionnalités existantes : comptes, sessions et authentification. - Les tests automatisés doivent être exécutés avec `npm test` et le contrôle des types avec `npm run typecheck`."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Création et consultation des compétences (Priority: P1)

En tant qu'apprenant connecté, je veux créer une compétence avec un intitulé explicite et une description facultative, puis consulter la liste de mes compétences actives et accéder au détail de chacune d'elles, afin de structurer et suivre mes objectifs d'apprentissage de manière personnalisée.

**Why this priority**: La compétence est l'entité centrale de l'application. Sans compétence existante, il est impossible de consigner des séances de travail, de mesurer la pratique ou de débloquer le badge d'accomplissement.

**Independent Test**: Peut être testé de manière autonome en se connectant avec un compte utilisateur, en soumettant le formulaire de création d'une compétence (ex: « Compréhension orale B1 » avec sa description), puis en vérifiant que cette compétence apparaît dans la liste de l'utilisateur avec son détail consultable.

**Acceptance Scenarios**:

1. **Given** un utilisateur connecté sur la liste de ses compétences, **When** il soumet un formulaire de création avec un nom valide (ex: « Expression écrite ») et une description facultative, **Then** la compétence est enregistrée, rattachée à son profil, et l'utilisateur est redirigé vers sa liste ou sa page détaillée où le nom et la description s'affichent fidèlement.
2. **Given** un utilisateur sur le formulaire de création, **When** il tente de soumettre un formulaire avec un nom vide ou uniquement composé d'espaces, **Then** la création est refusée, et un message d'erreur clair en français indique que le nom de la compétence est requis.
3. **Given** un utilisateur disposant de plusieurs compétences créées, **When** il accède à sa liste de compétences, **Then** chaque compétence est listée de manière aérée et lisible avec son intitulé, un résumé de progression et un lien direct vers sa page de détail.
4. **Given** un utilisateur naviguant au clavier sans souris, **When** il parcourt la liste et active le formulaire de création, **Then** la navigation est entièrement accessible, le focus visuel est net et aucune dépendance à des scripts clients n'est nécessaire pour créer ou afficher les compétences.

---

### User Story 2 - Enregistrement manuel et gestion des séances de pratique (Priority: P2)

En tant qu'apprenant, je veux consigner manuellement mes séances de pratique pour une compétence donnée en précisant la durée, la date et une description facultative, et pouvoir modifier ou supprimer une séance de mon historique, afin de tenir à jour le journal de mon temps de travail.

**Why this priority**: Les séances constituent la matière première du calcul de la progression. La saisie manuelle robuste permet à l'apprenant de renseigner son travail quel que soit le contexte d'apprentissage.

**Independent Test**: Peut être testé indépendamment sur une compétence existante en enregistrant une séance de 45 minutes avec une date et une note, en vérifiant son apparition dans l'historique de la compétence, puis en modifiant sa durée ou en la supprimant pour constater l'actualisation de l'historique.

**Acceptance Scenarios**:

1. **Given** un utilisateur connecté sur la fiche détaillée d'une de ses compétences, **When** il enregistre une séance avec une durée valide strictement positive (ex: 60 minutes), une date valide et une note facultative, **Then** la séance est consignée et apparaît immédiatement dans l'historique chronologique des séances de la compétence.
2. **Given** un utilisateur saisissant une séance, **When** il tente de soumettre une durée nulle, négative ou non numérique, **Then** la séance n'est pas enregistrée et un message d'erreur explicite signale que la durée doit être strictement supérieure à zéro.
3. **Given** un utilisateur consultant l'historique d'une compétence, **When** il choisit de modifier une séance existante (ajustement de la durée ou de la note) et valide les modifications, **Then** les nouvelles données de la séance sont enregistrées et affichées dans l'historique.
4. **Given** un utilisateur consultant l'historique d'une compétence, **When** il choisit de supprimer une séance de pratique, **Then** la séance est définitivement retirée de l'historique de la compétence.

---

### User Story 3 - Suivi du cumul et visualisation de la progression vers 20 heures (Priority: P3)

En tant qu'apprenant, je veux visualiser ma progression vers l'objectif des 20 heures grâce à un affichage clair comprenant le cumul d'heures investies, le temps restant, le pourcentage d'avancement et une barre visuelle graduée de 0 à 20 heures, afin de mesurer ma progression sans ambiguïté.

**Why this priority**: La visualisation de la progression vers le cap des 20 heures est la promesse essentielle de 20H-FLE. Elle motive l'apprenant et traduit directement le temps investi en dynamique d'apprentissage.

**Independent Test**: Peut être testé de manière autonome en ajoutant, modifiant ou supprimant des séances de durées connues sur une compétence et en vérifiant que le total cumulé, le temps restant (sur l'objectif de 20 h) et la barre visuelle se mettent à jour avec une précision rigoureuse.

**Acceptance Scenarios**:

1. **Given** une compétence sans aucune séance enregistrée (cumul 0 h), **When** l'utilisateur consulte la fiche de la compétence, **Then** l'interface indique 0 heure investie, 20 heures restantes, un avancement de 0 % et une barre de progression vide.
2. **Given** une compétence comportant plusieurs séances cumulant par exemple 7 heures et 30 minutes, **When** l'utilisateur consulte la compétence, **Then** l'affichage présente 7 h 30 min investies, 12 h 30 min restantes, un pourcentage de 37,5 % et une jauge proportionnelle au seuil de 20 heures.
3. **Given** une compétence avec un cumul de séances, **When** une séance est modifiée ou supprimée, **Then** le temps cumulé, le temps restant et le pourcentage sont instantanément recalculés sur la base de la somme exacte de toutes les séances restantes.
4. **Given** une compétence dont le cumul total dépasse 20 heures (ex: 22 heures), **When** l'utilisateur consulte sa progression, **Then** le temps cumulé affiche fidèlement 22 heures, le temps restant indique 0 heure, et la barre de progression graphique est plafonnée visuellement à 100 % sans déborder.

---

### User Story 4 - Célébration du cap des 20 heures et attribution pérenne du badge (Priority: P4)

En tant qu'apprenant franchissant le cap des 20 premières heures de pratique sur une compétence, je veux recevoir un message de félicitations chaleureux accompagné de la mascotte et obtenir le badge officiel « Débutant en [nom de la compétence] » horodaté, qui reste définitivement acquis même si mon historique de séances évolue ultérieurement.

**Why this priority**: L'obtention du badge « Débutant » est la consécration de l'effort consenti par l'apprenant. La pérennité du badge garantit la valeur morale de l'accomplissement.

**Independent Test**: Peut être testé indépendamment en enregistrant des séances portant le cumul d'une compétence à 20 heures ou plus, en constatant l'affichage des félicitations avec la mascotte et la mention du badge, puis en réduisant le cumul sous 20 heures pour confirmer que le badge et sa date d'obtention demeurent présents.

**Acceptance Scenarios**:

1. **Given** une compétence dont le cumul atteint exactement ou dépasse 20 heures suite à l'enregistrement d'une séance, **When** la page est consultée, **Then** un message d'encouragement et de félicitations est affiché avec la mascotte du projet, et le badge « Débutant en [nom de la compétence] » est attribué avec sa date d'obtention.
2. **Given** un badge « Débutant » déjà attribué à une compétence, **When** une séance de pratique est supprimée ou raccourcie faisant repasser le cumul total sous les 20 heures (ex: 18 heures), **Then** le badge « Débutant en [nom de la compétence] » reste visible et conservé avec sa date d'obtention d'origine.
3. **Given** une compétence ayant déjà obtenu son badge et continuant à enregistrer des séances au-delà de 20 heures, **When** de nouvelles séances sont ajoutées, **Then** le badge n'est pas réattribué ni dupliqué, sa date d'obtention originale reste inchangée.

---

### User Story 5 - Modification et suppression sécurisée des compétences (Priority: P5)

En tant qu'apprenant, je veux pouvoir modifier l'intitulé et la description d'une de mes compétences, ou la supprimer après avoir confirmé mon intention, afin d'ajuster mon parcours d'apprentissage ou de nettoyer des compétences créées par erreur.

**Why this priority**: Offre le contrôle complet du cycle de vie des données à l'utilisateur, tout en évitant les pertes de données involontaires grâce à une étape de confirmation explicite.

**Independent Test**: Peut être testé indépendamment en renommant une compétence pour constater le changement dans la liste et le détail, puis en engageant la suppression avec confirmation pour vérifier la suppression complète de la compétence et de ses données associées.

**Acceptance Scenarios**:

1. **Given** un utilisateur connecté sur la page d'édition d'une de ses compétences, **When** il modifie le titre et la description et soumet le formulaire, **Then** les informations mises à jour sont enregistrées et reflétées sur toutes les vues de la compétence.
2. **Given** un utilisateur sur la page de détail ou d'édition d'une compétence, **When** il demande la suppression de la compétence, **Then** une confirmation explicite lui est demandée avant toute suppression définitive.
3. **Given** la confirmation de suppression validée par l'utilisateur, **When** l'action est exécutée, **Then** la compétence, l'ensemble de ses séances de pratique associées et son éventuel badge sont supprimés, et l'utilisateur est redirigé vers sa liste de compétences mise à jour.

---

### User Story 6 - Étanchéité absolue des données et ergonomie éditoriale (Priority: P6)

En tant qu'utilisateur soucieux de la confidentialité de mes apprentissages, je veux que mes compétences et séances restent strictement invisibles et inaccessibles à tout autre utilisateur, et profiter d'une interface éditoriale calme, aérée, respectueuse de la charte visuelle (crème dominant, orange maîtrisé, typographies locales) et accessible au clavier.

**Why this priority**: L'isolation des données est un impératif de sécurité fondamental et la direction artistique garantit une expérience d'étude concentrée et sereine sans distraction.

**Independent Test**: Peut être testé de manière autonome en créant deux comptes distincts, puis en vérifiant que le compte B ne peut jamais visualiser, modifier, supprimer ou lister les compétences ou séances créées par le compte A, même en forçant les requêtes directes.

**Acceptance Scenarios**:

1. **Given** deux utilisateurs A et B authentifiés séparément, **When** l'utilisateur B tente d'accéder directement à la vue détaillée, d'édition ou de suppression d'une compétence appartenant à A, **Then** l'accès est strictement refusé côté serveur (réponse d'accès non autorisé ou ressource introuvable) et aucune donnée n'est altérée ni divulguée.
2. **Given** un visiteur non authentifié, **When** il tente d'accéder à n'importe quelle page de gestion des compétences ou des séances, **Then** il est immédiatement redirigé vers la page de connexion.
3. **Given** toutes les pages de compétences et de séances rendues, **When** elles sont affichées dans le navigateur, **Then** les styles appliqués respectent rigoureusement la palette définie (fond crème dominant, textes charbon, touches d'orange pour l'action principale, sauge et sable en soutien), sans cartes encapsulées décoratives, avec un contraste conforme et une mise en page fluide jusqu'à 360 px de large.

---

### Edge Cases

- **Précision des durées et calculs de cumul** : Les durées de séances doivent être enregistrées avec une unité précise (minutes entières) afin que l'addition de multiples séances (ex: 45 min + 15 min + 30 min + 90 min) produise un total rigoureusement exact de 180 minutes (3 h 00) sans artefacts d'arrondis décimaux.
- **Durée invalide ou nulle** : Si un utilisateur tente d'enregistrer une séance avec une durée de 0, une valeur négative ou des caractères alphanumériques absurdes, la requête est rejetée avec un message ciblé explicatif et les cumuls demeurent inchangés.
- **Dates de séances futures ou atypiques** : L'utilisateur peut saisir une date du jour ou une date passée valide. Les dates futures aberrantes ou les formats non reconnus doivent être rejetés lors de la validation serveur.
- **Franchissement exact du seuil** : Lorsque le total cumulé passe d'une valeur inférieure (ex: 19 h 50 min) à exactement 20 h 00 min (1200 minutes), l'état bascule immédiatement vers l'accomplissement : félicitations, jauge à 100 % et badge débloqué avec la date du jour.
- **Recul sous le seuil après déblocage du badge** : Si un utilisateur ayant débloqué son badge supprime une séance de 2 heures, faisant redescendre son cumul à 18 h 30 min, la jauge affiche 18 h 30 min et 92,5 %, mais le badge « Débutant » reste acquis et affiché sur la compétence avec sa date d'obtention originale.
- **Dépassement élevé de l'objectif** : Si un utilisateur cumule 25 heures sur une compétence, l'indicateur textuel affiche lisiblement « 25 h 00 min investies » et « 0 h restante », tandis que la barre de progression reste visuellement calée à 100 % sans déborder de son conteneur.
- **Suppression d'une compétence avec un historique volumineux** : La suppression d'une compétence entraîne la suppression ordonnée de toutes ses séances liées, sans orphelins ni incohérences d'état.
- **Interactions sans JavaScript activé** : L'ensemble des flux (création de compétence, ajout manuel de séance, modification, confirmation et suppression) s'effectue via des requêtes de formulaires standard et fonctionne intégralement sans JavaScript navigateur.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système DOIT exiger une session utilisateur authentifiée valide pour toute consultation, création, modification ou suppression relative aux compétences et aux séances.
- **FR-002**: Le système DOIT appliquer un contrôle d'accès strict côté serveur garantissant qu'un utilisateur ne peut accéder ou agir que sur ses propres compétences et séances. Toute tentative d'accès à une ressource appartenant à un tiers DOIT être refusée sans divulgation d'information.
- **FR-003**: Le système DOIT permettre à un utilisateur connecté de créer une compétence en renseignant un nom obligatoire et une description facultative.
- **FR-004**: Le système DOIT valider côté serveur que le nom d'une compétence n'est pas vide après nettoyage des espaces et rejeter les saisies non conformes avec un message en français.
- **FR-005**: Le système DOIT permettre à l'utilisateur de consulter la liste exhaustive de ses propres compétences ainsi que la page détaillée de chacune.
- **FR-006**: Le système DOIT permettre à l'utilisateur de modifier le nom et la description d'une de ses compétences existantes.
- **FR-007**: Le système DOIT permettre à l'utilisateur de supprimer une compétence après une demande de confirmation explicite, en supprimant de manière coordonnée l'ensemble de ses séances associées.
- **FR-008**: Le système DOIT permettre à l'utilisateur de consigner manuellement une séance de pratique rattachée à une compétence, comprenant une durée strictement positive, une date et une description facultative.
- **FR-009**: Le système DOIT valider côté serveur que la durée d'une séance est strictement supérieure à zéro et que la date est valide.
- **FR-010**: Le système DOIT enregistrer les durées avec une précision suffisante (en minutes entières) afin d'exclure toute erreur d'arrondi dans la sommation des cumuls.
- **FR-011**: Le système DOIT permettre à l'utilisateur de consulter l'historique chronologique des séances d'une compétence.
- **FR-012**: Le système DOIT permettre à l'utilisateur de modifier et de supprimer toute séance existante lui appartenant.
- **FR-013**: Le système DOIT recalculer automatiquement et immédiatement le temps cumulé d'une compétence après chaque ajout, modification ou suppression de séance.
- **FR-014**: Le système DOIT fixer l'objectif d'apprentissage de chaque compétence à un seuil constant de 20 heures de pratique.
- **FR-015**: Le système DOIT afficher pour chaque compétence le temps cumulé investi, le temps restant pour atteindre l'objectif de 20 heures, le pourcentage de complétion et une barre de progression graphique graduée de 0 à 20 heures.
- **FR-016**: La représentation graphique de la barre de progression DOIT être plafonnée à 100 % de sa largeur lorsque le cumul atteint ou dépasse 20 heures, tout en affichant textuellement le cumul réel sans limitation au-delà de 20 heures.
- **FR-017**: Lorsque le temps cumulé d'une compétence atteint ou dépasse 20 heures pour la première fois, le système DOIT lui attribuer le badge honorifique « Débutant en [nom de la compétence] » et enregistrer sa date d'obtention.
- **FR-018**: Le système DOIT garantir que le badge « Débutant » n'est attribué qu'une seule fois par compétence et reste définitivement acquis avec sa date d'obtention même si le cumul d'heures repasse ultérieurement sous 20 heures.
- **FR-019**: Le système DOIT afficher un message de félicitations intégrant l'illustration de la mascotte officielle pour toute compétence ayant franchi le cap des 20 heures.
- **FR-020**: L'ensemble des formulaires et écrans associés DOIT respecter la direction artistique (palette crème dominante, textes charbon, touches d'orange réservées à l'action principale, polices auto-hébergées, pas de cartes encadrées décoratives ni d'ombres portées).
- **FR-021**: L'interface DOIT être entièrement accessible et navigable au clavier avec des indicateurs de focus visibles et fonctionner intégralement sans nécessiter de JavaScript côté client.
- **FR-022**: Toutes les soumissions de modification d'état (création, modification, suppression de compétences et de séances) DOIVENT être protégées par un jeton anti-CSRF valide côté serveur.

### Key Entities

- **Compétence (Skill)**: Représente le savoir-faire ou domaine d'apprentissage que l'utilisateur s'engage à pratiquer (attributs essentiels : identifiant unique, identifiant de l'utilisateur propriétaire, intitulé de la compétence, description facultative, horodatage de création et de mise à jour).
- **Séance de pratique (Session)**: Représente une unité de temps de travail enregistrée manuellement par l'apprenant (attributs essentiels : identifiant unique, identifiant de la compétence associée, durée exacte en minutes, date de la séance, notes/description facultative, horodatage d'enregistrement).
- **Badge d'accomplissement (Badge)**: Représente la distinction accordée lors du franchissement des 20 premières heures de pratique (attributs essentiels : identifiant unique, identifiant de la compétence, intitulé sous la forme « Débutant en [nom de la compétence] », date d'obtention, statut acquis immuable).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un utilisateur connecté peut créer une compétence et enregistrer manuellement sa première séance de pratique en moins de 60 secondes.
- **SC-002**: Le calcul du temps cumulé, du temps restant et du pourcentage de complétion est mathématiquement rigoureux (100 % d'exactitude) et se met à jour immédiatement après chaque opération d'ajout, modification ou suppression.
- **SC-003**: L'étanchéité des données est absolue : 100 % des tentatives d'accès direct par un utilisateur tiers aux compétences ou séances d'un autre utilisateur sont bloquées sans fuite d'information.
- **SC-004**: Le badge « Débutant » est débloqué dès l'atteinte exacte du seuil de 20 heures (100 % des cas) et demeure conservé sans altération lors de 100 % des tests de suppression ou réduction de séances ultérieures.
- **SC-005**: La barre de progression visuelle reflète fidèlement la proportion jusqu'à 20 heures et ne dépasse jamais 100 % de sa zone d'affichage même en cas de pratique excédant 20 heures.
- **SC-006**: 100 % des parcours utilisateurs (création, consultation, modification, suppression de compétences et de séances) sont utilisables sans souris (navigation clavier intégrale) et restent opérationnels lorsque le JavaScript navigateur est désactivé.
- **SC-007**: 100 % des pages et composants de la fonctionnalité utilisent exclusivement les variables typographiques, chromatiques et d'espacement définies dans la charte visuelle, sans aucune couleur ou espacement codé en dur.

## Assumptions

- **Unité et granularité de saisie de la durée** : Les durées de pratique sont saisies et stockées en minutes entières (ou via des sélecteurs intuitifs d'heures et minutes convertis en minutes entières), évitant toute inexactitude liée aux fractions décimales d'heures.
- **Date de séance pré-remplie** : Par commodité pour l'utilisateur, la date de la séance est pré-remplie par défaut avec la date courante tout en restant modifiable pour permettre la saisie rétrospective de séances antérieures.
- **Portée et visibilité des badges** : Le badge « Débutant » est personnel et interne à l'application ; aucun partage public sur les réseaux sociaux ni page de profil public n'est prévu dans cette version.
- **Suppression d'une compétence** : La suppression volontaire et confirmée d'une compétence supprime définitivement celle-ci ainsi que toutes ses séances rattachées et son éventuel badge acquis.
- **Réutilisation de l'infrastructure existante** : L'authentification par session HttpOnly, la validation des jetons CSRF et la persistance locale reposent sur les fondations déjà éprouvées dans les fonctionnalités précédentes du projet.
