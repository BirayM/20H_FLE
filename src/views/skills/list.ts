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
  readonly theme?: "light" | "dark";
}

/**
 * Vue SSR de la liste des compétences de l'apprenant (GET /competences).
 */
export function renderSkillListPage(state: SkillListState): string {
  const hasSkills = state.skills.length > 0;

  const emptyStateHtml = `
    <section class="empty-state" aria-label="Aucune compétence">
      <p class="empty-state-title">Aucune compétence d'apprentissage n'a encore été créée.</p>
      <p class="empty-state-copy">Choisissez un premier objectif précis et engagez vos 20 premières heures de pratique délibérée.</p>
      <div class="empty-state-actions">
        <a href="/competences/nouvelle" class="btn btn-primary">Créer une compétence</a>
      </div>
    </section>
  `;

  const countLabel = `${state.skills.length} compétence${state.skills.length > 1 ? "s" : ""} active${state.skills.length > 1 ? "s" : ""}`;

  const skillsListHtml = `
    <ul class="skills-list">
      ${state.skills
        .map((s) => {
          const hoursTotal = Math.min(20, Math.round((s.totalMinutes / 60) * 10) / 10);
          const formattedPct = `${s.percentage.toFixed(1).replace(".", ",")}&nbsp;%`;
          return `
        <li class="skill-item">
          <div class="skill-item-head">
            <div class="skill-item-title-row">
              <h2 class="skill-item-title">
                <a href="/competences/${escapeHtml(s.id)}" class="skill-item-link">${escapeHtml(s.name)}</a>
              </h2>
              <span class="skill-item-pct">${formattedPct}</span>
            </div>
            ${
              s.isBadgeUnlocked
                ? `<span class="badge-tag">✓ ${escapeHtml(s.badgeTitle ?? "Débutant")}</span>`
                : ""
            }
          </div>

          <div class="skill-item-body">
            ${
              s.description
                ? `<p class="skill-item-desc">${escapeHtml(s.description)}</p>`
                : ""
            }
          </div>

          <div class="skill-item-footer">
            <div class="skill-progress">
              <div class="skill-progress-meta">
                <span>Cumul : <strong class="numeric-value">${escapeHtml(s.formattedTotal)}</strong></span>
                <span class="skill-progress-remaining">Reste : <strong class="numeric-value">${escapeHtml(s.formattedRemaining)}</strong></span>
              </div>

              <div
                class="progress-bar-container"
                role="progressbar"
                aria-valuenow="${hoursTotal}"
                aria-valuemin="0"
                aria-valuemax="20"
                aria-label="Progression vers 20 heures"
              >
                <div
                  class="progress-bar-fill"
                  style="width: ${s.clampedPercentage}%;"
                ></div>
              </div>
            </div>

            <div class="skill-item-actions">
              <div class="skill-item-actions-primary">
                <a href="/competences/${escapeHtml(s.id)}/focus" class="btn btn-primary btn-compact">Focus</a>
                <a href="/competences/${escapeHtml(s.id)}" class="btn btn-secondary btn-compact">Ouvrir</a>
              </div>
              <a
                href="/competences/${escapeHtml(s.id)}/supprimer"
                class="btn btn-ghost btn-compact"
                aria-label="Supprimer ${escapeHtml(s.name)}"
              >Supprimer</a>
            </div>
          </div>
        </li>
      `;
        })
        .join("")}
    </ul>
  `;

  const content = `
    <header class="page-header">
      <div class="page-header-copy">
        ${hasSkills ? `<span class="page-eyebrow">${countLabel}</span>` : `<span class="page-eyebrow">Pratique délibérée</span>`}
        <h1>Mes Compétences</h1>
        <p class="page-lead">Suivez vos 20 heures d'apprentissage focalisé pour chaque compétence.</p>
      </div>
      ${
        hasSkills
          ? `<div class="page-header-actions"><a href="/competences/nouvelle" class="btn btn-primary">Nouvelle compétence</a></div>`
          : ""
      }
    </header>
    ${hasSkills ? skillsListHtml : emptyStateHtml}
  `;

  return renderLayout({
    title: "Mes Compétences",
    content,
    currentUser: state.currentUser,
    csrfToken: state.csrfToken,
    theme: state.theme,
  });
}
