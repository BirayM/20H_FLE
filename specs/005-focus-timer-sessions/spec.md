# Feature Specification: Minuteur Focus plein écran, écran Break et enregistrement des séances

**Feature Branch**: `005-focus-timer-sessions`

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "# Système de concentration : minuteur Focus plein écran, écran Break et enregistrement des séances ## 1. Problème / Besoin L'application permet d'enregistrer manuellement des séances après coup, mais ne propose aucun outil pour accompagner l'apprenant pendant son temps de pratique. L'écran de concentration constitue pourtant le cœur de l'expérience PAWSE : plonger l'utilisateur dans une session immersive occupant tout le viewport (100vw × 100dvh), chronométrer l'effort sans distraction, offrir une pause visuelle structurée avec la mascotte, et enregistrer automatiquement la séance accomplie vers l'objectif des 20 heures. ## 2. Utilisateurs concernés Tous les utilisateurs disposant d'un compte et souhaitant pratiquer une compétence avec un minuteur dédié. ## 3. Critères d'acceptation ### Minuteur Focus plein écran et exploitation du viewport - L'écran Focus occupe l'intégralité du viewport (`100vw` × `100dvh`). - Les barres de navigation globales (en-tête standard et pied de page du site) sont retirées au profit d'un environnement centré sur le travail. - L'espace est exploité intelligemment sans laisser de grandes zones vides : - Zone haute : mot-symbole discret « PAWSE », nom de la compétence active, indicateur d'état dynamique et bascule Deep Focus. - Zone centrale : chronomètre monumental en `JetBrains Mono Light` calibré avec `--taille-chrono-focus: clamp(96px, 15vw, 232px)`. - Zone basse : rappel du cumul, projection vers l'objectif des 20 heures et commandes d'action ergonomiques. - Commandes d'action accessibles : - Bouton `Pause` / `Reprendre` (aplat orange `--orange`). - Bouton `Prendre une pause` pour basculer vers l'écran Break. - Bouton `Terminer` (contour charbon `--charbon`). - Raccourci clavier : barre `Espace` pour Pause/Reprendre. ### Précision temporelle et machine à états - Le minuteur conserve la précision en secondes pendant toute la session. - La base de données évolue pour stocker `duration_seconds` afin d'éviter les pertes ou ajouts artificiels de temps, tout en conservant `duration_minutes` comme valeur dérivée arrondie pour compatibilité. - Quatre états mutuellement exclusifs : - `FOCUS_RUNNING` : chronométrage du travail effectif. - `PAUSED_MANUAL` : suspension courte (horloge figée, pas de cumul). - `BREAK_RUNNING` : pause structurée avec son propre chronomètre. Le temps de Break n'est jamais comptabilisé comme du temps de travail. - `SESSION_REVIEW` : récapitulatif avant confirmation d'enregistrement. ### Écran Break (Pause structurée) - Composition asymétrique conforme à la charte : - Colonne gauche (~60 %, fond crème `--creme`) : minuteur de pause (`--taille-chrono-pause: 112px`), message invitant au repos, progression vers 20 h et boutons `Reprendre` (orange) et `Terminer la journée`. - Colonne droite (~40 %, fond sauge `--sauge`) : illustration officielle du teckel endormi (`design/mascot/sommeil.svg`) sur un socle sable (`--sable`). - Mise en page responsive s'adaptant sur mobile (< 768 px) en pile verticale sans perte d'éléments ni défilement parasite. ### Mode Deep Focus - Masque l'ensemble des informations secondaires pour ne conserver que les chiffres monumentaux du chronomètre et un contrôle discret de sortie. - Ne quitte pas le mode au survol de la souris. - Sortie explicite accessible au clavier (touche `Échap` ou `D`) et par un contrôle cliquable visible/accessible au focus. ### Persistance et résilience (localStorage & multi-onglets) - L'état de la session persiste dans `localStorage` à partir d'horodatages réels (`startTime`, `accumulatedWorkMs`). - Une actualisation de la page (`F5`) ou une réouverture d'onglet restaure l'état exact sans dérive ni perte de temps. - Gestion robuste des données corrompues ou invalides dans `localStorage`. - Gestion des conflits multi-onglets via l'événement `storage` : synchronisation en temps réel sans session concurrente. ### Récapitulatif et enregistrement anti-doublon - L'arrêt du chronomètre présente un récapitulatif complet avant enregistrement : durée exacte (heures, minutes, secondes), cumul recalculé et projection sur les 20h. - L'utilisateur confirme explicitement l'enregistrement avec saisie facultative de notes d'apprentissage. - Protection contre les doubles soumissions par identifiant unique de session (`sessionId`) et jeton anti-CSRF. - Nettoyage immédiat du `localStorage` après enregistrement confirmé. - Une session déjà enregistrée ne peut jamais être soumise une seconde fois. - Redirection vers la fiche de la compétence avec mise à jour du cumul et attribution éventuelle du badge des 20 heures. ### Accessibilité et dégradation progressive - Navigation intégrale au clavier et focus visible. - Annonces d'accessibilité (`aria-live="polite"`) restreintes aux changements d'état (évite la pollution sonore à chaque seconde). - Titre de page dynamique (`HH:MM:SS - Compétence`). - Si JavaScript est désactivé, affichage d'un message explicite orientant vers la consignation manuelle existante. ### Tests - `npm test` couvre : - Les contrôles d'accès de la route `/competences/:id/focus`. - Le calcul du temps net à la seconde près sans dérive et l'exclusion stricte du temps de pause. - La persistance, la reprise après actualisation et la résilience aux données corrompues. - La protection contre les doubles soumissions (idempotence). - L'enregistrement en base, la mise à jour des cumuls en secondes et l'attribution du badge à 72 000 secondes. - La conformité graphique : respect des tokens de `tokens.css`, absence d'hexadécimaux sauvages, utilisation exclusive de `sommeil.svg` sur Break, et respect de `prefers-reduced-motion`. ## 4. Hors périmètre (non inclus) - Notifications sonores ou push du navigateur. - Synchronisation WebSockets en temps réel sur serveur distant. - Minuteur Pomodoro personnalisable à intervalles automatisés. - Partage public des séances. ## 5. Contraintes - Respecter la constitution du projet et la direction artistique (`design/DESIGN.md` et `design/tokens.css`). - Architecture : TypeScript strict, Express SSR, SQLite local et Vanilla JS pur (aucun framework, aucun CDN). - Script client unique et auto-hébergé, injecté exclusivement sur les vues de chronométrage."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Conduite d'une séance de travail concentré en mode Focus plein écran (Priority: P1)

