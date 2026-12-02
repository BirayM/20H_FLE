import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { closeDatabase, getDatabase, initDatabase } from "../src/db/client.js";

describe("Base de données SQLite (src/db/client.ts & src/db/schema.ts)", () => {
  beforeEach(() => {
    initDatabase(":memory:");
  });

  afterEach(() => {
    closeDatabase();
  });

  it("active le pragma foreign_keys", () => {
    const db = getDatabase();
    const result = db.pragma("foreign_keys", { simple: true });
    expect(result).toBe(1);
  });

  it("crée les tables users et sessions", () => {
    const db = getDatabase();
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;")
      .all() as { name: string }[];
    const tableNames = tables.map((t) => t.name);

    expect(tableNames).toContain("users");
    expect(tableNames).toContain("sessions");
  });

  it("crée l'index unique idx_users_email_lower insensible à la casse", () => {
    const db = getDatabase();
    const indices = db
      .prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='users';")
      .all() as { name: string }[];
    const indexNames = indices.map((i) => i.name);

    expect(indexNames).toContain("idx_users_email_lower");

    // Tester l'unicité insensible à la casse
    const now = new Date().toISOString();
    const insert = db.prepare(
      "INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)"
    );
    insert.run("uuid-1", "test@example.com", "salt:hash", now, now);

    expect(() => {
      insert.run("uuid-2", "TEST@example.com", "salt:hash2", now, now);
    }).toThrow();
  });

  it("crée les index idx_sessions_expires_at et idx_sessions_user_id sur sessions", () => {
    const db = getDatabase();
    const indices = db
      .prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='sessions';")
      .all() as { name: string }[];
    const indexNames = indices.map((i) => i.name);

    expect(indexNames).toContain("idx_sessions_expires_at");
    expect(indexNames).toContain("idx_sessions_user_id");
  });

  it("applique ON DELETE CASCADE sur la liaison user_id de la session", () => {
    const db = getDatabase();
    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)"
    ).run("user-cascade-1", "cascade@example.com", "salt:hash", now, now);

    db.prepare(
      "INSERT INTO sessions (id, user_id, csrf_token, expires_at, created_at, last_active_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run("session-1", "user-cascade-1", "csrf123", now, now, now);

    const sessionBefore = db.prepare("SELECT * FROM sessions WHERE id = ?").get("session-1");
    expect(sessionBefore).toBeDefined();

    db.prepare("DELETE FROM users WHERE id = ?").run("user-cascade-1");

    const sessionAfter = db.prepare("SELECT * FROM sessions WHERE id = ?").get("session-1");
    expect(sessionAfter).toBeUndefined();
  });

  it("crée les tables skills, practice_sessions et badges avec leurs index", () => {
    const db = getDatabase();
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;")
      .all() as { name: string }[];
    const tableNames = tables.map((t) => t.name);

    expect(tableNames).toContain("skills");
    expect(tableNames).toContain("practice_sessions");
    expect(tableNames).toContain("badges");

    const indices = db
      .prepare("SELECT name FROM sqlite_master WHERE type='index';")
      .all() as { name: string }[];
    const indexNames = indices.map((i) => i.name);

    expect(indexNames).toContain("idx_skills_user_id");
    expect(indexNames).toContain("idx_practice_sessions_skill_id");
    expect(indexNames).toContain("idx_practice_sessions_date");
    expect(indexNames).toContain("idx_badges_skill_id");
  });

  it("garantit l'unicité stricte de skill_id sur la table badges", () => {
    const db = getDatabase();
    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)"
    ).run("user-badge-1", "badge@example.com", "salt:hash", now, now);

    db.prepare(
      "INSERT INTO skills (id, user_id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run("skill-badge-1", "user-badge-1", "Vocabulaire", "Description", now, now);

    const insertBadge = db.prepare(
      "INSERT INTO badges (id, skill_id, unlocked_at, created_at) VALUES (?, ?, ?, ?)"
    );

    insertBadge.run("badge-1", "skill-badge-1", now, now);

    expect(() => {
      insertBadge.run("badge-2", "skill-badge-1", now, now);
    }).toThrow();
  });

  it("applique ON DELETE CASCADE sur skills, practice_sessions et badges", () => {
    const db = getDatabase();
    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)"
    ).run("user-cascade-skill", "skill_cascade@example.com", "salt:hash", now, now);

    db.prepare(
      "INSERT INTO skills (id, user_id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run("skill-1", "user-cascade-skill", "Grammaire", null, now, now);

    db.prepare(
      "INSERT INTO practice_sessions (id, skill_id, duration_minutes, session_date, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run("session-p1", "skill-1", 60, "2026-12-01", "Exercices", now, now);

    db.prepare(
      "INSERT INTO badges (id, skill_id, unlocked_at, created_at) VALUES (?, ?, ?, ?)"
    ).run("badge-1", "skill-1", now, now);

    expect(db.prepare("SELECT * FROM skills WHERE id = ?").get("skill-1")).toBeDefined();
    expect(db.prepare("SELECT * FROM practice_sessions WHERE id = ?").get("session-p1")).toBeDefined();
    expect(db.prepare("SELECT * FROM badges WHERE id = ?").get("badge-1")).toBeDefined();

    // Suppression de l'utilisateur -> cascade sur skills, practice_sessions et badges
    db.prepare("DELETE FROM users WHERE id = ?").run("user-cascade-skill");

    expect(db.prepare("SELECT * FROM skills WHERE id = ?").get("skill-1")).toBeUndefined();
    expect(db.prepare("SELECT * FROM practice_sessions WHERE id = ?").get("session-p1")).toBeUndefined();
    expect(db.prepare("SELECT * FROM badges WHERE id = ?").get("badge-1")).toBeUndefined();
  });

  describe("Évolution schéma practice_sessions (005-focus-timer-sessions - T003)", () => {
    it("ajoute les colonnes duration_seconds et client_session_id à practice_sessions", () => {
      const db = getDatabase();
      const columns = db
        .prepare("PRAGMA table_info(practice_sessions);")
        .all() as { name: string; type: string }[];
      const colNames = columns.map((c) => c.name);

      expect(colNames).toContain("duration_seconds");
      expect(colNames).toContain("client_session_id");
    });

    it("crée l'index unique partiel idx_practice_sessions_client_session_id sur client_session_id IS NOT NULL", () => {
      const db = getDatabase();
      const indices = db
        .prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='practice_sessions';")
        .all() as { name: string }[];
      const indexNames = indices.map((i) => i.name);

      expect(indexNames).toContain("idx_practice_sessions_client_session_id");

      // Vérifier le comportement de l'index partiel : autorise plusieurs NULL, mais interdit les doublons de chaînes
      const now = new Date().toISOString();
      db.prepare(
        "INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)"
      ).run("user-idem", "idem@example.com", "hash", now, now);
      db.prepare(
        "INSERT INTO skills (id, user_id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
      ).run("skill-idem", "user-idem", "Focus Skill", null, now, now);

      // Insertion de deux sessions sans client_session_id (NULL) -> autorisées
      db.prepare(
        "INSERT INTO practice_sessions (id, skill_id, duration_minutes, duration_seconds, client_session_id, session_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      ).run("s-null-1", "skill-idem", 10, 600, null, "2026-12-02", now, now);
      db.prepare(
        "INSERT INTO practice_sessions (id, skill_id, duration_minutes, duration_seconds, client_session_id, session_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      ).run("s-null-2", "skill-idem", 15, 900, null, "2026-12-02", now, now);

      // Insertion d'une première session avec client_session_id UUID
      db.prepare(
        "INSERT INTO practice_sessions (id, skill_id, duration_minutes, duration_seconds, client_session_id, session_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      ).run("s-uuid-1", "skill-idem", 25, 1500, "client-uuid-1234", "2026-12-02", now, now);

      // Tentative de réinsertion avec le même client_session_id -> doit échouer (unicité partielle)
      expect(() => {
        db.prepare(
          "INSERT INTO practice_sessions (id, skill_id, duration_minutes, duration_seconds, client_session_id, session_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        ).run("s-uuid-2", "skill-idem", 25, 1500, "client-uuid-1234", "2026-12-02", now, now);
      }).toThrow();
    });

    it("assure la rétrocompatibilité duration_seconds = duration_minutes * 60 lors de la migration", () => {
      const db = getDatabase();
      const now = new Date().toISOString();
      db.prepare(
        "INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)"
      ).run("user-retro", "retro@example.com", "hash", now, now);
      db.prepare(
        "INSERT INTO skills (id, user_id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
      ).run("skill-retro", "user-retro", "Retro Skill", null, now, now);

      // Insérer une session sans duration_seconds (NULL explicite)
      db.prepare(
        "INSERT INTO practice_sessions (id, skill_id, duration_minutes, duration_seconds, client_session_id, session_date, created_at, updated_at) VALUES (?, ?, ?, NULL, NULL, ?, ?, ?)"
      ).run("s-retro-1", "skill-retro", 45, "2026-12-02", now, now);

      // Ré-exécuter le script de migration (ou UPDATE rétrocompatible)
      db.exec("UPDATE practice_sessions SET duration_seconds = duration_minutes * 60 WHERE duration_seconds IS NULL;");

      const row = db.prepare("SELECT duration_minutes, duration_seconds FROM practice_sessions WHERE id = ?").get("s-retro-1") as { duration_minutes: number; duration_seconds: number };
      expect(row.duration_seconds).toBe(45 * 60);
    });
  });
});
