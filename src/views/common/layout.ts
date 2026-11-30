export interface LayoutOptions {
  readonly title: string;
  readonly content: string;
}

/**
 * Échappe les entités HTML pour prévenir les failles XSS (Principe IV).
 */
export function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Gabarit partagé HTML5 accessible (lang="fr") sans aucun framework (Principe III).
 */
export function renderLayout(options: LayoutOptions): string {
  const pageTitle = options.title.endsWith("20H-FLE")
    ? options.title
    : `${options.title} - 20H-FLE`;

  return `<!DOCTYPE html>
<html lang="fr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(pageTitle)}</title>
  </head>
  <body>
    ${options.content}
  </body>
</html>
`;
}
