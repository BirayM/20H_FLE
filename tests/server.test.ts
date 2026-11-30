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

  it("refuse de démarrer et quitte avec process.exit(1) si SESSION_SECRET est absent en production", async () => {
    const { vi } = await import("vitest");
    const exitSpy = vi.spyOn(process, "exit").mockImplementation((() => {
      throw new Error("process.exit: called");
    }) as any);
    const stderrSpy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);

    const originalEnv = { ...process.env };
    process.env.NODE_ENV = "production";
    delete process.env.SESSION_SECRET;

    try {
      expect(() => startServer(0)).toThrow("process.exit: called");
      expect(exitSpy).toHaveBeenCalledWith(1);
      expect(stderrSpy).toHaveBeenCalledWith(
        expect.stringContaining("[config] Erreur fatale: SESSION_SECRET est obligatoire en production")
      );
    } finally {
      process.env = originalEnv;
      vi.restoreAllMocks();
    }
  });

  it("refuse de démarrer et quitte avec process.exit(1) si SESSION_SECRET est vide en production", async () => {
    const { vi } = await import("vitest");
    const exitSpy = vi.spyOn(process, "exit").mockImplementation((() => {
      throw new Error("process.exit: called");
    }) as any);
    const stderrSpy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);

    const originalEnv = { ...process.env };
    process.env.NODE_ENV = "production";
    process.env.SESSION_SECRET = "";

    try {
      expect(() => startServer(0)).toThrow("process.exit: called");
      expect(exitSpy).toHaveBeenCalledWith(1);
      expect(stderrSpy).toHaveBeenCalledWith(
        expect.stringContaining("[config] Erreur fatale: SESSION_SECRET est obligatoire en production")
      );
    } finally {
      process.env = originalEnv;
      vi.restoreAllMocks();
    }
  });
});
