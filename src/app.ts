import express, { type Express, type Request, type Response } from "express";
import path from "node:path";
import { renderHomePage } from "./views/home.js";
import { renderNotFoundPage, type ErrorResponse } from "./views/not-found.js";
import { renderRegisterPage } from "./views/register.js";
import { renderLoginPage } from "./views/login.js";
import { renderAccountPage } from "./views/account.js";
import { renderSkillListPage } from "./views/skills/list.js";
import { renderSkillFormPage } from "./views/skills/form.js";
import { renderSkillDetailPage } from "./views/skills/detail.js";
import { renderFocusView } from "./views/skills/focus.js";
import { renderSessionFormPage } from "./views/skills/session-form.js";
import { renderDeleteConfirmPage } from "./views/skills/delete-confirm.js";
import {
  listUserSkillsService,
  createSkillService,
  getSkillDetailService,
  getSkillForEditService,
  updateSkillService,
  getSkillForDeleteService,
  deleteSkillService,
  addPracticeSessionService,
  addFocusSessionService,
  getPracticeSessionForEditService,
  updatePracticeSessionService,
  deletePracticeSessionService,
  calculateProgressDetailed,
} from "./services/skills.js";
import { sumPracticeSecondsBySkillId } from "./models/practice-session.js";
import { sessionMiddleware, setSessionCookie, clearSessionCookie, parseCookies } from "./middlewares/session.js";
import { csrfMiddleware } from "./middlewares/csrf.js";
import { authGuard } from "./middlewares/auth-guard.js";
import { loginUser, logoutUser, registerUser } from "./services/auth.js";