En tant qu'apprenant souhaitant pratiquer une compétence, je veux lancer une séance de concentration immersive plein écran débarrassée de toute barre de navigation superflue, avec un chronomètre géant ultra-lisible et des commandes directes, afin de me consacrer entièrement à mon travail sans distraction.

**Why this priority**: L'écran Focus est le cœur de l'expérience d'apprentissage de l'application. Sans un chronométrage immersif, fiable et précis à la seconde, l'utilisateur ne dispose d'aucun soutien pendant son effort effectif.

**Independent Test**: Peut être testé de manière autonome en accédant à l'espace de concentration d'une compétence existante : l'affichage occupe tout l'écran sans barre de navigation générale, le chronomètre démarre ou reprend au format textuel lisible, la barre d'espace ou le bouton principal permet de basculer entre marche et pause manuelle, et le temps de travail effectif s'écoule avec une précision à la seconde.

**Acceptance Scenarios**:

1. **Given** un apprenant authentifié sur la page d'une de ses compétences, **When** il ouvre l'espace de concentration, **Then** l'écran s'ouvre dans une disposition immersive occupant l'intégralité de la fenêtre d'affichage, masquant l'en-tête global et le pied de page du site, affichant le mot-symbole discret « PAWSE », le titre de la compétence, un indicateur d'état actif, un chronomètre monumental et les commandes d'action.
2. **Given** une session en cours de chronométrage (`FOCUS_RUNNING`), **When** l'utilisateur appuie sur le bouton « Pause » ou sur la barre d'espace du clavier, **Then** le minuteur se fige immédiatement à la seconde près, l'état bascule en pause manuelle (`PAUSED_MANUAL`) et le libellé du bouton devient « Reprendre ».
3. **Given** une session en pause manuelle (`PAUSED_MANUAL`), **When** l'utilisateur appuie sur « Reprendre » ou sur la barre d'espace, **Then** le chronométrage du travail actif reprend exactement là où il s'était arrêté sans saut ni dérive temporelle.
4. **Given** un apprenant naviguant au clavier, **When** il parcourt les commandes de l'écran Focus, **Then** chaque commande présente un contour de focus contrasté et accessible, et l'appui sur la barre d'espace n'interfère pas négativement avec les autres éléments interactifs.

