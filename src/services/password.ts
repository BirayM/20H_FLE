import crypto from "node:crypto";

const SCRYPT_OPTIONS: crypto.ScryptOptions = {
  cost: 16384, // N
  blockSize: 8, // r
  parallelization: 1, // p
  maxmem: 32 * 1024 * 1024,
};

const KEY_LENGTH = 64; // 64 octets -> 128 hex chars
const SALT_LENGTH = 16; // 16 octets -> 32 hex chars

function deriveKey(
  password: crypto.BinaryLike,
  salt: crypto.BinaryLike,
  keylen: number,
  options: crypto.ScryptOptions
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, options, (err, derivedKey) => {
      if (err) {
        reject(err);
      } else {
        resolve(derivedKey);
      }
    });
  });
}

/**
 * Hache un mot de passe en utilisant scrypt et un sel aléatoire de 16 octets.
 * Format de sortie : <salt_hex>:<hash_hex> (Principe IV et FR-014).
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(SALT_LENGTH);
  const derivedKey = await deriveKey(password, salt, KEY_LENGTH, SCRYPT_OPTIONS);

  return `${salt.toString("hex")}:${derivedKey.toString("hex")}`;
}

/**
 * Vérifie un mot de passe candidat contre l'empreinte stockée.
 * Utilise crypto.timingSafeEqual pour prévenir les attaques temporelles.
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  try {
    const parts = storedHash.split(":");
    if (parts.length !== 2) {
      return false;
    }

    const [saltHex, expectedHashHex] = parts;
    if (
      !saltHex ||
      !expectedHashHex ||
      saltHex.length !== SALT_LENGTH * 2 ||
      expectedHashHex.length !== KEY_LENGTH * 2 ||
      !/^[0-9a-f]+$/i.test(saltHex) ||
      !/^[0-9a-f]+$/i.test(expectedHashHex)
    ) {
      return false;
    }

    const salt = Buffer.from(saltHex, "hex");
    const expectedKey = Buffer.from(expectedHashHex, "hex");

    const derivedKey = await deriveKey(password, salt, KEY_LENGTH, SCRYPT_OPTIONS);

    if (derivedKey.length !== expectedKey.length) {
      return false;
    }

    return crypto.timingSafeEqual(derivedKey, expectedKey);
  } catch {
    return false;
  }
}
