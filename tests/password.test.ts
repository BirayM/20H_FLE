import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../src/services/password.js";

describe("Service de hachage de mot de passe (src/services/password.ts)", () => {
  it("hache un mot de passe au format <salt_hex>:<hash_hex>", async () => {
    const password = "MonMotDePasseSecurise123!";
    const hash = await hashPassword(password);

    expect(typeof hash).toBe("string");
    const parts = hash.split(":");
    expect(parts.length).toBe(2);

    const [saltHex, derivedHex] = parts;
    // Sel de 16 octets -> 32 caractères hexadécimaux
    expect(saltHex).toMatch(/^[0-9a-f]{32}$/);
    // Dérivation de 64 octets -> 128 caractères hexadécimaux
    expect(derivedHex).toMatch(/^[0-9a-f]{128}$/);
  });

  it("génère des sels distincts pour le même mot de passe", async () => {
    const password = "MemeMotDePasse123";
    const hash1 = await hashPassword(password);
    const hash2 = await hashPassword(password);

    expect(hash1).not.toBe(hash2);
  });

  it("vérifie avec succès le mot de passe valide", async () => {
    const password = "MotDePasseValide123";
    const hash = await hashPassword(password);

    const isValid = await verifyPassword(password, hash);
    expect(isValid).toBe(true);
  });

  it("rejette un mot de passe erroné", async () => {
    const password = "MotDePasseValide123";
    const hash = await hashPassword(password);

    const isValid = await verifyPassword("MauvaisMotDePasse", hash);
    expect(isValid).toBe(false);
  });

  it("gère correctement les mots de passe contenant des caractères Unicode et émojis", async () => {
    const unicodePassword = "Pâsswôrd! 🚀 Éléphant café crème 123";
    const hash = await hashPassword(unicodePassword);

    expect(await verifyPassword(unicodePassword, hash)).toBe(true);
    expect(await verifyPassword("Pâsswôrd! 🚀 Éléphant cafe creme 123", hash)).toBe(false);
  });

  it("rejette un hash malformé sans lever d'exception non gérée", async () => {
    expect(await verifyPassword("password", "invalide")).toBe(false);
    expect(await verifyPassword("password", "not_enough_parts")).toBe(false);
    expect(await verifyPassword("password", "short:hash")).toBe(false);
  });
});