---

### User Story 2 - Prise de pause structurée (Break) et mode Deep Focus (Priority: P2)

En tant qu'apprenant en plein effort, je veux pouvoir basculer vers un écran de pause structuré avec un visuel apaisant et un chronomètre dédié pour me reposer sans culpabilité, ou basculer en mode « Deep Focus » pour éliminer tout élément secondaire de mon champ de vision pendant une phase d'effort intense.

**Why this priority**: L'apprentissage efficace exige une alternance saine entre concentration et décompression. L'écran de pause et le mode Deep Focus renforcent l'identité bienveillante et épurée de l'application tout en garantissant que le temps de pause n'est jamais confondu avec du temps de travail.

**Independent Test**: Peut être testé en déclenchant l'action « Prendre une pause » depuis l'écran Focus : l'écran bascule vers la composition Break asymétrique avec son propre chronomètre de repos et l'illustration apaisante de la mascotte, puis en reprenant le travail pour vérifier que le temps de pause écoulé est strictement exclu du temps de travail accumulé. Peut être testé également en activant la bascule Deep Focus pour vérifier la disparition des informations secondaires et le maintien du mode sans sortie accidentelle au survol de la souris.

**Acceptance Scenarios**:

1. **Given** une session active, **When** l'utilisateur clique sur « Prendre une pause », **Then** l'interface bascule dans l'état de pause structurée (`BREAK_RUNNING`), affichant sur fond clair le chronomètre propre de la pause, un message invitant au repos, le rappel de la progression, et sur fond vert sauge l'illustration de la mascotte endormie sur son socle sable.
2. **Given** une pause structurée en cours, **When** le temps s'écoule, **Then** le chronomètre de pause progresse en secondes, tandis que le temps de travail effectif de la séance reste strictement figé et ne cumule aucune seconde de repos.
3. **Given** une pause structurée en cours, **When** l'utilisateur clique sur « Reprendre », **Then** l'interface revient immédiatement à l'écran Focus de travail en poursuivant le décompte du temps d'effort.
4. **Given** un écran d'une largeur inférieure à 768 pixels (mobile), **When** l'utilisateur consulte l'écran Break, **Then** la mise en page s'adapte en une colonne verticale fluide, sans perte d'information, sans troncature de texte et sans défilement horizontal ou parasite.
5. **Given** un utilisateur sur l'écran Focus de travail, **When** il active le mode Deep Focus via le bouton dédié ou la touche clavier `D`, **Then** tous les éléments secondaires disparaissent pour ne laisser que le chronomètre monumental et un contrôle de sortie discret, et le déplacement ou survol du curseur de la souris ne quitte pas ce mode.
6. **Given** le mode Deep Focus actif, **When** l'utilisateur appuie sur la touche `Échap`, la touche `D` ou active le contrôle de sortie, **Then** l'affichage normal complet de l'écran Focus est restauré.

---

### User Story 3 - Récapitulatif, persistance résiliente et enregistrement anti-doublon vers l'objectif 20h (Priority: P3)

En tant qu'apprenant terminant une séance de travail, je veux réviser le bilan exact de mon temps d'effort, ajouter des notes personnelles d'apprentissage, et confirmer l'enregistrement définitif de manière sécurisée sans risque de double comptabilisation, afin de mettre à jour mon cumul de pratique et progresser vers mon badge des 20 heures.

