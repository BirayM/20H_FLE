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
}

export type HtmlDocumentModel = HomeViewModel;

export const defaultHomeModel: HomeViewModel = {
  lang: "fr",
  title: "20H-FLE",
  heading: "20H-FLE",
  description: "Un espace calme pour pratiquer le français de façon régulière, intentionnelle et mesurable.",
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
    "Un espace calme pour pratiquer le français de façon régulière, intentionnelle et mesurable.";

  const ledgerHtml = `
    <aside class="home-ledger" aria-label="Repères de la méthode">
      <p class="home-ledger-label">Méthode</p>
      <ol class="method-ledger">
        <li class="method-ledger-item">
          <span class="method-ledger-metric">20 h</span>
          <div class="method-ledger-copy">
            <h2 class="method-ledger-title">Un cap mesurable</h2>
            <p class="method-ledger-desc">1 200 minutes de pratique délibérée par compétence, suivies à la minute près.</p>
          </div>
        </li>
        <li class="method-ledger-item">
          <span class="method-ledger-metric">00:00</span>
          <div class="method-ledger-copy">
            <h2 class="method-ledger-title">Travail focalisé</h2>
            <p class="method-ledger-desc">Un espace Focus plein écran qui sanctuarise l'effort et isole les pauses du cumul.</p>
          </div>
        </li>
        <li class="method-ledger-item">
          <span class="method-ledger-metric">100 %</span>
          <div class="method-ledger-copy">
            <h2 class="method-ledger-title">Progrès durable</h2>
            <p class="method-ledger-desc">Historique chronologique, notes de séance et badge acquis définitivement à 20 heures.</p>
          </div>
        </li>
      </ol>
    </aside>
  `;

  let bodyContent = "";
  if (model.currentUser) {
    const userEmail = escapeHtml(model.currentUser.email);
    bodyContent = `
      <div class="home-grid">
        <section class="home-hero" aria-label="Présentation">
          <span class="home-eyebrow">PAWSE</span>
          <h1>${escapeHtml(heading)}</h1>
          <p class="home-signature">Le progrès se construit.</p>
          <p class="home-lead">Bonjour ${userEmail}</p>
          <p class="home-meta">Connecté en tant que ${userEmail}</p>
          <div class="home-actions">
            <a href="/compte" class="btn btn-primary">Mon espace apprenant</a>
            <a href="/competences" class="btn btn-secondary">Mes compétences</a>
          </div>
        </section>
        ${ledgerHtml}
      </div>
    `;
  } else {
    bodyContent = `
      <div class="home-grid">
        <section class="home-hero" aria-label="Présentation">
          <span class="home-eyebrow">PAWSE</span>
          <h1>${escapeHtml(heading)}</h1>
          <p class="home-signature">Le progrès se construit.</p>
          <p class="home-lead">${escapeHtml(description)}</p>
          <div class="home-actions">
            <a href="/inscription" class="btn btn-primary">Commencer les 20 heures</a>
            <a href="/connexion" class="btn btn-secondary">J'ai déjà un compte</a>
          </div>
        </section>
        ${ledgerHtml}
      </div>
    `;
  }

  return renderLayout({
    title,
    content: bodyContent,
    currentUser: model.currentUser,
    csrfToken: model.csrfToken,
    lang,
  });
}
