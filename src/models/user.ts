import crypto from "node:crypto";
import { getDatabase } from "../db/client.js";

export interface UserAccount {
  readonly id: string;
  readonly email: string;
  readonly passwordHash: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  created_at: string;
  updated_at: string;
}

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return normalized.length > 0 && normalized.length <= 255 && EMAIL_REGEX.test(normalized);
}

function mapRowToUser(row: UserRow): UserAccount {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Crée et persiste un nouveau compte utilisateur dans SQLite.
 */
export function createUser(input: {
  id?: string;
  email: string;
  passwordHash: string;
}): UserAccount {
  const db = getDatabase();
  const id = input.id ?? crypto.randomUUID();
  const normalizedEmail = normalizeEmail(input.email);
  const now = new Date().toISOString();

  const stmt = db.prepare(
    "INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)"
  );
  stmt.run(id, normalizedEmail, input.passwordHash, now, now);

  return {
    id,
    email: normalizedEmail,
    passwordHash: input.passwordHash,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Recherche un compte utilisateur par son adresse e-mail (insensible à la casse).
 */
export function findUserByEmail(email: string): UserAccount | null {
  const db = getDatabase();
  const normalizedEmail = normalizeEmail(email);
  const stmt = db.prepare("SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1");
  const row = stmt.get(normalizedEmail) as UserRow | undefined;
  return row ? mapRowToUser(row) : null;
}

/**
 * Recherche un compte utilisateur par son identifiant unique UUID v4.
 */
export function findUserById(id: string): UserAccount | null {
  const db = getDatabase();
  const stmt = db.prepare("SELECT * FROM users WHERE id = ? LIMIT 1");
  const row = stmt.get(id) as UserRow | undefined;
  return row ? mapRowToUser(row) : null;
}