**Why this priority**: La finalité de la concentration est la capitalisation du temps investi. L'enregistrement doit être infaillible, transparent, résistant aux rechargements de page et protégé contre les doublons techniques pour garantir la justesse de l'avancement vers les 20 heures.

**Independent Test**: Peut être testé en démarrant une séance, en rechargeant la page du navigateur ou en ouvrant un second onglet pour vérifier la continuité parfaite du chronométrage, puis en cliquant sur « Terminer » : l'écran de récapitulatif présente la durée exacte à la seconde près, le cumul recalculé et la projection sur 20 heures. Après validation avec une note d'apprentissage, la séance est enregistrée, le stockage temporaire est purgé, une seconde soumission est bloquée, et la fiche de la compétence affiche le nouveau total vérifié ainsi que le badge si le seuil de 20 heures est atteint.

**Acceptance Scenarios**:

1. **Given** un utilisateur avec une séance en cours de chronométrage ou en pause, **When** la page est actualisée (`F5`) ou l'onglet rouvert, **Then** la session est restaurée dans son état exact, avec le temps de travail accumulé fidèlement recalculé sans perte ni dérive temporelle.
2. **Given** une session active dans un onglet, **When** l'utilisateur ouvre la même session dans un autre onglet du navigateur, **Then** les onglets se synchronisent en temps réel sans créer de sessions concurrentes ni altérer le temps de travail.
3. **Given** des données locales temporaires corrompues ou altérées, **When** la page est chargée, **Then** l'application gère l'anomalie de manière sécurisée sans blocage de l'interface, en réinitialisant l'état local ou en guidant l'utilisateur vers une reprise propre.
4. **Given** une session de travail arrêtée, **When** l'utilisateur clique sur « Terminer », **Then** l'écran bascule dans l'état de récapitulatif (`SESSION_REVIEW`), affichant la durée exacte de travail (heures, minutes, secondes), le cumul mis à jour de la compétence, la projection vers l'objectif de 20 heures et un champ de saisie facultatif pour les notes d'apprentissage.
5. **Given** l'écran de récapitulatif affiché, **When** l'utilisateur confirme l'enregistrement de sa séance, **Then** la durée exacte en secondes est enregistrée de manière immuable, les données locales temporaires sont immédiatement purgées, et l'utilisateur est redirigé vers la fiche de la compétence présentant son nouveau cumul d'heures.
6. **Given** une demande d'enregistrement déjà traitée pour une session donnée, **When** l'utilisateur clique plusieurs fois rapidement ou soumet à nouveau la requête, **Then** le système garantit l'unicité de l'enregistrement et interdit formellement toute double création de séance ou double cumul de temps.
7. **Given** une compétence cumulant 19h50 de pratique, **When** l'utilisateur enregistre une séance de concentration de 15 minutes portant le total cumulé à au moins 20 heures (72 000 secondes), **Then** le badge d'accomplissement des 20 heures est automatiquement attribué et visible sur la compétence.

---

### User Story 4 - Accessibilité, restitution aux technologies d'assistance et dégradation sans script (Priority: P4)

En tant qu'utilisateur naviguant avec des technologies d'assistance ou sans prise en charge des scripts dynamiques, je veux que l'état de la séance me soit communiqué clairement sans pollution sonore, et disposer d'une alternative explicite en cas de scripts indisponibles.

**Why this priority**: L'inclusivité et la dégradation progressive sont des impératifs constitutionnels du projet PAWSE. L'utilisateur ne doit jamais être exclu ou désorienté, quel que soit son équipement ou ses préférences logicielles.

**Independent Test**: Peut être testé en parcourant l'interface avec un lecteur d'écran pour vérifier que seules les transitions d'état sont annoncées poliment (aucune lecture répétitive de chaque seconde écoulée), que le titre de la page reflète le chronomètre courant, et en désactivant les scripts dans le navigateur pour constater la présence d'un message d'orientation vers la saisie manuelle.

**Acceptance Scenarios**:

