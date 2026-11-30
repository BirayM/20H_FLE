import { renderCsrfInput } from "./common/csrf.js";
import { escapeHtml } from "./common/layout.js";

export interface HomeViewModel {
  readonly lang?: "fr";
  readonly title?: string;
  readonly heading?: string;
  readonly description?: string;
  readonly currentUser?: {
    readonly email: string;
  } | null;
  readonly csrfToken?: string;
}

export type HtmlDocumentModel = HomeViewModel;

export const defaultHomeModel: HomeViewModel = {
  lang: "fr",
  title: "20H-FLE",
  heading: "20H-FLE",
  description: "Socle du projet 20H-FLE.",
  currentUser: null,
};

/**
 * Génère le document HTML5 valide de la page d'accueil en rendu côté serveur (SSR).
 * Garanti 100% sans JavaScript client (Principe III).
 * Affiche l'état connecté ou les liens d'accès (FR-006).
 */
export function renderHomePage(model: HomeViewModel = defaultHomeModel): string {
  const lang = model.lang ?? "fr";
  const title = model.title ?? "20H-FLE";
  const heading = model.heading ?? "20H-FLE";
  const description = model.description ?? "Socle du projet 20H-FLE.";

  let authSection = "";
  if (model.currentUser) {
    const userEmail = escapeHtml(model.currentUser.email);
    const csrfHtml = model.csrfToken ? renderCsrfInput(model.csrfToken) : "";
    authSection = `
      <section aria-label="Espace utilisateur">
        <p>Connecté en tant que ${userEmail}</p>
        <p><a href="/compte">Mon compte</a></p>
        <form method="POST" action="/deconnexion">
          ${csrfHtml}
          <button type="submit">Se déconnecter</button>
        </form>
      </section>
    `;
  } else {
    authSection = `
      <nav aria-label="Authentification">
        <ul>
          <li><a href="/inscription">S'inscrire</a></li>
          <li><a href="/connexion">Se connecter</a></li>
        </ul>
      </nav>
    `;
  }

  return `<!DOCTYPE html>
<html lang="${lang}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title)}</title>
  </head>
  <body>
    <main>
      <h1>${escapeHtml(heading)}</h1>
      <p>${escapeHtml(description)}</p>
      ${authSection}
    </main>
  </body>
</html>
`;
}
