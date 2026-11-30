import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadConfig, resolvePort } from "../src/config/env.js";

describe("Configuration du serveur (resolvePort & loadConfig)", () => {
  let exitSpy: any;
  let stderrSpy: any;

  beforeEach(() => {
    exitSpy = vi.spyOn(process, "exit").mockImplementation((() => {
      throw new Error("process.exit: called");
    }) as any);
    stderrSpy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("resolvePort", () => {
    it("utilise le port par défaut 3000 si PORT n'est pas défini", () => {
      expect(resolvePort(undefined)).toBe(3000);
    });

    it("utilise le port par défaut 3000 si PORT est une chaîne vide", () => {
      expect(resolvePort("")).toBe(3000);
    });

    it("accepte un port valide compris entre 1 et 65535", () => {
      expect(resolvePort("3000")).toBe(3000);
      expect(resolvePort("8080")).toBe(8080);
      expect(resolvePort("1")).toBe(1);
      expect(resolvePort("65535")).toBe(65535);
    });

    it("quitte avec process.exit(1) si le port contient des caractères non numériques", () => {
      expect(() => resolvePort("abc")).toThrow("process.exit: called");
      expect(exitSpy).toHaveBeenCalledWith(1);

      expect(() => resolvePort("3000a")).toThrow("process.exit: called");
      expect(exitSpy).toHaveBeenCalledWith(1);

      expect(() => resolvePort("12.34")).toThrow("process.exit: called");
      expect(exitSpy).toHaveBeenCalledWith(1);

      expect(() => resolvePort("-50")).toThrow("process.exit: called");
      expect(exitSpy).toHaveBeenCalledWith(1);
    });

    it("quitte avec process.exit(1) si le port est égal à 0", () => {
      expect(() => resolvePort("0")).toThrow("process.exit: called");
      expect(exitSpy).toHaveBeenCalledWith(1);
    });

    it("quitte avec process.exit(1) si le port est supérieur à 65535", () => {
      expect(() => resolvePort("65536")).toThrow("process.exit: called");
      expect(exitSpy).toHaveBeenCalledWith(1);
    });

    it("écrit un message d'erreur sur stderr lors d'une valeur invalide", () => {
      expect(() => resolvePort("invalid")).toThrow("process.exit: called");
      expect(stderrSpy).toHaveBeenCalled();
    });
  });

  describe("loadConfig", () => {
    it("charge la configuration par défaut lorsque l'environnement est vide", () => {
      const config = loadConfig({});
      expect(config.port).toBe(3000);
      expect(config.nodeEnv).toBe("development");
    });

    it("charge la configuration fournie par les variables d'environnement", () => {
      const config = loadConfig({ PORT: "4000", NODE_ENV: "production" });
      expect(config.port).toBe(4000);
      expect(config.nodeEnv).toBe("production");
    });
  });
});