1. **Given** un lecteur d'écran actif pendant une session de concentration, **When** le chronomètre s'incrémente chaque seconde, **Then** aucune annonce vocale n'est émise à la seconde près.
2. **Given** un lecteur d'écran actif, **When** l'utilisateur bascule d'état (ex: passage en pause, reprise, bascule en pause structurée ou passage au récapitulatif), **Then** une annonce d'accessibilité polie (`aria-live="polite"`) restitue explicitement le nouvel état.
3. **Given** une session en cours, **When** le temps progresse, **Then** le titre de l'onglet du navigateur s'actualise dynamiquement sous la forme `HH:MM:SS - [Nom de la compétence]` pour permettre le suivi depuis un autre onglet.
4. **Given** un navigateur où l'exécution des scripts est désactivée, **When** l'utilisateur accède à l'espace de concentration, **Then** une information claire et bienveillante lui est présentée, expliquant la nécessité des scripts pour le chronométrage temps réel et lui offrant un lien direct vers le formulaire de consignation manuelle existant.

---

### Edge Cases

- **Coupure réseau ou fermeture inopinée de session** : Si l'utilisateur perd sa connexion réseau pendant son travail ou ferme son navigateur par inadvertance, l'état de sa session et ses horodatages de référence restent préservés localement ; la réouverture de la page restaure la session sans aucune perte de secondes de travail.
- **Séance prolongée à cheval sur plusieurs heures** : Le chronomètre conserve une précision absolue sans dérive cumulative même lors de sessions de plusieurs heures d'affilée.
- **Temps de travail nul ou insignifiant** : Si l'utilisateur déclenche « Terminer » immédiatement après avoir lancé le minuteur sans avoir accumulé de temps de travail effectif (0 seconde), le système signale qu'une séance doit comporter un temps effectif pour être consignée ou permet d'annuler sans polluer la base de données.
- **Navigation concurrente entre onglets** : Si deux onglets sont ouverts sur la même compétence, les événements de mise à jour d'état maintiennent une cohérence parfaite et empêchent l'exécution de chronomètres divergents.
- **Altération du stockage local** : En présence d'un stockage local manipulé, corrompu ou contenant des clés invalides, l'application initialise une nouvelle session propre sans planter ni bloquer la navigation.
- **Double soumission réseau (rejeu de formulaire)** : Si le formulaire de récapitulatif est envoyé plusieurs fois (double-clic ou répétition de requête POST), le serveur identifie la session déjà finalisée et renvoie une réponse idempotente sans créer de deuxième séance ni gonfler artificiellement les cumuls.
- **Accès par un utilisateur non propriétaire** : Toute tentative d'accès à l'espace de concentration d'une compétence appartenant à un tiers est immédiatement rejetée avec refus d'accès.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système DOIT fournir un écran de concentration immersif dédié, occupant l'intégralité de la fenêtre d'affichage (`100vw` × `100dvh`), sans afficher l'en-tête ni le pied de page globaux du site.
- **FR-002**: L'écran de concentration DOIT structurer l'espace visuel en trois zones distinctes sans zone vide injustifiée :
  - **Zone haute** : mot-symbole discret « PAWSE », titre de la compétence active, indicateur d'état dynamique de la session et commande de bascule Deep Focus.
  - **Zone centrale** : affichage monumental du chronomètre principal garantissant une lisibilité maximale à distance.
  - **Zone basse** : rappel du temps cumulé de la compétence, projection vers le palier des 20 heures et commandes d'action ergonomiques.
- **FR-003**: Le système DOIT fournir des commandes d'action immédiatement accessibles dans l'écran de travail :
  - Un bouton d'action principale permettant d'alterner entre `Pause` et `Reprendre`.
  - Un bouton permettant de basculer vers la pause structurée `Prendre une pause`.
  - Un bouton permettant de clôturer la séance `Terminer`.
- **FR-004**: Le système DOIT prendre en charge le raccourci clavier de la barre `Espace` pour alterner entre la mise en pause et la reprise du chronomètre de travail.
- **FR-005**: Le système DOIT régir la session de concentration selon une machine à états finis comportant quatre états mutuellement exclusifs :
  - `FOCUS_RUNNING` : chronométrage actif du travail d'apprentissage.
  - `PAUSED_MANUAL` : suspension temporaire de courte durée, le chronomètre reste figé sans cumul de temps.
  - `BREAK_RUNNING` : pause structurée de décompression dotée de son propre chronomètre indépendant.
  - `SESSION_REVIEW` : récapitulatif de fin de séance préalablement à l'enregistrement définitif.
