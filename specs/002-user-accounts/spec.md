# Feature Specification: Comptes utilisateurs (inscription, connexion, déconnexion)

**Feature Branch**: `002-user-accounts`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Comptes utilisateurs : inscription, connexion et déconnexion ## 1. Problème / Besoin Le site doit suivre la pratique de chaque utilisateur séparément. Il faut donc des comptes : créer un compte, se connecter, se déconnecter, et réserver certaines pages aux personnes connectées. ## 2. Utilisateurs concernés Toute personne qui veut suivre ses heures de pratique sur le site. ## 3. Critères d'acceptation - **Inscription** : une page `/inscription` propose un formulaire avec une adresse e-mail et un mot de passe. - **Règles d'inscription** : l'adresse doit être valide et unique (sans tenir compte des majuscules) ; le mot de passe fait au moins 10 caractères. Chaque erreur est expliquée en français, à côté du champ concerné. - **Après inscription** : le compte est créé, la personne est connectée et arrive sur la page d'accueil, qui affiche « Connecté en tant que <adresse e-mail> ». - **Connexion** : une page `/connexion` permet de se connecter avec l'e-mail et le mot de passe. En cas d'échec, le message est le même quelle que soit la cause (« Identifiants incorrects »), sans indiquer si l'adresse existe. - **Déconnexion** : un bouton envoie un formulaire qui met fin à la session côté serveur ; revenir en arrière dans le navigateur ne redonne pas l'accès. - **Page réservée** : `/compte` affiche l'adresse e-mail de la personne connectée ; sans session, elle redirige vers `/connexion`. - **Persistance** : les comptes sont conservés quand le serveur redémarre. L'emplacement du fichier de base de données est réglé par la variable d'environnement `DATABASE_PATH`. - **Mots de passe** : jamais enregistrés ni écrits dans les journaux en clair. - **Session** : le cookie de session est inaccessible au JavaScript (HttpOnly), limité au même site (SameSite) et marqué Secure en production. - **Protection CSRF** : tout formulaire qui modifie des données refuse une requête sans jeton valide. - **Secret de session** : la variable `SESSION_SECRET` est obligatoire hors développement ; le serveur refuse de démarrer en production sans elle. Aucune valeur par défaut utilisable en production. - **Tests** : `npm test` couvre l'inscription (cas valide, e-mail invalide, mot de passe trop court, adresse déjà utilisée), la connexion (réussie et refusée), la déconnexion, l'accès à la page réservée avec et sans session, la persistance après redémarrage, l'absence de mot de passe en clair dans la base, et le refus d'un formulaire sans jeton CSRF. Les tests n'utilisent ni réseau ni la vraie base locale. - **Accessibilité** : chaque champ a un libellé associé, les erreurs sont liées à leur champ et annoncées aux lecteurs d'écran, et tout se fait au clavier, sans JavaScript. - **Documentation** : le `README.md` explique les variables d'environnement et la création de la base ; `.env.example` les liste sans valeur sensible. ## 4. Hors périmètre (non inclus) - Réinitialisation du mot de passe, confirmation par e-mail, connexion par un réseau social, double authentification. - Rôles, suppression ou modification du compte. - Limitation avancée des tentatives de connexion. - Tout travail de design : les pages restent fonctionnelles et sobres. ## 5. Contraintes - Respecter la constitution du projet. - Dépendances minimales : utiliser ce que la plateforme fournit déjà avant d'ajouter une dépendance, et justifier chaque ajout dans le plan. - Aucune donnée sensible dans le dépôt ; le fichier de base de données est ignoré par Git."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Inscription d'un nouvel utilisateur (Priority: P1)

En tant que nouvel apprenant souhaitant suivre mes heures de pratique, je veux créer un compte personnel à l'aide de mon adresse e-mail et d'un mot de passe sécurisé afin d'obtenir un espace dédié et être automatiquement connecté dès mon inscription.

**Why this priority**: L'inscription est le point d'entrée nécessaire pour identifier les utilisateurs et individualiser le suivi de pratique. Sans création de compte, aucune donnée personnelle de pratique ne peut être rattachée à un utilisateur.

