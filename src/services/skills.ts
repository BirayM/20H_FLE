/**
 * Service de gestion des compétences, des séances et du calcul de progression vers 20 heures.
 */

import { createBadge, findBadgeBySkillId, hasBadge, type Badge } from "../models/badge.js";
import {
  createSkill,
  findSkillByIdAndUserId,
  listSkillsByUserId,
  updateSkill,
  deleteSkill,
  type Skill,
} from "../models/skill.js";
import {
  createPracticeSession,
  createFocusPracticeSession,
  deletePracticeSession,
  findPracticeSessionById,
  findPracticeSessionByClientSessionId,
  listPracticeSessionsBySkillId,
  sumPracticeMinutesBySkillId,
  sumPracticeSecondsBySkillId,
  updatePracticeSession,
  type PracticeSession,
} from "../models/practice-session.js";

export const TARGET_MINUTES = 1200;
export const TARGET_FOCUS_SECONDS = 72_000;
export const TARGET_FOCUS_MINUTES = 1_200;

export interface SkillProgressDetailed {
  readonly totalSeconds: number;
  readonly totalMinutes: number;
  readonly remainingSeconds: number;
  readonly remainingMinutes: number;
  readonly percentage: number;
  readonly clampedPercentage: number;
  readonly isBadgeUnlocked: boolean;
}

/**
 * Calcule les indicateurs arithmétiques de progression détaillés à la seconde près.
 */
export function calculateProgressDetailed(
  totalSeconds: number,
  isBadgeUnlocked: boolean
): SkillProgressDetailed {
  const safeSeconds = Math.max(0, Math.round(totalSeconds));
  const totalMinutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = Math.max(0, TARGET_FOCUS_SECONDS - safeSeconds);
  const remainingMinutes = Math.max(0, TARGET_FOCUS_MINUTES - totalMinutes);
  const percentage = Number(((safeSeconds / TARGET_FOCUS_SECONDS) * 100).toFixed(1));
  const clampedPercentage = Math.min(100, Math.max(0, percentage));

  return {
    totalSeconds: safeSeconds,
    totalMinutes,
    remainingSeconds,
    remainingMinutes,
    percentage,
    clampedPercentage,
    isBadgeUnlocked: isBadgeUnlocked || safeSeconds >= TARGET_FOCUS_SECONDS,
  };
}

export interface ProgressCalculation {
  readonly totalMinutes: number;
  readonly targetMinutes: 1200;
  readonly remainingMinutes: number;
  readonly percentage: number;
  readonly clampedPercentage: number;
  readonly formattedTotal: string;
  readonly formattedRemaining: string;
}

export interface SkillProgressSummary extends ProgressCalculation {
  readonly skillId: string;
  readonly isBadgeUnlocked: boolean;
  readonly badge?: {
    readonly id: string;
    readonly title: string;
    readonly unlockedAt: string;
    readonly formattedUnlockedDate: string;
  };
  readonly sessionCount: number;
}

/**
 * Formate une date ISO en français (ex: "2 décembre 2026").
 */
export function formatDateFr(isoDate: string): string {
  try {
    const d = new Date(isoDate);
    if (isNaN(d.getTime())) {
      return isoDate;
    }
    return new Intl.DateTimeFormat("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(d);
  } catch {
    return isoDate;
  }
}

/**
 * Formate une durée exprimée en minutes sous la forme canonique 'X h YY min'.
 * Exemple: 450 -> '7 h 30 min', 45 -> '0 h 45 min', 1200 -> '20 h 00 min'.
 */
export function formatDuration(minutes: number): string {
  const safeMinutes = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safeMinutes / 60);
  const remainingMins = safeMinutes % 60;
  return `${hours} h ${String(remainingMins).padStart(2, "0")} min`;
}

/**
 * Formate le temps restant vers les 20 heures.
 * Renvoie '0 h restante' si nul ou négatif, sinon la durée formatée.
 */
export function formatRemaining(minutes: number): string {
  if (minutes <= 0) {
    return "0 h restante";
  }
  return formatDuration(minutes);
}

/**
 * Génère dynamiquement l'intitulé du badge honorifique pour une compétence.
 */
export function formatBadgeTitle(skillName: string): string {
  return `Débutant en ${skillName}`;
}

/**
 * Calcule l'ensemble des indicateurs arithmétiques de progression vers les 20 heures.
 */