- **FR-006**: Le système DOIT mesurer le temps effectif de travail avec une précision rigoureuse à la seconde (`duration_seconds`), tout en maintenant la valeur dérivée en minutes (`duration_minutes`) pour la compatibilité avec les consultations existantes.
- **FR-007**: Le temps passé dans l'état de pause structurée (`BREAK_RUNNING`) et en pause manuelle (`PAUSED_MANUAL`) NE DOIT JAMAIS être comptabilisé ni cumulé comme du temps de travail effectif.
- **FR-008**: Le système DOIT fournir un écran de pause structurée (`Break`) présentant une composition asymétrique :
  - Une zone principale (~60 % de l'espace sur fond crème) intégrant le chronomètre spécifique de la pause, un message bienveillant incitant au repos, la progression vers les 20 heures, et les boutons `Reprendre` et `Terminer la journée`.
  - Une zone d'accompagnement visuel (~40 % de l'espace sur fond vert sauge) intégrant l'illustration de la mascotte endormie sur un socle couleur sable.
- **FR-009**: L'écran de pause structurée DOIT adapter automatiquement sa disposition sur les écrans de faible largeur (< 768 px) sous forme d'une pile verticale continue, sans perte de contenu ni apparition de défilement horizontal.
- **FR-010**: Le système DOIT proposer un mode `Deep Focus` masquant l'ensemble des informations secondaires (titre, rappels de cumul, commandes annexes) pour ne conserver que les chiffres monumentaux du chronomètre et un contrôle discret de sortie.
- **FR-011**: Le mode Deep Focus NE DOIT PAS être quitté par un simple survol ou mouvement de souris ; il DOIT être désactivable explicitement via la touche clavier `Échap`, la touche `D`, ou par un clic sur le contrôle de sortie accessible.
- **FR-012**: L'état de la séance de concentration DOIT persister sur l'équipement de l'utilisateur à partir d'horodatages temporels réels et de durées accumulées, permettant à une actualisation de la page ou à la réouverture de l'onglet de restaurer l'état exact sans dérive temporelle.
- **FR-013**: Le système DOIT synchroniser en temps réel l'état de la session entre plusieurs onglets ouverts sur la même compétence, en évitant toute création de sessions concurrentes divergentes.
- **FR-014**: Le système DOIT détecter et récupérer gracieusement toute corruption ou invalidité des données temporaires de session sans planter l'interface.
- **FR-015**: L'arrêt de la séance DOIT basculer l'utilisateur sur un écran de récapitulatif complet affichant la durée exacte de travail (en heures, minutes et secondes), le nouveau cumul total recalculé de la compétence, et la projection d'heures restantes vers le palier des 20 heures.
- **FR-016**: L'écran de récapitulatif DOIT proposer un champ de saisie facultatif permettant à l'apprenant de renseigner des notes d'apprentissage relatives à sa séance.
- **FR-017**: Le système DOIT garantir l'idempotence stricte de l'enregistrement de la séance au moyen d'un identifiant unique de session, interdisant toute double soumission ou duplication de temps cumulé en cas de clics multiples ou de renvoi de formulaire.
- **FR-018**: Dès confirmation de l'enregistrement de la séance, les données temporaires locales de la session DOIVENT être intégralement purgées.
- **FR-019**: L'enregistrement validé d'une séance DOIT actualiser immédiatement le cumul de pratique de la compétence et attribuer automatiquement le badge des 20 heures dès que le cumul atteint ou dépasse 72 000 secondes (20 heures).
- **FR-020**: L'accès à l'espace de concentration d'une compétence DOIT être strictement réservé à l'utilisateur propriétaire authentifié de cette compétence.
- **FR-021**: L'interface de concentration DOIT être intégralement pilotable au clavier, avec un indicateur de focus visuel explicite sur chaque contrôle interactif.
- **FR-022**: Les annonces destinées aux technologies d'assistance (`aria-live="polite"`) DOIVENT être strictement limitées aux transitions d'état de la machine à états, excluant formellement toute annonce vocale répétitive à chaque seconde écoulée.
- **FR-023**: Le titre de la page du navigateur DOIT refléter dynamiquement le temps écoulé et le nom de la compétence pendant le déroulement de la session.
- **FR-024**: En cas d'inaccessibilité ou de désactivation des scripts côté client, l'interface DOIT afficher un message clair et bienveillant informant l'utilisateur et lui offrant un lien direct vers le formulaire de saisie manuelle de séance.