**Independent Test**: Peut être testé de manière autonome en accédant à `/inscription`, en soumettant un formulaire d'inscription valide, et en vérifiant que le compte est créé, que l'utilisateur est redirigé vers l'accueil et qu'il est reconnu comme connecté avec la mention « Connecté en tant que <adresse e-mail> ».

**Acceptance Scenarios**:

1. **Given** un utilisateur non connecté sur `/inscription`, **When** il saisit une adresse e-mail valide non enregistrée et un mot de passe d'au moins 10 caractères puis soumet le formulaire, **Then** le compte est créé, l'utilisateur est authentifié et redirigé vers `/` qui affiche « Connecté en tant que <adresse e-mail> ».
2. **Given** un utilisateur sur `/inscription`, **When** il soumet une adresse e-mail syntaxiquement invalide, **Then** le compte n'est pas créé, le formulaire est réaffiché avec un message d'erreur en français associé au champ e-mail, et le mot de passe n'est pas conservé en clair dans le formulaire.
3. **Given** un utilisateur sur `/inscription`, **When** il soumet un mot de passe de moins de 10 caractères, **Then** le formulaire affiche un message d'erreur explicite en français à côté du champ mot de passe indiquant l'exigence minimale de 10 caractères.
4. **Given** un compte déjà existant pour `apprenant@example.com`, **When** un visiteur tente de s'inscrire avec `Apprenant@Example.com` (différence de casse uniquement), **Then** l'inscription est refusée et un message d'erreur en français signale que l'adresse e-mail est déjà utilisée.
5. **Given** un utilisateur naviguant au clavier sans JavaScript activé, **When** il parcourt et soumet le formulaire d'inscription, **Then** la navigation, la soumission et la lecture des erreurs associées aux champs s'effectuent sans dysfonctionnement ni blocage.

---

### User Story 2 - Connexion d'un utilisateur existant (Priority: P2)

En tant qu'utilisateur ayant déjà un compte, je veux me connecter avec mon adresse e-mail et mon mot de passe afin de retrouver ma session de travail et accéder à mes données.

**Why this priority**: Permet aux apprenants existants de réaccéder à leur compte lors de visites ultérieures ou sur un autre appareil.

**Independent Test**: Peut être testé indépendamment en soumettant des identifiants valides sur `/connexion` et en vérifiant l'établissement de la session et la redirection vers l'accueil avec confirmation d'identité.

**Acceptance Scenarios**:

1. **Given** un compte existant avec l'adresse `apprenant@example.com`, **When** l'utilisateur soumet son adresse (quelle que soit la casse) et son mot de passe valide sur `/connexion`, **Then** il est authentifié, redirigé vers la page d'accueil `/` qui affiche « Connecté en tant que apprenant@example.com ».
2. **Given** un visiteur sur la page `/connexion`, **When** il soumet une adresse inexistante ou un mot de passe erroné, **Then** la connexion échoue, le formulaire affiche l'unique message « Identifiants incorrects » sans préciser si l'adresse existe ou non dans le système, et aucun mot de passe n'est divulgué.
3. **Given** un utilisateur naviguant au clavier ou avec un lecteur d'écran, **When** une erreur de connexion survient, **Then** le message d'erreur est immédiatement perceptible et annoncé par les aides techniques.

---

### User Story 3 - Déconnexion et révocation de session (Priority: P3)

En tant qu'utilisateur connecté, je veux me déconnecter via une action explicite afin de clore ma session sur le serveur et empêcher tout accès ultérieur à mes données depuis cet appareil.

**Why this priority**: Garantit la confidentialité des données personnelles sur les ordinateurs partagés ou publics et permet la maîtrise du cycle de vie des sessions.

**Independent Test**: Peut être testé indépendamment en envoyant la requête de déconnexion depuis un état connecté, puis en vérifiant que le cookie de session est révoqué et que le bouton retour du navigateur ne permet plus d'effectuer d'actions authentifiées.

**Acceptance Scenarios**:

1. **Given** un utilisateur connecté, **When** il active le formulaire de déconnexion, **Then** sa session est détruite côté serveur, le cookie de session est invalidé et l'utilisateur est redirigé vers l'accueil en état non connecté.
2. **Given** un utilisateur venant de se déconnecter, **When** il utilise la fonction « Précédent » de son navigateur pour revenir sur une page protégée précédemment visitée, **Then** le contenu réservé ne s'affiche pas et le navigateur redirige vers `/connexion` ou affiche un état déconnecté (les en-têtes de cache empêchent la réutilisation de la page mise en cache).

