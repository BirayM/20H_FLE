import fs from "node:fs";
import path from "node:path";
import { renderCsrfInput } from "../common/csrf.js";
import { escapeHtml, renderLayout } from "../common/layout.js";

export interface DetailSessionItem {
  readonly id: string;
  readonly durationMinutes: number;
  readonly formattedDuration: string;
  readonly sessionDate: string;
  readonly formattedDate: string;
  readonly notes: string | null;
}

export interface SkillDetailState {
  readonly skill: {
    readonly id: string;
    readonly name: string;
    readonly description: string | null;
  };
  readonly progress: {
    readonly totalMinutes: number;
    readonly remainingMinutes: number;
    readonly percentage: number;
    readonly clampedPercentage: number;
    readonly formattedTotal: string;
    readonly formattedRemaining: string;
    readonly isBadgeUnlocked: boolean;
    readonly badge?: {
      readonly id: string;
      readonly title: string;
      readonly unlockedAt: string;
      readonly formattedUnlockedDate: string;
    };
  };
  readonly sessions: readonly DetailSessionItem[];
  readonly formValues?: {
    readonly hours?: number | string;
    readonly minutes?: number | string;
    readonly session_date?: string;
    readonly notes?: string | null;
  };
  readonly formErrors?: {
    readonly hours?: string;
    readonly minutes?: string;
    readonly duration?: string;
    readonly session_date?: string;
    readonly notes?: string;
  };
  readonly csrfToken: string;
  readonly currentUser?: { readonly email: string } | null;
  readonly theme?: "light" | "dark";
}

let cachedMascotSvg: string | null = null;

function getMascotSvg(): string {
  if (cachedMascotSvg) {
    return cachedMascotSvg;
  }
  try {
    const svgPath = path.join(process.cwd(), "design", "mascot", "sommeil.svg");
    cachedMascotSvg = fs.readFileSync(svgPath, "utf-8");
    return cachedMascotSvg;
  } catch {
    return "";
  }
}

/**
 * Vue SSR de la fiche détaillée d'une compétence (GET /competences/:id).
 */