### Key Entities *(include if feature involves data)*

- **Session de concentration (Focus Session)** : Représente une période continue d'effort chronométré associée à une compétence.
  - *Attributs fonctionnels clés* : Identifiant unique de session (idempotence), compétence rattachée, date et heure de début, durée nette de travail effectif mesurée en secondes (`duration_seconds`), durée dérivée en minutes (`duration_minutes`), durée de pause écoulée (non cumulée), notes réflexives facultatives, statut d'enregistrement (en cours, en révision, enregistrée).
- **Compétence (Skill)** : L'apprentissage ciblé par l'utilisateur.
  - *Attributs fonctionnels clés* : Identifiant unique, utilisateur propriétaire, intitulé, cumul total du temps investi (en secondes et en minutes), état d'avancement par rapport aux 20 heures (72 000 secondes).
- **Badge d'accomplissement (Mastery Badge)** : Marqueur honorifique d'atteinte du palier des 20 heures.
  - *Attributs fonctionnels clés* : Compétence associée, date et heure d'obtention, statut débloqué dès que le cumul de travail effectif atteint ou dépasse 72 000 secondes.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100 % du temps de travail consigné correspond à la durée d'effort réel à la seconde près, avec une dérive temporelle strictement égale à 0 seconde, y compris après plusieurs heures de pratique ou rechargements de page.
- **SC-002**: 0 seconde de temps de pause (pause manuelle ou pause structurée Break) n'est comptabilisée dans le cumul de travail de l'apprenant.
- **SC-003**: 0 duplication de séance ni sur-comptabilisation de temps n'intervient lors d'une soumission multiple, d'un double-clic ou d'un rejeu de formulaire de fin de séance (taux d'idempotence de 100 %).
- **SC-004**: 100 % de l'état d'une session en cours est fidèlement restauré après une actualisation intempestive de la page (`F5`) ou une réouverture d'onglet.
- **SC-005**: 100 % des commandes interactives de l'écran Focus et de l'écran Break sont manipulables au clavier seul, avec un indicateur visuel de focus conforme aux règles d'accessibilité.
- **SC-006**: Les annonces vocales pour technologies d'assistance sont restreintes aux seuls événements de changement d'état (0 annonce superflue déclenchée par l'incrémentation des secondes).
- **SC-007**: L'attribution du badge des 20 heures intervient instantanément dès qu'une séance enregistrée porte le cumul vérifié à 72 000 secondes ou plus.
- **SC-008**: En l'absence d'exécution de scripts clients, 100 % des utilisateurs visualisent un guidage explicite leur permettant de consigner leur temps de pratique via le formulaire manuel traditionnel.

## Assumptions

- Les utilisateurs disposent d'un compte actif et ont créé au préalable au moins une compétence pour laquelle lancer une séance.
- L'horloge système du navigateur de l'utilisateur est convenablement synchronisée pour fournir des estampilles temporelles cohérentes.
- Les notifications sonores et notifications push du système d'exploitation sont hors périmètre de cette version.
- La synchronisation multi-appareils en temps réel via serveur distant (ex: WebSockets) est hors périmètre ; la persistance et la synchronisation multi-onglets s'opèrent au sein de l'environnement client local.
- L'intégration graphique réutilise l'illustration de la mascotte officielle existante (`sommeil.svg`) sans création de nouvel asset visuel externe.
- La saisie manuelle de séances préexistante demeure pleinement active et fonctionnelle pour les utilisateurs souhaitant renseigner leur travail a posteriori.
