import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { closeDatabase, initDatabase } from "../src/db/client.js";

describe("Minuteur Focus Plein Écran - User Story 1 (005-focus-timer-sessions)", () => {
  beforeEach(() => {
    initDatabase(":memory:");
  });

  afterEach(() => {
    closeDatabase();
  });

  async function registerAndLogin(email: string = "apprenant-focus@example.com") {
    const regRes = await request(app).get("/inscription");
    const regCookie = regRes.headers["set-cookie"]?.[0] || "";
    const regCsrf = regRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    const postRes = await request(app)
      .post("/inscription")
      .set("Cookie", [regCookie])
      .type("form")
      .send({
        email,
        password: "MonMotDePasse123",
        _csrf: regCsrf,
      });

    const authCookie = postRes.headers["set-cookie"]?.[0] || regCookie;

    const compRes = await request(app)
      .get("/competences")
      .set("Cookie", [authCookie]);

    const csrf = compRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    return { authCookie, csrf };
  }

  async function registerAndLoginWithSkill(email?: string, skillName: string = "Prononciation FLE") {
    const { authCookie, csrf } = await registerAndLogin(email);

    const createRes = await request(app)
      .post("/competences")
      .set("Cookie", [authCookie])
      .type("form")
      .send({
        name: skillName,
        description: "Exercices de phonétique",
        _csrf: csrf,
      });

    const skillUrl = createRes.headers.location!;
    const skillId = skillUrl.split("/").pop()!;

    return { authCookie, csrf, skillId };
  }

  describe("T008 [US1] - Route HTTP GET /competences/:id/focus", () => {
    it("redirige un visiteur anonyme en 303 vers /connexion?returnTo=/competences/:id/focus", async () => {
      const res = await request(app).get("/competences/123e4567-e89b-12d3-a456-426614174000/focus");
      expect(res.status).toBe(303);
      expect(res.headers.location).toMatch(/^\/connexion\?returnTo=(%2Fcompetences|\/competences)/);
    });

    it("répond 404 Not Found pour une compétence inexistante", async () => {
      const { authCookie } = await registerAndLogin();
      const res = await request(app)
        .get("/competences/123e4567-e89b-12d3-a456-426614174000/focus")
        .set("Cookie", [authCookie]);

      expect(res.status).toBe(404);
    });

    it("répond 404 Not Found si la compétence appartient à un utilisateur tiers (cloisonnement strict FR-020)", async () => {
      const userA = await registerAndLoginWithSkill("alice@example.com", "Compétence d'Alice");
      const userB = await registerAndLogin("bob@example.com");

      // Bob tente d'accéder au minuteur de la compétence d'Alice
      const res = await request(app)
        .get(`/competences/${userA.skillId}/focus`)
        .set("Cookie", [userB.authCookie]);

      expect(res.status).toBe(404);
    });

    it("répond 200 OK avec le gabarit immersif plein écran pour le propriétaire de la compétence", async () => {
      const { authCookie, skillId } = await registerAndLoginWithSkill("charlie@example.com", "Grammaire B2");

      const res = await request(app)
        .get(`/competences/${skillId}/focus`)
        .set("Cookie", [authCookie]);

      expect(res.status).toBe(200);
      expect(res.headers["content-type"]).toMatch(/text\/html;\s*charset=utf-8/i);
      expect(res.headers["cache-control"]).toMatch(/no-cache|no-store/i);

      // Structure DOM minimale requise par le contrat
      expect(res.text).toContain(`id="focus-app"`);
      expect(res.text).toContain(`data-skill-id="${skillId}"`);
      expect(res.text).toContain("PAWSE");
      expect(res.text).toContain("Grammaire B2");
      expect(res.text).toContain(`id="focus-status-badge"`);
      expect(res.text).toContain(`id="btn-toggle-deep"`);
      expect(res.text).toContain(`id="focus-chrono-display"`);
      expect(res.text).toContain(`id="btn-pause-toggle"`);
      expect(res.text).toContain(`id="btn-take-break"`);
      expect(res.text).toContain(`id="btn-finish-focus"`);

      // Vérifier la présence du jeton anti-CSRF injecté dans la vue
      expect(res.text).toMatch(/name="_csrf"\s+value="[0-9a-f]+"/i);

      // Vérifier l'inclusion du script client unique
      expect(res.text).toContain("/js/focus-timer.js");

      // Vérifier l'absence des barres d'en-tête et pied de page globales du site
      expect(res.text).not.toContain("site-header");
      expect(res.text).not.toContain("site-footer");
    });
  });

  describe("T010 [US1] - Machine à états de travail actif et pause manuelle sans dérive", () => {
    it("démarre en état FOCUS_RUNNING avec calcul déterministe d'horodatages réels sans dérive", async () => {
      const clientModule = await import("../src/client/focus-timer.js");
      expect(typeof clientModule.createFocusMachine).toBe("function");

      const startTime = 1000000;
      const machine = clientModule.createFocusMachine({
        sessionId: "session-uuid-1",
        skillId: "skill-1",
        nowMs: startTime,
      });

      expect(machine.getState().state).toBe("FOCUS_RUNNING");
      expect(machine.getState().workAccumulatedSeconds).toBe(0);
      expect(machine.getState().currentSegmentStartTime).toBe(startTime);

      // Après 42 secondes réelles (42 000 ms)
      const elapsed = machine.getElapsedWorkSeconds(startTime + 42000);
      expect(elapsed).toBe(42);

      // Même avec throttling d'un tick (ex: saut de 125 secondes), la durée est exacte
      const elapsedJump = machine.getElapsedWorkSeconds(startTime + 125999);
      expect(elapsedJump).toBe(125);
    });

    it("bascule en PAUSED_MANUAL lors de PAUSE_TOGGLE et fige le temps sans aucune dérive", async () => {
      const clientModule = await import("../src/client/focus-timer.js");
      const startTime = 1000000;
      const machine = clientModule.createFocusMachine({
        sessionId: "session-uuid-1",
        skillId: "skill-1",
        nowMs: startTime,
      });

      // Travail pendant 100 secondes
      const pauseTime = startTime + 100500;
      machine.send({ type: "PAUSE_TOGGLE", nowMs: pauseTime });

      expect(machine.getState().state).toBe("PAUSED_MANUAL");
      expect(machine.getState().workAccumulatedSeconds).toBe(100);
      expect(machine.getState().currentSegmentStartTime).toBeNull();

      // Pendant la pause (ex: 50 secondes plus tard), le temps de travail reste strictement à 100
      const duringPause = pauseTime + 50000;
      expect(machine.getElapsedWorkSeconds(duringPause)).toBe(100);

      // Reprise du travail (PAUSE_TOGGLE)
      const resumeTime = duringPause;
      machine.send({ type: "PAUSE_TOGGLE", nowMs: resumeTime });

      expect(machine.getState().state).toBe("FOCUS_RUNNING");
      expect(machine.getState().workAccumulatedSeconds).toBe(100);
      expect(machine.getState().currentSegmentStartTime).toBe(resumeTime);

      // 30 secondes après la reprise -> 130 secondes au total
      expect(machine.getElapsedWorkSeconds(resumeTime + 30000)).toBe(130);
    });

    it("inhibe le raccourci Espace lorsqu'un champ de saisie (input, textarea) a le focus", async () => {
      const clientModule = await import("../src/client/focus-timer.js");
      expect(typeof clientModule.shouldHandleSpaceShortcut).toBe("function");

      expect(clientModule.shouldHandleSpaceShortcut("TEXTAREA")).toBe(false);
      expect(clientModule.shouldHandleSpaceShortcut("INPUT")).toBe(false);
      expect(clientModule.shouldHandleSpaceShortcut("BODY")).toBe(true);
      expect(clientModule.shouldHandleSpaceShortcut("BUTTON")).toBe(true);
      expect(clientModule.shouldHandleSpaceShortcut("DIV")).toBe(true);
    });
  });

  describe("User Story 2 - Écran Break et mode Deep Focus", () => {
    it("T016 [US2] - Rend le volet de pause avec label, message, chronomètre MM:SS, boutons et la mascotte sommeil.svg", async () => {
      const { authCookie, skillId } = await registerAndLoginWithSkill("us2@example.com", "Compréhension Orale");

      const res = await request(app)
        .get(`/competences/${skillId}/focus`)
        .set("Cookie", [authCookie]);

      expect(res.status).toBe(200);

      // Section Break
      expect(res.text).toContain(`id="screen-break"`);
      expect(res.text).toContain("PAUSE STRUCTURÉE");
      expect(res.text).toContain("Prenez un moment pour respirer");
      expect(res.text).toContain(`id="break-chrono-display"`);
      expect(res.text).toContain(`id="btn-resume-work"`);
      expect(res.text).toContain("Reprendre le travail");
      expect(res.text).toContain(`id="btn-finish-day"`);
      expect(res.text).toContain("Terminer la journée");

      // Intégration de la mascotte sommeil.svg
      expect(res.text).toContain("Teckel endormi, la tête posée sur ses pattes");
      expect(res.text).toContain("mascot-socle");
    });

    it("T017 [US2] - Isole strictement le temps de pause sans contaminer le temps de travail effectif (sanctuarisation SC-002)", async () => {
      const clientModule = await import("../src/client/focus-timer.js");
      const startTime = 1000000;
      const machine = clientModule.createFocusMachine({
        sessionId: "session-break-1",
        skillId: "skill-break",
        nowMs: startTime,
      });

      // 1. Travail actif pendant 50 secondes
      const breakStartTime = startTime + 50000;
      machine.send({ type: "TAKE_BREAK", nowMs: breakStartTime });

      expect(machine.getState().state).toBe("BREAK_RUNNING");
      expect(machine.getState().workAccumulatedSeconds).toBe(50);
      expect(machine.getState().currentSegmentStartTime).toBe(breakStartTime);

      // 2. Pendant la pause de 30 secondes, le temps de travail reste STRICTEMENT à 50s
      const midBreakTime = breakStartTime + 30000;
      expect(machine.getElapsedWorkSeconds(midBreakTime)).toBe(50);
      expect(machine.getElapsedBreakSeconds(midBreakTime)).toBe(30);

      // 3. Reprise du travail après 40s de pause (RESUME_WORK)
      const resumeWorkTime = breakStartTime + 40000;
      machine.send({ type: "RESUME_WORK", nowMs: resumeWorkTime });

      expect(machine.getState().state).toBe("FOCUS_RUNNING");
      expect(machine.getState().workAccumulatedSeconds).toBe(50);
      expect(machine.getState().breakAccumulatedSeconds).toBe(40);
      expect(machine.getState().currentSegmentStartTime).toBe(resumeWorkTime);

      // 4. 25 secondes après la reprise : travail = 50 + 25 = 75s, pause = 40s
      const afterResumeTime = resumeWorkTime + 25000;
      expect(machine.getElapsedWorkSeconds(afterResumeTime)).toBe(75);
      expect(machine.getElapsedBreakSeconds(afterResumeTime)).toBe(40);

      // 5. Clôture de la journée depuis une pause structurée (FINISH_DAY)
      machine.send({ type: "TAKE_BREAK", nowMs: afterResumeTime });
      const finishDayTime = afterResumeTime + 15000;
      machine.send({ type: "FINISH_DAY", nowMs: finishDayTime });

      expect(machine.getState().state).toBe("SESSION_REVIEW");
      expect(machine.getState().workAccumulatedSeconds).toBe(75);
      expect(machine.getState().breakAccumulatedSeconds).toBe(55); // 40 + 15
    });

    it("T017 [US2] - Bascule et quitte le mode Deep Focus via les événements TOGGLE_DEEP_FOCUS et EXIT_DEEP_FOCUS", async () => {
      const clientModule = await import("../src/client/focus-timer.js");
      const machine = clientModule.createFocusMachine({
        sessionId: "session-deep-1",
        skillId: "skill-deep",
        nowMs: 1000000,
      });

      expect(machine.getState().isDeepFocus).toBe(false);

      // Activer Deep Focus
      machine.send({ type: "TOGGLE_DEEP_FOCUS" });
      expect(machine.getState().isDeepFocus).toBe(true);

      // Désactiver Deep Focus via toggle
      machine.send({ type: "TOGGLE_DEEP_FOCUS" });
      expect(machine.getState().isDeepFocus).toBe(false);

      // Réactiver puis forcer la sortie (ex: Escape)
      machine.send({ type: "TOGGLE_DEEP_FOCUS" });
      expect(machine.getState().isDeepFocus).toBe(true);
      machine.send({ type: "EXIT_DEEP_FOCUS" });
      expect(machine.getState().isDeepFocus).toBe(false);
    });
  });

  describe("User Story 3 - Récapitulatif, persistance résiliente et enregistrement anti-doublon", () => {
    describe("T022 [US3] - Route HTTP POST /competences/:id/focus/enregistrer", () => {
      it("enregistre avec succès une séance valide et redirige en 303 See Other vers /competences/:id", async () => {
        const { authCookie, csrf, skillId } = await registerAndLoginWithSkill("save1@example.com", "Vocabulaire");

        const res = await request(app)
          .post(`/competences/${skillId}/focus/enregistrer`)
          .set("Cookie", [authCookie])
          .type("form")
          .send({
            client_session_id: "c4b4a1b7-7241-4770-98b6-d352bce81d50",
            duration_seconds: "1500", // 25 minutes
            notes: "Séance sur le lexique de l'environnement",
            _csrf: csrf,
          });

        expect(res.status).toBe(303);
        expect(res.headers.location).toBe(`/competences/${skillId}`);

        // Vérification de la séance sur la fiche détail
        const detailRes = await request(app)
          .get(`/competences/${skillId}`)
          .set("Cookie", [authCookie]);

        expect(detailRes.text).toContain("25 min");
        expect(detailRes.text).toContain("Séance sur le lexique");
      });

      it("garantit l'idempotence stricte à 100% sur requêtes multiples ou rejeux (SC-003)", async () => {
        const { authCookie, csrf, skillId } = await registerAndLoginWithSkill("idem@example.com", "Écoute active");
        const clientSessionId = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";

        // Premier envoi
        const res1 = await request(app)
          .post(`/competences/${skillId}/focus/enregistrer`)
          .set("Cookie", [authCookie])
          .type("form")
          .send({
            client_session_id: clientSessionId,
            duration_seconds: "1800", // 30 minutes
            notes: "Premier clic",
            _csrf: csrf,
          });

        expect(res1.status).toBe(303);
        expect(res1.headers.location).toBe(`/competences/${skillId}`);

        // Deuxième envoi identique (multi-clic ou rejeu réseau)
        const res2 = await request(app)
          .post(`/competences/${skillId}/focus/enregistrer`)
          .set("Cookie", [authCookie])
          .type("form")
          .send({
            client_session_id: clientSessionId,
            duration_seconds: "1800",
            notes: "Deuxième clic accidentel",
            _csrf: csrf,
          });

        // Doit renvoyer 303 sans erreur 500
        expect(res2.status).toBe(303);
        expect(res2.headers.location).toBe(`/competences/${skillId}`);

        // Vérifier que le temps cumulé n'a pas été comptabilisé en double
        const detailRes = await request(app)
          .get(`/competences/${skillId}`)
          .set("Cookie", [authCookie]);

        expect(detailRes.text).toContain("0 h 30 min");
        expect(detailRes.text).not.toContain("1 h 00 min");
      });

      it("rejette en HTTP 422 si duration_seconds est inférieure au seuil minimal de 60 secondes", async () => {
        const { authCookie, csrf, skillId } = await registerAndLoginWithSkill("short@example.com", "Courte séance");

        const res = await request(app)
          .post(`/competences/${skillId}/focus/enregistrer`)
          .set("Cookie", [authCookie])
          .type("form")
          .send({
            client_session_id: "c4b4a1b7-7241-4770-98b6-d352bce81d51",
            duration_seconds: "45",
            _csrf: csrf,
          });

        expect(res.status).toBe(422);
        expect(res.text).toContain("Une séance de travail nécessite au moins 1 minute de pratique effective pour être enregistrée.");
      });

      it("rejette en HTTP 422 si duration_seconds est supérieure à 24 heures (86400s)", async () => {
        const { authCookie, csrf, skillId } = await registerAndLoginWithSkill("long@example.com", "Trop longue");

        const res = await request(app)
          .post(`/competences/${skillId}/focus/enregistrer`)
          .set("Cookie", [authCookie])
          .type("form")
          .send({
            client_session_id: "c4b4a1b7-7241-4770-98b6-d352bce81d52",
            duration_seconds: "86401",
            _csrf: csrf,
          });

        expect(res.status).toBe(422);
      });

      it("rejette en HTTP 403 Forbidden si le jeton anti-CSRF est manquant ou invalide", async () => {
        const { authCookie, skillId } = await registerAndLoginWithSkill("csrf@example.com", "Test CSRF");

        const res = await request(app)
          .post(`/competences/${skillId}/focus/enregistrer`)
          .set("Cookie", [authCookie])
          .type("form")
          .send({
            client_session_id: "c4b4a1b7-7241-4770-98b6-d352bce81d53",
            duration_seconds: "1200",
            _csrf: "token-invalide-1234",
          });

        expect(res.status).toBe(403);
      });

      it("rejette en HTTP 404 si la compétence appartient à un utilisateur tiers (cloisonnement)", async () => {
        const userA = await registerAndLoginWithSkill("alice_post@example.com", "Compétence Alice");
        const userB = await registerAndLogin("bob_post@example.com");

        const res = await request(app)
          .post(`/competences/${userA.skillId}/focus/enregistrer`)
          .set("Cookie", [userB.authCookie])
          .type("form")
          .send({
            client_session_id: "c4b4a1b7-7241-4770-98b6-d352bce81d54",
            duration_seconds: "1200",
            _csrf: userB.csrf,
          });

        expect(res.status).toBe(404);
      });

      it("débloque automatiquement le badge des 20 heures lorsque le cumul atteint 72 000 secondes (SC-004)", async () => {
        const { authCookie, csrf, skillId } = await registerAndLoginWithSkill("badge20h@example.com", "Perfectionnement C1");

        // Enregistrer une séance de 72 000 secondes (20h)
        const res = await request(app)
          .post(`/competences/${skillId}/focus/enregistrer`)
          .set("Cookie", [authCookie])
          .type("form")
          .send({
            client_session_id: "c4b4a1b7-7241-4770-98b6-d352bce81d55",
            duration_seconds: "72000",
            notes: "Objectif atteint !",
            _csrf: csrf,
          });

        expect(res.status).toBe(303);

        // La vue détail doit maintenant afficher le badge et la félicitation
        const detailRes = await request(app)
          .get(`/competences/${skillId}`)
          .set("Cookie", [authCookie]);

        expect(detailRes.text).toContain("Félicitations ! Cap des 20 heures franchi");
        expect(detailRes.text).toContain("Débutant en Perfectionnement C1");
      });
    });

    describe("T023 [US3] - Persistance localStorage résiliente et auto-réparation", () => {
      it("valide et désérialise un état LocalFocusState valide", async () => {
        const clientModule = await import("../src/client/focus-timer.js");
        expect(typeof clientModule.validateLocalFocusState).toBe("function");

        const validObj = {
          sessionId: "uuid-1234",
          skillId: "skill-valid",
          state: "FOCUS_RUNNING",
          workAccumulatedSeconds: 120,
          breakAccumulatedSeconds: 45,
          currentSegmentStartTime: 1700000000,
          isDeepFocus: true,
          lastUpdatedAt: 1700000050,
        };

        const validated = clientModule.validateLocalFocusState(validObj, "skill-valid");
        expect(validated).not.toBeNull();
        expect(validated?.sessionId).toBe("uuid-1234");
        expect(validated?.workAccumulatedSeconds).toBe(120);
        expect(validated?.breakAccumulatedSeconds).toBe(45);
        expect(validated?.isDeepFocus).toBe(true);
      });

      it("retourne null en cas de JSON corrompu, types invalides ou mismatch de compétence (auto-réparation)", async () => {
        const clientModule = await import("../src/client/focus-timer.js");

        // Cas 1 : non-objet
        expect(clientModule.validateLocalFocusState("corrompu", "skill-1")).toBeNull();
        expect(clientModule.validateLocalFocusState(null, "skill-1")).toBeNull();

        // Cas 2 : skillId différent (session d'une autre compétence)
        expect(
          clientModule.validateLocalFocusState(
            {
              sessionId: "uuid-1",
              skillId: "autre-skill",
              state: "FOCUS_RUNNING",
              workAccumulatedSeconds: 10,
              breakAccumulatedSeconds: 0,
              lastUpdatedAt: 100,
            },
            "skill-1"
          )
        ).toBeNull();

        // Cas 3 : temps négatif ou NaN
        expect(
          clientModule.validateLocalFocusState(
            {
              sessionId: "uuid-1",
              skillId: "skill-1",
              state: "FOCUS_RUNNING",
              workAccumulatedSeconds: -10,
              breakAccumulatedSeconds: 0,
              lastUpdatedAt: 100,
            },
            "skill-1"
          )
        ).toBeNull();

        // Cas 4 : état inconnu
        expect(
          clientModule.validateLocalFocusState(
            {
              sessionId: "uuid-1",
              skillId: "skill-1",
              state: "INVALID_STATE",
              workAccumulatedSeconds: 10,
              breakAccumulatedSeconds: 0,
              lastUpdatedAt: 100,
            },
            "skill-1"
          )
        ).toBeNull();
      });

      it("génère toujours un identifiant UUID v4 valide via generateClientSessionId et empêche beforeunload de réécrire une séance purgée", async () => {
        const clientModule = await import("../src/client/focus-timer.js");
        const fs = await import("node:fs/promises");
        const path = await import("node:path");

        const generatedId = clientModule.generateClientSessionId();
        expect(generatedId).toMatch(
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
        );

        const compiledJs = await fs.readFile(
          path.join(process.cwd(), "public", "js", "focus-timer.js"),
          "utf-8"
        );
        expect(compiledJs).toContain("isSessionClosed = true");
        expect(compiledJs).toContain("if (!isSessionClosed)");
      });
    });
  });

  describe("User Story 4 - Accessibilité, restitution aux technologies d'assistance et dégradation sans script", () => {
    it("T029 [US4] - Valide les attributs ARIA (aria-live polite, aria-hidden sur chronos) et la balise noscript", async () => {
      const { authCookie, skillId } = await registerAndLoginWithSkill("a11y@example.com", "Grammaire Avancée");

      const res = await request(app)
        .get(`/competences/${skillId}/focus`)
        .set("Cookie", [authCookie]);

      expect(res.status).toBe(200);

      // Zone d'annonces vocales polies
      expect(res.text).toMatch(/id="focus-announcer"[^>]*class="[^"]*sr-only[^"]*"[^>]*aria-live="polite"[^>]*aria-atomic="true"/);

      // Chronomètres visuels masqués aux lecteurs d'écran pour interdire le spam à la seconde
      expect(res.text).toMatch(/<time[^>]*id="focus-chrono-display"[^>]*aria-hidden="true"/);
      expect(res.text).toMatch(/<time[^>]*id="break-chrono-display"[^>]*aria-hidden="true"/);

      // Balise noscript avec message et lien de repli direct
      expect(res.text).toContain("<noscript>");
      expect(res.text).toContain("Minuteur interactif non disponible sans JavaScript");
      expect(res.text).toContain(`href="/competences/${skillId}#ajouter-seance"`);
      expect(res.text).toContain("Consigner une séance manuellement");
    });

    it("T029 [US4] - Vérifie les règles CSS d'indicateur de focus visible et de masquage accessible .sr-only", async () => {
      const fs = await import("node:fs/promises");
      const path = await import("node:path");
      const cssContent = await fs.readFile(
        path.join(process.cwd(), "public", "css", "app.css"),
        "utf-8"
      );

      // Contours de focus visibles
      expect(cssContent).toMatch(/button:focus-visible/);
      expect(cssContent).toMatch(/outline:\s*(2|3)px\s+solid\s+var\(--charbon\)/);
      expect(cssContent).toMatch(/outline-offset:\s*2px/);

      // Définition de .sr-only
      expect(cssContent).toMatch(/\.sr-only\s*\{/);
      expect(cssContent).toContain("clip: rect(0, 0, 0, 0)");

      // Définition de .noscript-banner
      expect(cssContent).toMatch(/\.noscript-banner\s*\{/);
    });
  });
});
