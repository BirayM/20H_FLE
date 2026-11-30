import type { HtmlDocumentModel } from "./home.js";

export interface ErrorResponse {
  /**
   * Message fonctionnel lisible décrivant l'absence de ressource.
   */
  readonly error: string;
}

export const defaultNotFoundModel: HtmlDocumentModel = {
  lang: "fr",
  title: "Page non trouvée - 20H-FLE",
  heading: "Page non trouvée",
  description: "La ressource demandée n'existe pas ou a été déplacée.",
};

/**
 * Génère le document HTML5 valide de la page d'erreur 404 en rendu côté serveur (SSR).
 * Garanti 100% sans fuite d'information technique ni JavaScript client (Principes III et IV).
 */
export function renderNotFoundPage(model: HtmlDocumentModel = defaultNotFoundModel): string {
  return `<!DOCTYPE html>
<html lang="${model.lang}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${model.title}</title>
  </head>
  <body>
    <main>
      <h1>${model.heading}</h1>
      ${model.description ? `<p>${model.description}</p>` : ""}
    </main>
  </body>
</html>
`;
}