---

### User Story 4 - Accès à la page réservée `/compte` (Priority: P4)

En tant qu'utilisateur, je veux pouvoir consulter mes informations de compte sur `/compte` lorsque je suis connecté, et être redirigé vers la page de connexion si je ne suis pas authentifié.

**Why this priority**: Établit le modèle de protection d'accès aux pages réservées aux membres, prérequis pour les futures fonctionnalités de suivi de compétences et d'heures.

**Independent Test**: Peut être testé indépendamment en requêtant `/compte` avec et sans cookie de session actif, et en constatant soit l'affichage de l'adresse e-mail, soit la redirection vers `/connexion`.

**Acceptance Scenarios**:

1. **Given** un utilisateur connecté avec l'adresse `apprenant@example.com`, **When** il consulte `/compte`, **Then** la page s'affiche avec le code HTTP 200 et présente l'adresse `apprenant@example.com`.
2. **Given** un visiteur non authentifié, **When** il tente d'accéder à `/compte`, **Then** il est immédiatement redirigé vers `/connexion`.
3. **Given** un utilisateur naviguant sur `/compte`, **When** la page est rendue, **Then** elle est accessible au clavier, dispose d'un titre et d'une structure sémantique claire, et fonctionne intégralement sans JavaScript client.

---

### User Story 5 - Protection et intégrité des sessions et des formulaires (Priority: P5)

En tant qu'administrateur et garant de la sécurité du site, je veux que l'authentification et les soumissions de formulaires soient protégées contre les attaques courantes (CSRF, vol de cookies, écoute réseau) et que les secrets soient strictement contrôlés.

**Why this priority**: La sécurité défensive est un principe constitutionnel non négociable qui protège les utilisateurs contre l'usurpation d'identité et les attaques web.

**Independent Test**: Peut être testé indépendamment en soumettant un formulaire sans jeton CSRF valide (rejet attendu), en inspectant les attributs du cookie de session, et en vérifiant que les mots de passe ne figurent jamais en clair dans la base ou les journaux.

**Acceptance Scenarios**:

1. **Given** un formulaire de modification d'état (inscription, connexion, déconnexion), **When** une requête est soumise sans jeton anti-CSRF ou avec un jeton invalide/expiré, **Then** la requête est rejetée avec un code d'erreur HTTP 403 et aucune modification n'est effectuée sur les données ou la session.
2. **Given** une session utilisateur active, **When** le cookie de session est émis, **Then** il comporte l'attribut `HttpOnly` (inaccessible au JavaScript), `SameSite` configuré de manière restrictive, et le drapeau `Secure` activé en environnement de production.
3. **Given** un compte créé avec un mot de passe, **When** la base de données est examinée ou les journaux applicatifs sont analysés, **Then** le mot de passe n'apparaît nulle part en clair et est stocké sous forme d'empreinte cryptographique non réversible.
4. **Given** le serveur démarré en environnement de production, **When** la variable `SESSION_SECRET` est absente ou vide, **Then** le serveur refuse de démarrer et produit un message d'erreur bloquant dans les journaux système.

---

### Edge Cases

