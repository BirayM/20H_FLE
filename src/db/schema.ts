import type Database from "better-sqlite3";

/**
 * Initialise le schéma DDL de la base SQLite et applique les contraintes d'intégrité.
 */
export function initSchema(db: Database.Database): void {
  // Activation explicite des clés étrangères (Principe IV et intégrité référentielle)
  db.pragma("foreign_keys = ON");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY NOT NULL,
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users(LOWER(email));

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      csrf_token TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_active_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS skills (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_skills_user_id ON skills(user_id);

    CREATE TABLE IF NOT EXISTS practice_sessions (
      id TEXT PRIMARY KEY NOT NULL,
      skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      duration_minutes INTEGER NOT NULL,
      duration_seconds INTEGER,
      client_session_id TEXT,
      session_mode TEXT NOT NULL DEFAULT 'CLASSIC',
      pomodoro_format TEXT,
      completed_cycles INTEGER NOT NULL DEFAULT 0,
      target_cycles INTEGER,
      break_duration_seconds INTEGER NOT NULL DEFAULT 0,
      session_date TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_practice_sessions_skill_id ON practice_sessions(skill_id);
    CREATE INDEX IF NOT EXISTS idx_practice_sessions_date ON practice_sessions(session_date);

    CREATE TABLE IF NOT EXISTS badges (
      id TEXT PRIMARY KEY NOT NULL,
      skill_id TEXT NOT NULL UNIQUE REFERENCES skills(id) ON DELETE CASCADE,
      unlocked_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_badges_skill_id ON badges(skill_id);
  `);

  // Migration idempotente pour bases existantes (ajout dynamique des colonnes si manquantes)
  const practiceCols = db.pragma("table_info(practice_sessions)") as { name: string }[];
  const existingCols = new Set(practiceCols.map((c) => c.name));

  if (!existingCols.has("duration_seconds")) {
    db.exec("ALTER TABLE practice_sessions ADD COLUMN duration_seconds INTEGER;");
  }
  if (!existingCols.has("client_session_id")) {
    db.exec("ALTER TABLE practice_sessions ADD COLUMN client_session_id TEXT;");
  }
  if (!existingCols.has("session_mode")) {
    db.exec("ALTER TABLE practice_sessions ADD COLUMN session_mode TEXT NOT NULL DEFAULT 'CLASSIC';");
  }
  if (!existingCols.has("pomodoro_format")) {
    db.exec("ALTER TABLE practice_sessions ADD COLUMN pomodoro_format TEXT;");
  }
  if (!existingCols.has("completed_cycles")) {
    db.exec("ALTER TABLE practice_sessions ADD COLUMN completed_cycles INTEGER NOT NULL DEFAULT 0;");
  }
  if (!existingCols.has("target_cycles")) {
    db.exec("ALTER TABLE practice_sessions ADD COLUMN target_cycles INTEGER;");
  }
  if (!existingCols.has("break_duration_seconds")) {
    db.exec("ALTER TABLE practice_sessions ADD COLUMN break_duration_seconds INTEGER NOT NULL DEFAULT 0;");
  }

  // Rétrocompatibilité : conversion des séances historiques en secondes
  db.exec(
    "UPDATE practice_sessions SET duration_seconds = duration_minutes * 60 WHERE duration_seconds IS NULL;"
  );

  // Création de l'index d'unicité partiel pour l'idempotence des séances Focus
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_practice_sessions_client_session_id
    ON practice_sessions(client_session_id)
    WHERE client_session_id IS NOT NULL;
  `);
}