declare global {
  namespace Express {
    interface Request {
      theme?: "light" | "dark";
    }
  }
}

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

  const isDevMode =
    process.env.NODE_ENV !== "production" &&
    process.env.NODE_ENV !== "test" &&
    !process.env.VITEST;

  // Distribution des actifs statiques locaux (CSS applicatif, polices WOFF2)
  app.use(
    express.static(path.join(process.cwd(), "public"), {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith(".woff2")) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        } else if (filePath.endsWith(".css")) {
          res.setHeader(
            "Cache-Control",
            isDevMode ? "no-cache" : "public, max-age=3600"
          );
        }
      },
    })
  );

  // Distribution du fichier de jetons de design à la racine /tokens.css
  app.use(
    "/tokens.css",
    express.static(path.join(process.cwd(), "design", "tokens.css"), {
      setHeaders: (res) => {
        res.setHeader(
          "Cache-Control",
          isDevMode ? "no-cache" : "public, max-age=3600"
        );
      },
    })
  );

  // Parseur de formulaire HTML (application/x-www-form-urlencoded)
  app.use(express.urlencoded({ extended: false }));

  // Middleware de session persistante adossé à SQLite
  app.use(sessionMiddleware);

  // Extraction de la préférence de thème depuis le cookie
  app.use((req: Request, _res: Response, next) => {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies["theme"] === "dark" || cookies["theme"] === "light") {
      req.theme = cookies["theme"];
    }
    next();
  });

  // Bascule du thème (Mode Sombre / Mode Clair)
  const handleThemeToggle = (req: Request, res: Response) => {
    const rawTheme = req.body?.theme || req.query?.theme;
    const currentTheme = parseCookies(req.headers.cookie)["theme"];
    const nextTheme = rawTheme === "dark" || rawTheme === "light"
      ? rawTheme
      : currentTheme === "dark" ? "light" : "dark";

    res.setHeader(
      "Set-Cookie",
      `theme=${nextTheme}; Path=/; Max-Age=31536000; SameSite=Lax`
    );

    const returnTo = sanitizeReturnTo(
      (typeof req.body?.returnTo === "string" ? req.body.returnTo : null) ||
      (typeof req.query?.returnTo === "string" ? req.query.returnTo : null) ||
      req.headers.referer ||
      "/"
    );
    res.redirect(303, returnTo);
  };

  app.post("/theme", handleThemeToggle);
  app.get("/theme", handleThemeToggle);

  // Garde d'authentification pour toutes les routes /competences (FR-002, contracts/http-api.md)
  app.use("/competences", authGuard);

  // Middleware de protection anti-CSRF
  app.use(csrfMiddleware);

  // Route d'accueil SSR-First (FR-003, FR-006)
  app.get("/", (req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(200).send(
      renderHomePage({
        currentUser: req.currentUser ? { email: req.currentUser.email } : null,
        csrfToken: req.userSession?.csrfToken,
        theme: req.theme,
      })
    );
  });

  // Page d'inscription (FR-001)
  app.get("/inscription", (req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(200).send(
      renderRegisterPage({
        csrfToken: req.userSession?.csrfToken ?? "",
        theme: req.theme,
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
          theme: req.theme,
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
        theme: req.theme,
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
          theme: req.theme,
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
        theme: req.theme,
      })
    );
  });

  // Liste des compétences de l'utilisateur connecté (US1 - FR-005)
  app.get("/competences", authGuard, (req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");

    const skills = listUserSkillsService(req.currentUser!.id);
    res.status(200).send(
      renderSkillListPage({
        skills,
        currentUser: { email: req.currentUser!.email },
        csrfToken: req.userSession?.csrfToken,
        theme: req.theme,
      })
    );
  });

  // Formulaire de création d'une nouvelle compétence (US1 - FR-003)
  app.get("/competences/nouvelle", authGuard, (req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");

    res.status(200).send(
      renderSkillFormPage({
        csrfToken: req.userSession?.csrfToken ?? "",
        currentUser: { email: req.currentUser!.email },
      })
    );
  });

  // Traitement de création d'une compétence (US1 - FR-003, FR-004)
  app.post("/competences", authGuard, (req: Request, res: Response) => {
    const result = createSkillService(req.currentUser!.id, req.body);

    if (!result.success) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");

      res.status(422).send(
        renderSkillFormPage({
          values: result.values,
          errors: result.errors,
          csrfToken: req.userSession?.csrfToken ?? "",
          currentUser: { email: req.currentUser!.email },
        })
      );
      return;
    }

    res.redirect(303, `/competences/${result.skill.id}`);
  });

  // Fiche détaillée d'une compétence (US1 - FR-005, FR-007)
  app.get("/competences/:id", authGuard, (req: Request, res: Response) => {
    const skillId = Array.isArray(req.params.id) ? req.params.id[0] ?? "" : req.params.id ?? "";
    const data = getSkillDetailService(skillId, req.currentUser!.id);

    if (!data) {
      if (req.accepts(["html", "json"]) === "json") {
        res.status(404).json({ error: "Ressource non trouvée" });
        return;
      }
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.status(404).send(
        renderNotFoundPage({
          currentUser: { email: req.currentUser!.email },
          csrfToken: req.userSession?.csrfToken,
        })
      );
      return;
    }

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");

    res.status(200).send(
      renderSkillDetailPage({
        skill: data.skill,
        progress: data.progress,
        sessions: data.sessions,
        currentUser: { email: req.currentUser!.email },
        csrfToken: req.userSession?.csrfToken ?? "",
        theme: req.theme,
      })
    );
  });

  // Espace immersif de travail concentré plein écran (005-focus-timer-sessions - T013)
  app.get("/competences/:id/focus", authGuard, (req: Request, res: Response) => {
    const skillId = Array.isArray(req.params.id) ? req.params.id[0] ?? "" : req.params.id ?? "";
    const data = getSkillDetailService(skillId, req.currentUser!.id);

    if (!data) {
      if (req.accepts(["html", "json"]) === "json") {
        res.status(404).json({ error: "Ressource non trouvée" });
        return;
      }
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.status(404).send(
        renderNotFoundPage({
          currentUser: { email: req.currentUser!.email },
          csrfToken: req.userSession?.csrfToken,
        })
      );
      return;
    }

    const totalSeconds = sumPracticeSecondsBySkillId(skillId);
    const detailedProgress = calculateProgressDetailed(totalSeconds, data.progress.isBadgeUnlocked);

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");

    res.status(200).send(
      renderFocusView({
        skill: {
          id: data.skill.id,
          name: data.skill.name,
        },
        csrfToken: req.userSession?.csrfToken ?? "",
        progress: detailedProgress,
      })
    );
  });

  // Enregistrement définitif d'une séance Focus avec idempotence stricte (005-focus-timer-sessions - T026)
  app.post(
    "/competences/:id/focus/enregistrer",
    authGuard,
    (req: Request, res: Response) => {
      const skillId = Array.isArray(req.params.id) ? req.params.id[0] ?? "" : req.params.id ?? "";
      const result = addFocusSessionService(skillId, req.currentUser!.id, {
        client_session_id: req.body?.client_session_id,
        duration_seconds: req.body?.duration_seconds,
        notes: req.body?.notes,
        session_mode: req.body?.session_mode,
        pomodoro_format: req.body?.pomodoro_format,
        completed_cycles: req.body?.completed_cycles,
        target_cycles: req.body?.target_cycles,
        break_duration_seconds: req.body?.break_duration_seconds,
      });

      if (result.notFound) {
        if (req.accepts(["html", "json"]) === "json") {
          res.status(404).json({ error: "Ressource non trouvée" });
          return;
        }
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.status(404).send(
          renderNotFoundPage({
            currentUser: { email: req.currentUser!.email },
            csrfToken: req.userSession?.csrfToken,
          })
        );
        return;
      }

      if (!result.success) {
        if (req.accepts(["html", "json"]) === "json") {
          res.status(result.status).json({ error: result.error });
          return;
        }
        res.status(result.status).send(result.error);
        return;
      }

      res.redirect(303, `/competences/${skillId}`);
    }
  );

  // Formulaire de modification d'une compétence (US5 - FR-015)
  app.get("/competences/:id/modifier", authGuard, (req: Request, res: Response) => {
    const skillId = Array.isArray(req.params.id) ? req.params.id[0] ?? "" : req.params.id ?? "";
    const skill = getSkillForEditService(skillId, req.currentUser!.id);

    if (!skill) {
      if (req.accepts(["html", "json"]) === "json") {
        res.status(404).json({ error: "Ressource non trouvée" });
        return;
      }
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.status(404).send(
        renderNotFoundPage({
          currentUser: { email: req.currentUser!.email },
          csrfToken: req.userSession?.csrfToken,
        })
      );
      return;
    }

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");

    res.status(200).send(
      renderSkillFormPage({
        isEdit: true,
        skillId: skill.id,
        values: {
          name: skill.name,
          description: skill.description,
        },
        currentUser: { email: req.currentUser!.email },
        csrfToken: req.userSession?.csrfToken ?? "",
      })
    );
  });

  // Traitement de modification d'une compétence (US5 - FR-015)
  app.post("/competences/:id/modifier", authGuard, (req: Request, res: Response) => {
    const skillId = Array.isArray(req.params.id) ? req.params.id[0] ?? "" : req.params.id ?? "";
    const result = updateSkillService(skillId, req.currentUser!.id, req.body);

    if (result.notFound) {
      if (req.accepts(["html", "json"]) === "json") {
        res.status(404).json({ error: "Ressource non trouvée" });
        return;
      }
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.status(404).send(
        renderNotFoundPage({
          currentUser: { email: req.currentUser!.email },
          csrfToken: req.userSession?.csrfToken,
        })
      );
      return;
    }

    if (!result.success) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");

      res.status(422).send(
        renderSkillFormPage({
          isEdit: true,
          skillId,
          values: result.values,
          errors: result.errors,
          currentUser: { email: req.currentUser!.email },
          csrfToken: req.userSession?.csrfToken ?? "",
        })
      );
      return;
    }

    res.redirect(303, `/competences/${skillId}`);
  });

  // Écran intermédiaire de confirmation de suppression (US5 - FR-016)
  app.get("/competences/:id/supprimer", authGuard, (req: Request, res: Response) => {
    const skillId = Array.isArray(req.params.id) ? req.params.id[0] ?? "" : req.params.id ?? "";
    const deleteData = getSkillForDeleteService(skillId, req.currentUser!.id);

    if (!deleteData) {
      if (req.accepts(["html", "json"]) === "json") {
        res.status(404).json({ error: "Ressource non trouvée" });
        return;
      }
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.status(404).send(
        renderNotFoundPage({
          currentUser: { email: req.currentUser!.email },
          csrfToken: req.userSession?.csrfToken,
        })
      );
      return;
    }

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");

    res.status(200).send(
      renderDeleteConfirmPage({
        skill: deleteData.skill,
        sessionCount: deleteData.sessionCount,
        currentUser: { email: req.currentUser!.email },
        csrfToken: req.userSession?.csrfToken ?? "",
      })
    );
  });

  // Traitement définitif de suppression (US5 - FR-017)
  app.post("/competences/:id/supprimer", authGuard, (req: Request, res: Response) => {
    const skillId = Array.isArray(req.params.id) ? req.params.id[0] ?? "" : req.params.id ?? "";
    const success = deleteSkillService(skillId, req.currentUser!.id);

    if (!success) {
      if (req.accepts(["html", "json"]) === "json") {
        res.status(404).json({ error: "Ressource non trouvée" });
        return;
      }
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.status(404).send(
        renderNotFoundPage({
          currentUser: { email: req.currentUser!.email },
          csrfToken: req.userSession?.csrfToken,
        })
      );
      return;
    }

    res.redirect(303, "/competences");
  });

  // Consignation d'une séance de pratique (US2 - FR-008, FR-009)
  app.post("/competences/:id/seances", authGuard, (req: Request, res: Response) => {
    const skillId = Array.isArray(req.params.id) ? req.params.id[0] ?? "" : req.params.id ?? "";
    const result = addPracticeSessionService(skillId, req.currentUser!.id, req.body);

    if (result.notFound) {
      if (req.accepts(["html", "json"]) === "json") {
        res.status(404).json({ error: "Ressource non trouvée" });
        return;
      }
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.status(404).send(
        renderNotFoundPage({
          currentUser: { email: req.currentUser!.email },
          csrfToken: req.userSession?.csrfToken,
        })
      );
      return;
    }

    if (!result.success) {
      const data = getSkillDetailService(skillId, req.currentUser!.id);
      if (!data) {
        res.status(404).redirect("/competences");
        return;
      }
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");

      res.status(422).send(
        renderSkillDetailPage({
          skill: data.skill,
          progress: data.progress,
          sessions: data.sessions,
          formValues: result.values,
          formErrors: result.errors,
          currentUser: { email: req.currentUser!.email },
          csrfToken: req.userSession?.csrfToken ?? "",
        })
      );
      return;
    }

    res.redirect(303, `/competences/${skillId}`);
  });

  // Formulaire d'édition d'une séance (US2 - FR-012)
  app.get(
    "/competences/:id/seances/:sessionId/modifier",
    authGuard,
    (req: Request, res: Response) => {
      const skillId = Array.isArray(req.params.id) ? req.params.id[0] ?? "" : req.params.id ?? "";
      const sessionId = Array.isArray(req.params.sessionId)
        ? req.params.sessionId[0] ?? ""
        : req.params.sessionId ?? "";

      const editData = getPracticeSessionForEditService(skillId, sessionId, req.currentUser!.id);

      if (!editData) {
        if (req.accepts(["html", "json"]) === "json") {
          res.status(404).json({ error: "Ressource non trouvée" });
          return;
        }
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.status(404).send(
          renderNotFoundPage({
            currentUser: { email: req.currentUser!.email },
            csrfToken: req.userSession?.csrfToken,
          })
        );
        return;
      }

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");

      res.status(200).send(
        renderSessionFormPage({
          skill: editData.skill,
          session: editData.session,
          currentUser: { email: req.currentUser!.email },
          csrfToken: req.userSession?.csrfToken ?? "",
        })
      );
    }
  );

  // Traitement de modification d'une séance (US2 - FR-012)
  app.post(
    "/competences/:id/seances/:sessionId/modifier",
    authGuard,
    (req: Request, res: Response) => {
      const skillId = Array.isArray(req.params.id) ? req.params.id[0] ?? "" : req.params.id ?? "";
      const sessionId = Array.isArray(req.params.sessionId)
        ? req.params.sessionId[0] ?? ""
        : req.params.sessionId ?? "";

      const result = updatePracticeSessionService(
        skillId,
        sessionId,
        req.currentUser!.id,
        req.body
      );

      if (result.notFound) {
        if (req.accepts(["html", "json"]) === "json") {
          res.status(404).json({ error: "Ressource non trouvée" });
          return;
        }
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.status(404).send(
          renderNotFoundPage({
            currentUser: { email: req.currentUser!.email },
            csrfToken: req.userSession?.csrfToken,
          })
        );
        return;
      }

      if (!result.success) {
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        res.setHeader("Pragma", "no-cache");
        res.setHeader("Expires", "0");

        res.status(422).send(
          renderSessionFormPage({
            skill: result.skill,
            session: result.session,
            values: result.values,
            errors: result.errors,
            currentUser: { email: req.currentUser!.email },
            csrfToken: req.userSession?.csrfToken ?? "",
          })
        );
        return;
      }

      res.redirect(303, `/competences/${skillId}`);
    }
  );

  // Suppression d'une séance (US2 - FR-013)
  app.post(
    "/competences/:id/seances/:sessionId/supprimer",
    authGuard,
    (req: Request, res: Response) => {
      const skillId = Array.isArray(req.params.id) ? req.params.id[0] ?? "" : req.params.id ?? "";
      const sessionId = Array.isArray(req.params.sessionId)
        ? req.params.sessionId[0] ?? ""
        : req.params.sessionId ?? "";

      const success = deletePracticeSessionService(skillId, sessionId, req.currentUser!.id);

      if (!success) {
        if (req.accepts(["html", "json"]) === "json") {
          res.status(404).json({ error: "Ressource non trouvée" });
          return;
        }
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.status(404).send(
          renderNotFoundPage({
            currentUser: { email: req.currentUser!.email },
            csrfToken: req.userSession?.csrfToken,
          })
        );
        return;
      }

      res.redirect(303, `/competences/${skillId}`);
    }
  );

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
