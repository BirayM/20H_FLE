import http from "node:http";
import { describe, expect, it } from "vitest";
import { startServer } from "../src/server.js";

describe("Point d'entrée serveur (src/server.ts)", () => {
  it("démarre le serveur HTTP sur un port valide, écoute les requêtes et s'arrête proprement", async () => {
    // Port 0 permet au système d'exploitation d'attribuer un port éphémère libre
    const server = await startServer(0);

    expect(server).toBeInstanceOf(http.Server);
    expect(server.listening).toBe(true);

    const address = server.address();
    expect(address).not.toBeNull();
    const port = typeof address === "object" && address ? address.port : 0;
    expect(port).toBeGreaterThan(0);

    // Vérifier l'écoute réseau en effectuant une requête HTTP réelle
    const response = await fetch(`http://localhost:${port}/health`);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ status: "ok" });

    // Arrêt propre du serveur
    await new Promise<void>((resolve, reject) => {
      server.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    expect(server.listening).toBe(false);
  });
});
