import { renderCsrfInput } from "./common/csrf.js";
import { escapeHtml, renderLayout } from "./common/layout.js";

export interface LoginFormState {
  readonly values?: {
    readonly email?: string;
    readonly returnTo?: string;
  };
  readonly error?: string;
  readonly csrfToken: string;
  readonly theme?: "light" | "dark";
}

/**
 * Génère le document HTML5 SSR du formulaire de connexion accessible (FR-007, FR-008, FR-009, FR-018).
 * Rendu 100% côté serveur sans JavaScript client (Principe III).
 * Délègue son rendu à renderLayout.
 */
export function renderLoginPage(state: LoginFormState): string {
  const emailValue = escapeHtml(state.values?.email ?? "");
  const returnToValue = escapeHtml(state.values?.returnTo ?? "");
  const globalError = state.error;

  const content = `
    <div class="editorial-split">
      <div class="editorial-intro">
        <span class="page-eyebrow">20H-FLE</span>
        <h1>Connexion</h1>
        <p class="page-lead">Accédez à votre espace d'apprentissage 20H-FLE.</p>
      </div>

      <div class="editorial-body">
        ${
          globalError
            ? `<div role="alert" class="form-error"><p>${escapeHtml(globalError)}</p></div>`
            : ""
        }

        <form method="POST" action="/connexion" novalidate>
          ${renderCsrfInput(state.csrfToken)}
          <input type="hidden" name="returnTo" value="${returnToValue}">

          <div class="form-group">
            <label for="email">Adresse e-mail</label>
            <input
              type="email"
              inputmode="email"
              id="email"
              name="email"
              value="${emailValue}"
              required
              autocomplete="email"
            >
          </div>

          <div class="form-group">
            <label for="password">Mot de passe</label>
            <!-- Le champ mot de passe n'a JAMAIS de valeur pré-remplie -->
            <input
              type="password"
              id="password"
              name="password"
              required
              autocomplete="current-password"
            >
          </div>

          <div class="form-actions">
            <button type="submit" class="btn btn-primary">Se connecter</button>
          </div>
        </form>

        <p class="form-footer-note">Vous n'avez pas encore de compte ? <a href="/inscription">S'inscrire</a></p>
      </div>
    </div>
  `;

  return renderLayout({
    title: "Connexion",
    content,
    csrfToken: state.csrfToken,
    theme: state.theme,
  });
}
