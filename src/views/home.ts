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
  readonly theme?: "light" | "dark";
}

export type HtmlDocumentModel = HomeViewModel;

export const defaultHomeModel: HomeViewModel = {
  lang: "fr",
  title: "20H-FLE",
  heading: "20H-FLE",
  description: "Un espace calme pour développer toute compétence de façon régulière, intentionnelle et mesurable.",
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
  const description =
    model.description ??
    "Un espace calme pour développer toute compétence de façon régulière, intentionnelle et mesurable.";

  const visualCardHtml = `
    <div class="home-visual-card" aria-hidden="true">
      <div class="visual-card-inner">
        <span class="visual-card-tag">Objectif d'autonomie</span>
        <div class="visual-card-hero-metric">20:00</div>
        <p class="visual-card-caption">20 heures de pratique délibérée pour acquérir les bases solides de n'importe quelle compétence.</p>
      </div>
    </div>
  `;

  const statementHtml = `
    <section class="editorial-statement" aria-label="Manifeste 20H-FLE">
      <div class="statement-inner">
        <p class="statement-eyebrow">Philosophie</p>
        <blockquote class="statement-quote">&laquo;&nbsp;Le progrès ne se décrète pas. Il se construit.&nbsp;&raquo;</blockquote>
        <p class="statement-desc">20H-FLE sanctuarise le temps d'apprentissage. Ni distraction, ni précipitation : une pratique régulière, mesurée à la minute près.</p>
      </div>
    </section>
  `;

  const ledgerHtml = `
    <section class="home-ledger-section" aria-label="Repères de la méthode">
      <header class="section-editorial-head">
        <span class="section-eyebrow">Méthode</span>
        <h2 class="section-title">Trois fondations pour progresser</h2>
      </header>
      <ol class="method-ledger">
        <li class="method-ledger-item">
          <span class="method-ledger-metric">20 h</span>
          <div class="method-ledger-copy">
            <h3 class="method-ledger-title">Un cap mesurable</h3>
            <p class="method-ledger-desc">1 200 minutes de pratique délibérée par compétence, suivies à la minute près.</p>
          </div>
        </li>
        <li class="method-ledger-item">
          <span class="method-ledger-metric">00:00</span>
          <div class="method-ledger-copy">
            <h3 class="method-ledger-title">Travail focalisé</h3>
            <p class="method-ledger-desc">Un espace Focus plein écran qui sanctuarise l'effort et isole les pauses du cumul.</p>
          </div>
        </li>
        <li class="method-ledger-item">
          <span class="method-ledger-metric">100 %</span>
          <div class="method-ledger-copy">
            <h3 class="method-ledger-title">Progrès durable</h3>
            <p class="method-ledger-desc">Historique chronologique, notes de séance et badge acquis définitivement à 20 heures.</p>
          </div>
        </li>
      </ol>
    </section>
  `;

  let bodyContent = "";
  if (model.currentUser) {
    const userEmail = escapeHtml(model.currentUser.email);
    bodyContent = `
      <div class="home-editorial-container">
        <div class="home-hero-split">
          <section class="home-hero" aria-label="Présentation">
            <span class="home-eyebrow">20H-FLE</span>
            <h1>${escapeHtml(heading)}</h1>
            <p class="home-signature">Le progrès se construit.</p>
            <p class="home-lead">Bonjour ${userEmail}</p>
            <p class="home-meta">Connecté en tant que ${userEmail}</p>
            <div class="home-actions">
              <a href="/compte" class="btn btn-primary">Mon espace apprenant</a>
              <a href="/competences" class="btn btn-secondary">Mes compétences</a>
            </div>
          </section>
          ${visualCardHtml}
        </div>
        ${ledgerHtml}
        ${statementHtml}
      </div>
    `;
  } else {
    bodyContent = `
      <div class="home-editorial-container">
        <div class="home-hero-split">
          <section class="home-hero" aria-label="Présentation">
            <span class="home-eyebrow">20H-FLE</span>
            <h1>${escapeHtml(heading)}</h1>
            <p class="home-signature">Le progrès se construit.</p>
            <p class="home-lead">${escapeHtml(description)}</p>
            <div class="home-actions">
              <a href="/inscription" class="btn btn-primary">Commencer les 20 heures</a>
              <a href="/connexion" class="btn btn-secondary">J'ai déjà un compte</a>
            </div>
          </section>
          ${visualCardHtml}
        </div>
        ${ledgerHtml}
        ${statementHtml}
      </div>
    `;
  }

  return renderLayout({
    title,
    content: bodyContent,
    currentUser: model.currentUser,
    csrfToken: model.csrfToken,
    lang,
    theme: model.theme,
  });
}