export function calculateProgress(totalMinutes: number): ProgressCalculation {
  const safeTotal = Math.max(0, Math.round(totalMinutes));
  const remainingMinutes = Math.max(0, TARGET_MINUTES - safeTotal);
  const percentage = Number(((safeTotal / TARGET_MINUTES) * 100).toFixed(1));
  const clampedPercentage = Math.min(100, (safeTotal / TARGET_MINUTES) * 100);
  const formattedTotal = formatDuration(safeTotal);
  const formattedRemaining = formatRemaining(remainingMinutes);

  return {
    totalMinutes: safeTotal,
    targetMinutes: TARGET_MINUTES,
    remainingMinutes,
    percentage,
    clampedPercentage,
    formattedTotal,
    formattedRemaining,
  };
}

export interface SkillValidationErrors {
  name?: string;
  description?: string;
}

export function validateSkillInput(input: {
  name?: unknown;
  description?: unknown;
}): { isValid: boolean; errors: SkillValidationErrors; name: string; description: string | null } {
  const errors: SkillValidationErrors = {};
  const rawName = typeof input.name === "string" ? input.name.trim() : "";
  const rawDesc = typeof input.description === "string" ? input.description.trim() : "";

  if (rawName.length === 0) {
    errors.name = "Le nom de la compétence est requis.";
  } else if (rawName.length > 120) {
    errors.name = "Le nom de la compétence ne peut pas dépasser 120 caractères.";
  }

  if (rawDesc.length > 1000) {
    errors.description = "La description ne peut pas dépasser 1000 caractères.";
  }

  const isValid = Object.keys(errors).length === 0;
  return {
    isValid,
    errors,
    name: rawName,
    description: rawDesc.length > 0 ? rawDesc : null,
  };
}

/**
 * Logique métier de création d'une nouvelle compétence.
 */
export function createSkillService(
  userId: string,
  input: { name?: unknown; description?: unknown }
):
  | { success: true; skill: Skill }
  | { success: false; errors: SkillValidationErrors; values: { name: string; description: string } } {
  const validation = validateSkillInput(input);
  if (!validation.isValid) {
    return {
      success: false,
      errors: validation.errors,
      values: {
        name: typeof input.name === "string" ? input.name : "",
        description: typeof input.description === "string" ? input.description : "",
      },
    };
  }

  const skill = createSkill(userId, {
    name: validation.name,
    description: validation.description,
  });

  return { success: true, skill };
}

/**
 * Récupère une compétence pour affichage dans le formulaire de modification.
 */
export function getSkillForEditService(skillId: string, userId: string): Skill | null {
  return findSkillByIdAndUserId(skillId, userId);
}

/**
 * Logique métier de mise à jour d'une compétence existante.
 */
export function updateSkillService(
  skillId: string,
  userId: string,
  input: { name?: unknown; description?: unknown }
) {
  const existing = findSkillByIdAndUserId(skillId, userId);
  if (!existing) {
    return { notFound: true as const };
  }

  const validation = validateSkillInput(input);
  if (!validation.isValid) {
    return {
      notFound: false as const,
      success: false as const,
      skill: existing,
      errors: validation.errors,
      values: {
        name: typeof input.name === "string" ? input.name : existing.name,
        description:
          typeof input.description === "string" ? input.description : existing.description ?? "",
      },
    };
  }

  const updated = updateSkill(skillId, userId, {
    name: validation.name,
    description: validation.description,
  });

  return {
    notFound: false as const,
    success: true as const,
    skill: updated!,
  };
}

/**
 * Récupère les données requises pour l'écran de confirmation de suppression.
 */
export function getSkillForDeleteService(skillId: string, userId: string) {
  const skill = findSkillByIdAndUserId(skillId, userId);
  if (!skill) {
    return null;
  }
  const sessions = listPracticeSessionsBySkillId(skill.id);
  return {
    skill,
    sessionCount: sessions.length,
  };
}

/**
 * Supprime définitivement une compétence et ses données associées (cascade SQLite).
 */
export function deleteSkillService(skillId: string, userId: string): boolean {
  const skill = findSkillByIdAndUserId(skillId, userId);
  if (!skill) {
    return false;
  }
  return deleteSkill(skillId, userId);
}

/**
 * Construit le résumé de progression pour une compétence.
 */
