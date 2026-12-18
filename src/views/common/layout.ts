export interface LayoutUserContext {
  readonly email: string;
}

export interface LayoutOptions {
  readonly title: string;
  readonly content: string;
  readonly currentUser?: LayoutUserContext | null;
  readonly csrfToken?: string;
  readonly lang?: "fr";
  readonly theme?: "light" | "dark";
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
    .replace(/'/g, "&#" + "039;");
}

function wrapMain(content: string): string {
  const trimmed = content.trim();
  if (trimmed.startsWith("<main")) {
    return trimmed.replace(/^<main[^>]*>/, '<main id="main-content" class="site-main" tabindex="-1">');
  }
  return `<main id="main-content" class="site-main" tabindex="-1">\n      ${content}\n    </main>`;
}

/**
 * Gabarit partagé HTML5 accessible (lang="fr") sans aucun framework (Principe III).
 * Respecte scrupuleusement la direction artistique et l'en-tête de navigation unifié.
 */
export function renderLayout(options: LayoutOptions): string {
  const sanitizedTitle = escapeHtml(options.title);
  const pageTitle = sanitizedTitle.endsWith("20H-FLE")
    ? sanitizedTitle
    : `${sanitizedTitle} - 20H-FLE`;

  const lang = options.lang ?? "fr";

  const isConnected = Boolean(options.currentUser);
  const navItems = isConnected
    ? `<ul class="nav-list">
          <li><a href="/" class="nav-link">Accueil</a></li>
          <li><a href="/competences" class="nav-link">Compétences</a></li>
          <li><a href="/compte" class="nav-link">Compte</a></li>
          <li>
            <form method="POST" action="/deconnexion" class="nav-logout-form">
              <input type="hidden" name="_csrf" value="${escapeHtml(options.csrfToken ?? "")}">
              <button type="submit" class="btn btn-secondary nav-logout-btn">Se déconnecter</button>
            </form>
          </li>
        </ul>`
    : `<ul class="nav-list">
          <li><a href="/" class="nav-link">Accueil</a></li>
          <li><a href="/inscription" class="nav-link">S'inscrire</a></li>
          <li><a href="/connexion" class="nav-link">Se connecter</a></li>
        </ul>`;

  const mainContent = wrapMain(options.content);
  const themeAttr = options.theme ? ` data-theme="${escapeHtml(options.theme)}"` : "";
  const nextTheme = options.theme === "dark" ? "light" : "dark";
  const themeLabel = options.theme === "dark" ? "Clair" : "Sombre";

  return `<!DOCTYPE html>
<html lang="${lang}"${themeAttr}>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${pageTitle}</title>
    <link rel="stylesheet" href="/tokens.css">
    <link rel="stylesheet" href="/css/app.css">
  </head>
  <body>
    <a href="#main-content" class="skip-link">Aller au contenu principal</a>
    <header class="site-header">
      <div class="header-inner">
        <a href="/" class="site-brand">20H-FLE</a>
        <div class="header-right">
          <nav class="site-nav" aria-label="Navigation principale">
            ${navItems}
          </nav>
          <form method="POST" action="/theme" class="theme-toggle-form">
            <input type="hidden" name="theme" value="${nextTheme}">
            <button type="submit" class="btn btn-secondary btn-compact theme-toggle-btn" aria-label="Basculer vers le mode ${themeLabel.toLowerCase()}">
              ${themeLabel}
            </button>
          </form>
        </div>
      </div>
    </header>

    ${mainContent}

    <footer class="site-footer">
      <div class="footer-inner">
        <p class="footer-note">20H-FLE &mdash; Pratique autonome et délibérée.</p>
        <p class="footer-signature">Le progrès se construit.</p>
      </div>
    </footer>
  </body>
</html>
`;
}
