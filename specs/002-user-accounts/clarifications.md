# Clarifications de spécification : Comptes utilisateurs (inscription, connexion, déconnexion)

Ce document recense les ambiguïtés et points de décision identifiés dans la spécification fonctionnelle (`spec.md`) de la feature `002-user-accounts`. Chaque question est accompagnée d'une réponse par défaut proposée et de son impact technique, fonctionnel et de test pour guider l'implémentation sans modifier le fichier de spécification d'origine.

---

### Question 1 : Persistance et cycle de vie des sessions utilisateur (FR-010, FR-013, FR-015, Key Entities)

- **Question** : Quelle est la durée de validité (TTL) d'une session et où les sessions sont-elles stockées pour garantir la persistance après un redémarrage du serveur et leur révocation immédiate ?
- **Pourquoi c'est important** : L'exigence FR-010 impose une destruction de session côté serveur, FR-013 exige la persistance des données via SQLite (`DATABASE_PATH`), et FR-015 stipule un cookie sécurisé, mais la spécification ne précise ni la durée d'expiration (cookie de session de navigateur éphémère vs durée fixe glissante), ni le support de stockage des sessions (table SQLite persistante vs mémoire vive volatile).
- **Réponse par défaut proposée** : Les sessions actives sont persistées dans une table dédiée `sessions` au sein de la base de données SQLite configurée par `DATABASE_PATH` (identifiant de session cryptographiquement aléatoire de 32 octets, identifiant du compte utilisateur rattaché, horodatage d'expiration UTC et données de session). La durée de validité est fixée à 14 jours glissants (`maxAge: 14 * 24 * 60 * 60 * 1000 ms`). Lors d'une déconnexion (POST `/deconnexion`), l'enregistrement est supprimé de la table `sessions` et le cookie client est immédiatement invalidé (`Max-Age=0`).
- **Impact** : Maintient les sessions actives même après redémarrage du processus serveur conformément à FR-013, permet une révocation immédiate et unifiée côté serveur, évite le recours à un magasin en mémoire non persistant, et cadre le schéma de la base de données SQLite.

---

### Question 2 : Génération et cycle de vie des jetons anti-CSRF pour les formulaires sans JavaScript (FR-001, FR-007, FR-010, FR-016)

- **Question** : Quel mécanisme et quelle convention de nommage doivent être employés pour générer et valider les jetons anti-CSRF sur les formulaires d'inscription, de connexion et de déconnexion, y compris pour les visiteurs anonymes ?
- **Pourquoi c'est important** : L'exigence FR-016 impose le rejet HTTP 403 pour toute soumission modifiant un état sans jeton valide, mais ne spécifie ni le nom du champ HTML dans les formulaires, ni la façon dont le jeton est assigné et vérifié pour des visiteurs non encore connectés arrivant sur `/inscription` ou `/connexion` sans exécuter de JavaScript côté client.
- **Réponse par défaut proposée** : Tout formulaire modifiant un état (`/inscription`, `/connexion`, `/deconnexion`) contient un champ caché standard `<input type="hidden" name="_csrf" value="...">`. Pour les visiteurs anonymes qui accèdent à `/inscription` ou `/connexion`, une session visiteur minimale est initialisée afin d'y adosser un secret CSRF aléatoire (généré via `crypto.randomBytes`). Lors de la soumission POST, le middleware extrait `req.body._csrf` et le compare en temps constant avec le secret enregistré en session. En cas d'absence, d'incohérence ou de session expirée, le serveur renvoie immédiatement un code HTTP 403 Forbidden avec un message explicite en français.
- **Impact** : Fournit une protection CSRF robuste et compatible à 100% avec l'amélioration progressive et l'absence totale de JavaScript côté navigateur (Constitution III et IV), standardise les noms de champs dans les vues HTML et fournit un comportement déterministe pour les tests d'intégration HTTP Supertest.

---

### Question 3 : Code de statut HTTP et restitution des erreurs de validation sur les formulaires (FR-004, FR-009, SC-005)

- **Question** : Quel code de statut HTTP doit être retourné par le serveur lorsqu'une soumission de formulaire d'inscription ou de connexion échoue pour cause de données de saisie invalides ou d'échec d'authentification ?
- **Pourquoi c'est important** : En rendu côté serveur (SSR), le serveur réaffiche la page HTML avec les messages d'erreur. Si le serveur répond avec un code HTTP 200 OK traditionnel, les tests automatisés et les agents clients ne peuvent pas distinguer un échec de validation d'un affichage nominal de formulaire, alors que le code HTTP 422 (Unprocessable Entity) constitue le standard web moderne pour les erreurs de validation de formulaire.
- **Réponse par défaut proposée** : En cas d'erreur de validation lors d'une soumission POST (adresse e-mail syntaxiquement invalide, mot de passe < 10 caractères, ou e-mail déjà utilisé sur `/inscription` ; identifiants incorrects sur `/connexion`), le serveur doit répondre avec le statut HTTP 422 (Unprocessable Entity) tout en effectuant le rendu complet du document HTML avec les messages d'erreur contextualisés et accessibles (`role="alert"`, `aria-describedby`).
- **Impact** : Standardise les assertions dans les tests automatisés Supertest (`expect(res.status).toBe(422)`), aligne l'API web sur les normes sémantiques HTTP contemporaines, et garantit une restitution fidèle des erreurs en français sans dégradation de l'accessibilité au clavier.

---

### Question 4 : Choix de la méthode cryptographique de hachage des mots de passe (FR-014, SC-003, Constitution I & IV)

- **Question** : Quel algorithme et quelle implémentation de hachage doivent être utilisés pour stocker les mots de passe de manière non réversible tout en respectant la frugalité des dépendances ?
- **Pourquoi c'est important** : FR-014 et SC-003 exigent un hachage cryptographique robuste sans mot de passe en clair. La Constitution impose la frugalité et la réduction des dépendances externes (Principe I) tout en exigeant une sécurité défensive éprouvée (Principe IV). Les bibliothèques nécessitant des binaires compilés natifs en C/C++ (`node-gyp`) introduisent des risques d'incompatibilité en environnement multi-plateforme et ralentissent l'exécution des tests.
- **Réponse par défaut proposée** : Utiliser la primitive cryptographique mémoire-dure native `crypto.scrypt` intégrée à Node.js 20 LTS (module standard `node:crypto`, zéro dépendance externe), associée à un sel cryptographiquement aléatoire de 16 octets généré par `crypto.randomBytes`. Le mot de passe haché est enregistré sous le format normalisé `salt:derivedKey` (représentation hexadécimale). La comparaison lors de l'authentification s'effectue en temps constant via `crypto.timingSafeEqual` pour prémunir l'application contre les attaques temporelles (timing attacks).
- **Impact** : Zéro dépendance externe supplémentaire dans `package.json`, rapidité et fiabilité d'exécution sur tous les environnements sans compilation native, et garantie d'un niveau de sécurité cryptographique élevé conforme aux exigences OWASP et aux Principes I et IV de la Constitution.

---

### Question 5 : Préservation de l'URL cible après redirection vers `/connexion` et protection contre les redirections ouvertes (FR-008, FR-012, User Story 4)

- **Question** : Comment un utilisateur non authentifié ayant tenté d'accéder à `/compte` est-il réorienté vers cette page après sa connexion réussie, et comment le système prévient-il les redirections ouvertes malveillantes ?
- **Pourquoi c'est important** : FR-012 stipule qu'un visiteur non authentifié accédant à `/compte` est redirigé vers `/connexion`, et FR-008 indique que la connexion redirige vers « la page d'accueil ou la ressource sollicitée ». Il convient de clarifier le mécanisme de mémorisation de la cible et de neutraliser tout risque d'Open Redirect vers un domaine malveillant tiers.
- **Réponse par défaut proposée** : Lors d'une tentative d'accès non authentifié à `/compte`, l'URL d'origine est transmise en paramètre de requête : `GET /connexion?returnTo=/compte`. La page `/connexion` conserve cette valeur dans un champ caché du formulaire. Après authentification réussie : si `returnTo` est fourni et validé comme un chemin relatif local strict (commençant par `/`, ne commençant pas par `//` et ne contenant pas de caractère deux-points `:` ou schéma d'URL), la redirection s'effectue vers ce chemin ; sinon, la redirection par défaut vers `/` s'applique.
- **Impact** : Offre une expérience utilisateur fluide sans rupture de navigation après authentification, protège rigoureusement l'application contre les vulnérabilités de redirection ouverte (CWE-601), et définit des cas de tests d'intégration limpides pour la protection des routes.
