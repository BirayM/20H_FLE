import crypto from "node:crypto";
import { getDatabase } from "../db/client.js";

export interface PracticeSession {
  readonly id: string;
  readonly skillId: string;
  readonly durationMinutes: number;
  readonly sessionDate: string;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

interface PracticeSessionRow {
  id: string;
  skill_id: string;
  duration_minutes: number;
  session_date: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

function mapRowToSession(row: PracticeSessionRow): PracticeSession {
  return {
    id: row.id,
    skillId: row.skill_id,
    durationMinutes: Number(row.duration_minutes),
    sessionDate: row.session_date,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Crée et persiste une nouvelle séance de travail pour une compétence donnée.
 */
export function createPracticeSession(
  skillId: string,
  data: {
    durationMinutes: number;
    sessionDate: string;
    notes?: string | null;
  }
): PracticeSession {
  const db = getDatabase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const rawNotes = data.notes?.trim();
  const notes = rawNotes && rawNotes.length > 0 ? rawNotes : null;

  const stmt = db.prepare(
    "INSERT INTO practice_sessions (id, skill_id, duration_minutes, session_date, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  );
  stmt.run(id, skillId, data.durationMinutes, data.sessionDate, notes, now, now);

  return {
    id,
    skillId,
    durationMinutes: data.durationMinutes,
    sessionDate: data.sessionDate,
    notes,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Recherche une séance par son identifiant unique.
 */
export function findPracticeSessionById(id: string): PracticeSession | null {
  const db = getDatabase();
  const stmt = db.prepare("SELECT * FROM practice_sessions WHERE id = ? LIMIT 1");
  const row = stmt.get(id) as PracticeSessionRow | undefined;
  if (!row) {
    return null;
  }
  return mapRowToSession(row);
}

/**
 * Liste l'ensemble des séances d'une compétence par ordre chronologique décroissant
 * (sessionDate DESC, createdAt DESC, rowid DESC).
 */
export function listPracticeSessionsBySkillId(skillId: string): PracticeSession[] {
  const db = getDatabase();
  const stmt = db.prepare(
    "SELECT * FROM practice_sessions WHERE skill_id = ? ORDER BY session_date DESC, created_at DESC, rowid DESC"
  );
  const rows = stmt.all(skillId) as PracticeSessionRow[];
  return rows.map(mapRowToSession);
}

/**
 * Met à jour une séance existante.
 */
export function updatePracticeSession(
  id: string,
  data: {
    durationMinutes: number;
    sessionDate: string;
    notes?: string | null;
  }
): PracticeSession | null {
  const db = getDatabase();
  const now = new Date().toISOString();
  const rawNotes = data.notes?.trim();
  const notes = rawNotes && rawNotes.length > 0 ? rawNotes : null;

  const stmt = db.prepare(
    "UPDATE practice_sessions SET duration_minutes = ?, session_date = ?, notes = ?, updated_at = ? WHERE id = ?"
  );
  const result = stmt.run(data.durationMinutes, data.sessionDate, notes, now, id);

  if (result.changes === 0) {
    return null;
  }
  return findPracticeSessionById(id);
}

/**
 * Supprime définitivement une séance de pratique.
 */
export function deletePracticeSession(id: string): boolean {
  const db = getDatabase();
  const stmt = db.prepare("DELETE FROM practice_sessions WHERE id = ?");
  const result = stmt.run(id);
  return result.changes > 0;
}

/**
 * Calcule la somme exacte en minutes de toutes les séances d'une compétence.
 */
export function sumPracticeMinutesBySkillId(skillId: string): number {
  const db = getDatabase();
  const stmt = db.prepare(
    "SELECT COALESCE(SUM(duration_minutes), 0) as total FROM practice_sessions WHERE skill_id = ?"
  );
  const row = stmt.get(skillId) as { total: number } | undefined;
  return Number(row?.total ?? 0);
}
