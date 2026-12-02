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
    <nav aria-label="Fil d'Ariane" style="font-size: var(--taille-indication); margin-bottom: var(--espace-1);">
      <a href="/competences/${escapeHtml(skill.id)}" class="nav-link" style="color: var(--texte-secondaire);">&larr; Retour à ${escapeHtml(skill.name)}</a>
    </nav>

    <h1>Modifier la séance</h1>
    <p>Ajustez la durée, la date ou vos notes pour cette séance de pratique.</p>

    <form method="POST" action="/competences/${escapeHtml(skill.id)}/seances/${escapeHtml(session.id)}/modifier" novalidate>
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

      <div style="display: flex; gap: var(--espace-2); align-items: center; margin-top: var(--espace-3);">
        <button type="submit" class="btn btn-primary">Enregistrer les modifications</button>
        <a href="/competences/${escapeHtml(skill.id)}" class="btn btn-secondary">Annuler</a>
      </div>
    </form>

    <hr class="separator" style="margin: var(--espace-4) 0;">

    <section aria-label="Suppression de la séance" style="border: 1px solid var(--trait); border-radius: var(--rayon-bouton); padding: var(--espace-3);">
      <h2 style="font-size: 18px; margin-bottom: var(--espace-1);">Supprimer cette séance</h2>
      <p style="color: var(--texte-secondaire); font-size: var(--taille-interface); margin-bottom: var(--espace-2);">Cette action déduira immédiatement les minutes correspondantes de votre cumul d'apprentissage.</p>

      <form method="POST" action="/competences/${escapeHtml(skill.id)}/seances/${escapeHtml(session.id)}/supprimer">
        ${renderCsrfInput(state.csrfToken)}
        <button type="submit" class="btn btn-secondary" style="border-color: var(--charbon);">Supprimer définitivement cette séance</button>
      </form>
    </section>
  `;

  return renderLayout({
    title: `Modifier séance - ${skill.name}`,
    content,
    currentUser: state.currentUser,
    csrfToken: state.csrfToken,
  });
}