- **Normalisation de l'adresse e-mail** : Deux inscriptions avec des variations de casse ou des espaces superflus en début/fin (ex: ` Apprenant@example.com ` vs `apprenant@example.com`) doivent être identifiées comme la même adresse ; l'adresse doit être stockée et comparée sous forme normalisée (en minuscules et nettoyée d'espaces superflus).
- **Mots de passe longs ou contenant des caractères spéciaux** : Le système doit accepter des mots de passe très longs et tous caractères Unicode (espaces, ponctuation, emojis, accents) sans altération ni troncature silencieuse.
- **Soumissions concurrentes d'inscription** : Si deux requêtes d'inscription avec la même adresse e-mail arrivent simultanément, le mécanisme de contrainte d'unicité de la base de données doit garantir qu'un seul compte est créé et que l'autre reçoit un message d'erreur poli sans plantage du serveur.
- **Persistance après redémarrage du serveur** : Après redémarrage du processus applicatif, les comptes précédemment inscrits restent présents et opérationnels grâce au fichier configuré par `DATABASE_PATH`.
- **Sessions invalides ou orphelines** : Si un utilisateur présente un cookie de session faisant référence à une session expirée ou inexistante, la session est ignorée, le cookie est nettoyé et l'utilisateur est traité comme visiteur non connecté.
- **Absence de JavaScript côté client** : L'intégralité du cycle de vie (saisie, validation, messages d'erreurs, soumission, déconnexion) s'exécute à 100% via le protocole HTTP et le rendu serveur HTML standard, sans dépendance à un moteur de script client.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système DOIT fournir une page d'inscription accessible sur `/inscription` proposant un formulaire contenant les champs adresse e-mail, mot de passe, et un jeton anti-CSRF valide.
- **FR-002**: Le système DOIT valider que l'adresse e-mail fournie lors de l'inscription possède une syntaxe d'adresse électronique valide et qu'elle n'est pas déjà associée à un compte existant (comparaison insensible à la casse).
- **FR-003**: Le système DOIT exiger un mot de passe d'au moins 10 caractères lors de l'inscription et refuser tout mot de passe de longueur inférieure.
- **FR-004**: Le système DOIT afficher chaque message d'erreur d'inscription en langue française, directement positionné et relié sémantiquement au champ concerné (`aria-describedby`), tout en conservant l'adresse e-mail saisie sans réafficher le mot de passe en clair.
- **FR-005**: Le système DOIT créer le compte en base de données, initialiser une session utilisateur authentifiée et rediriger automatiquement l'utilisateur vers la page d'accueil `/` après une inscription réussie.
- **FR-006**: La page d'accueil `/` DOIT afficher un message personnalisé « Connecté en tant que <adresse e-mail> » lorsque le visiteur dispose d'une session authentifiée, ainsi qu'un formulaire permettant la déconnexion.
- **FR-007**: Le système DOIT fournir une page de connexion accessible sur `/connexion` proposant un formulaire d'authentification avec les champs adresse e-mail, mot de passe et jeton anti-CSRF.
- **FR-008**: Le système DOIT authentifier l'utilisateur lorsque l'e-mail (insensible à la casse) et le mot de passe correspondent à un compte existant, et le rediriger vers la page d'accueil ou la ressource sollicitée.
- **FR-009**: Le système DOIT afficher un message d'erreur uniforme et neutre « Identifiants incorrects » en cas d'échec de connexion, sans révéler si l'adresse e-mail existe ou si seul le mot de passe est erroné.
- **FR-010**: Le système DOIT fournir un mécanisme de déconnexion via formulaire POST qui détruit la session côté serveur, invalide le cookie client et redirige l'utilisateur vers l'accueil.
- **FR-011**: Les pages authentifiées DOIVENT configurer des en-têtes de contrôle de cache empêchant la conservation de données réservées dans le cache du navigateur, afin que le bouton « Précédent » après déconnexion ne redonne pas l'accès au contenu protégé.
- **FR-012**: Le système DOIT restreindre l'accès à la route `/compte` : si l'utilisateur est authentifié, la page affiche l'adresse e-mail du compte ; si l'utilisateur n'est pas authentifié, il est redirigé vers `/connexion`.
- **FR-013**: Le système DOIT stocker de manière persistante les données des comptes dans la base de données SQLite désignée par la variable d'environnement `DATABASE_PATH`, assurant la conservation des comptes après redémarrage du serveur.
- **FR-014**: Le système NE DOIT JAMAIS enregistrer ni journaliser les mots de passe en clair ; ils doivent être hachés au moyen d'un algorithme cryptographique robuste et éprouvé avant toute écriture en base de données.
- **FR-015**: Le système DOIT configurer le cookie de session avec les attributs de sécurité indispensables : `HttpOnly` (inaccessible depuis JavaScript), `SameSite` (protection contre les fuites intersites), et `Secure` activé en production.
- **FR-016**: Le système DOIT exiger et vérifier la présence d'un jeton anti-CSRF valide pour toute requête modifiant un état (POST) ; toute requête sans jeton ou avec un jeton invalide DOIT être rejetée avec un statut HTTP 403.
- **FR-017**: Le système DOIT exiger la variable d'environnement `SESSION_SECRET` hors environnement de développement et refuser de démarrer en production si elle est absente ou vide, sans aucune valeur de secours vulnérable autorisée en production.
- **FR-018**: Le système DOIT respecter les règles d'accessibilité numérique sur l'ensemble des formulaires et pages créées : chaque champ possède un libellé `<label>` explicitement associé, les erreurs sont annoncées aux technologies d'assistance (`role="alert"` / `aria-live`), et toute l'interaction est possible au clavier sans JavaScript.
- **FR-019**: Le projet DOIT documenter dans `README.md` la configuration des variables d'environnement (`DATABASE_PATH`, `SESSION_SECRET`, `PORT`) et la procédure d'initialisation de la base, et maintenir le fichier `.env.example` à jour sans données sensibles.
- **FR-020**: La commande `npm test` DOIT inclure les tests automatisés vérifiant : inscription valide et cas d'erreurs (e-mail invalide, mot de passe court, doublon), connexion réussie et refusée, déconnexion, protection de `/compte`, persistance après redémarrage, absence de mot de passe en clair en base, et rejet sans jeton CSRF, le tout sans dépendre du réseau ni modifier la base locale de développement.

