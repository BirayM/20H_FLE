import { renderCsrfInput } from "../common/csrf.js";
import { escapeHtml, renderLayout } from "../common/layout.js";

export interface SessionFormState {
  readonly skill: {
    readonly id: string;
    readonly name: string;
  };
  readonly session: {
    readonly id: string;
    readonly durationMinutes: number;
    readonly sessionDate: string;
    readonly notes: string | null;
  };
  readonly values?: {
    readonly hours?: number | string;
    readonly minutes?: number | string;
    readonly session_date?: string;
    readonly notes?: string | null;
  };
  readonly errors?: {
    readonly hours?: string;
    readonly minutes?: string;
    readonly duration?: string;
    readonly session_date?: string;
    readonly notes?: string;
  };
  readonly csrfToken: string;
  readonly currentUser?: { readonly email: string } | null;
}

/**
 * Vue SSR d'édition et suppression d'une séance de pratique (0% JS client).
 */
export function renderSessionFormPage(state: SessionFormState): string {
  const { skill, session } = state;

  const defaultHours = Math.floor(session.durationMinutes / 60);
  const defaultMinutes = session.durationMinutes % 60;

  const hoursVal = state.values?.hours !== undefined ? String(state.values.hours) : String(defaultHours);
  const minutesVal = state.values?.minutes !== undefined ? String(state.values.minutes) : String(defaultMinutes);
  const dateVal = state.values?.session_date ?? session.sessionDate;
  const notesVal = escapeHtml(state.values?.notes !== undefined ? state.values.notes ?? "" : session.notes ?? "");

  const durationError = state.errors?.duration || state.errors?.hours || state.errors?.minutes;
  const dateError = state.errors?.session_date;
  const notesError = state.errors?.notes;

  const content = `
    <div class="editorial-split">
      <div class="editorial-intro">
        <nav aria-label="Fil d'Ariane" class="breadcrumb">
          <a href="/competences/${escapeHtml(skill.id)}" class="breadcrumb-link">&larr; Retour à ${escapeHtml(skill.name)}</a>
        </nav>
        <h1>Modifier la séance</h1>
        <p class="page-lead">Ajustez la durée, la date ou vos notes pour cette séance de pratique.</p>
      </div>

      <div class="editorial-body">
        <form method="POST" action="/competences/${escapeHtml(skill.id)}/seances/${escapeHtml(session.id)}/modifier" novalidate>
          ${renderCsrfInput(state.csrfToken)}

          <div class="form-row form-row-session">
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

            <div class="form-group">
              <label for="session_date">Date de la séance</label>
              <input
                type="date"
                id="session_date"
                name="session_date"
                value="${escapeHtml(dateVal)}"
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
              placeholder="Détails du travail effectué..."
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
            <button type="submit" class="btn btn-primary">Enregistrer les modifications</button>
            <a href="/competences/${escapeHtml(skill.id)}" class="btn btn-secondary">Annuler</a>
          </div>
        </form>

        <section class="danger-zone" aria-label="Suppression de la séance">
          <h2>Supprimer cette séance</h2>
          <p>Cette action déduira immédiatement les minutes correspondantes de votre cumul d'apprentissage.</p>

          <form method="POST" action="/competences/${escapeHtml(skill.id)}/seances/${escapeHtml(session.id)}/supprimer">
            ${renderCsrfInput(state.csrfToken)}
            <button type="submit" class="btn btn-secondary">Supprimer définitivement cette séance</button>
          </form>
        </section>
      </div>
    </div>
  `;

  return renderLayout({
    title: `Modifier séance - ${skill.name}`,
    content,
    currentUser: state.currentUser,
    csrfToken: state.csrfToken,
  });
}
