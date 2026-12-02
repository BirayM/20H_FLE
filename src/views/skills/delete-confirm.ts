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
    <nav aria-label="Fil d'Ariane" style="font-size: var(--taille-indication); margin-bottom: var(--espace-1);">
      <a href="/competences/${escapeHtml(skill.id)}" class="nav-link" style="color: var(--texte-secondaire);">&larr; Retour à ${escapeHtml(skill.name)}</a>
    </nav>

    <h1>Supprimer la compétence</h1>

    <div class="warning-box" style="border: 1.5px solid var(--orange); background-color: var(--sable); border-radius: var(--rayon-bouton); padding: var(--espace-3); margin-bottom: var(--espace-3);">
      <p style="font-weight: 600; margin-bottom: var(--espace-1); color: var(--texte);">Attention : cette action est irréversible.</p>
      <p style="margin-bottom: var(--espace-2);">
        Vous êtes sur le point de supprimer la compétence <strong>${escapeHtml(skill.name)}</strong>.
      </p>
      <p style="color: var(--texte-secondaire); margin-bottom: 0;">
        ${countText} Toutes les données associées (séances, notes, badge éventuel) seront effacées sans possibilité de récupération.
      </p>
    </div>

    <form method="POST" action="/competences/${escapeHtml(skill.id)}/supprimer" style="display: flex; gap: var(--espace-2); align-items: center; flex-wrap: wrap;">
      ${renderCsrfInput(state.csrfToken)}
      <button type="submit" class="btn btn-primary" style="background-color: var(--charbon); color: var(--creme); border-color: var(--charbon);">Supprimer définitivement cette compétence</button>
      <a href="/competences/${escapeHtml(skill.id)}" class="btn btn-secondary">Annuler</a>
    </form>
  `;

  return renderLayout({
    title: `Supprimer ${skill.name}`,
    content,
    currentUser: state.currentUser,
    csrfToken: state.csrfToken,
  });
}
