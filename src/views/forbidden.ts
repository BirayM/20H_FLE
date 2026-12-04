import { renderLayout, type LayoutUserContext } from "./common/layout.js";

export interface ForbiddenPageOptions {
  readonly currentUser?: LayoutUserContext | null;
  readonly csrfToken?: string;
}

/**
 * Rend la page d'erreur HTTP 403 Forbidden accessible en français (FR-016).
 * Délègue son rendu à renderLayout avec le mot-symbole et un bouton secondaire de retour vers l'accueil.
 */
export function renderForbiddenPage(options: ForbiddenPageOptions = {}): string {
  return renderLayout({
    title: "Requête non autorisée (403)",
    currentUser: options.currentUser,
    csrfToken: options.csrfToken,
    content: `
      <div class="editorial-split">
        <div class="editorial-intro">
          <span class="editorial-status-code" aria-hidden="true">403</span>
          <h1>Requête non autorisée</h1>
        </div>
        <div class="editorial-body">
          <p class="page-lead">Votre session a expiré ou le jeton de sécurité est invalide. Veuillez réactualiser la page du formulaire et soumettre à nouveau votre demande.</p>
          <div class="form-actions">
            <a href="/" class="btn btn-secondary">Retour à l'accueil</a>
          </div>
        </div>
      </div>
    `,
  });
}
