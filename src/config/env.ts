export interface ServerConfig {
  /**
   * Port TCP d'écoute du serveur.
   * Résolu depuis process.env.PORT ou 3000 par défaut.
   */
  readonly port: number;

  /**
   * Environnement d'exécution Node.js (ex: 'development', 'production', 'test').
   */
  readonly nodeEnv: string;

  /**
   * Chemin du fichier SQLite local (ex: './data/20h-fle.db' ou ':memory:').
   */
  readonly databasePath: string;

  /**
   * Clé secrète de chiffrement/signature des sessions.
   */
  readonly sessionSecret: string;
}

const DEFAULT_PORT = 3000;
const MIN_PORT = 1;
const MAX_PORT = 65535;
const NUMERIC_REGEX = /^\d+$/;
const DEFAULT_DATABASE_PATH = "./data/20h-fle.db";
const DEV_DEFAULT_SESSION_SECRET = "development_secret_only_change_in_production";

/**
 * Résout et valide le port réseau d'écoute.
 * Règle de validation :
 * - Si non spécifié ou chaîne vide : 3000
 * - Doit être un entier strictement numérique conforme à /^\d+$/
 * - Compris dans l'intervalle [1, 65535]
 * - Toute autre valeur écrit sur stderr et termine le processus avec exit code 1
 */
export function resolvePort(portValue?: string): number {
  if (portValue === undefined || portValue === "") {
    return DEFAULT_PORT;
  }

  if (!NUMERIC_REGEX.test(portValue)) {
    process.stderr.write(
      `[config] Erreur: Le port spécifié ("${portValue}") est invalide. Doit être un entier compris entre ${MIN_PORT} et ${MAX_PORT}.\n`
    );
    process.exit(1);
  }

  const port = Number(portValue);
  if (port < MIN_PORT || port > MAX_PORT) {
    process.stderr.write(
      `[config] Erreur: Le port spécifié ("${portValue}") est invalide. Doit être un entier compris entre ${MIN_PORT} et ${MAX_PORT}.\n`
    );
    process.exit(1);
  }

  return port;
}

/**
 * Résout le chemin de la base de données SQLite.
 */
export function resolveDatabasePath(databasePath?: string): string {
  if (databasePath === undefined || databasePath.trim() === "") {
    return DEFAULT_DATABASE_PATH;
  }
  return databasePath;
}

/**
 * Résout la clé secrète de session.
 * En production : obligatoire, exit code 1 si manquante ou vide (FR-017).
 * En développement/test : émet un avertissement si clé par défaut utilisée.
 */
export function resolveSessionSecret(secret?: string, nodeEnv: string = "development"): string {
  if (nodeEnv === "production") {
    if (!secret || secret.trim() === "") {
      process.stderr.write(
        "[config] Erreur fatale: SESSION_SECRET est obligatoire en production (FR-017).\n"
      );
      process.exit(1);
    }
    return secret;
  }

  if (!secret || secret.trim() === "") {
    process.stderr.write(
      "[config] Attention: SESSION_SECRET non défini en environnement de développement/test. Utilisation de la clé par défaut.\n"
    );
    return DEV_DEFAULT_SESSION_SECRET;
  }

  return secret;
}

/**
 * Charge la configuration du serveur depuis les variables d'environnement.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const nodeEnv = env.NODE_ENV || "development";
  const port = resolvePort(env.PORT);
  const databasePath = resolveDatabasePath(env.DATABASE_PATH);
  const sessionSecret = resolveSessionSecret(env.SESSION_SECRET, nodeEnv);

  return {
    port,
    nodeEnv,
    databasePath,
    sessionSecret,
  };
}
