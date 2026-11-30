import { renderCsrfInput } from "./common/csrf.js";
import { escapeHtml, renderLayout } from "./common/layout.js";

export interface LoginFormState {
  readonly values?: {
    readonly email?: string;
    readonly returnTo?: string;
  };
  readonly error?: string;
  readonly csrfToken: string;
}

/**
 * Génère le document HTML5 SSR du formulaire de connexion accessible (FR-007, FR-008, FR-009, FR-018).
 * Rendu 100% côté serveur sans JavaScript client (Principe III).
 */
export function renderLoginPage(state: LoginFormState): string {
  const emailValue = escapeHtml(state.values?.email ?? "");
  const returnToValue = escapeHtml(state.values?.returnTo ?? "");
  const globalError = state.error;

  const content = `
    <main>
      <h1>Connexion</h1>
      <p>Accédez à votre espace d'apprentissage 20H-FLE.</p>

      ${
        globalError
          ? `<div role="alert" class="form-error"><p>${escapeHtml(globalError)}</p></div>`
          : ""
      }

      <form method="POST" action="/connexion" novalidate>
        ${renderCsrfInput(state.csrfToken)}
        <input type="hidden" name="returnTo" value="${returnToValue}">

        <div>
          <label for="email">Adresse e-mail</label>
          <input
            type="email"
            id="email"
            name="email"
            value="${emailValue}"
            required
            autocomplete="email"
          >
        </div>

        <div>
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

        <button type="submit">Se connecter</button>
      </form>

      <p>Vous n'avez pas encore de compte ? <a href="/inscription">S'inscrire</a></p>
    </main>
  `;

  return renderLayout({
    title: "Connexion",
    content,
  });
}
