import { renderCsrfInput } from "../common/csrf.js";
import { escapeHtml, renderLayout } from "../common/layout.js";

export interface DeleteConfirmState {
  readonly skill: {
    readonly id: string;
    readonly name: string;
  };
  readonly sessionCount: number;
  readonly csrfToken: string;
  readonly currentUser?: { readonly email: string } | null;
}

/**
 * Vue SSR intermédiaire de confirmation de suppression d'une compétence (0% JS client).
 */
export function renderDeleteConfirmPage(state: DeleteConfirmState): string {
  const { skill, sessionCount } = state;

  const countText =
    sessionCount === 0
      ? "Aucune séance de pratique n'est rattachée à cette compétence."
      : sessionCount === 1
      ? "1 séance de pratique sera définitivement détruite."
      : `${sessionCount} séances de pratique seront définitivement détruites.`;

  const content = `
    <div class="editorial-split">
      <div class="editorial-intro">
        <nav aria-label="Fil d'Ariane" class="breadcrumb">
          <a href="/competences/${escapeHtml(skill.id)}" class="breadcrumb-link">&larr; Retour à ${escapeHtml(skill.name)}</a>
        </nav>
        <h1>Supprimer la compétence</h1>
      </div>

      <div class="editorial-body">
        <div class="warning-box">
          <p class="warning-box-title">Attention : cette action est irréversible.</p>
          <p>
            Vous êtes sur le point de supprimer la compétence <strong>${escapeHtml(skill.name)}</strong>.
          </p>
          <p class="page-lead">
            ${countText} Toutes les données associées (séances, notes, badge éventuel) seront effacées sans possibilité de récupération.
          </p>
        </div>

        <form method="POST" action="/competences/${escapeHtml(skill.id)}/supprimer" class="form-actions">
          ${renderCsrfInput(state.csrfToken)}
          <button type="submit" class="btn btn-danger">Supprimer définitivement cette compétence</button>
          <a href="/competences/${escapeHtml(skill.id)}" class="btn btn-secondary">Annuler</a>
        </form>
      </div>
    </div>
  `;

  return renderLayout({
    title: `Supprimer ${skill.name}`,
    content,
    currentUser: state.currentUser,
    csrfToken: state.csrfToken,
  });
}
