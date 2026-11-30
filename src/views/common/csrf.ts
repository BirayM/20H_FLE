import { escapeHtml } from "./layout.js";

/**
 * Génère le champ masqué anti-CSRF pour les formulaires HTML5.
 */
export function renderCsrfInput(csrfToken: string): string {
  return `<input type="hidden" name="_csrf" value="${escapeHtml(csrfToken)}">`;
}
