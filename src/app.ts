import express, { type Express, type Request, type Response } from "express";
import path from "node:path";
import { renderHomePage } from "./views/home.js";
import { renderNotFoundPage, type ErrorResponse } from "./views/not-found.js";
import { renderRegisterPage } from "./views/register.js";
import { renderLoginPage } from "./views/login.js";
import { renderAccountPage } from "./views/account.js";
import { sessionMiddleware, setSessionCookie, clearSessionCookie } from "./middlewares/session.js";
import { csrfMiddleware } from "./middlewares/csrf.js";
import { authGuard } from "./middlewares/auth-guard.js";
import { loginUser, logoutUser, registerUser } from "./services/auth.js";

export interface HealthResponse {
  readonly status: "ok";
}

export { type ErrorResponse } from "./views/not-found.js";

/**
 * Valide et assainit le paramètre de redirection returnTo (Clarification Q5 et FR-008).
 * Doit être un chemin local absolu strict (débute par '/', sans '//' ni protocole).
 */
export function sanitizeReturnTo(returnTo?: unknown): string {
  if (typeof returnTo !== "string") {
    return "/";
  }
  const trimmed = returnTo.trim();
  if (
    trimmed.startsWith("/") &&
    !trimmed.startsWith("//") &&
    !trimmed.includes(":") &&
    !/[\r\n\t]/.test(trimmed)
  ) {
    return trimmed;
  }
  return "/";
}

export function createApp(): Express {
  const app = express();

  // Sécurité défensive : désactivation de l'en-tête X-Powered-By (Principe IV)
  app.disable("x-powered-by");

  // Distribution des actifs statiques locaux (CSS applicatif, polices WOFF2)
  app.use(
    express.static(path.join(process.cwd(), "public"), {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith(".woff2")) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        } else if (filePath.endsWith(".css")) {
          res.setHeader("Cache-Control", "public, max-age=3600");
        }
      },
    })
  );

  // Distribution du fichier de jetons de design à la racine /tokens.css
  app.use(
    "/tokens.css",
    express.static(path.join(process.cwd(), "design", "tokens.css"), {
      setHeaders: (res) => {
        res.setHeader("Cache-Control", "public, max-age=3600");
      },
    })
  );

  // Parseur de formulaire HTML (application/x-www-form-urlencoded)
  app.use(express.urlencoded({ extended: false }));

  // Middleware de session persistante adossé à SQLite
  app.use(sessionMiddleware);

  // Middleware de protection anti-CSRF
  app.use(csrfMiddleware);

  // Route d'accueil SSR-First (FR-003, FR-006)
  app.get("/", (req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(200).send(
      renderHomePage({
        currentUser: req.currentUser ? { email: req.currentUser.email } : null,
        csrfToken: req.userSession?.csrfToken,
      })
    );
  });

  // Page d'inscription (FR-001)
  app.get("/inscription", (req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(200).send(
      renderRegisterPage({
        csrfToken: req.userSession?.csrfToken ?? "",
      })
    );
  });

  // Traitement du formulaire d'inscription (FR-001 à FR-005)
  app.post("/inscription", async (req: Request, res: Response) => {
    const email = typeof req.body?.email === "string" ? req.body.email : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    const result = await registerUser({
      email,
      password,
      currentSessionId: req.userSession?.id,
    });

    if (!result.success) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.status(422).send(
        renderRegisterPage({
          values: { email },
          errors: result.errors,
          csrfToken: req.userSession?.csrfToken ?? "",
        })
      );
      return;
    }

    if (result.session) {
      setSessionCookie(res, result.session.id);
    }

    res.redirect(303, "/");
  });

  // Page de connexion (FR-007)
  app.get("/connexion", (req: Request, res: Response) => {
    const rawReturnTo = req.query.returnTo;
    const returnTo = typeof rawReturnTo === "string" ? sanitizeReturnTo(rawReturnTo) : "";

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(200).send(
      renderLoginPage({
        values: { returnTo },
        csrfToken: req.userSession?.csrfToken ?? "",
      })
    );
  });

  // Traitement du formulaire de connexion (FR-007 à FR-009)
  app.post("/connexion", async (req: Request, res: Response) => {
    const email = typeof req.body?.email === "string" ? req.body.email : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const returnTo = sanitizeReturnTo(req.body?.returnTo);

    const result = await loginUser({
      email,
      password,
      currentSessionId: req.userSession?.id,
    });

    if (!result.success) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.status(422).send(
        renderLoginPage({
          values: { email, returnTo },
          error: result.error,
          csrfToken: req.userSession?.csrfToken ?? "",
        })
      );
      return;
    }

    if (result.session) {
      setSessionCookie(res, result.session.id);
    }

    res.redirect(303, returnTo);
  });

  // Déconnexion et révocation de session (FR-010)
  app.post("/deconnexion", (req: Request, res: Response) => {
    if (req.userSession) {
      logoutUser(req.userSession.id);
    }
    clearSessionCookie(res);
    res.redirect(303, "/");
  });

  // Espace personnel réservé aux membres connectés (FR-011, FR-012, US-4)
  app.get("/compte", authGuard, (req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");

    const user = req.currentUser!;
    res.status(200).send(
      renderAccountPage({
        user: {
          id: user.id,
          email: user.email,
          createdAt: user.createdAt,
        },
        csrfToken: req.userSession?.csrfToken ?? "",
      })
    );
  });

  // Sonde de santé opérationnelle (User Story 2 - FR-004)
  app.get("/health", (_req: Request, res: Response<HealthResponse>) => {
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.status(200).json({ status: "ok" });
  });

  // Middleware de capture 404 avec négociation de contenu (User Story 3 - FR-005)
  app.use((req: Request, res: Response) => {
    if (req.accepts(["html", "json"]) === "json") {
      res.status(404).json({ error: "Ressource non trouvée" });
      return;
    }

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(404).send(
      renderNotFoundPage({
        currentUser: req.currentUser ? { email: req.currentUser.email } : null,
        csrfToken: req.userSession?.csrfToken,
      })
    );
  });

  return app;
}

export const app: Express = createApp();
export default app;
