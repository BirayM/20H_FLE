import {
  createUser,
  findUserByEmail,
  isValidEmail,
  normalizeEmail,
  type UserAccount,
} from "../models/user.js";
import {
  createSession,
  deleteSession,
  type UserSession,
} from "../models/session.js";
import { hashPassword, verifyPassword } from "./password.js";

export interface RegisterResult {
  readonly success: boolean;
  readonly errors?: {
    readonly email?: string;
    readonly password?: string;
  };
  readonly user?: UserAccount;
  readonly session?: UserSession;
}

export interface LoginResult {
  readonly success: boolean;
  readonly error?: string;
  readonly user?: UserAccount;
  readonly session?: UserSession;
}

/**
 * Traite la logique métier d'inscription d'un nouvel utilisateur (FR-001 à FR-005).
 */
export async function registerUser(input: {
  email?: string;
  password?: string;
  currentSessionId?: string;
}): Promise<RegisterResult> {
  const errors: { email?: string; password?: string } = {};

  const rawEmail = input.email ?? "";
  const rawPassword = input.password ?? "";

  // 1. Validation syntaxique de l'adresse e-mail
  if (!rawEmail || !isValidEmail(rawEmail)) {
    errors.email = "L'adresse e-mail n'est pas valide.";
  }

  // 2. Validation de la longueur du mot de passe (>= 10 caractères)
  if (rawPassword.length < 10) {
    errors.password = "Le mot de passe doit comporter au moins 10 caractères.";
  }

  if (errors.email || errors.password) {
    return { success: false, errors };
  }

  const normalizedEmail = normalizeEmail(rawEmail);

  // 3. Vérification de l'unicité stricte insensible à la casse
  const existingUser = findUserByEmail(normalizedEmail);
  if (existingUser) {
    return {
      success: false,
      errors: {
        email: "Cette adresse e-mail est déjà utilisée.",
      },
    };
  }

  // 4. Hachage sécurisé du mot de passe via scrypt (FR-014)
  const passwordHash = await hashPassword(rawPassword);

  // 5. Enregistrement en base de données
  const user = createUser({
    email: normalizedEmail,
    passwordHash,
  });

  // 6. Nettoyage de l'ancienne session anonyme et création d'une session authentifiée
  if (input.currentSessionId) {
    deleteSession(input.currentSessionId);
  }
  const session = createSession({ userId: user.id });

  return {
    success: true,
    user,
    session,
  };
}

/**
 * Traite la logique métier d'authentification d'un utilisateur existant (FR-007 à FR-009).
 */
export async function loginUser(input: {
  email?: string;
  password?: string;
  currentSessionId?: string;
}): Promise<LoginResult> {
  const genericError = "Identifiants incorrects.";

  const rawEmail = input.email ?? "";
  const rawPassword = input.password ?? "";

  if (!rawEmail || !rawPassword) {
    return { success: false, error: genericError };
  }

  const normalizedEmail = normalizeEmail(rawEmail);
  const user = findUserByEmail(normalizedEmail);

  if (!user) {
    return { success: false, error: genericError };
  }

  const passwordMatches = await verifyPassword(rawPassword, user.passwordHash);
  if (!passwordMatches) {
    return { success: false, error: genericError };
  }

  if (input.currentSessionId) {
    deleteSession(input.currentSessionId);
  }
  const session = createSession({ userId: user.id });

  return {
    success: true,
    user,
    session,
  };
}

/**
 * Révoque et supprime la session active en base SQLite (FR-010).
 */
export function logoutUser(sessionId: string): void {
  deleteSession(sessionId);
}
