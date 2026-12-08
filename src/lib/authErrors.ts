import { MSG } from "./messages";

/** An auth failure carrying a user-facing message (never Firebase's raw text). */
export class AuthError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

/** Firebase Auth error codes -> SRS messages. Unknown codes get the generic MSG-18. */
const MAP: Record<string, string> = {
  // Never reveal which of email/password was wrong (FR-02).
  "auth/invalid-credential": MSG.wrongCredentials,
  "auth/invalid-login-credentials": MSG.wrongCredentials,
  "auth/wrong-password": MSG.wrongCredentials,
  "auth/user-not-found": MSG.wrongCredentials,
  "auth/too-many-requests": MSG.tooManyAttempts,
  "auth/email-already-in-use": MSG.emailTaken,
  "auth/weak-password": MSG.weakPassword,
  "auth/password-does-not-meet-requirements": MSG.weakPassword,
  "auth/invalid-email": MSG.invalidEmail,
  "auth/missing-email": MSG.required,
  "auth/missing-password": MSG.required,
  "auth/network-request-failed": MSG.network,
  "auth/user-disabled": MSG.accountDisabled,
  "auth/expired-action-code": MSG.linkExpired,
  "auth/invalid-action-code": MSG.linkExpired,
  "auth/user-token-expired": MSG.sessionExpired,
  "auth/requires-recent-login": MSG.sessionExpired,
  "auth/invalid-api-key": MSG.notConfigured,
  "auth/configuration-not-found": MSG.notConfigured,
};

export function authMessage(code: string): string {
  return MAP[code] ?? MSG.server;
}

export function toAuthError(err: unknown): AuthError {
  if (err instanceof AuthError) return err;
  const code = typeof err === "object" && err && "code" in err ? String((err as { code: unknown }).code) : "unknown";
  return new AuthError(code, authMessage(code));
}
