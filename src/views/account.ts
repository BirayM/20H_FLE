import { escapeHtml, renderLayout } from "./common/layout.js";

export interface AccountViewModel {
  readonly user: {
    readonly id: string;
    readonly email: string;
    readonly createdAt: string;
  };
  readonly csrfToken: string;
  readonly theme?: "light" | "dark";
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
    <div class="editorial-split">
      <div class="editorial-intro">
        <span class="page-eyebrow">Espace personnel</span>
        <h1>Mon compte</h1>
        <p class="page-lead">Bienvenue dans votre espace personnel d'apprentissage 20H-FLE.</p>
      </div>

      <div class="editorial-body">
        <section aria-label="Informations du profil">
          <h2>Informations du compte</h2>
          <dl>
            <div class="dl-row">
              <dt>Adresse e-mail</dt>
              <dd>${userEmail}</dd>
            </div>
            <div class="dl-row">
              <dt>Date d'inscription (UTC)</dt>
              <dd><time datetime="${escapeHtml(model.user.createdAt)}">${formattedDate}</time></dd>
            </div>
          </dl>
        </section>

        <div class="form-actions">
          <a href="/competences" class="btn btn-primary">Mes compétences</a>
          <a href="/" class="btn btn-secondary">Retour à l'accueil</a>
        </div>
      </div>
    </div>
  `;

  return renderLayout({
    title: "Mon compte",
    content,
    currentUser: { email: model.user.email },
    csrfToken: model.csrfToken,
    theme: model.theme,
  });
}