### Key Entities *(include if feature involves data)*

- **Compte Utilisateur (User Account)** : Représente l'identité d'un apprenant sur la plateforme. Attributs clés : identifiant unique interne, adresse e-mail normalisée (unique), empreinte cryptographique du mot de passe (hachage salé non réversible), date et heure de création (horodatage UTC).
- **Session Utilisateur (User Session)** : Représente la période d'activité authentifiée d'un apprenant. Attributs clés : identifiant de session cryptographiquement aléatoire, référence vers le compte utilisateur associé, date d'expiration / horodatage de dernière activité.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un utilisateur peut accomplir l'ensemble du processus d'inscription et arriver connecté sur la page d'accueil en moins de 60 secondes en condition nominale.
- **SC-002**: Un utilisateur existant peut s'authentifier via `/connexion` en moins de 30 secondes en condition nominale.
- **SC-003**: 100% des mots de passe enregistrés en base de données et transitant dans les journaux applicatifs sont protégés par un hachage cryptographique robuste, avec 0 mot de passe stocké ou journalisé en clair.
- **SC-004**: 100% des requêtes de soumission de formulaires dépourvues d'un jeton anti-CSRF valide sont rejetées avec une erreur 403, garantissant une protection totale contre les requêtes intersites forgées.
- **SC-005**: 100% des parcours utilisateurs (inscription, connexion, déconnexion, consultation de `/compte`) sont pleinement réalisables au clavier et avec un lecteur d'écran, avec 0 dépendance à l'exécution de code JavaScript côté client.
- **SC-006**: 100% des tentatives d'accès non authentifié à la page réservée `/compte` sont redirigées vers la page de connexion sans divulgation d'information.
- **SC-007**: 100% des tests automatisés définis pour l'authentification et les comptes s'exécutent avec succès via `npm test` en environnement isolé, sans communication réseau externe ni persistance dans la base de développement.

## Assumptions

- Les utilisateurs disposent d'un client web standard capable d'échanger des requêtes HTTP et de stocker des cookies de session.
- La variable d'environnement `DATABASE_PATH` pointe vers un chemin de fichier accessible en écriture par le processus Node.js pour la base SQLite.
- En développement local, une valeur par défaut ou un avertissement explicite peut être toléré pour `SESSION_SECRET` afin de faciliter le démarrage, mais le démarrage en environnement de production exige impérativement un secret fort.
- Les fonctionnalités avancées telles que la réinitialisation de mot de passe par courriel, la confirmation d'adresse e-mail par lien magique, l'authentification à deux facteurs et la gestion de rôles sont exclues du périmètre de cette version conformément aux critères d'acceptation.
- Le design visuel reste sobre et fonctionnel, conformément aux contraintes de frugalité du projet, en se concentrant sur la conformité sémantique HTML5 et l'accessibilité.
