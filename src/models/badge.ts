import crypto from "node:crypto";
import { getDatabase } from "../db/client.js";

export interface Badge {
  readonly id: string;
  readonly skillId: string;
  readonly unlockedAt: string;
  readonly createdAt: string;
}

interface BadgeRow {
  id: string;
  skill_id: string;
  unlocked_at: string;
  created_at: string;
}

function mapRowToBadge(row: BadgeRow): Badge {
  return {
    id: row.id,
    skillId: row.skill_id,
    unlockedAt: row.unlocked_at,
    createdAt: row.created_at,
  };
}

/**
 * Recherche le badge d'accomplissement associé à une compétence.
 */
export function findBadgeBySkillId(skillId: string): Badge | null {
  const db = getDatabase();
  const stmt = db.prepare("SELECT * FROM badges WHERE skill_id = ? LIMIT 1");
  const row = stmt.get(skillId) as BadgeRow | undefined;
  if (!row) {
    return null;
  }
  return mapRowToBadge(row);
}

/**
 * Indique si une compétence dispose déjà d'un badge d'accomplissement.
 */
export function hasBadge(skillId: string): boolean {
  const db = getDatabase();
  const stmt = db.prepare("SELECT 1 FROM badges WHERE skill_id = ? LIMIT 1");
  const row = stmt.get(skillId);
  return Boolean(row);
}

/**
 * Crée et persiste un badge d'accomplissement pour une compétence (20 heures franchies).
 * L'identifiant est un UUID v4 et unlockedAt est l'horodatage UTC ISO 8601.
 */
export function createBadge(skillId: string, unlockedAt?: string): Badge {
  const db = getDatabase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const unlocked = unlockedAt ?? now;

  const stmt = db.prepare(
    "INSERT INTO badges (id, skill_id, unlocked_at, created_at) VALUES (?, ?, ?, ?)"
  );
  stmt.run(id, skillId, unlocked, now);

  return {
    id,
    skillId,
    unlockedAt: unlocked,
    createdAt: now,
  };
}
