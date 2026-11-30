import type { NextFunction, Request, Response } from "express";

/**
 * Middleware de garde d'authentification (FR-012, RG-ACC-07).
 * Si aucune session authentifiée active n'est associée à la requête,
 * interrompt le traitement et redirige en 303 vers /connexion?returnTo=<originalUrl>.
 */
export function authGuard(req: Request, res: Response, next: NextFunction): void {
  if (!req.currentUser || !req.userSession || !req.userSession.userId) {
    const targetUrl = req.originalUrl || "/compte";
    const returnTo = encodeURIComponent(targetUrl);
    res.redirect(303, `/connexion?returnTo=${returnTo}`);
    return;
  }

  next();
}
