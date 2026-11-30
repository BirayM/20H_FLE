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
}

const DEFAULT_PORT = 3000;
const MIN_PORT = 1;
const MAX_PORT = 65535;
const NUMERIC_REGEX = /^\d+$/;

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
 * Charge la configuration du serveur depuis les variables d'environnement.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const port = resolvePort(env.PORT);
  const nodeEnv = env.NODE_ENV || "development";

  return {
    port,
    nodeEnv,
  };
}
