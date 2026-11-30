import express, { type Express, type Request, type Response } from "express";
import { renderHomePage } from "./views/home.js";
import { renderNotFoundPage, type ErrorResponse } from "./views/not-found.js";

export interface HealthResponse {
  readonly status: "ok";
}

export { type ErrorResponse } from "./views/not-found.js";

export function createApp(): Express {
  const app = express();

  // Sécurité défensive : désactivation de l'en-tête X-Powered-By (Principe IV)
  app.disable("x-powered-by");

  // Route d'accueil SSR-First (User Story 1 - FR-003)
  app.get("/", (_req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(200).send(renderHomePage());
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
    res.status(404).send(renderNotFoundPage());
  });

  return app;
}

export const app: Express = createApp();
export default app;
