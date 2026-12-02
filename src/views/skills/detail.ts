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
    <section class="celebration-box" aria-label="Badge d'accomplissement" style="border: 1.5px solid var(--trait); background-color: var(--sable); border-radius: var(--rayon-bouton); padding: var(--espace-3); margin-bottom: var(--espace-3); text-align: center;">
      <div style="margin: 0 auto var(--espace-2); max-width: 220px;">${getMascotSvg()}</div>
      <h2 style="font-size: 20px; margin-bottom: var(--espace-1);">Félicitations ! Cap des 20 heures franchi</h2>
      <p style="margin-bottom: var(--espace-2);">Vous avez complété 20 heures de pratique délibérée et débloqué le badge officiel :</p>
      <div style="display: inline-block; background-color: var(--fond); border: 1.5px solid var(--charbon); border-radius: var(--rayon-bouton); padding: var(--espace-1) var(--espace-2); margin-bottom: var(--espace-2);">
        <strong style="font-size: var(--taille-interface);">${escapeHtml(progress.badge?.title ?? `Débutant en ${skill.name}`)}</strong>
      </div>
      <p style="font-size: var(--taille-indication); color: var(--texte-secondaire); margin: 0;">
        ${escapeHtml(progress.badge?.formattedUnlockedDate ? `Obtenu le ${progress.badge.formattedUnlockedDate}` : "Badge pérenne acquis à vie")}
      </p>
    </section>
  `
    : "";

  const sessionsListHtml = sessions.length > 0
    ? `
    <ul class="sessions-list" style="list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--espace-2);">
      ${sessions
        .map(
          (s) => `
        <li style="border-bottom: 1px solid var(--trait); padding-bottom: var(--espace-2); display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: var(--espace-1);">
          <div>
            <strong style="font-family: var(--police-chiffres); font-size: var(--taille-texte);">${escapeHtml(s.formattedDuration)}</strong>
            <span style="color: var(--texte-secondaire); margin-left: var(--espace-1);">&mdash; ${escapeHtml(s.formattedDate)}</span>
            ${
              s.notes
                ? `<p style="margin: var(--espace-1) 0 0; font-size: var(--taille-indication); color: var(--texte);">${escapeHtml(s.notes)}</p>`
                : ""
            }
          </div>
          <div>
            <a href="/competences/${escapeHtml(skill.id)}/seances/${escapeHtml(s.id)}/modifier" class="btn btn-secondary" style="padding: 2px 8px; font-size: var(--taille-indication);">Modifier</a>
          </div>
        </li>
      `
        )
        .join("")}
    </ul>
  `
    : `<p style="color: var(--texte-secondaire);">Aucune séance enregistrée pour l'instant. Utilisez le formulaire ci-dessous pour consigner votre première session de travail.</p>`;

  const content = `
    <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: var(--espace-2); flex-wrap: wrap; margin-bottom: var(--espace-2);">
      <div>
        <nav aria-label="Fil d'Ariane" style="font-size: var(--taille-indication); margin-bottom: var(--espace-1);">
          <a href="/competences" class="nav-link" style="color: var(--texte-secondaire);">&larr; Retour aux compétences</a>
        </nav>
        <h1 style="margin-bottom: var(--espace-1);">${escapeHtml(skill.name)}</h1>
      </div>
      <div class="skill-header-actions" style="display: flex; gap: var(--espace-1); align-items: center; flex-wrap: wrap;">
        <a href="/competences/${escapeHtml(skill.id)}/focus" class="btn btn-primary btn-focus-launch">Démarrer une session Focus</a>
        <a href="/competences/${escapeHtml(skill.id)}/modifier" class="btn btn-secondary">Modifier</a>
        <a href="/competences/${escapeHtml(skill.id)}/supprimer" class="btn btn-secondary" style="color: var(--charbon);">Supprimer</a>
      </div>
    </div>

    ${
      skill.description
        ? `<p style="color: var(--texte-secondaire); margin-bottom: var(--espace-3);">${escapeHtml(skill.description)}</p>`
        : ""
    }

    ${celebrationHtml}

    <section aria-label="Progression vers les 20 heures" style="margin-bottom: var(--espace-4);">
      <h2>Progression vers 20 heures</h2>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: var(--espace-2); margin-bottom: var(--espace-2);">
        <div>
          <span style="font-size: var(--taille-indication); color: var(--texte-secondaire); display: block;">Temps cumulé</span>
          <strong style="font-family: var(--police-chiffres); font-size: 28px; line-height: 1.2;">${escapeHtml(progress.formattedTotal)}</strong>
        </div>
        <div>
          <span style="font-size: var(--taille-indication); color: var(--texte-secondaire); display: block;">Temps restant</span>
          <strong style="font-family: var(--police-chiffres); font-size: 28px; line-height: 1.2;">${escapeHtml(progress.formattedRemaining)}</strong>
        </div>
        <div>
          <span style="font-size: var(--taille-indication); color: var(--texte-secondaire); display: block;">Avancement</span>
          <strong style="font-family: var(--police-chiffres); font-size: 28px; line-height: 1.2;">${progress.percentage.toFixed(1).replace(".", ",")}&nbsp;%</strong>
        </div>
      </div>

      <div
        class="progress-bar-container"
        role="progressbar"
        aria-valuenow="${hoursAriaNow}"
        aria-valuemin="0"
        aria-valuemax="20"
        aria-label="Progression vers 20 heures"
        style="width: 100%; height: 12px; background-color: var(--sable); border-radius: 6px; overflow: hidden;"
      >
        <div
          class="progress-bar-fill"
          style="width: ${progress.clampedPercentage}%; height: 100%; background-color: var(--orange); transition: width var(--duree-transition) ease;"
        ></div>
      </div>
    </section>

    <hr class="separator">

    <section aria-label="Enregistrer une séance de pratique" style="margin-bottom: var(--espace-4);">
      <h2>Consigner une séance</h2>
      <form method="POST" action="/competences/${escapeHtml(skill.id)}/seances" novalidate>
        ${renderCsrfInput(state.csrfToken)}

        <div style="display: flex; gap: var(--espace-2); flex-wrap: wrap;">
          <div class="form-group" style="flex: 1; min-width: 120px;">
            <label for="hours">Heures</label>
            <input
              type="number"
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

          <div class="form-group" style="flex: 1; min-width: 120px;">
            <label for="minutes">Minutes</label>
            <input
              type="number"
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

          <div class="form-group" style="flex: 2; min-width: 180px;">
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
            placeholder="Exercices effectués, points de grammaire abordés, difficultés rencontrées..."
            ${notesError ? 'aria-describedby="notes-error" aria-invalid="true"' : ""}
          >${notesVal}</textarea>
          <small>Jusqu'à 1000 caractères.</small>
          ${
            notesError
              ? `<div id="notes-error" role="alert" class="field-error">${escapeHtml(notesError)}</div>`
              : ""
          }
        </div>

        <button type="submit" class="btn btn-primary">Enregistrer la séance</button>
      </form>
    </section>

    <hr class="separator">

    <section aria-label="Historique des séances">
      <h2>Historique des séances (${sessions.length})</h2>
      ${sessionsListHtml}
    </section>
  `;

  return renderLayout({
    title: skill.name,
    content,
    currentUser: state.currentUser,
    csrfToken: state.csrfToken,
  });
}
