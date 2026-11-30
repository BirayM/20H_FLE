import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { closeDatabase, getDatabase, initDatabase } from "../src/db/client.js";

describe("Protection Anti-CSRF (User Story 5 - FR-016)", () => {
  beforeEach(() => {
    initDatabase(":memory:");
  });

  afterEach(() => {
    closeDatabase();
  });

  async function getCsrfSession() {
    const res = await request(app).get("/inscription");
    const cookie = res.headers["set-cookie"]?.[0] || "";
    const match = res.text.match(/name="_csrf"\s+value="([0-9a-f]+)"/i);
    const csrfToken = match ? match[1] : "";
    return { cookie, csrfToken };
  }

  describe("POST /inscription", () => {
    it("rejette en 403 si le champ _csrf est absent et ne crée aucun compte", async () => {
      const { cookie } = await getCsrfSession();

      const res = await request(app)
        .post("/inscription")
        .set("Cookie", [cookie])
        .type("form")
        .send({
          email: "csrf-attack@example.com",
          password: "MonMotDePasse123",
        });

      expect(res.status).toBe(403);
      expect(res.headers["content-type"]).toMatch(/text\/html;\s*charset=utf-8/i);
      expect(res.text).toContain("<!DOCTYPE html>");
      expect(res.text).toContain("Requête non autorisée");

      // Vérifier l'absence d'effet de bord
      const db = getDatabase();
      const count = db.prepare("SELECT count(*) as count FROM users").get() as { count: number };
      expect(count.count).toBe(0);
    });

    it("rejette en 403 si le jeton _csrf est falsifié", async () => {
      const { cookie } = await getCsrfSession();
      const fakeToken = "a".repeat(48);

      const res = await request(app)
        .post("/inscription")
        .set("Cookie", [cookie])
        .type("form")
        .send({
          email: "csrf-attack@example.com",
          password: "MonMotDePasse123",
          _csrf: fakeToken,
        });

      expect(res.status).toBe(403);
      expect(res.text).toContain("Requête non autorisée");
    });

    it("rejette en 403 si la session a expiré", async () => {
      const { cookie, csrfToken } = await getCsrfSession();

      // Forcer l'expiration de la session en base de données
      const db = getDatabase();
      db.prepare("UPDATE sessions SET expires_at = datetime('now', '-1 day')").run();

      const res = await request(app)
        .post("/inscription")
        .set("Cookie", [cookie])
        .type("form")
        .send({
          email: "csrf-expired@example.com",
          password: "MonMotDePasse123",
          _csrf: csrfToken,
        });

      expect(res.status).toBe(403);
      expect(res.text).toContain("Requête non autorisée");
    });
  });

  describe("POST /connexion", () => {
    it("rejette en 403 toute tentative de connexion sans jeton _csrf", async () => {
      const { cookie } = await getCsrfSession();

      const res = await request(app)
        .post("/connexion")
        .set("Cookie", [cookie])
        .type("form")
        .send({
          email: "test@example.com",
          password: "MonMotDePasse123",
        });

      expect(res.status).toBe(403);
      expect(res.text).toContain("Requête non autorisée");
    });

    it("rejette en 403 si le jeton _csrf de connexion est corrompu", async () => {
      const { cookie } = await getCsrfSession();

      const res = await request(app)
        .post("/connexion")
        .set("Cookie", [cookie])
        .type("form")
        .send({
          email: "test@example.com",
          password: "MonMotDePasse123",
          _csrf: "invalid_csrf_token",
        });

      expect(res.status).toBe(403);
      expect(res.text).toContain("Requête non autorisée");
    });
  });

  describe("POST /deconnexion", () => {
    it("rejette en 403 toute déconnexion sans jeton _csrf et préserve la session", async () => {
      // Inscription
      const { cookie, csrfToken } = await getCsrfSession();
      await request(app)
        .post("/inscription")
        .set("Cookie", [cookie])
        .type("form")
        .send({
          email: "deconnexion-csrf@example.com",
          password: "MonMotDePasse123",
          _csrf: csrfToken,
        });

      const res = await request(app)
        .post("/deconnexion")
        .set("Cookie", [cookie])
        .type("form")
        .send({});

      expect(res.status).toBe(403);
      expect(res.text).toContain("Requête non autorisée");

      // La session est toujours active en base
      const db = getDatabase();
      const sessions = db.prepare("SELECT count(*) as count FROM sessions").get() as { count: number };
      expect(sessions.count).toBeGreaterThan(0);
    });
  });
});
