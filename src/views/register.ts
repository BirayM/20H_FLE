import { renderCsrfInput } from "./common/csrf.js";
import { escapeHtml, renderLayout } from "./common/layout.js";

export interface RegisterFormState {
  readonly values?: {
    readonly email?: string;
  };
  readonly errors?: {
    readonly email?: string;
    readonly password?: string;
  };
  readonly csrfToken: string;
  readonly theme?: "light" | "dark";
}

/**
 * Génère le document HTML5 SSR du formulaire d'inscription accessible (FR-001, FR-004, FR-018).
 * Rendu 100% côté serveur sans JavaScript client (Principe III).
 * Délègue son rendu à renderLayout.
 */
export function renderRegisterPage(state: RegisterFormState): string {
  const emailValue = escapeHtml(state.values?.email ?? "");
  const emailError = state.errors?.email;
  const passwordError = state.errors?.password;

  const content = `
    <div class="editorial-split">
      <div class="editorial-intro">
        <span class="page-eyebrow">20H-FLE</span>
        <h1>Inscription</h1>
        <p class="page-lead">Créez votre compte apprenant pour suivre vos 20 heures de pratique délibérée.</p>
      </div>

      <div class="editorial-body">
        <form method="POST" action="/inscription" novalidate>
          ${renderCsrfInput(state.csrfToken)}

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
              ${emailError ? 'aria-describedby="email-error" aria-invalid="true"' : ""}
            >
            ${
              emailError
                ? `<div id="email-error" role="alert" class="field-error">${escapeHtml(
                    emailError
                  )}</div>`
                : ""
            }
          </div>

          <div class="form-group">
            <label for="password">Mot de passe</label>
            <!-- Le champ mot de passe n'a JAMAIS d'attribut value pré-rempli (FR-004) -->
            <input
              type="password"
              id="password"
              name="password"
              required
              minlength="10"
              autocomplete="new-password"
              ${passwordError ? 'aria-describedby="password-error" aria-invalid="true"' : ""}
            >
            <small>Le mot de passe doit comporter au moins 10 caractères.</small>
            ${
              passwordError
                ? `<div id="password-error" role="alert" class="field-error">${escapeHtml(
                    passwordError
                  )}</div>`
                : ""
            }
          </div>

          <div class="form-actions">
            <button type="submit" class="btn btn-primary">Créer mon compte</button>
          </div>
        </form>

        <p class="form-footer-note">Vous avez déjà un compte ? <a href="/connexion">Se connecter</a></p>
      </div>
    </div>
  `;

  return renderLayout({
    title: "Inscription",
    content,
    csrfToken: state.csrfToken,
    theme: state.theme,
  });
}
