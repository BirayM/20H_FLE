import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { initSchema } from "./schema.js";

let dbInstance: Database.Database | null = null;

/**
 * Initialise ou réinitialise la connexion à la base SQLite.
 * Si dbPath pointe vers un fichier physique, crée récursivement les dossiers parents.
 */
export function initDatabase(dbPath: string = "./data/20h-fle.db"): Database.Database {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }

  if (dbPath !== ":memory:") {
    const parentDir = path.dirname(path.resolve(dbPath));
    if (!fs.existsSync(parentDir)) {
      fs.mkdirSync(parentDir, { recursive: true });
    }
  }

  const db = new Database(dbPath);
  initSchema(db);
  dbInstance = db;
  return db;
}

/**
 * Retourne l'instance active de la base SQLite.
 * L'initialise par défaut si aucune instance n'existe.
 */
export function getDatabase(): Database.Database {
  if (!dbInstance) {
    return initDatabase(process.env.DATABASE_PATH || "./data/20h-fle.db");
  }
  return dbInstance;
}

/**
 * Ferme proprement l'instance active de la base SQLite.
 */
export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
