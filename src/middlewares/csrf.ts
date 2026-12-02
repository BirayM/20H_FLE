import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { renderForbiddenPage } from "../views/forbidden.js";

function isMutatingRoute(path: string): boolean {
  if (path === "/inscription" || path === "/connexion" || path === "/deconnexion") {
    return true;
  }
  if (path === "/competences" || path.startsWith("/competences/")) {
    return true;
  }
  return false;
}

/**
 * Middleware de protection anti-CSRF vérifiant en temps constant le jeton _csrf
 * sur toutes les routes modifiant un état (POST /inscription, /connexion, /deconnexion, /competences...).
 * En cas d'absence, d'invalidité ou d'expiration, renvoie HTTP 403 (Principe IV et FR-016, FR-022).
 */
export function csrfMiddleware(req: Request, res: Response, next: NextFunction): void {
  const safeMethods = ["GET", "HEAD", "OPTIONS"];
  if (safeMethods.includes(req.method)) {
    next();
    return;
  }

  // Seules les routes enregistrées comme modifiant un état nécessitent le jeton CSRF.
  // Les requêtes vers des chemins non mutants ou inconnus (ex: POST /) poursuivent vers 404.
  if (!isMutatingRoute(req.path)) {
    next();
    return;
  }

  const expectedToken = req.userSession?.csrfToken;
  const submittedToken = req.body?._csrf;

  if (
    !expectedToken ||
    !submittedToken ||
    typeof submittedToken !== "string" ||
    submittedToken.length !== expectedToken.length
  ) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(403).send(
      renderForbiddenPage({
        currentUser: req.currentUser ? { email: req.currentUser.email } : null,
        csrfToken: req.userSession?.csrfToken,
      })
    );
    return;
  }

  const expectedBuffer = Buffer.from(expectedToken, "utf-8");
  const submittedBuffer = Buffer.from(submittedToken, "utf-8");

  if (!crypto.timingSafeEqual(expectedBuffer, submittedBuffer)) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(403).send(
      renderForbiddenPage({
        currentUser: req.currentUser ? { email: req.currentUser.email } : null,
        csrfToken: req.userSession?.csrfToken,
      })
    );
    return;
  }

  next();
}