export function buildProgressSummary(
  skill: Skill,
  totalMinutes: number,
  sessionCount: number,
  badge: Badge | null
): SkillProgressSummary {
  const calc = calculateProgress(totalMinutes);
  const isBadgeUnlocked = badge !== null;

  return {
    skillId: skill.id,
    ...calc,
    isBadgeUnlocked,
    badge: badge
      ? {
          id: badge.id,
          title: formatBadgeTitle(skill.name),
          unlockedAt: badge.unlockedAt,
          formattedUnlockedDate: formatDateFr(badge.unlockedAt),
        }
      : undefined,
    sessionCount,
  };
}

/**
 * Récupère la liste des compétences d'un utilisateur avec leur progression et badges.
 */
export function listUserSkillsService(userId: string) {
  const skills = listSkillsByUserId(userId);

  return skills.map((skill) => {
    const badge = findBadgeBySkillId(skill.id);
    const totalMinutes = sumPracticeMinutesBySkillId(skill.id);
    const sessions = listPracticeSessionsBySkillId(skill.id);
    const progress = buildProgressSummary(skill, totalMinutes, sessions.length, badge);

    return {
      id: skill.id,
      name: skill.name,
      description: skill.description,
      totalMinutes: progress.totalMinutes,
      remainingMinutes: progress.remainingMinutes,
      percentage: progress.percentage,
      clampedPercentage: progress.clampedPercentage,
      formattedTotal: progress.formattedTotal,
      formattedRemaining: progress.formattedRemaining,
      isBadgeUnlocked: progress.isBadgeUnlocked,
      badgeTitle: progress.badge?.title,
    };
  });
}

/**
 * Récupère la fiche détaillée d'une compétence pour un utilisateur donné (HTTP 404 si tiers ou inexistant).
 */
export function getSkillDetailService(skillId: string, userId: string) {
  const skill = findSkillByIdAndUserId(skillId, userId);
  if (!skill) {
    return null;
  }

  const badge = findBadgeBySkillId(skill.id);
  const totalMinutes = sumPracticeMinutesBySkillId(skill.id);
  const rawSessions = listPracticeSessionsBySkillId(skill.id);
  const progress = buildProgressSummary(skill, totalMinutes, rawSessions.length, badge);

  const sessions = rawSessions.map((s) => ({
    id: s.id,
    durationMinutes: s.durationMinutes,
    formattedDuration: formatDuration(s.durationMinutes),
    sessionDate: s.sessionDate,
    formattedDate: formatDateFr(s.sessionDate),
    notes: s.notes,
  }));

  return {
    skill,
    progress,
    sessions,
  };
}

export interface SessionValidationErrors {
  hours?: string;
  minutes?: string;
  duration?: string;
  session_date?: string;
  notes?: string;
}

export function validateSessionInput(input: {
  hours?: unknown;
  minutes?: unknown;
  session_date?: unknown;
  notes?: unknown;
}): {
  isValid: boolean;
  errors: SessionValidationErrors;
  durationMinutes: number;
  sessionDate: string;
  notes: string | null;
} {
  const errors: SessionValidationErrors = {};

  const rawHours = String(input.hours ?? "").trim();
  const rawMinutes = String(input.minutes ?? "").trim();
  const rawDate = typeof input.session_date === "string" ? input.session_date.trim() : "";
  const rawNotes = typeof input.notes === "string" ? input.notes.trim() : "";

  const parsedHours = Number(rawHours);
  const parsedMinutes = Number(rawMinutes);

  let hoursValid = true;
  let minutesValid = true;

  if (rawHours === "" || isNaN(parsedHours) || !Number.isInteger(parsedHours) || parsedHours < 0 || parsedHours > 24) {
    errors.hours = "Le nombre d'heures est invalide.";
    hoursValid = false;
  }

  if (rawMinutes === "" || isNaN(parsedMinutes) || !Number.isInteger(parsedMinutes) || parsedMinutes < 0 || parsedMinutes > 59) {
    errors.minutes = "Le nombre de minutes doit être compris entre 0 et 59.";
    minutesValid = false;
  }

  const durationMinutes = (hoursValid ? parsedHours : 0) * 60 + (minutesValid ? parsedMinutes : 0);

  if (hoursValid && minutesValid) {
    if (durationMinutes <= 0) {
      errors.duration = "La durée de la séance doit être strictement supérieure à zéro.";
    } else if (durationMinutes > 1440) {
      errors.duration = "La durée d'une séance ne peut pas dépasser 24 heures.";
    }
  }

  // Validation date ISO YYYY-MM-DD
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(rawDate)) {
    errors.session_date = "La date de la séance est requise et doit être valide.";
  } else {
    const d = new Date(rawDate + "T00:00:00.000Z");
    if (isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== rawDate) {
      errors.session_date = "La date de la séance est requise et doit être valide.";
    } else {
      const todayUtc = new Date().toISOString().slice(0, 10);
      if (rawDate > todayUtc) {
        errors.session_date = "La date de la séance ne peut pas être située dans le futur.";
      } else if (rawDate < "2020-01-01") {
        errors.session_date = "La date de la séance est trop ancienne.";
      }
    }
  }

  if (rawNotes.length > 1000) {
    errors.notes = "Les notes ne peuvent pas dépasser 1000 caractères.";
  }

  const isValid = Object.keys(errors).length === 0;

  return {
    isValid,
    errors,
    durationMinutes,
    sessionDate: rawDate,
    notes: rawNotes.length > 0 ? rawNotes : null,
  };
}

