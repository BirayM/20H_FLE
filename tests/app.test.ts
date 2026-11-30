import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";

describe("Application Express - Routes HTTP", () => {
  describe("User Story 1 - Consultation de la page d'accueil (GET /)", () => {
    it("répond avec un statut 200 et du HTML en UTF-8", async () => {
      const response = await request(app).get("/");

      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toMatch(/^text\/html;\s*charset=utf-8/i);
    });

    it("contient un document HTML5 valide avec lang='fr'", async () => {
      const response = await request(app).get("/");

      expect(response.text).toContain("<!DOCTYPE html>");
      expect(response.text).toMatch(/<html[^>]*lang=["']fr["']/i);
    });

    it("affiche le titre '20H-FLE' dans la balise title et la balise h1", async () => {
      const response = await request(app).get("/");

      expect(response.text).toMatch(/<title>\s*20H-FLE\s*<\/title>/i);
      expect(response.text).toMatch(/<h1[^>]*>\s*20H-FLE\s*<\/h1>/i);
    });

    it("fonctionne sans JavaScript navigateur (aucune balise script)", async () => {
      const response = await request(app).get("/");

      expect(response.text).not.toContain("<script");
    });
  });

  describe("User Story 2 - Surveillance de la santé du service (GET /health)", () => {
    it("répond avec un statut 200 et du JSON", async () => {
      const response = await request(app).get("/health");

      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toMatch(/^application\/json;\s*charset=utf-8/i);
    });

    it("retourne exactement la charge utile {'status': 'ok'} sans champ supplémentaire", async () => {
      const response = await request(app).get("/health");

      expect(response.body).toEqual({ status: "ok" });
      expect(Object.keys(response.body)).toEqual(["status"]);
    });

    it("interdit la mise en cache avec l'en-tête Cache-Control adéquat", async () => {
      const response = await request(app).get("/health");

      expect(response.headers["cache-control"]).toBe("no-cache, no-store, must-revalidate");
    });
  });

  describe("User Story 3 - Gestion sécurisée des adresses inconnues (404 Not Found)", () => {
    it("répond en HTML 404 par défaut pour une route inconnue", async () => {
      const response = await request(app).get("/route-inexistante");

      expect(response.status).toBe(404);
      expect(response.headers["content-type"]).toMatch(/^text\/html;\s*charset=utf-8/i);
      expect(response.text).toContain("<!DOCTYPE html>");
      expect(response.text).toMatch(/<html[^>]*lang=["']fr["']/i);
      expect(response.text).toMatch(/<title>\s*Page non trouvée - 20H-FLE\s*<\/title>/i);
      expect(response.text).toMatch(/<h1[^>]*>\s*Page non trouvée\s*<\/h1>/i);
    });

    it("répond en JSON 404 lorsqu'Accept priorise application/json", async () => {
      const response = await request(app)
        .get("/api/ressource-inconnue")
        .set("Accept", "application/json");

      expect(response.status).toBe(404);
      expect(response.headers["content-type"]).toMatch(/^application\/json;\s*charset=utf-8/i);
      expect(response.body).toEqual({ error: "Ressource non trouvée" });
    });

    it("capture les méthodes HTTP non supportées avec le gestionnaire 404", async () => {
      const postResponse = await request(app).post("/");
      expect(postResponse.status).toBe(404);

      const deleteResponse = await request(app).delete("/health");
      expect(deleteResponse.status).toBe(404);
    });

    it("ne divulgue aucun en-tête X-Powered-By ni trace technique (stack, chemin système)", async () => {
      const response = await request(app).get("/secret/debug");

      expect(response.headers["x-powered-by"]).toBeUndefined();
      expect(response.text).not.toMatch(/node_modules/i);
      expect(response.text).not.toMatch(/at\s+\w+\s+\(/i); // pas de stack trace
      expect(response.text).not.toContain("Express");
    });
  });
});
