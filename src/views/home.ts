export interface HtmlDocumentModel {
  /**
   * Attribut de langue du document (conforme BCP 47).
   * Doit être obligatoirement 'fr' pour respecter la spécification FR-003.
   */
  readonly lang: "fr";

  /**
   * Titre affiché dans l'onglet du navigateur (<title>).
   */
  readonly title: string;

  /**
   * Titre de niveau principal dans le corps de la page (<h1>).
   */
  readonly heading: string;

  /**
   * Description textuelle sémantique (<p> ou contenu principal).
   */
  readonly description?: string;
}

export const defaultHomeModel: HtmlDocumentModel = {
  lang: "fr",
  title: "20H-FLE",
  heading: "20H-FLE",
  description: "Socle du projet 20H-FLE.",
};

/**
 * Génère le document HTML5 valide de la page d'accueil en rendu côté serveur (SSR).
 * Garanti 100% sans JavaScript client (Principe III).
 */
export function renderHomePage(model: HtmlDocumentModel = defaultHomeModel): string {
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
