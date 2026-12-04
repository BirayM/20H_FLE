import { escapeHtml, renderLayout, type LayoutUserContext } from "./common/layout.js";

export interface ErrorResponse {
  /**
   * Message fonctionnel lisible décrivant l'absence de ressource.
   */
  readonly error: string;
}

export interface NotFoundViewModel {
  readonly lang?: "fr";
  readonly title?: string;
  readonly heading?: string;
  readonly description?: string;
  readonly currentUser?: LayoutUserContext | null;
  readonly csrfToken?: string;
}

export const defaultNotFoundModel: NotFoundViewModel = {
  lang: "fr",
  title: "Page non trouvée",
  heading: "Page non trouvée",
  description: "La ressource demandée n'existe pas ou a été déplacée.",
};

/**
 * Génère le document HTML5 valide de la page d'erreur 404 en rendu côté serveur (SSR).
 * Garanti 100% sans fuite d'information technique ni JavaScript client (Principes III et IV).
 * Délègue son rendu à renderLayout avec le mot-symbole et un bouton secondaire de retour vers l'accueil.
 */
export function renderNotFoundPage(model: NotFoundViewModel = defaultNotFoundModel): string {
  const heading = model.heading ?? defaultNotFoundModel.heading!;
  const description = model.description ?? defaultNotFoundModel.description;
  const title = model.title ?? defaultNotFoundModel.title!;

  const content = `
    <div class="editorial-split">
      <div class="editorial-intro">
        <span class="editorial-status-code" aria-hidden="true">404</span>
        <h1>${escapeHtml(heading)}</h1>
      </div>
      <div class="editorial-body">
        ${description ? `<p class="page-lead">${escapeHtml(description)}</p>` : ""}
        <div class="form-actions">
          <a href="/" class="btn btn-secondary">Retour à l'accueil</a>
        </div>
      </div>
    </div>
  `;

  return renderLayout({
    title,
    content,
    currentUser: model.currentUser,
    csrfToken: model.csrfToken,
    lang: model.lang ?? "fr",
  });
}