/**
 * Ajoute une séance de pratique pour une compétence appartenant à userId.
 */
export function addPracticeSessionService(
  skillId: string,
  userId: string,
  input: {
    hours?: unknown;
    minutes?: unknown;
    session_date?: unknown;
    notes?: unknown;
  }
) {
  const skill = findSkillByIdAndUserId(skillId, userId);
  if (!skill) {
    return { notFound: true as const };
  }

  const validation = validateSessionInput(input);
  if (!validation.isValid) {
    return {
      notFound: false as const,
      success: false as const,
      errors: validation.errors,
      values: {
        hours: typeof input.hours === "string" || typeof input.hours === "number" ? input.hours : "",
        minutes: typeof input.minutes === "string" || typeof input.minutes === "number" ? input.minutes : "",
        session_date: typeof input.session_date === "string" ? input.session_date : "",
        notes: typeof input.notes === "string" ? input.notes : "",
      },
    };
  }

  const session = createPracticeSession(skill.id, {
    durationMinutes: validation.durationMinutes,
    sessionDate: validation.sessionDate,
    notes: validation.notes,
  });

  // Vérifier si le cap des 20h (72 000s / 1200 min) est franchi pour attribuer le badge de manière pérenne
  const totalSeconds = sumPracticeSecondsBySkillId(skill.id);
  if (totalSeconds >= TARGET_FOCUS_SECONDS && !hasBadge(skill.id)) {
    createBadge(skill.id);
  }

  return {
    notFound: false as const,
    success: true as const,
    session,
  };
}

export interface FocusSessionInput {
  client_session_id?: unknown;
  duration_seconds?: unknown;
  notes?: unknown;
  session_mode?: unknown;
  pomodoro_format?: unknown;
  completed_cycles?: unknown;
  target_cycles?: unknown;
  break_duration_seconds?: unknown;
}

/**
 * Enregistre une séance issue du minuteur Focus de façon strictement idempotente (SC-003, FR-017, FR-018).
 */
