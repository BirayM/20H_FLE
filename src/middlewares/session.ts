import type { NextFunction, Request, Response } from "express";
import {
  createSession,
  findSessionById,
  purgeExpiredSessions,
  touchSession,
  type UserSession,
} from "../models/session.js";
import { findUserById, type UserAccount } from "../models/user.js";

declare global {
  namespace Express {
    interface Request {
      userSession?: UserSession;
      currentUser?: UserAccount | null;
    }
  }
}

/**
 * Extrait les cookies de l'en-tête Cookie sans dépendance externe (Principe I).
 */
export function parseCookies(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) {
    return cookies;
  }

  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.substring(0, idx).trim();
    const val = pair.substring(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

const COOKIE_NAME = "session_id";
const COOKIE_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000; // 14 jours

function removeExistingSessionCookie(res: Response): void {
  const existing = res.getHeader("Set-Cookie");
  if (existing) {
    const headerList = Array.isArray(existing)
      ? existing.map(String)
      : [String(existing)];
    const filtered = headerList.filter((cookie) => !cookie.startsWith(`${COOKIE_NAME}=`));
    res.setHeader("Set-Cookie", filtered);
  }
}

/**
 * Positionne le cookie de session sécurisé avec HttpOnly, SameSite=Lax et Secure en production.
 */
export function setSessionCookie(res: Response, sessionId: string): void {
  removeExistingSessionCookie(res);
  const isProd = process.env.NODE_ENV === "production";
  res.cookie(COOKIE_NAME, sessionId, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    maxAge: COOKIE_MAX_AGE_MS,
  });
}

/**
 * Invalide et supprime le cookie de session côté client.
 */
export function clearSessionCookie(res: Response): void {
  removeExistingSessionCookie(res);
  const isProd = process.env.NODE_ENV === "production";
  res.cookie(COOKIE_NAME, "", {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    maxAge: 0,
    expires: new Date(0),
  });
}

/**
 * Middleware de session persistante adossé à SQLite.
 */
export function sessionMiddleware(req: Request, res: Response, next: NextFunction): void {
  // Purge préventive des sessions expirées (FR-015, T038)
  try {
    purgeExpiredSessions();
  } catch {
    // Si la base n'est pas encore initialisée, continue
  }

  const cookies = parseCookies(req.headers.cookie);
  const sessionId = cookies[COOKIE_NAME];

  let session: UserSession | null = null;
  if (sessionId) {
    session = findSessionById(sessionId);
  }

  if (session) {
    touchSession(session.id);
    setSessionCookie(res, session.id);

    req.userSession = session;
    if (session.userId) {
      req.currentUser = findUserById(session.userId);
    } else {
      req.currentUser = null;
    }
  } else {
    // Création d'une session visiteur neuve (pré-auth ou anonyme)
    const newSession = createSession();
    setSessionCookie(res, newSession.id);
    req.userSession = newSession;
    req.currentUser = null;
  }

  next();
}
