import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { closeDatabase, initDatabase } from "../src/db/client.js";

describe("Espace réservé /compte (User Story 4)", () => {
  beforeEach(() => {
    initDatabase(":memory:");
  });

  afterEach(() => {
    closeDatabase();
  });

  it("redirige un visiteur non authentifié en 303 vers /connexion?returnTo=/compte", async () => {
    const res = await request(app).get("/compte");

    expect(res.status).toBe(303);
    const location = res.headers.location;
    expect(location).toMatch(/^\/connexion\?returnTo=(%2Fcompte|\/compte)$/);
  });

  it("affiche la page /compte en 200 avec les informations utilisateur et les en-têtes anti-cache pour un utilisateur connecté", async () => {
    // 1. Inscription pour établir une session authentifiée
    const regRes = await request(app).get("/inscription");
    const regCookie = regRes.headers["set-cookie"]?.[0] || "";
    const regCsrf = regRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    const postRes = await request(app)
      .post("/inscription")
      .set("Cookie", [regCookie])
      .type("form")
      .send({
        email: "moncompte@example.com",
        password: "MonMotDePasse123",
        _csrf: regCsrf,
      });

    const authCookie = postRes.headers["set-cookie"]?.[0] || regCookie;

    // 2. Consultation de /compte
    const res = await request(app)
      .get("/compte")
      .set("Cookie", [authCookie]);

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/html;\s*charset=utf-8/i);

    // En-têtes anti-cache stricts (FR-011)
    expect(res.headers["cache-control"]).toMatch(/no-store/i);
    expect(res.headers["cache-control"]).toMatch(/no-cache/i);
    expect(res.headers["cache-control"]).toMatch(/must-revalidate/i);
    expect(res.headers["pragma"]).toBe("no-cache");
    expect(res.headers["expires"]).toBe("0");

    // Contenu HTML
    expect(res.text).toContain("moncompte@example.com");
    expect(res.text).toContain("<!DOCTYPE html>");
    expect(res.text).toContain('<form method="POST" action="/deconnexion"');
    expect(res.text).toContain('name="_csrf"');
  });

  it("redirige vers la connexion lors d'une tentative d'accès à /compte après déconnexion (protection retour arrière)", async () => {
    const regRes = await request(app).get("/inscription");
    const regCookie = regRes.headers["set-cookie"]?.[0] || "";
    const regCsrf = regRes.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    const postRes = await request(app)
      .post("/inscription")
      .set("Cookie", [regCookie])
      .type("form")
      .send({
        email: "back-button@example.com",
        password: "MonMotDePasse123",
        _csrf: regCsrf,
      });

    const authCookie = postRes.headers["set-cookie"]?.[0] || regCookie;

    // Récupérer le jeton CSRF de la session connectée
    const accountRes = await request(app)
      .get("/compte")
      .set("Cookie", [authCookie]);
    const accountCsrf = accountRes.text.match(/action="\/deconnexion"[\s\S]*?name="_csrf"\s+value="([0-9a-f]+)"/i)?.[1] || "";

    // Déconnexion
    await request(app)
      .post("/deconnexion")
      .set("Cookie", [authCookie])
      .type("form")
      .send({ _csrf: accountCsrf });

    // Tentative d'accès à nouveau avec l'ancien cookie (simulant le retour arrière)
    const afterLogoutRes = await request(app)
      .get("/compte")
      .set("Cookie", [authCookie]);

    expect(afterLogoutRes.status).toBe(303);
    expect(afterLogoutRes.headers.location).toMatch(/^\/connexion\?returnTo=(%2Fcompte|\/compte)$/);
  });
});
