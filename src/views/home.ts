import { escapeHtml, renderLayout } from "./common/layout.js";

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
 * Affiche l'état connecté ou les boutons d'appel à l'action sobrement (FR-006, US3).
 * Délègue son rendu à renderLayout.
 */
export function renderHomePage(model: HomeViewModel = defaultHomeModel): string {
  const lang = model.lang ?? "fr";
  const title = model.title ?? "20H-FLE";
  const heading = model.heading ?? "20H-FLE";
  const description = model.description ?? "Socle du projet 20H-FLE.";

  let bodyContent = "";
  if (model.currentUser) {
    const userEmail = escapeHtml(model.currentUser.email);
    bodyContent = `
      <h1>${escapeHtml(heading)}</h1>
      <p>Bonjour ${userEmail}</p>
      <p>Connecté en tant que ${userEmail}</p>
      <p><a href="/compte" class="btn btn-primary">Mon espace apprenant</a></p>
    `;
  } else {
    bodyContent = `
      <h1>${escapeHtml(heading)}</h1>
      <p>${escapeHtml(description)}</p>
      <div class="home-actions">
        <a href="/inscription" class="btn btn-primary">Commencer les 20 heures</a>
        <a href="/connexion" class="btn btn-secondary">J'ai déjà un compte</a>
      </div>
    `;
  }

  return renderLayout({
    title,
    content: bodyContent,
    currentUser: model.currentUser,
    csrfToken: model.csrfToken,
    lang,
  });
}
