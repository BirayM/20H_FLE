import fs from "node:fs";
import path from "node:path";
import { escapeHtml } from "../common/layout.js";

export interface FocusViewState {
  readonly skill: {
    readonly id: string;
    readonly name: string;
  };
  readonly csrfToken: string;
  readonly progress: {
    readonly totalSeconds: number;
    readonly totalMinutes: number;
    readonly remainingSeconds: number;
    readonly remainingMinutes: number;
    readonly percentage: number;
    readonly clampedPercentage: number;
  };
}

let cachedSommeilSvg: string | null = null;

function getSommeilSvg(): string {
  if (cachedSommeilSvg) {
    return cachedSommeilSvg;
  }
  try {
    const svgPath = path.join(process.cwd(), "design", "mascot", "sommeil.svg");
    cachedSommeilSvg = fs.readFileSync(svgPath, "utf-8");
    return cachedSommeilSvg;
  } catch {
    return "";
  }
}

/**
 * Vue SSR de l'espace immersif plein écran Focus (GET /competences/:id/focus).
 * Occupant 100vw × 100dvh, sans barres globales de navigation (Principe III & VII).
 */
export function renderFocusView(state: FocusViewState): string {
  const { skill, csrfToken, progress } = state;
  const pageTitle = `${escapeHtml(skill.name)} &mdash; Focus | PAWSE`;

  const totalHours = Math.floor(progress.totalSeconds / 3600);
  const totalMinutesRemainder = String(Math.floor((progress.totalSeconds % 3600) / 60)).padStart(2, "0");
  const formattedCumul = `${totalHours} h ${totalMinutesRemainder} min`;
  const formattedPct = `${progress.percentage.toFixed(1).replace(".", ",")}&nbsp;%`;

  return `<!DOCTYPE html>
<html lang="fr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${pageTitle}</title>
    <link rel="stylesheet" href="/tokens.css">
    <link rel="stylesheet" href="/css/app.css">
  </head>
  <body class="focus-body">
    <main
      class="focus-viewport"
      id="focus-app"
      data-skill-id="${escapeHtml(skill.id)}"
      data-skill-name="${escapeHtml(skill.name)}"
      data-current-total-seconds="${progress.totalSeconds}"
    >
      <!-- Zone d'annonces vocales polies pour technologies d'assistance (FR-022, SC-006) -->
      <div id="focus-announcer" class="sr-only" aria-live="polite" aria-atomic="true"></div>

      <!-- Secours dégradation sans script (FR-024, SC-008) -->
      <noscript>
        <div class="noscript-banner">
          <h2>Minuteur interactif non disponible sans JavaScript</h2>
          <p>Le chronométrage en temps réel immersif requiert l'activation de JavaScript.</p>
          <a href="/competences/${escapeHtml(skill.id)}#ajouter-seance" class="btn btn-primary">
            Consigner une séance manuellement
          </a>
        </div>
      </noscript>

      <!-- Écran Focus : Travail actif et Pause manuelle (US1) -->
      <section class="focus-screen" id="screen-focus" aria-label="Espace de travail concentré">
        <!-- Zone Haute -->
        <header class="focus-topbar">
          <div class="focus-topbar-identity">
            <span class="focus-brand">PAWSE</span>
            <h1 class="focus-skill-title">${escapeHtml(skill.name)}</h1>
          </div>
          <div class="focus-topbar-controls">
            <button type="button" class="btn btn-secondary btn-compact focus-mode-btn" id="btn-toggle-mode" aria-label="Configurer le mode de concentration">
              Mode : Libre
            </button>
            <div class="focus-status" id="focus-status-badge">
              <span class="status-dot"></span>
              <span class="status-label" id="focus-status-text">En cours</span>
              <span class="focus-cycle-tag hidden" id="focus-cycle-tag">Cycle 1 / 4</span>
            </div>
            <button type="button" class="btn btn-secondary focus-deep-btn" id="btn-toggle-deep" aria-label="Basculer en mode Deep Focus">
              Deep Focus
            </button>
          </div>
        </header>

        <!-- Panneau de configuration Pomodoro (dépliable) -->
        <aside class="pomodoro-config-panel hidden" id="pomodoro-config-panel" aria-label="Configuration Pomodoro">
          <div class="pomodoro-config-inner">
            <div class="config-header">
              <span class="config-legend">Pomodoro · 20H-FLE</span>
              <h2 class="config-title">Rythme de travail</h2>
            </div>

            <div class="preset-buttons" role="group" aria-label="Présélections de durées">
              <button type="button" class="btn btn-secondary btn-compact is-active" data-preset="CLASSIC" id="preset-btn-classic">Classique (25/5)</button>
              <button type="button" class="btn btn-secondary btn-compact" data-preset="INTENSIVE" id="preset-btn-intensive">Intensif (50/10)</button>
              <button type="button" class="btn btn-secondary btn-compact" data-preset="DEEP" id="preset-btn-deep">Approfondi (90/15)</button>
              <button type="button" class="btn btn-secondary btn-compact" data-preset="CUSTOM" id="preset-btn-custom">Personnalisé</button>
            </div>

            <div class="custom-durations hidden" id="custom-durations-row">
              <div class="custom-field">
                <label for="input-custom-work">Travail (min)</label>
                <input type="number" id="input-custom-work" min="1" max="180" value="25">
              </div>
              <div class="custom-field">
                <label for="input-custom-short">Pause courte (min)</label>
                <input type="number" id="input-custom-short" min="1" max="60" value="5">
              </div>
              <div class="custom-field">
                <label for="input-custom-long">Pause longue (min)</label>
                <input type="number" id="input-custom-long" min="1" max="90" value="15">
              </div>
            </div>

            <div class="pomodoro-options-group">
              <div class="cycles-field">
                <label for="input-cycles-count">Cycles avant pause longue</label>
                <input type="number" id="input-cycles-count" min="1" max="12" value="4">
              </div>
              <label class="toggle-checkbox">
                <input type="checkbox" id="checkbox-auto-transition">
                <span>Transitions automatiques</span>
              </label>
              <label class="toggle-checkbox">
                <input type="checkbox" id="checkbox-sound" checked>
                <span>Signal sonore au début des pauses</span>
              </label>
            </div>

            <div class="config-actions">
              <button type="button" class="btn btn-primary btn-compact" id="btn-start-pomodoro-launch">Activer Pomodoro</button>
              <button type="button" class="btn btn-secondary btn-compact" id="btn-switch-to-classic">Repasser en mode Libre</button>
            </div>
          </div>
        </aside>

        <!-- Zone Centrale : Chronomètre monumental calibré en JetBrains Mono Light -->
        <div class="focus-center">
          <time class="focus-chrono" id="focus-chrono-display" aria-hidden="true">00:00:00</time>
        </div>

        <!-- Zone Basse : Projection vers 20h et trio de commandes -->
        <footer class="focus-bottombar">
          <div class="focus-projection" id="focus-projection-text">
            <span class="focus-metric">
              <span class="focus-metric-label">Cumul</span>
              <strong class="focus-metric-value">${formattedCumul}</strong>
            </span>
            <span class="focus-metric">
              <span class="focus-metric-label">Objectif 20 h</span>
              <strong class="focus-metric-value">${formattedPct}</strong>
            </span>
          </div>
          <div class="focus-actions">
            <button type="button" class="btn btn-primary" id="btn-pause-toggle">Pause</button>
            <button type="button" class="btn btn-secondary" id="btn-take-break">Prendre une pause</button>
            <button type="button" class="btn btn-outline" id="btn-finish-focus">Terminer</button>
          </div>
        </footer>
      </section>

      <!-- Écran Break : Pause structurée asymétrique 60 % crème / 40 % sauge (US2) -->
      <section class="break-screen hidden" id="screen-break" aria-label="Écran de pause structurée">
        <div class="break-content">
          <div class="break-header">
            <span class="break-label">PAUSE STRUCTURÉE</span>
            <h2 class="break-message">Prenez un moment pour respirer</h2>
          </div>
          <time class="break-chrono" id="break-chrono-display" aria-hidden="true">00:00</time>
          <p class="break-progress">
            <span>${escapeHtml(skill.name)}</span>
            <span class="break-progress-value">${formattedCumul} (${formattedPct})</span>
          </p>
          <div class="break-actions">
            <button type="button" class="btn btn-primary" id="btn-resume-work">Reprendre le travail</button>
            <button type="button" class="btn btn-outline" id="btn-finish-day">Terminer la journée</button>
          </div>
        </div>
        <div class="break-mascot-panel">
          <div class="mascot-socle">
            ${getSommeilSvg()}
          </div>
        </div>
      </section>

      <!-- Écran Review : Récapitulatif et validation (US3) -->
      <section class="review-screen hidden" id="screen-review" aria-label="Récapitulatif de séance">
        <div class="review-card">
          <div class="review-intro">
            <span class="review-eyebrow">PAWSE</span>
            <h2>Bilan de votre séance</h2>
            <p class="review-skill-name">${escapeHtml(skill.name)}</p>
          </div>

          <div class="review-main">
            <!-- Avertissement si durée < 60 secondes (FR-015, Q2) -->
            <div class="review-warning hidden" id="review-warning-short">
              <p>Une séance de travail nécessite au moins 1 minute de pratique effective pour être enregistrée.</p>
              <div class="review-warning-actions">
                <button type="button" class="btn btn-primary" id="btn-review-resume">Reprendre</button>
                <button type="button" class="btn btn-ghost" id="btn-review-abandon">Abandonner la séance</button>
              </div>
            </div>

            <!-- Formulaire d'enregistrement définitif (durée >= 60s) -->
            <form method="POST" action="/competences/${escapeHtml(skill.id)}/focus/enregistrer" id="form-save-focus" class="review-form">
              <input type="hidden" name="_csrf" value="${escapeHtml(csrfToken)}">
              <input type="hidden" name="client_session_id" id="input-client-session-id" value="">
              <input type="hidden" name="duration_seconds" id="input-duration-seconds" value="">
              <input type="hidden" name="session_mode" id="input-session-mode" value="CLASSIC">
              <input type="hidden" name="pomodoro_format" id="input-pomodoro-format" value="">
              <input type="hidden" name="completed_cycles" id="input-completed-cycles" value="0">
              <input type="hidden" name="target_cycles" id="input-target-cycles" value="4">
              <input type="hidden" name="break_duration_seconds" id="input-break-duration-seconds" value="0">

              <div class="review-stats">
                <div class="stat-item">
                  <span class="stat-label">Temps d'effort net</span>
                  <strong class="stat-value" id="review-duration-text">0 h 00 min 00 s</strong>
                </div>
                <div class="stat-item">
                  <span class="stat-label">Nouveau cumul</span>
                  <strong class="stat-value" id="review-total-text">--</strong>
                </div>
                <div class="stat-item hidden" id="review-stat-cycles">
                  <span class="stat-label">Cycles complétés</span>
                  <strong class="stat-value" id="review-cycles-text">--</strong>
                </div>
              </div>

              <div class="form-group">
                <label for="review-notes">Notes d'apprentissage (facultatif)</label>
                <textarea
                  id="review-notes"
                  name="notes"
                  maxlength="1000"
                  rows="3"
                  placeholder="Qu'avez-vous pratiqué ou retenu lors de cette séance ?"
                ></textarea>
                <small>Jusqu'à 1000 caractères.</small>
              </div>

              <div class="review-form-actions">
                <button type="submit" class="btn btn-primary" id="btn-submit-focus">Enregistrer ma séance</button>
                <button type="button" class="btn btn-ghost" id="btn-abandon-focus">Abandonner sans enregistrer</button>
              </div>
            </form>
          </div>
        </div>
      </section>
    </main>

    <script type="module" src="/js/focus-timer.js"></script>
  </body>
</html>
`;
}