export function renderSkillDetailPage(state: SkillDetailState): string {
  const { skill, progress, sessions } = state;
  const hoursAriaNow = Math.min(20, Math.round((progress.totalMinutes / 60) * 10) / 10);

  // Valeurs par défaut du formulaire de séance
  const todayUtc = new Date().toISOString().slice(0, 10);
  const hoursVal = state.formValues?.hours !== undefined ? String(state.formValues.hours) : "0";
  const minutesVal = state.formValues?.minutes !== undefined ? String(state.formValues.minutes) : "30";
  const sessionDateVal = state.formValues?.session_date ?? todayUtc;
  const notesVal = escapeHtml(state.formValues?.notes ?? "");

  const durationError = state.formErrors?.duration || state.formErrors?.hours || state.formErrors?.minutes;
  const dateError = state.formErrors?.session_date;
  const notesError = state.formErrors?.notes;

  const celebrationHtml = progress.isBadgeUnlocked
    ? `
    <section class="celebration-box" aria-label="Badge d'accomplissement">
      <div class="celebration-mascot">${getMascotSvg()}</div>
      <div class="celebration-body">
        <h2>Félicitations ! Cap des 20 heures franchi</h2>
        <p>Vous avez complété 20 heures de pratique délibérée et débloqué le badge officiel :</p>
        <div class="celebration-badge">
          <strong>${escapeHtml(progress.badge?.title ?? `Débutant en ${skill.name}`)}</strong>
        </div>
        <p class="celebration-meta">
          ${escapeHtml(progress.badge?.formattedUnlockedDate ? `Obtenu le ${progress.badge.formattedUnlockedDate}` : "Badge pérenne acquis à vie")}
        </p>
      </div>
    </section>
  `
    : "";

  const sessionsListHtml = sessions.length > 0
    ? `
    <ul class="sessions-list">
      ${sessions
        .map(
          (s) => `
        <li class="session-row">
          <div class="session-row-main">
            <div class="session-row-head">
              <strong class="session-row-duration" style="font-family: var(--police-chiffres);">${escapeHtml(s.formattedDuration)}</strong>
              <span class="session-row-date">${escapeHtml(s.formattedDate)}</span>
            </div>
            ${
              s.notes
                ? `<p class="session-row-notes">${escapeHtml(s.notes)}</p>`
                : ""
            }
          </div>
          <div class="session-row-actions">
            <a href="/competences/${escapeHtml(skill.id)}/seances/${escapeHtml(s.id)}/modifier" class="btn btn-secondary btn-compact">Modifier</a>
          </div>
        </li>
      `
        )
        .join("")}
    </ul>
  `
    : `<div class="empty-state"><p class="empty-state-copy">Aucune séance enregistrée pour l'instant. Utilisez le formulaire dédié ou lancez le minuteur Focus pour consigner votre première session de travail.</p></div>`;

  const content = `
    <header class="page-header">
      <div class="page-header-copy">
        <nav aria-label="Fil d'Ariane" class="breadcrumb">
          <a href="/competences" class="breadcrumb-link">&larr; Retour aux compétences</a>
        </nav>
        <h1>${escapeHtml(skill.name)}</h1>
        ${
          skill.description
            ? `<p class="page-lead">${escapeHtml(skill.description)}</p>`
            : ""
        }
      </div>
      <div class="page-header-actions skill-header-actions">
        <a href="/competences/${escapeHtml(skill.id)}/focus" class="btn btn-primary btn-focus-launch">Démarrer une session Focus</a>
        <a href="/competences/${escapeHtml(skill.id)}/modifier" class="btn btn-secondary">Modifier</a>
        <a href="/competences/${escapeHtml(skill.id)}/supprimer" class="btn btn-ghost">Supprimer</a>
      </div>
    </header>

    ${celebrationHtml}

    <section class="detail-progress" aria-label="Progression vers les 20 heures">
      <span class="page-eyebrow">Progression vers 20 heures</span>
      <div class="metrics-grid">
        <div class="metric-item">
          <span class="metric-label">Temps cumulé</span>
          <strong class="metric-value" style="font-family: var(--police-chiffres);">${escapeHtml(progress.formattedTotal)}</strong>
        </div>
        <div class="metric-item">
          <span class="metric-label">Temps restant</span>
          <strong class="metric-value" style="font-family: var(--police-chiffres);">${escapeHtml(progress.formattedRemaining)}</strong>
        </div>
        <div class="metric-item">
          <span class="metric-label">Avancement</span>
          <strong class="metric-value" style="font-family: var(--police-chiffres);">${progress.percentage.toFixed(1).replace(".", ",")}&nbsp;%</strong>
        </div>
      </div>

      <div
        class="progress-bar-container progress-bar-lg"
        role="progressbar"
        aria-valuenow="${hoursAriaNow}"
        aria-valuemin="0"
        aria-valuemax="20"
        aria-label="Progression vers 20 heures"
      >
        <div
          class="progress-bar-fill"
          style="width: ${progress.clampedPercentage}%;"
        ></div>
      </div>
    </section>

    <div class="detail-workspace">
      <section class="detail-sessions" aria-label="Historique des séances">
        <h2>Historique des séances (${sessions.length})</h2>
        ${sessionsListHtml}
      </section>

      <section id="ajouter-seance" class="detail-session-form" aria-label="Enregistrer une séance de pratique">
        <h2>Consigner une séance</h2>
        <form method="POST" action="/competences/${escapeHtml(skill.id)}/seances" novalidate>
          ${renderCsrfInput(state.csrfToken)}

          <div class="form-row form-row-duration">
            <div class="form-group">
              <label for="hours">Heures</label>
              <input
                type="number"
                inputmode="numeric"
                id="hours"
                name="hours"
                min="0"
                max="24"
                step="1"
                value="${escapeHtml(hoursVal)}"
                required
                ${durationError ? 'aria-describedby="duration-error" aria-invalid="true"' : ""}
              >
            </div>

            <div class="form-group">
              <label for="minutes">Minutes</label>
              <input
                type="number"
                inputmode="numeric"
                id="minutes"
                name="minutes"
                min="0"
                max="59"
                step="1"
                value="${escapeHtml(minutesVal)}"
                required
                ${durationError ? 'aria-describedby="duration-error" aria-invalid="true"' : ""}
              >
            </div>
          </div>

          <div class="form-group">
            <label for="session_date">Date de la séance</label>
            <input
              type="date"
              id="session_date"
              name="session_date"
              value="${escapeHtml(sessionDateVal)}"
              required
              ${dateError ? 'aria-describedby="date-error" aria-invalid="true"' : ""}
            >
          </div>

          ${
            durationError
              ? `<div id="duration-error" role="alert" class="field-error">${escapeHtml(durationError)}</div>`
              : ""
          }
          ${
            dateError
              ? `<div id="date-error" role="alert" class="field-error">${escapeHtml(dateError)}</div>`
              : ""
          }

          <div class="form-group">
            <label for="notes">Notes d'apprentissage (facultatif)</label>
            <textarea
              id="notes"
              name="notes"
              rows="3"
              maxlength="1000"
              placeholder="Détails du travail effectué, points travaillés, difficultés surmontées..."
              ${notesError ? 'aria-describedby="notes-error" aria-invalid="true"' : ""}
            >${notesVal}</textarea>
            <small>Jusqu'à 1000 caractères.</small>
            ${
              notesError
                ? `<div id="notes-error" role="alert" class="field-error">${escapeHtml(notesError)}</div>`
                : ""
            }
          </div>

          <div class="form-actions">
            <button type="submit" class="btn btn-primary">Enregistrer la séance</button>
          </div>
        </form>
      </section>
    </div>
  `;

  return renderLayout({
    title: skill.name,
    content,
    currentUser: state.currentUser,
    csrfToken: state.csrfToken,
    theme: state.theme,
  });
}
