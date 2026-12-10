import crypto from "node:crypto";
import { getDatabase } from "../db/client.js";

export interface PracticeSession {
  readonly id: string;
  readonly skillId: string;
  readonly durationMinutes: number;
  readonly durationSeconds?: number | null;
  readonly clientSessionId?: string | null;
  readonly sessionMode?: string;
  readonly pomodoroFormat?: string | null;
  readonly completedCycles?: number;
  readonly targetCycles?: number | null;
  readonly breakDurationSeconds?: number;
  readonly sessionDate: string;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

interface PracticeSessionRow {
  id: string;
  skill_id: string;
  duration_minutes: number;
  duration_seconds: number | null;
  client_session_id: string | null;
  session_mode?: string | null;
  pomodoro_format?: string | null;
  completed_cycles?: number | null;
  target_cycles?: number | null;
  break_duration_seconds?: number | null;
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
    durationSeconds: row.duration_seconds != null ? Number(row.duration_seconds) : null,
    clientSessionId: row.client_session_id ?? null,
    sessionMode: row.session_mode ?? "CLASSIC",
    pomodoroFormat: row.pomodoro_format ?? null,
    completedCycles: Number(row.completed_cycles ?? 0),
    targetCycles: row.target_cycles != null ? Number(row.target_cycles) : null,
    breakDurationSeconds: Number(row.break_duration_seconds ?? 0),
    sessionDate: row.session_date,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Crée et persiste une nouvelle séance de travail manuelle pour une compétence donnée.
 */
export function createPracticeSession(
  skillId: string,
  data: {
    durationMinutes: number;
    sessionDate: string;
    notes?: string | null;
    durationSeconds?: number | null;
    clientSessionId?: string | null;
  }
): PracticeSession {
  const db = getDatabase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const rawNotes = data.notes?.trim();
  const notes = rawNotes && rawNotes.length > 0 ? rawNotes.slice(0, 1000) : null;
  const durationSeconds = data.durationSeconds ?? data.durationMinutes * 60;
  const clientSessionId = data.clientSessionId ?? null;

  const stmt = db.prepare(
    "INSERT INTO practice_sessions (id, skill_id, duration_minutes, duration_seconds, client_session_id, session_date, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  stmt.run(id, skillId, data.durationMinutes, durationSeconds, clientSessionId, data.sessionDate, notes, now, now);

  return {
    id,
    skillId,
    durationMinutes: data.durationMinutes,
    durationSeconds,
    clientSessionId,
    sessionDate: data.sessionDate,
    notes,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Crée et persiste une séance issue du minuteur Focus (durée en secondes, clientSessionId pour idempotence).
 */
export function createFocusPracticeSession(
  skillId: string,
  data: {
    durationSeconds: number;
    clientSessionId: string;
    notes?: string | null;
    sessionDate?: string;
    sessionMode?: string;
    pomodoroFormat?: string | null;
    completedCycles?: number;
    targetCycles?: number | null;
    breakDurationSeconds?: number;
  }
): PracticeSession {
  const db = getDatabase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const sessionDate = data.sessionDate ?? now.slice(0, 10);
  const rawNotes = data.notes?.trim();
  const notes = rawNotes && rawNotes.length > 0 ? rawNotes.slice(0, 1000) : null;
  const sessionMode = data.sessionMode ?? "CLASSIC";
  const pomodoroFormat = data.pomodoroFormat ?? null;
  const completedCycles = data.completedCycles ?? 0;
  const targetCycles = data.targetCycles ?? null;
  const breakDurationSeconds = data.breakDurationSeconds ?? 0;

  // Calcul dérivé des minutes avec minimum de 1 si >= 30s
  let durationMinutes = Math.round(data.durationSeconds / 60);
  if (data.durationSeconds >= 30 && durationMinutes < 1) {
    durationMinutes = 1;
  }

  const stmt = db.prepare(
    "INSERT INTO practice_sessions (id, skill_id, duration_minutes, duration_seconds, client_session_id, session_mode, pomodoro_format, completed_cycles, target_cycles, break_duration_seconds, session_date, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  stmt.run(
    id,
    skillId,
    durationMinutes,
    data.durationSeconds,
    data.clientSessionId,
    sessionMode,
    pomodoroFormat,
    completedCycles,
    targetCycles,
    breakDurationSeconds,
    sessionDate,
    notes,
    now,
    now
  );

  return {
    id,
    skillId,
    durationMinutes,
    durationSeconds: data.durationSeconds,
    clientSessionId: data.clientSessionId,
    sessionMode,
    pomodoroFormat,
    completedCycles,
    targetCycles,
    breakDurationSeconds,
    sessionDate,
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
 * Recherche une séance par son identifiant d'idempotence clientSessionId.
 */
export function findPracticeSessionByClientSessionId(clientSessionId: string): PracticeSession | null {
  const db = getDatabase();
  const stmt = db.prepare("SELECT * FROM practice_sessions WHERE client_session_id = ? LIMIT 1");
  const row = stmt.get(clientSessionId) as PracticeSessionRow | undefined;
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
    durationSeconds?: number | null;
  }
): PracticeSession | null {
  const db = getDatabase();
  const now = new Date().toISOString();
  const rawNotes = data.notes?.trim();
  const notes = rawNotes && rawNotes.length > 0 ? rawNotes.slice(0, 1000) : null;
  const durationSeconds = data.durationSeconds ?? data.durationMinutes * 60;

  const stmt = db.prepare(
    "UPDATE practice_sessions SET duration_minutes = ?, duration_seconds = ?, session_date = ?, notes = ?, updated_at = ? WHERE id = ?"
  );
  const result = stmt.run(data.durationMinutes, durationSeconds, data.sessionDate, notes, now, id);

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

/**
 * Calcule la somme exacte en secondes de toutes les séances d'une compétence
 * en gérant la rétrocompatibilité (COALESCE(duration_seconds, duration_minutes * 60)).
 */
export function sumPracticeSecondsBySkillId(skillId: string): number {
  const db = getDatabase();
  const stmt = db.prepare(
    "SELECT COALESCE(SUM(COALESCE(duration_seconds, duration_minutes * 60)), 0) as total FROM practice_sessions WHERE skill_id = ?"
  );
  const row = stmt.get(skillId) as { total: number } | undefined;
  return Number(row?.total ?? 0);
}
