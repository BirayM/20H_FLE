import crypto from "node:crypto";
import { getDatabase } from "../db/client.js";

export interface Skill {
  readonly id: string;
  readonly userId: string;
  readonly name: string;
  readonly description: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

interface SkillRow {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function mapRowToSkill(row: SkillRow): Skill {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    description: row.description,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Crée et persiste une nouvelle compétence pour l'utilisateur spécifié.
 */
export function createSkill(
  userId: string,
  data: { name: string; description?: string | null }
): Skill {
  const db = getDatabase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const name = data.name.trim();
  const rawDesc = data.description?.trim();
  const description = rawDesc && rawDesc.length > 0 ? rawDesc : null;

  const stmt = db.prepare(
    "INSERT INTO skills (id, user_id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
  );
  stmt.run(id, userId, name, description, now, now);

  return {
    id,
    userId,
    name,
    description,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Recherche une compétence par son id en vérifiant strictement qu'elle appartient à userId.
 */
export function findSkillByIdAndUserId(id: string, userId: string): Skill | null {
  const db = getDatabase();
  const stmt = db.prepare(
    "SELECT * FROM skills WHERE id = ? AND user_id = ? LIMIT 1"
  );
  const row = stmt.get(id, userId) as SkillRow | undefined;
  if (!row) {
    return null;
  }
  return mapRowToSkill(row);
}

/**
 * Liste l'ensemble des compétences appartenant à un utilisateur, triées par date de création décroissante.
 */
export function listSkillsByUserId(userId: string): Skill[] {
  const db = getDatabase();
  const stmt = db.prepare(
    "SELECT * FROM skills WHERE user_id = ? ORDER BY created_at DESC, rowid DESC"
  );
  const rows = stmt.all(userId) as SkillRow[];
  return rows.map(mapRowToSkill);
}

/**
 * Met à jour le nom et la description d'une compétence appartenant à userId.
 */
export function updateSkill(
  id: string,
  userId: string,
  data: { name: string; description?: string | null }
): Skill | null {
  const db = getDatabase();
  const now = new Date().toISOString();
  const name = data.name.trim();
  const rawDesc = data.description?.trim();
  const description = rawDesc && rawDesc.length > 0 ? rawDesc : null;

  const stmt = db.prepare(
    "UPDATE skills SET name = ?, description = ?, updated_at = ? WHERE id = ? AND user_id = ?"
  );
  const result = stmt.run(name, description, now, id, userId);

  if (result.changes === 0) {
    return null;
  }
  return findSkillByIdAndUserId(id, userId);
}

/**
 * Supprime une compétence appartenant à userId (cascade automatique sur les séances et badges).
 */
export function deleteSkill(id: string, userId: string): boolean {
  const db = getDatabase();
  const stmt = db.prepare("DELETE FROM skills WHERE id = ? AND user_id = ?");
  const result = stmt.run(id, userId);
  return result.changes > 0;
}
