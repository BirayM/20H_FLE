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
});