export function addFocusSessionService(
  skillId: string,
  userId: string,
  input: FocusSessionInput
):
  | { notFound: true; success: false; status?: never; error?: never }
  | { notFound: false; success: false; status: 422; error: string }
  | { notFound: false; success: true; session: PracticeSession; idempotent: boolean } {
  const skill = findSkillByIdAndUserId(skillId, userId);
  if (!skill) {
    return { notFound: true, success: false };
  }

  const rawClientSessionId =
    typeof input.client_session_id === "string" ? input.client_session_id.trim() : "";
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(rawClientSessionId)) {
    return {
      notFound: false,
      success: false,
      status: 422,
      error: "Identifiant de session invalide.",
    };
  }

  // Idempotence : si la séance a déjà été enregistrée pour ce clientSessionId
  const existingSession = findPracticeSessionByClientSessionId(rawClientSessionId);
  if (existingSession) {
    return {
      notFound: false,
      success: true,
      session: existingSession,
      idempotent: true,
    };
  }

  const rawDurationSeconds = Number(input.duration_seconds);
  if (isNaN(rawDurationSeconds) || !Number.isInteger(rawDurationSeconds)) {
    return {
      notFound: false,
      success: false,
      status: 422,
      error: "La durée de travail doit être un nombre entier de secondes.",
    };
  }

  if (rawDurationSeconds < 60) {
    return {
      notFound: false,
      success: false,
      status: 422,
      error:
        "Une séance de travail nécessite au moins 1 minute de pratique effective pour être enregistrée.",
    };
  }

  if (rawDurationSeconds > 86400) {
    return {
      notFound: false,
      success: false,
      status: 422,
      error: "La durée d'une séance ne peut pas dépasser 24 heures (86 400 secondes).",
    };
  }

  const rawNotes = typeof input.notes === "string" ? input.notes.trim() : "";
  const notes = rawNotes.length > 0 ? rawNotes.slice(0, 1000) : null;

  const sessionMode = input.session_mode === "POMODORO" ? "POMODORO" : "CLASSIC";
  const pomodoroFormat = typeof input.pomodoro_format === "string" && input.pomodoro_format.trim().length > 0
    ? input.pomodoro_format.trim()
    : null;
  const completedCycles = typeof input.completed_cycles === "number" || typeof input.completed_cycles === "string"
    ? Math.max(0, Math.floor(Number(input.completed_cycles) || 0))
    : 0;
  const targetCycles = typeof input.target_cycles === "number" || typeof input.target_cycles === "string"
    ? Math.max(1, Math.floor(Number(input.target_cycles) || 0)) || null
    : null;
  const breakDurationSeconds = typeof input.break_duration_seconds === "number" || typeof input.break_duration_seconds === "string"
    ? Math.max(0, Math.floor(Number(input.break_duration_seconds) || 0))
    : 0;

  const session = createFocusPracticeSession(skill.id, {
    durationSeconds: rawDurationSeconds,
    clientSessionId: rawClientSessionId,
    notes,
    sessionMode,
    pomodoroFormat,
    completedCycles,
    targetCycles,
    breakDurationSeconds,
  });

  // Déblocage automatique du badge si cap de 72 000 secondes (20h) atteint
  const totalSeconds = sumPracticeSecondsBySkillId(skill.id);
  if (totalSeconds >= TARGET_FOCUS_SECONDS && !hasBadge(skill.id)) {
    createBadge(skill.id);
  }

  return {
    notFound: false,
    success: true,
    session,
    idempotent: false,
  };
}

/**
 * Récupère une séance et sa compétence parente pour affichage dans le formulaire d'édition.
 */
export function getPracticeSessionForEditService(
  skillId: string,
  sessionId: string,
  userId: string
) {
  const skill = findSkillByIdAndUserId(skillId, userId);
  if (!skill) {
    return null;
  }

  const session = findPracticeSessionById(sessionId);
  if (!session || session.skillId !== skill.id) {
    return null;
  }

  return { skill, session };
}

/**
 * Met à jour une séance de pratique existante.
 */
export function updatePracticeSessionService(
  skillId: string,
  sessionId: string,
  userId: string,
  input: {
    hours?: unknown;
    minutes?: unknown;
    session_date?: unknown;
    notes?: unknown;
  }
) {
  const editData = getPracticeSessionForEditService(skillId, sessionId, userId);
  if (!editData) {
    return { notFound: true as const };
  }

  const validation = validateSessionInput(input);
  if (!validation.isValid) {
    return {
      notFound: false as const,
      success: false as const,
      errors: validation.errors,
      skill: editData.skill,
      session: editData.session,
      values: {
        hours: typeof input.hours === "string" || typeof input.hours === "number" ? input.hours : "",
        minutes: typeof input.minutes === "string" || typeof input.minutes === "number" ? input.minutes : "",
        session_date: typeof input.session_date === "string" ? input.session_date : "",
        notes: typeof input.notes === "string" ? input.notes : "",
      },
    };
  }

  const updatedSession = updatePracticeSession(sessionId, {
    durationMinutes: validation.durationMinutes,
    sessionDate: validation.sessionDate,
    notes: validation.notes,
  });

  // Vérification de déblocage du badge si le cumul atteint 72 000s (20h)
  const totalSeconds = sumPracticeSecondsBySkillId(editData.skill.id);
  if (totalSeconds >= TARGET_FOCUS_SECONDS && !hasBadge(editData.skill.id)) {
    createBadge(editData.skill.id);
  }

  return {
    notFound: false as const,
    success: true as const,
    session: updatedSession,
  };
}

/**
 * Supprime une séance de pratique.
 */
export function deletePracticeSessionService(
  skillId: string,
  sessionId: string,
  userId: string
): boolean {
  const editData = getPracticeSessionForEditService(skillId, sessionId, userId);
  if (!editData) {
    return false;
  }

  return deletePracticeSession(sessionId);
}
