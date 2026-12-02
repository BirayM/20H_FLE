import { renderCsrfInput } from "../common/csrf.js";
import { escapeHtml, renderLayout } from "../common/layout.js";

export interface SkillFormState {
  readonly isEdit?: boolean;
  readonly skillId?: string;
  readonly values?: {
    readonly name?: string;
    readonly description?: string | null;
  };
  readonly errors?: {
    readonly name?: string;
    readonly description?: string;
  };
  readonly csrfToken: string;
  readonly currentUser?: { readonly email: string } | null;
}

/**
 * Vue SSR du formulaire de création et modification de compétence (HTML5 accessible, 0% JS client).
 */
export function renderSkillFormPage(state: SkillFormState): string {
  const isEdit = Boolean(state.isEdit);
  const actionUrl = isEdit && state.skillId ? `/competences/${state.skillId}/modifier` : "/competences";
  const pageTitle = isEdit ? "Modifier la compétence" : "Nouvelle compétence";
  const submitText = isEdit ? "Enregistrer les modifications" : "Créer la compétence";

  const nameValue = escapeHtml(state.values?.name ?? "");
  const descValue = escapeHtml(state.values?.description ?? "");
  const nameError = state.errors?.name;
  const descError = state.errors?.description;

  const cancelLink = isEdit && state.skillId
    ? `<a href="/competences/${escapeHtml(state.skillId)}" class="btn btn-secondary">Annuler</a>`
    : `<a href="/competences" class="btn btn-secondary">Annuler</a>`;

  const content = `
    <h1>${pageTitle}</h1>
    <p>${
      isEdit
        ? "Modifiez l'intitulé et la description de votre compétence d'apprentissage."
        : "Définissez une compétence ciblée en français pour démarrer votre cycle de 20 heures."
    }</p>

    <form method="POST" action="${actionUrl}" novalidate>
      ${renderCsrfInput(state.csrfToken)}

      <div class="form-group">
        <label for="name">Intitulé de la compétence</label>
        <input
          type="text"
          id="name"
          name="name"
          value="${nameValue}"
          required
          maxlength="120"
          placeholder="Ex : Expression orale B1, Compréhension de la radio"
          ${nameError ? 'aria-describedby="name-error" aria-invalid="true"' : ""}
        >
        <small>1 à 120 caractères. Soyez précis et focalisé.</small>
        ${
          nameError
            ? `<div id="name-error" role="alert" class="field-error">${escapeHtml(nameError)}</div>`
            : ""
        }
      </div>

      <div class="form-group">
        <label for="description">Description ou objectifs (facultatif)</label>
        <textarea
          id="description"
          name="description"
          rows="4"
          maxlength="1000"
          placeholder="Décrivez votre méthode, vos ressources ou ce que vous visez."
          ${descError ? 'aria-describedby="description-error" aria-invalid="true"' : ""}
        >${descValue}</textarea>
        <small>Jusqu'à 1000 caractères.</small>
        ${
          descError
            ? `<div id="description-error" role="alert" class="field-error">${escapeHtml(descError)}</div>`
            : ""
        }
      </div>

      <div class="form-actions" style="display: flex; gap: var(--espace-2); align-items: center; margin-top: var(--espace-3);">
        <button type="submit" class="btn btn-primary">${submitText}</button>
        ${cancelLink}
      </div>
    </form>
  `;

  return renderLayout({
    title: pageTitle,
    content,
    currentUser: state.currentUser,
    csrfToken: state.csrfToken,
  });
}
