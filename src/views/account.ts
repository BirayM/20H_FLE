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
 * Génère le document HTML5 SSR de l'espace personnel /compte (FR-011, FR-012, US3).
 * Rendu 100% côté serveur sans JavaScript client (Principe III).
 * Délègue son rendu à renderLayout et présente une structure dl épurée sans boîte ni ombre.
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
    <h1>Mon compte</h1>
    <p>Bienvenue dans votre espace personnel d'apprentissage 20H-FLE.</p>

    <section aria-label="Informations du profil">
      <h2>Informations du compte</h2>
      <dl>
        <dt>Adresse e-mail</dt>
        <dd>${userEmail}</dd>
        <dt>Date d'inscription (UTC)</dt>
        <dd><time datetime="${escapeHtml(model.user.createdAt)}">${formattedDate}</time></dd>
      </dl>
    </section>

    <p><a href="/" class="btn btn-secondary">Retour à l'accueil</a></p>
  `;

  return renderLayout({
    title: "Mon compte",
    content,
    currentUser: { email: model.user.email },
    csrfToken: model.csrfToken,
  });
}
