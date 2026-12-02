import { escapeHtml, renderLayout } from "../common/layout.js";

export interface SkillListItem {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly totalMinutes: number;
  readonly remainingMinutes: number;
  readonly percentage: number;
  readonly clampedPercentage: number;
  readonly formattedTotal: string;
  readonly formattedRemaining: string;
  readonly isBadgeUnlocked: boolean;
  readonly badgeTitle?: string;
}

export interface SkillListState {
  readonly skills: readonly SkillListItem[];
  readonly currentUser?: { readonly email: string } | null;
  readonly csrfToken?: string;
}

/**
 * Vue SSR de la liste des compétences de l'apprenant (GET /competences).
 */
export function renderSkillListPage(state: SkillListState): string {
  const hasSkills = state.skills.length > 0;

  const emptyStateHtml = `
    <div class="empty-state" style="margin-top: var(--espace-3); text-align: left;">
      <p>Aucune compétence d'apprentissage n'a encore été créée.</p>
      <p>Pour progresser efficacement, choisissez un premier objectif précis et engagez vos 20 premières heures de pratique délibérée.</p>
      <div style="margin-top: var(--espace-3);">
        <a href="/competences/nouvelle" class="btn btn-primary">Créer une compétence</a>
      </div>
    </div>
  `;

  const skillsListHtml = `
    <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: var(--espace-3); flex-wrap: wrap; gap: var(--espace-2);">
      <p style="margin: 0; color: var(--texte-secondaire);">${state.skills.length} compétence${state.skills.length > 1 ? "s" : ""} active${state.skills.length > 1 ? "s" : ""}</p>
      <a href="/competences/nouvelle" class="btn btn-primary">Nouvelle compétence</a>
    </div>

    <ul class="skills-list" style="list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--espace-3);">
      ${state.skills
        .map((s) => {
          const hoursTotal = Math.min(20, Math.round((s.totalMinutes / 60) * 10) / 10);
          return `
        <li class="skill-item" style="border-bottom: 1px solid var(--trait); padding-bottom: var(--espace-3);">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: var(--espace-2); flex-wrap: wrap;">
            <h2 style="font-size: 20px; margin-bottom: var(--espace-1);">
              <a href="/competences/${escapeHtml(s.id)}" class="nav-link" style="color: var(--texte);">${escapeHtml(s.name)}</a>
            </h2>
            ${
              s.isBadgeUnlocked
                ? `<span class="badge-tag" style="background-color: var(--sable); color: var(--charbon); border: 1px solid var(--trait); border-radius: var(--rayon-bouton); padding: 2px 8px; font-size: var(--taille-indication); font-weight: 600;">✓ ${escapeHtml(s.badgeTitle ?? "Débutant")}</span>`
                : ""
            }
          </div>

          ${
            s.description
              ? `<p style="color: var(--texte-secondaire); font-size: var(--taille-interface); margin-bottom: var(--espace-2);">${escapeHtml(s.description)}</p>`
              : ""
          }

          <div style="margin-top: var(--espace-2);">
            <div style="display: flex; justify-content: space-between; font-size: var(--taille-indication); margin-bottom: 4px;">
              <span>Cumul : <strong style="font-family: var(--police-chiffres);">${escapeHtml(s.formattedTotal)}</strong></span>
              <span style="color: var(--texte-secondaire);">Reste : <strong style="font-family: var(--police-chiffres);">${escapeHtml(s.formattedRemaining)}</strong></span>
            </div>

            <div
              class="progress-bar-container"
              role="progressbar"
              aria-valuenow="${hoursTotal}"
              aria-valuemin="0"
              aria-valuemax="20"
              aria-label="Progression vers 20 heures"
              style="width: 100%; height: 8px; background-color: var(--sable); border-radius: 4px; overflow: hidden;"
            >
              <div
                class="progress-bar-fill"
                style="width: ${s.clampedPercentage}%; height: 100%; background-color: var(--orange); transition: width var(--duree-transition) ease;"
              ></div>
            </div>
          </div>
        </li>
      `;
        })
        .join("")}
    </ul>
  `;

  const content = `
    <h1>Mes Compétences</h1>
    <p>Suivez vos 20 heures d'apprentissage focalisé du français pour chaque compétence.</p>
    ${hasSkills ? skillsListHtml : emptyStateHtml}
  `;

  return renderLayout({
    title: "Mes Compétences",
    content,
    currentUser: state.currentUser,
    csrfToken: state.csrfToken,
  });
}
