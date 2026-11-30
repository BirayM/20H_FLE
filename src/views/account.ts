import { renderCsrfInput } from "./common/csrf.js";
import { escapeHtml, renderLayout } from "./common/layout.js";

export interface AccountViewModel {
  readonly user: {
    readonly id: string;
    readonly email: string;
    readonly createdAt: string;
  };
  readonly csrfToken: string;
}

/**
 * Génère le document HTML5 SSR de l'espace personnel /compte (FR-011, FR-012).
 * Rendu 100% côté serveur sans JavaScript client (Principe III).
 */
export function renderAccountPage(model: AccountViewModel): string {
  const userEmail = escapeHtml(model.user.email);
  const formattedDate = escapeHtml(
    new Date(model.user.createdAt).toLocaleDateString("fr-FR", {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    })
  );

  const content = `
    <main>
      <h1>Mon compte</h1>
      <p>Bienvenue dans votre espace personnel d'apprentissage 20H-FLE.</p>

      <section aria-label="Informations du profil">
        <h2>Informations du compte</h2>
        <dl>
          <dt>Adresse e-mail</dt>
          <dd>${userEmail}</dd>
          <dt>Date d'inscription (UTC)</dt>
          <dd>${formattedDate}</dd>
        </dl>
      </section>

      <p><a href="/">Retour à la page d'accueil</a></p>

      <form method="POST" action="/deconnexion">
        ${renderCsrfInput(model.csrfToken)}
        <button type="submit">Se déconnecter</button>
      </form>
    </main>
  `;

  return renderLayout({
    title: "Mon compte",
    content,
  });
}
