import crypto from "node:crypto";
import { getDatabase } from "../db/client.js";

export interface UserSession {
  readonly id: string;
  readonly userId: string | null;
  readonly csrfToken: string;
  readonly expiresAt: string;
  readonly createdAt: string;
  readonly lastActiveAt: string;
}

interface SessionRow {
  id: string;
  user_id: string | null;
  csrf_token: string;
  expires_at: string;
  created_at: string;
  last_active_at: string;
}

export const SESSION_ID_REGEX = /^[0-9a-f]{64}$/;
export const CSRF_TOKEN_REGEX = /^[0-9a-f]{48}$/;
export const DEFAULT_SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 jours

function mapRowToSession(row: SessionRow): UserSession {
  return {
    id: row.id,
    userId: row.user_id,
    csrfToken: row.csrf_token,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    lastActiveAt: row.last_active_at,
  };
}

/**
 * Crée et persiste une nouvelle session (anonyme ou authentifiée).
 */
export function createSession(options?: {
  userId?: string | null;
  ttlMs?: number;
}): UserSession {
  const db = getDatabase();
  const id = crypto.randomBytes(32).toString("hex");
  const csrfToken = crypto.randomBytes(24).toString("hex");
  const userId = options?.userId ?? null;
  const now = new Date();
  const ttlMs = options?.ttlMs ?? DEFAULT_SESSION_TTL_MS;
  const expiresAt = new Date(now.getTime() + ttlMs).toISOString();
  const createdAt = now.toISOString();
  const lastActiveAt = createdAt;

  const stmt = db.prepare(
    "INSERT INTO sessions (id, user_id, csrf_token, expires_at, created_at, last_active_at) VALUES (?, ?, ?, ?, ?, ?)"
  );
  stmt.run(id, userId, csrfToken, expiresAt, createdAt, lastActiveAt);

  return {
    id,
    userId,
    csrfToken,
    expiresAt,
    createdAt,
    lastActiveAt,
  };
}

/**
 * Recherche une session par son identifiant.
 * Si la session est expirée, elle est automatiquement supprimée et null est renvoyé.
 */
export function findSessionById(id: string): UserSession | null {
  if (!SESSION_ID_REGEX.test(id)) {
    return null;
  }

  const db = getDatabase();
  const stmt = db.prepare("SELECT * FROM sessions WHERE id = ? LIMIT 1");
  const row = stmt.get(id) as SessionRow | undefined;
  if (!row) {
    return null;
  }

  const now = new Date().toISOString();
  if (row.expires_at <= now) {
    deleteSession(id);
    return null;
  }

  return mapRowToSession(row);
}

/**
 * Renouvelle la validité glissante d'une session (14 jours) et met à jour last_active_at.
 */
export function touchSession(id: string, ttlMs: number = DEFAULT_SESSION_TTL_MS): void {
  const db = getDatabase();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMs).toISOString();
  const lastActiveAt = now.toISOString();

  const stmt = db.prepare(
    "UPDATE sessions SET expires_at = ?, last_active_at = ? WHERE id = ?"
  );
  stmt.run(expiresAt, lastActiveAt, id);
}

/**
 * Associe un utilisateur existant à une session active.
 */
export function updateSessionUser(sessionId: string, userId: string | null): void {
  const db = getDatabase();
  const stmt = db.prepare("UPDATE sessions SET user_id = ? WHERE id = ?");
  stmt.run(userId, sessionId);
}

/**
 * Supprime une session de la base de données.
 */
export function deleteSession(id: string): void {
  const db = getDatabase();
  const stmt = db.prepare("DELETE FROM sessions WHERE id = ?");
  stmt.run(id);
}

/**
 * Purge toutes les sessions dont la date d'expiration est dépassée.
 */
export function purgeExpiredSessions(): number {
  const db = getDatabase();
  const now = new Date().toISOString();
  const stmt = db.prepare("DELETE FROM sessions WHERE expires_at <= ?");
  const result = stmt.run(now);
  return Number(result.changes);
}
