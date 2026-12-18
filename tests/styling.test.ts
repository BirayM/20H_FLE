import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { closeDatabase, initDatabase } from "../src/db/client.js";
import { renderLayout } from "../src/views/common/layout.js";

describe("Phase 2 - Fondations du Système de Design", () => {
  describe("T003 - Distribution des actifs statiques locaux", () => {
    it("GET /tokens.css répond avec statut 200, type CSS et cache 1h", async () => {
      const response = await request(app).get("/tokens.css");

      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toBe("text/css; charset=utf-8");
      expect(response.headers["cache-control"]).toBe("public, max-age=3600");
      expect(response.text).toContain(":root");
    });

    it("GET /css/app.css répond avec statut 200, type CSS et cache 1h", async () => {
      const response = await request(app).get("/css/app.css");

      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toBe("text/css; charset=utf-8");
      expect(response.headers["cache-control"]).toBe("public, max-age=3600");
    });

    it("GET /fonts/manrope-latin-400-normal.woff2 répond avec statut 200, type WOFF2 et cache immuable 1 an", async () => {
      const response = await request(app).get("/fonts/manrope-latin-400-normal.woff2");

      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toBe("font/woff2");
      expect(response.headers["cache-control"]).toBe("public, max-age=31536000, immutable");
    });

    it("GET /fonts/jetbrains-mono-latin-300-normal.woff2 répond avec statut 200, type WOFF2 et cache immuable 1 an", async () => {
      const response = await request(app).get("/fonts/jetbrains-mono-latin-300-normal.woff2");

      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toBe("font/woff2");
      expect(response.headers["cache-control"]).toBe("public, max-age=31536000, immutable");
    });
  });

  describe("T004 - Gabarit partagé (renderLayout)", () => {
    it("inclut l'attribut lang='fr'", () => {
      const html = renderLayout({
        title: "Test",
        content: "<p>Contenu</p>",
      });

      expect(html).toContain('lang="fr"');
    });

    it("assainit le titre avec escapeHtml() et suffixe par ' - 20H-FLE' si absent", () => {
      const html = renderLayout({
        title: "Page <danger>",
        content: "<p>Contenu</p>",
      });

      expect(html).toContain("<title>Page &lt;danger&gt; - 20H-FLE</title>");
    });

    it("ne double pas le suffixe '20H-FLE' si le titre se termine déjà par '20H-FLE'", () => {
      const html = renderLayout({
        title: "20H-FLE",
        content: "<p>Contenu</p>",
      });

      expect(html).toContain("<title>20H-FLE</title>");
      expect(html).not.toContain("20H-FLE - 20H-FLE");
    });

    it("insère dans le <head> les balises link vers /tokens.css puis /css/app.css", () => {
      const html = renderLayout({
        title: "Test",
        content: "<p>Contenu</p>",
      });

      const tokensLinkIndex = html.indexOf('<link rel="stylesheet" href="/tokens.css">');
      const appCssLinkIndex = html.indexOf('<link rel="stylesheet" href="/css/app.css">');

      expect(tokensLinkIndex).toBeGreaterThan(-1);
      expect(appCssLinkIndex).toBeGreaterThan(-1);
      expect(tokensLinkIndex).toBeLessThan(appCssLinkIndex);
    });

    it("ne contient aucune balise script", () => {
      const html = renderLayout({
        title: "Test",
        content: "<p>Contenu</p>",
      });

      expect(html).not.toContain("<script");
    });
  });

  describe("Phase 3 - User Story 1 : Gabarit commun et navigation unifiée", () => {
    beforeEach(() => {
      initDatabase(":memory:");
    });

    afterEach(() => {
      closeDatabase();
    });

    it("affiche le mot-symbole 20H-FLE, les liens visiteur et le pied de page sobre en mode non authentifié", async () => {
      const res = await request(app).get("/");

      expect(res.status).toBe(200);
      expect(res.text).toContain('<a href="/" class="site-brand">20H-FLE</a>');
      expect(res.text).toContain('href="/" class="nav-link">Accueil</a>');
      expect(res.text).toMatch(/href="\/inscription"[^>]*class="nav-link">S(&#039;|')inscrire<\/a>/);
      expect(res.text).toContain('href="/connexion" class="nav-link">Se connecter</a>');
      expect(res.text).toContain('<footer class="site-footer">');
      expect(res.text).toContain("20H-FLE &mdash; Pratique autonome et délibérée.");
    });

    it("affiche le mot-symbole, les liens connectés et le formulaire de déconnexion sécurisé en mode authentifié", async () => {
      // 1. Inscription pour session authentifiée
      const regRes = await request(app).get("/inscription");
      const regCookie = regRes.headers["set-cookie"]?.[0] || "";
      const regCsrf = regRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

      const postRes = await request(app)
        .post("/inscription")
        .set("Cookie", [regCookie])
        .type("form")
        .send({
          email: "apprenant@example.com",
          password: "SuperSecretPassword123",
          _csrf: regCsrf,
        });

      const authCookie = postRes.headers["set-cookie"]?.[0] || regCookie;

      // 2. Consultation de GET /
      const res = await request(app)
        .get("/")
        .set("Cookie", [authCookie]);

      expect(res.status).toBe(200);
      expect(res.text).toContain('<a href="/" class="site-brand">20H-FLE</a>');
      expect(res.text).toContain('href="/" class="nav-link">Accueil</a>');
      expect(res.text).toContain('href="/compte" class="nav-link">Compte</a>');
      expect(res.text).toContain('<form method="POST" action="/deconnexion" class="nav-logout-form">');
      expect(res.text).toMatch(/<input type="hidden" name="_csrf" value="[0-9a-f]+">/);
      expect(res.text).toContain('<button type="submit" class="btn btn-secondary nav-logout-btn">Se déconnecter</button>');
      // Liens anonymes absents
      expect(res.text).not.toContain('href="/connexion" class="nav-link"');
    });

    it("applique le gabarit unifié, le mot-symbole et un bouton retour sur la page 404", async () => {
      const res = await request(app).get("/route-inexistante-404");

      expect(res.status).toBe(404);
      expect(res.text).toContain("<title>Page non trouvée - 20H-FLE</title>");
      expect(res.text).toContain('<a href="/" class="site-brand">20H-FLE</a>');
      expect(res.text).toMatch(/<a href="\/" class="btn btn-secondary">Retour à l(&#039;|')accueil<\/a>/);
      expect(res.text).toContain('<footer class="site-footer">');
    });

    it("applique le gabarit unifié, le mot-symbole et un bouton retour sur l'erreur 403 CSRF", async () => {
      const res = await request(app)
        .post("/inscription")
        .type("form")
        .send({ email: "invalid@example.com" });

      expect(res.status).toBe(403);
      expect(res.text).toContain("<title>Requête non autorisée (403) - 20H-FLE</title>");
      expect(res.text).toContain('<a href="/" class="site-brand">20H-FLE</a>');
      expect(res.text).toMatch(/<a href="\/" class="btn btn-secondary">Retour à l(&#039;|')accueil<\/a>/);
      expect(res.text).toContain('<footer class="site-footer">');
    });
  });

  describe("Phase 4 - User Story 2 : Formulaires accessibles et soignés", () => {
    beforeEach(() => {
      initDatabase(":memory:");
    });

    afterEach(() => {
      closeDatabase();
    });

    it("GET /inscription présente un formulaire accessible avec labels visibles, novalidate et bouton principal", async () => {
      const res = await request(app).get("/inscription");

      expect(res.status).toBe(200);
      expect(res.text).toContain('<form method="POST" action="/inscription" novalidate>');
      expect(res.text).toContain('<label for="email">');
      expect(res.text).toMatch(/<input[^>]*id="email"/);
      expect(res.text).toContain('<label for="password">');
      expect(res.text).toMatch(/<input[^>]*id="password"/);
      expect(res.text).toContain('<button type="submit" class="btn btn-primary">Créer mon compte</button>');
    });

    it("POST /inscription avec données invalides lie les erreurs avec aria-describedby, aria-invalid et role='alert'", async () => {
      const getRes = await request(app).get("/inscription");
      const cookie = getRes.headers["set-cookie"]?.[0] || "";
      const csrf = getRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

      const res = await request(app)
        .post("/inscription")
        .set("Cookie", [cookie])
        .type("form")
        .send({ email: "", password: "", _csrf: csrf });

      expect(res.status).toBe(422);
      expect(res.text).toContain('aria-invalid="true"');
      expect(res.text).toContain('aria-describedby="email-error"');
      expect(res.text).toMatch(/<div[^>]*id="email-error"[^>]*role="alert"[^>]*class="[^"]*field-error[^"]*"/);
      expect(res.text).toContain('aria-describedby="password-error"');
      expect(res.text).toMatch(/<div[^>]*id="password-error"[^>]*role="alert"[^>]*class="[^"]*field-error[^"]*"/);
    });

    it("GET /connexion présente un formulaire accessible avec labels visibles, novalidate et bouton principal", async () => {
      const res = await request(app).get("/connexion");

      expect(res.status).toBe(200);
      expect(res.text).toContain('<form method="POST" action="/connexion" novalidate>');
      expect(res.text).toContain('<label for="email">');
      expect(res.text).toMatch(/<input[^>]*id="email"/);
      expect(res.text).toContain('<label for="password">');
      expect(res.text).toMatch(/<input[^>]*id="password"/);
      expect(res.text).toContain('<button type="submit" class="btn btn-primary">Se connecter</button>');
    });

    it("POST /connexion avec identifiants incorrects affiche un conteneur role='alert' avec classe form-error", async () => {
      const getRes = await request(app).get("/connexion");
      const cookie = getRes.headers["set-cookie"]?.[0] || "";
      const csrf = getRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

      const res = await request(app)
        .post("/connexion")
        .set("Cookie", [cookie])
        .type("form")
        .send({ email: "inconnu@example.com", password: "MauvaisPassword123", _csrf: csrf });

      expect(res.status).toBe(422);
      expect(res.text).toMatch(/<div[^>]*role="alert"[^>]*class="[^"]*form-error[^"]*"/);
      expect(res.text).toContain("Identifiants incorrects");
    });
  });

  describe("Phase 5 - User Story 3 : Restylage fidèle des pages Accueil et Compte", () => {
    beforeEach(() => {
      initDatabase(":memory:");
    });

    afterEach(() => {
      closeDatabase();
    });

    it("GET / pour visiteur affiche h1, CTA principal 'Commencer les 20 heures' et secondaire 'J\\'ai déjà un compte'", async () => {
      const res = await request(app).get("/");

      expect(res.status).toBe(200);
      expect(res.text).toContain("<h1>20H-FLE</h1>");
      expect(res.text).toMatch(/<a href="\/inscription"[^>]*class="[^"]*btn\s+btn-primary[^"]*">Commencer les 20 heures<\/a>/);
      expect(res.text).toMatch(/<a href="\/connexion"[^>]*class="[^"]*btn\s+btn-secondary[^"]*">J(&#039;|')ai déjà un compte<\/a>/);
    });

    it("GET / pour connecté affiche message personnalisé, CTA 'Mon espace apprenant' et aucun formulaire de déconnexion dans main", async () => {
      // 1. Inscription
      const regRes = await request(app).get("/inscription");
      const cookie = regRes.headers["set-cookie"]?.[0] || "";
      const csrf = regRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

      const authRes = await request(app)
        .post("/inscription")
        .set("Cookie", [cookie])
        .type("form")
        .send({
          email: "apprenant@example.com",
          password: "SuperSecretPassword123",
          _csrf: csrf,
        });

      const authCookie = authRes.headers["set-cookie"]?.[0] || cookie;

      // 2. GET /
      const res = await request(app)
        .get("/")
        .set("Cookie", [authCookie]);

      expect(res.status).toBe(200);
      expect(res.text).toContain("Bonjour apprenant@example.com");
      expect(res.text).toMatch(/<a href="\/compte"[^>]*class="[^"]*btn\s+btn-primary[^"]*">Mon espace apprenant<\/a>/);

      // Vérifier que le conteneur main ne contient pas de form de déconnexion
      const mainMatch = res.text.match(/<main[^>]*>([\s\S]*?)<\/main>/);
      expect(mainMatch).toBeTruthy();
      expect(mainMatch![1]).not.toContain('action="/deconnexion"');
    });

    it("GET /compte affiche dl sobre, bouton secondaire 'Retour à l\\'accueil' et aucun formulaire de déconnexion dans main", async () => {
      // 1. Inscription
      const regRes = await request(app).get("/inscription");
      const cookie = regRes.headers["set-cookie"]?.[0] || "";
      const csrf = regRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

      const authRes = await request(app)
        .post("/inscription")
        .set("Cookie", [cookie])
        .type("form")
        .send({
          email: "apprenant@example.com",
          password: "SuperSecretPassword123",
          _csrf: csrf,
        });

      const authCookie = authRes.headers["set-cookie"]?.[0] || cookie;

      // 2. GET /compte
      const res = await request(app)
        .get("/compte")
        .set("Cookie", [authCookie]);

      expect(res.status).toBe(200);
      expect(res.text).toContain("<dl>");
      expect(res.text).toContain("<dt>Adresse e-mail</dt>");
      expect(res.text).toContain("<dd>apprenant@example.com</dd>");
      expect(res.text).toMatch(/<a href="\/"[^>]*class="[^"]*btn\s+btn-secondary[^"]*">Retour à l(&#039;|')accueil<\/a>/);

      // Pas de formulaire de déconnexion dans <main>
      const mainMatch = res.text.match(/<main[^>]*>([\s\S]*?)<\/main>/);
      expect(mainMatch).toBeTruthy();
      expect(mainMatch![1]).not.toContain('action="/deconnexion"');
    });
  });

  describe("Phase 6 - User Story 4 : Accessibilité visuelle, réactivité mobile et respect du mouvement", () => {
    beforeEach(() => {
      initDatabase(":memory:");
    });

    afterEach(() => {
      closeDatabase();
    });

    it("public/css/app.css réserve les transitions aux boutons .btn avec var(--duree-transition)", async () => {
      const fs = await import("node:fs/promises");
      const path = await import("node:path");
      const cssContent = await fs.readFile(
        path.join(process.cwd(), "public", "css", "app.css"),
        "utf-8"
      );

      // Découper les blocs de règles CSS
      const ruleBlocks = cssContent.split("}");
      for (const block of ruleBlocks) {
        if (block.includes("transition:")) {
          // Le sélecteur du bloc doit contenir .btn
          const selector = block.split("{")[0] ?? "";
          expect(selector).toContain(".btn");
          expect(block).toContain("var(--duree-transition)");
        }
      }
    });

    it("aucune règle CSS n'attribue var(--orange) à la propriété color (FR-010, ratio 4,5:1)", async () => {
      const fs = await import("node:fs/promises");
      const path = await import("node:path");
      const cssContent = await fs.readFile(
        path.join(process.cwd(), "public", "css", "app.css"),
        "utf-8"
      );

      // Vérifier que 'color: ...var(--orange)' n'existe pas
      expect(cssContent).not.toMatch(/(?<![a-zA-Z-])color\s*:\s*var\(--orange\)/i);
    });

    it("la balise meta viewport est présente sur l'ensemble des réponses HTML", async () => {
      // 1. Inscription pour session
      const regRes = await request(app).get("/inscription");
      const cookie = regRes.headers["set-cookie"]?.[0] || "";
      const csrf = regRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

      const authRes = await request(app)
        .post("/inscription")
        .set("Cookie", [cookie])
        .type("form")
        .send({
          email: "viewport@example.com",
          password: "SuperSecretPassword123",
          _csrf: csrf,
        });

      const authCookie = authRes.headers["set-cookie"]?.[0] || cookie;

      const responses = await Promise.all([
        request(app).get("/"),
        request(app).get("/inscription"),
        request(app).get("/connexion"),
        request(app).get("/compte").set("Cookie", [authCookie]),
        request(app).get("/route-inexistante-404"),
      ]);

      for (const res of responses) {
        expect(res.text).toContain('<meta name="viewport" content="width=device-width, initial-scale=1.0">');
      }
    });
  });

  describe("Phase 7 - User Story 5 : Auto-hébergement strict des polices et conformité aux jetons de design", () => {
    beforeEach(() => {
      initDatabase(":memory:");
    });

    afterEach(() => {
      closeDatabase();
    });

    it("aucune valeur hexadécimale sauvage n'apparaît dans src/ et public/ hors de design/tokens.css (SC-003, FR-008)", async () => {
      const fs = await import("node:fs/promises");
      const path = await import("node:path");

      async function getFiles(dir: string): Promise<string[]> {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        const files: string[] = [];
        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            files.push(...(await getFiles(fullPath)));
          } else if (
            entry.isFile() &&
            (entry.name.endsWith(".ts") ||
              entry.name.endsWith(".js") ||
              entry.name.endsWith(".css") ||
              entry.name.endsWith(".html"))
          ) {
            files.push(fullPath);
          }
        }
        return files;
      }

      const filesToScan = [
        ...(await getFiles(path.join(process.cwd(), "src"))),
        ...(await getFiles(path.join(process.cwd(), "public"))),
      ];

      expect(filesToScan.length).toBeGreaterThan(0);

      const hexRegex = /(?<!&)#([0-9a-fA-F]{3,8})\b/g;
      const violations: { file: string; line: number; match: string }[] = [];

      for (const file of filesToScan) {
        const content = await fs.readFile(file, "utf-8");
        const lines = content.split("\n");
        lines.forEach((line, index) => {
          const matches = line.match(hexRegex);
          if (matches) {
            for (const match of matches) {
              violations.push({ file, line: index + 1, match });
            }
          }
        });
      }

      expect(violations).toEqual([]);

      // Vérifier que tokens.css contient bien les déclarations hexadécimales légitimes
      const tokensContent = await fs.readFile(
        path.join(process.cwd(), "design", "tokens.css"),
        "utf-8"
      );
      expect(tokensContent).toMatch(/#F6F0E5/);
      expect(tokensContent).toMatch(/#282820/);
      expect(tokensContent).toMatch(/#E47B49/);
    });

    it("aucun domaine externe (http://, https://, //) n'est référencé sur l'ensemble des routes servies (SC-002, FR-005)", async () => {
      // 1. Inscription pour session
      const regRes = await request(app).get("/inscription");
      const cookie = regRes.headers["set-cookie"]?.[0] || "";
      const csrf = regRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

      const authRes = await request(app)
        .post("/inscription")
        .set("Cookie", [cookie])
        .type("form")
        .send({
          email: "nohosts@example.com",
          password: "SuperSecretPassword123",
          _csrf: csrf,
        });

      const authCookie = authRes.headers["set-cookie"]?.[0] || cookie;

      const responses = await Promise.all([
        request(app).get("/"),
        request(app).get("/inscription"),
        request(app).get("/connexion"),
        request(app).get("/compte").set("Cookie", [authCookie]),
        request(app).get("/health"),
        request(app).get("/route-inexistante-404"),
        request(app)
          .post("/inscription")
          .type("form")
          .send({ email: "invalid@example.com" }),
        request(app).get("/tokens.css"),
        request(app).get("/css/app.css"),
      ]);

      const externalDomainRegex = /<(link|script|img)[^>]+(?:href|src)=["'](?:https?:|\/\/)[^"']*["']|@import\s+(?:url\()?["']?(?:https?:|\/\/)|url\(["']?(?:https?:|\/\/)/i;

      for (const res of responses) {
        expect(res.text).not.toMatch(externalDomainRegex);
      }
    });

    it("vérifie l'accessibilité des formulaires, la jauge et la conformité HTML5 des vues de compétences (Phase 8 - T036)", async () => {
      // Session utilisateur
      const regRes = await request(app).get("/inscription");
      const cookie = regRes.headers["set-cookie"]?.[0] || "";
      const csrf = regRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

      const authRes = await request(app)
        .post("/inscription")
        .set("Cookie", [cookie])
        .type("form")
        .send({
          email: "accessibility@example.com",
          password: "SuperSecretPassword123",
          _csrf: csrf,
        });

      const authCookie = authRes.headers["set-cookie"]?.[0] || cookie;

      const compRes = await request(app)
        .get("/competences")
        .set("Cookie", [authCookie]);
      const authCsrf = compRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

      // Création d'une compétence
      const createRes = await request(app)
        .post("/competences")
        .set("Cookie", [authCookie])
        .type("form")
        .send({
          name: "Grammaire A2",
          _csrf: authCsrf,
        });

      const skillId = createRes.headers.location!.split("/").pop()!;

      // Ajout d'une séance
      await request(app)
        .post(`/competences/${skillId}/seances`)
        .set("Cookie", [authCookie])
        .type("form")
        .send({
          hours: "1",
          minutes: "30",
          session_date: "2026-11-20",
          notes: "Notes de travail",
          _csrf: authCsrf,
        });

      const detailRes = await request(app)
        .get(`/competences/${skillId}`)
        .set("Cookie", [authCookie]);

      const sessionMatch = detailRes.text.match(
        new RegExp(`/competences/${skillId}/seances/([0-9a-f-]+)/modifier`)
      );
      const sessionId = sessionMatch![1];

      const pages = [
        await request(app).get("/competences").set("Cookie", [authCookie]),
        await request(app).get("/competences/nouvelle").set("Cookie", [authCookie]),
        detailRes,
        await request(app).get(`/competences/${skillId}/modifier`).set("Cookie", [authCookie]),
        await request(app).get(`/competences/${skillId}/supprimer`).set("Cookie", [authCookie]),
        await request(app).get(`/competences/${skillId}/seances/${sessionId}/modifier`).set("Cookie", [authCookie]),
      ];

      for (const page of pages) {
        expect(page.status).toBe(200);
        // Doctype et langue
        expect(page.text).toContain("<!DOCTYPE html>");
        expect(page.text).toContain('<html lang="fr">');
        // Liens CSS locaux
        expect(page.text).toContain('href="/tokens.css"');
        expect(page.text).toContain('href="/css/app.css"');

        // Formulaires accessibles : chaque input doit avoir un label associé
        const inputMatches = [...page.text.matchAll(/<input[^>]+id="([^"]+)"[^>]*>/g)];
        for (const inputMatch of inputMatches) {
          const inputId = inputMatch[1];
          if (inputId && !inputMatch[0].includes('type="hidden"')) {
            expect(page.text).toContain(`for="${inputId}"`);
          }
        }
      }

      // Vérifier les attributs d'accessibilité de la jauge sur la fiche détaillée
      expect(detailRes.text).toContain('role="progressbar"');
      expect(detailRes.text).toContain('aria-valuenow="1.5"');
      expect(detailRes.text).toContain('aria-valuemin="0"');
      expect(detailRes.text).toContain('aria-valuemax="20"');
      expect(detailRes.text).toContain('aria-label="Progression vers 20 heures"');
      expect(detailRes.text).toContain('id="ajouter-seance"');
    });
  });

  describe("Phase 9 - Direction artistique Swiss Editorial (Refonte Phase 2)", () => {
    it("la page d'accueil intègre la carte visuelle éditoriale, le manifeste charbon et le sur-titre 20H-FLE", async () => {
      const res = await request(app).get("/");

      expect(res.status).toBe(200);
      expect(res.text).toContain("home-editorial-container");
      expect(res.text).toContain("home-visual-card");
      expect(res.text).toContain("20:00");
      expect(res.text).toContain("editorial-statement");
      expect(res.text).toContain("Le progrès ne se décrète pas. Il se construit.");
      expect(res.text).toContain("home-ledger-section");
      expect(res.text).toContain("home-eyebrow");
      expect(res.text).toContain(">20H-FLE<");
    });

    it("les formulaires de connexion et d'inscription affichent l'eyebrow 20H-FLE sans mention résiduelle de PAWSE", async () => {
      const [loginRes, registerRes] = await Promise.all([
        request(app).get("/connexion"),
        request(app).get("/inscription"),
      ]);

      expect(loginRes.status).toBe(200);
      expect(loginRes.text).toContain('<span class="page-eyebrow">20H-FLE</span>');
      expect(loginRes.text).not.toContain('<span class="page-eyebrow">PAWSE</span>');

      expect(registerRes.status).toBe(200);
      expect(registerRes.text).toContain('<span class="page-eyebrow">20H-FLE</span>');
      expect(registerRes.text).not.toContain('<span class="page-eyebrow">PAWSE</span>');
    });
  });

  describe("Phase 10 - Mode Sombre Éditorial (« Papier d'encre »)", () => {
    it("tokens.css définit les règles @media (prefers-color-scheme: dark) et :root[data-theme='dark']", async () => {
      const res = await request(app).get("/tokens.css");

      expect(res.status).toBe(200);
      expect(res.text).toContain("@media (prefers-color-scheme: dark)");
      expect(res.text).toContain(':root[data-theme="dark"]');
      expect(res.text).toContain("--fond: #1C1C16;");
      expect(res.text).toContain("--texte: #ECE6D8;");
    });

    it("renderLayout applique dynamiquement l'attribut data-theme sur la balise html", () => {
      const defaultHtml = renderLayout({ title: "Page Test", content: "<p>Texte</p>" });
      expect(defaultHtml).not.toContain("data-theme");

      const darkHtml = renderLayout({ title: "Page Test", content: "<p>Texte</p>", theme: "dark" });
      expect(darkHtml).toContain('<html lang="fr" data-theme="dark">');

      const lightHtml = renderLayout({ title: "Page Test", content: "<p>Texte</p>", theme: "light" });
      expect(lightHtml).toContain('<html lang="fr" data-theme="light">');
    });

    it("POST /theme bascule et positionne le cookie theme en 303 avec redirection", async () => {
      const res = await request(app)
        .post("/theme")
        .type("form")
        .send({ theme: "dark", returnTo: "/compte" });

      expect(res.status).toBe(303);
      expect(res.headers.location).toBe("/compte");
      const cookieHeader = res.headers["set-cookie"]?.[0] || "";
      expect(cookieHeader).toContain("theme=dark");
      expect(cookieHeader).toContain("Path=/");
    });

    it("GET / injecte l'attribut data-theme='dark' lorsque le cookie theme=dark est transmis", async () => {
      const res = await request(app)
        .get("/")
        .set("Cookie", ["theme=dark"]);

      expect(res.status).toBe(200);
      expect(res.text).toContain('<html lang="fr" data-theme="dark">');
      expect(res.text).toContain("theme-toggle-form");
      expect(res.text).toContain("Clair"); // Bouton invitant à repasser en clair
    });
  });
});
