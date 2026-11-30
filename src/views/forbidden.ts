import { renderLayout } from "./common/layout.js";

/**
 * Rend la page d'erreur HTTP 403 Forbidden accessible en français (FR-016).
 */
export function renderForbiddenPage(): string {
  return renderLayout({
    title: "Requête non autorisée (403)",
    content: `
      <main>
        <h1>Requête non autorisée</h1>
        <p>Votre session a expiré ou le jeton de sécurité est invalide. Veuillez réactualiser la page du formulaire et soumettre à nouveau votre demande.</p>
        <p><a href="/">Retour à la page d'accueil</a></p>
      </main>
    `,
  });
}
