import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { closeDatabase, initDatabase } from "../src/db/client.js";

describe("Authentification - Inscription (User Story 1)", () => {
  beforeEach(() => {
    initDatabase(":memory:");
  });

  afterEach(() => {
    closeDatabase();
  });

  async function getRegistrationContext() {
    const res = await request(app).get("/inscription");
    const cookies = res.headers["set-cookie"] || [];
    const sessionCookie = Array.isArray(cookies)
      ? cookies.find((c: string) => c.startsWith("session_id="))
      : typeof cookies === "string" && cookies.startsWith("session_id=")
      ? cookies
      : undefined;

    const csrfMatch = res.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i);
    const csrfToken = csrfMatch ? csrfMatch[1] : "";

    return { sessionCookie, csrfToken, getResponse: res };
  }

  describe("GET /inscription", () => {
    it("affiche le formulaire d'inscription accessible avec champ masqué _csrf et cookie de session", async () => {
      const { sessionCookie, csrfToken, getResponse } = await getRegistrationContext();

      expect(getResponse.status).toBe(200);
      expect(getResponse.headers["content-type"]).toMatch(/text\/html;\s*charset=utf-8/i);
      expect(sessionCookie).toBeDefined();
      expect(sessionCookie).toMatch(/HttpOnly/i);
      expect(sessionCookie).toMatch(/SameSite=Lax/i);
      expect(csrfToken).toMatch(/^[0-9a-f]{48}$/);

      expect(getResponse.text).toContain("<!DOCTYPE html>");
      expect(getResponse.text).toContain('<form method="POST" action="/inscription"');
      expect(getResponse.text).toMatch(/<label[^>]*for="email"/i);
      expect(getResponse.text).toMatch(/<input[^>]*id="email"[^>]*name="email"/i);
      expect(getResponse.text).toMatch(/<label[^>]*for="password"/i);
      expect(getResponse.text).toMatch(/<input[^>]*id="password"[^>]*name="password"/i);
    });
  });

  describe("POST /inscription", () => {
    it("enregistre l'utilisateur avec succès, redirige en 303 vers / et affiche l'e-mail connecté", async () => {
      const { sessionCookie, csrfToken } = await getRegistrationContext();

      const postRes = await request(app)
        .post("/inscription")
        .set("Cookie", sessionCookie ? [sessionCookie] : [])
        .type("form")
        .send({
          email: "apprenant@example.com",
          password: "MonMotDePasseSecurise123",
          _csrf: csrfToken,
        });

      expect(postRes.status).toBe(303);
      expect(postRes.headers.location).toBe("/");

      const postCookies = postRes.headers["set-cookie"] || [];
      const updatedCookie = Array.isArray(postCookies)
        ? postCookies.find((c: string) => c.startsWith("session_id="))
        : sessionCookie;

      const homeRes = await request(app)
        .get("/")
        .set("Cookie", updatedCookie ? [updatedCookie] : []);

      expect(homeRes.status).toBe(200);
      expect(homeRes.text).toContain("Connecté en tant que apprenant@example.com");
    });

    it("rejette avec HTTP 422 si la syntaxe de l'e-mail est invalide", async () => {
      const { sessionCookie, csrfToken } = await getRegistrationContext();

      const res = await request(app)
        .post("/inscription")
        .set("Cookie", sessionCookie ? [sessionCookie] : [])
        .type("form")
        .send({
          email: "invalide-sans-arobase",
          password: "MonMotDePasseSecurise123",
          _csrf: csrfToken,
        });

      expect(res.status).toBe(422);
      expect(res.text).toContain("L&#039;adresse e-mail n&#039;est pas valide.");
      expect(res.text).toContain('role="alert"');
      expect(res.text).toContain('aria-describedby="email-error"');
      expect(res.text).toContain('value="invalide-sans-arobase"');
      // Le mot de passe ne doit JAMAIS être réinjecté en clair (FR-004)
      expect(res.text).not.toContain("MonMotDePasseSecurise123");
    });

    it("rejette avec HTTP 422 si le mot de passe fait moins de 10 caractères", async () => {
      const { sessionCookie, csrfToken } = await getRegistrationContext();

      const res = await request(app)
        .post("/inscription")
        .set("Cookie", sessionCookie ? [sessionCookie] : [])
        .type("form")
        .send({
          email: "valide@example.com",
          password: "court",
          _csrf: csrfToken,
        });

      expect(res.status).toBe(422);
      expect(res.text).toContain("Le mot de passe doit comporter au moins 10 caractères.");
      expect(res.text).toContain('role="alert"');
      expect(res.text).toContain('aria-describedby="password-error"');
      expect(res.text).not.toContain("court");
    });

    it("rejette avec HTTP 422 si l'adresse e-mail est déjà utilisée (insensible à la casse)", async () => {
      const ctx1 = await getRegistrationContext();
      await request(app)
        .post("/inscription")
        .set("Cookie", ctx1.sessionCookie ? [ctx1.sessionCookie] : [])
        .type("form")
        .send({
          email: "existant@example.com",
          password: "MonMotDePasseSecurise123",
          _csrf: ctx1.csrfToken,
        });

      const ctx2 = await getRegistrationContext();
      const res = await request(app)
        .post("/inscription")
        .set("Cookie", ctx2.sessionCookie ? [ctx2.sessionCookie] : [])
        .type("form")
        .send({
          email: "EXISTANT@EXAMPLE.COM",
          password: "AutreMotDePasseSecurise456",
          _csrf: ctx2.csrfToken,
        });

      expect(res.status).toBe(422);
      expect(res.text).toContain("Cette adresse e-mail est déjà utilisée.");
      expect(res.text).toContain('role="alert"');
      expect(res.text).not.toContain("AutreMotDePasseSecurise456");
    });
  });

  describe("Authentification - Connexion (User Story 2)", () => {
    async function getLoginContext(returnTo?: string) {
      const url = returnTo ? `/connexion?returnTo=${encodeURIComponent(returnTo)}` : "/connexion";
      const res = await request(app).get(url);
      const cookies = res.headers["set-cookie"] || [];
      const sessionCookie = Array.isArray(cookies)
        ? cookies.find((c: string) => c.startsWith("session_id="))
        : typeof cookies === "string" && cookies.startsWith("session_id=")
        ? cookies
        : undefined;

      const csrfMatch = res.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i);
      const csrfToken = csrfMatch ? csrfMatch[1] : "";

      return { sessionCookie, csrfToken, getResponse: res };
    }

    it("affiche le formulaire de connexion accessible avec champs masqués _csrf et returnTo", async () => {
      const { sessionCookie, csrfToken, getResponse } = await getLoginContext("/compte");

      expect(getResponse.status).toBe(200);
      expect(getResponse.headers["content-type"]).toMatch(/text\/html;\s*charset=utf-8/i);
      expect(sessionCookie).toBeDefined();
      expect(csrfToken).toMatch(/^[0-9a-f]{48}$/);

      expect(getResponse.text).toContain("<!DOCTYPE html>");
      expect(getResponse.text).toContain('<form method="POST" action="/connexion"');
      expect(getResponse.text).toMatch(/<label[^>]*for="email"/i);
      expect(getResponse.text).toMatch(/<input[^>]*id="email"[^>]*name="email"/i);
      expect(getResponse.text).toMatch(/<label[^>]*for="password"/i);
      expect(getResponse.text).toMatch(/<input[^>]*id="password"[^>]*name="password"/i);
      expect(getResponse.text).toMatch(/<input[^>]*name="returnTo"[^>]*value="\/compte"/i);
    });

    it("connecte avec succès un utilisateur existant et redirige vers / en 303", async () => {
      // Inscription préalable
      const regCtx = await getRegistrationContext();
      await request(app)
        .post("/inscription")
        .set("Cookie", regCtx.sessionCookie ? [regCtx.sessionCookie] : [])
        .type("form")
        .send({
          email: "apprenant-login@example.com",
          password: "MonMotDePasse123",
          _csrf: regCtx.csrfToken,
        });

      // Tentative de connexion
      const loginCtx = await getLoginContext();
      const loginRes = await request(app)
        .post("/connexion")
        .set("Cookie", loginCtx.sessionCookie ? [loginCtx.sessionCookie] : [])
        .type("form")
        .send({
          email: "apprenant-login@example.com",
          password: "MonMotDePasse123",
          _csrf: loginCtx.csrfToken,
        });

      expect(loginRes.status).toBe(303);
      expect(loginRes.headers.location).toBe("/");

      const postCookies = loginRes.headers["set-cookie"] || [];
      const updatedCookie = Array.isArray(postCookies)
        ? postCookies.find((c: string) => c.startsWith("session_id="))
        : loginCtx.sessionCookie;

      const homeRes = await request(app)
        .get("/")
        .set("Cookie", updatedCookie ? [updatedCookie] : []);

      expect(homeRes.status).toBe(200);
      expect(homeRes.text).toContain("Connecté en tant que apprenant-login@example.com");
    });

    it("accepte la connexion avec une casse différente de l'adresse e-mail", async () => {
      const regCtx = await getRegistrationContext();
      await request(app)
        .post("/inscription")
        .set("Cookie", regCtx.sessionCookie ? [regCtx.sessionCookie] : [])
        .type("form")
        .send({
          email: "casse@example.com",
          password: "MonMotDePasse123",
          _csrf: regCtx.csrfToken,
        });

      const loginCtx = await getLoginContext();
      const loginRes = await request(app)
        .post("/connexion")
        .set("Cookie", loginCtx.sessionCookie ? [loginCtx.sessionCookie] : [])
        .type("form")
        .send({
          email: "CASSE@EXAMPLE.COM",
          password: "MonMotDePasse123",
          _csrf: loginCtx.csrfToken,
        });

      expect(loginRes.status).toBe(303);
      expect(loginRes.headers.location).toBe("/");
    });

    it("redirige vers la destination locale validée returnTo après connexion", async () => {
      const regCtx = await getRegistrationContext();
      await request(app)
        .post("/inscription")
        .set("Cookie", regCtx.sessionCookie ? [regCtx.sessionCookie] : [])
        .type("form")
        .send({
          email: "returnto@example.com",
          password: "MonMotDePasse123",
          _csrf: regCtx.csrfToken,
        });

      const loginCtx = await getLoginContext("/compte");
      const loginRes = await request(app)
        .post("/connexion")
        .set("Cookie", loginCtx.sessionCookie ? [loginCtx.sessionCookie] : [])
        .type("form")
        .send({
          email: "returnto@example.com",
          password: "MonMotDePasse123",
          returnTo: "/compte",
          _csrf: loginCtx.csrfToken,
        });

      expect(loginRes.status).toBe(303);
      expect(loginRes.headers.location).toBe("/compte");
    });

    it("neutralise les redirections ouvertes externes en réinitialisant à /", async () => {
      const regCtx = await getRegistrationContext();
      await request(app)
        .post("/inscription")
        .set("Cookie", regCtx.sessionCookie ? [regCtx.sessionCookie] : [])
        .type("form")
        .send({
          email: "evil-redirect@example.com",
          password: "MonMotDePasse123",
          _csrf: regCtx.csrfToken,
        });

      // Tentative avec //evil.com
      const loginCtx1 = await getLoginContext();
      const res1 = await request(app)
        .post("/connexion")
        .set("Cookie", loginCtx1.sessionCookie ? [loginCtx1.sessionCookie] : [])
        .type("form")
        .send({
          email: "evil-redirect@example.com",
          password: "MonMotDePasse123",
          returnTo: "//evil.com",
          _csrf: loginCtx1.csrfToken,
        });
      expect(res1.status).toBe(303);
      expect(res1.headers.location).toBe("/");

      // Tentative avec https://evil.com
      const loginCtx2 = await getLoginContext();
      const res2 = await request(app)
        .post("/connexion")
        .set("Cookie", loginCtx2.sessionCookie ? [loginCtx2.sessionCookie] : [])
        .type("form")
        .send({
          email: "evil-redirect@example.com",
          password: "MonMotDePasse123",
          returnTo: "https://evil.com",
          _csrf: loginCtx2.csrfToken,
        });
      expect(res2.status).toBe(303);
      expect(res2.headers.location).toBe("/");
    });

    it("renvoie HTTP 422 avec message neutre uniforme si l'e-mail n'existe pas", async () => {
      const loginCtx = await getLoginContext();
      const res = await request(app)
        .post("/connexion")
        .set("Cookie", loginCtx.sessionCookie ? [loginCtx.sessionCookie] : [])
        .type("form")
        .send({
          email: "inconnu@example.com",
          password: "NimporteQuelMotDePasse123",
          _csrf: loginCtx.csrfToken,
        });

      expect(res.status).toBe(422);
      expect(res.text).toContain("Identifiants incorrects.");
      expect(res.text).toContain('role="alert"');
      expect(res.text).not.toContain("NimporteQuelMotDePasse123");
    });

    it("renvoie HTTP 422 avec message neutre uniforme si le mot de passe est faux", async () => {
      const regCtx = await getRegistrationContext();
      await request(app)
        .post("/inscription")
        .set("Cookie", regCtx.sessionCookie ? [regCtx.sessionCookie] : [])
        .type("form")
        .send({
          email: "mauvaismdp@example.com",
          password: "MonMotDePasse123",
          _csrf: regCtx.csrfToken,
        });

      const loginCtx = await getLoginContext();
      const res = await request(app)
        .post("/connexion")
        .set("Cookie", loginCtx.sessionCookie ? [loginCtx.sessionCookie] : [])
        .type("form")
        .send({
          email: "mauvaismdp@example.com",
          password: "MauvaisMotDePasse",
          _csrf: loginCtx.csrfToken,
        });

      expect(res.status).toBe(422);
      expect(res.text).toContain("Identifiants incorrects.");
      expect(res.text).toContain('role="alert"');
      expect(res.text).not.toContain("MauvaisMotDePasse");
    });
  });

  describe("Authentification - Déconnexion (User Story 3)", () => {
    it("déconnecte l'utilisateur connecté, révoque la session en base, invalide le cookie et redirige vers /", async () => {
      // 1. Inscription
      const resReg = await request(app).get("/inscription");
      const regCsrf = resReg.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";
      const regCookie = resReg.headers["set-cookie"]?.[0];

      const postReg = await request(app)
        .post("/inscription")
        .set("Cookie", regCookie ? [regCookie] : [])
        .type("form")
        .send({
          email: "logout-user@example.com",
          password: "MonMotDePasse123",
          _csrf: regCsrf,
        });

      const authCookie = postReg.headers["set-cookie"]?.[0] || regCookie || "";
      const sessionIdMatch = authCookie.match(/session_id=([0-9a-f]+)/i);
      const sessionId = sessionIdMatch ? sessionIdMatch[1] : "";

      // 2. Récupérer le jeton CSRF de la session connectée depuis /
      const homeAuthRes = await request(app)
        .get("/")
        .set("Cookie", [authCookie]);
      expect(homeAuthRes.text).toContain("Connecté en tant que logout-user@example.com");
      expect(homeAuthRes.text).toContain('<form method="POST" action="/deconnexion"');

      const logoutCsrfMatch = homeAuthRes.text.match(/action="\/deconnexion"[\s\S]*?name="_csrf"\s+value="([0-9a-f]+)"/i);
      const logoutCsrf = logoutCsrfMatch ? logoutCsrfMatch[1] : "";
      expect(logoutCsrf).toMatch(/^[0-9a-f]{48}$/);

      // 3. Soumission POST /deconnexion
      const logoutRes = await request(app)
        .post("/deconnexion")
        .set("Cookie", [authCookie])
        .type("form")
        .send({
          _csrf: logoutCsrf,
        });

      expect(logoutRes.status).toBe(303);
      expect(logoutRes.headers.location).toBe("/");

      // Vérifier l'invalidation du cookie (Max-Age=0)
      const logoutCookies = logoutRes.headers["set-cookie"] || [];
      const clearedCookie = Array.isArray(logoutCookies)
        ? logoutCookies.find((c: string) => c.startsWith("session_id="))
        : typeof logoutCookies === "string" ? logoutCookies : "";
      expect(clearedCookie).toMatch(/Max-Age=0/i);

      // Vérifier la suppression de la session en base de données
      const { getDatabase } = await import("../src/db/client.js");
      const db = getDatabase();
      const sessionInDb = db.prepare("SELECT * FROM sessions WHERE id = ?").get(sessionId);
      expect(sessionInDb).toBeUndefined();

      // Vérifier que la consultation ultérieure de / affiche l'accueil en mode anonyme
      const homeAnonRes = await request(app)
        .get("/")
        .set("Cookie", [authCookie]);
      expect(homeAnonRes.status).toBe(200);
      expect(homeAnonRes.text).not.toContain("Connecté en tant que logout-user@example.com");
      expect(homeAnonRes.text).toContain("S'inscrire");
    });
  });

  describe("Sécurité et Intégrité des Sessions (User Story 5)", () => {
    it("configure le cookie session_id avec HttpOnly, SameSite=Lax et conditionne Secure selon NODE_ENV", async () => {
      // Cas Dev/Test (Secure absent)
      const resDev = await request(app).get("/inscription");
      const cookieDev = resDev.headers["set-cookie"]?.[0] || "";
      expect(cookieDev).toMatch(/HttpOnly/i);
      expect(cookieDev).toMatch(/SameSite=Lax/i);
      expect(cookieDev).not.toMatch(/Secure/i);

      // Cas Production (Secure présent)
      const originalNodeEnv = process.env.NODE_ENV;
      try {
        process.env.NODE_ENV = "production";
        const resProd = await request(app).get("/inscription");
        const cookieProd = resProd.headers["set-cookie"]?.[0] || "";
        expect(cookieProd).toMatch(/HttpOnly/i);
        expect(cookieProd).toMatch(/SameSite=Lax/i);
        expect(cookieProd).toMatch(/Secure/i);
      } finally {
        process.env.NODE_ENV = originalNodeEnv;
      }
    });

    it("garantit l'absence totale de mots de passe en clair dans la table users de SQLite", async () => {
      const regCtx = await getRegistrationContext();
      const rawPassword = "MonMotDePasseConfidentiel999!";

      await request(app)
        .post("/inscription")
        .set("Cookie", regCtx.sessionCookie ? [regCtx.sessionCookie] : [])
        .type("form")
        .send({
          email: "securite@example.com",
          password: rawPassword,
          _csrf: regCtx.csrfToken,
        });

      const { getDatabase } = await import("../src/db/client.js");
      const db = getDatabase();
      const row = db
        .prepare("SELECT * FROM users WHERE email = ?")
        .get("securite@example.com") as { password_hash: string } | undefined;

      expect(row).toBeDefined();
      expect(row!.password_hash).not.toContain(rawPassword);
      expect(row!.password_hash).toMatch(/^[0-9a-f]{32}:[0-9a-f]{128}$/);
    });

    it("préserve les comptes et les sessions actives après fermeture et réouverture de la base SQLite", async () => {
      const fs = await import("node:fs");
      const path = await import("node:path");
      const tempDbPath = path.resolve("./data/test-persistence.db");

      if (fs.existsSync(tempDbPath)) {
        fs.unlinkSync(tempDbPath);
      }

      try {
        // 1. Initialiser avec un fichier physique
        initDatabase(tempDbPath);

        const resReg = await request(app).get("/inscription");
        const csrfToken = resReg.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";
        const regCookie = resReg.headers["set-cookie"]?.[0] || "";

        const postRes = await request(app)
          .post("/inscription")
          .set("Cookie", [regCookie])
          .type("form")
          .send({
            email: "persistant@example.com",
            password: "MonMotDePasse123",
            _csrf: csrfToken,
          });

        const authCookie = postRes.headers["set-cookie"]?.[0] || regCookie;

        // 2. Simuler l'arrêt du serveur en fermant la base
        closeDatabase();

        // 3. Simuler le redémarrage du serveur en réouvrant le fichier SQLite
        initDatabase(tempDbPath);

        // 4. Interroger la page d'accueil avec le cookie émis avant redémarrage
        const homeRes = await request(app)
          .get("/")
          .set("Cookie", [authCookie]);

        expect(homeRes.status).toBe(200);
        expect(homeRes.text).toContain("Connecté en tant que persistant@example.com");
      } finally {
        closeDatabase();
        if (fs.existsSync(tempDbPath)) {
          fs.unlinkSync(tempDbPath);
        }
      }
    });
  });
});
