/**
 * Auth actions used by the login / signup / forgot-password screens (FR-01..FR-03).
 * Firebase Auth does the real work (password hashing, verification emails, throttling);
 * every failure is converted to an AuthError with an SRS message.
 */
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
} from "firebase/auth";
import { deleteAccountRequest } from "./api";
import { AuthError, toAuthError } from "./authErrors";
import { REQUIRE_EMAIL_VERIFICATION, firebaseAuth } from "./firebase";
import { MSG } from "./messages";
import { normalizeEmail } from "./validation";

export type SignedInUser = { name: string; email: string };

function auth() {
  try {
    return firebaseAuth();
  } catch {
    throw new AuthError("app/not-configured", MSG.notConfigured);
  }
}

/** Creates the account and emails a verification link. The user must verify before logging in. */
export async function signUp(input: { name: string; email: string; password: string }): Promise<void> {
  const a = auth();
  try {
    const cred = await createUserWithEmailAndPassword(a, normalizeEmail(input.email), input.password);
    await updateProfile(cred.user, { displayName: input.name.trim() });
    await sendEmailVerification(cred.user);
  } catch (err) {
    throw toAuthError(err);
  } finally {
    await signOut(a).catch(() => undefined);
  }
}

export async function signIn(email: string, password: string): Promise<SignedInUser> {
  const a = auth();
  let user;
  try {
    user = (await signInWithEmailAndPassword(a, normalizeEmail(email), password)).user;
  } catch (err) {
    throw toAuthError(err);
  }
  if (REQUIRE_EMAIL_VERIFICATION && !user.emailVerified) {
    await signOut(a).catch(() => undefined);
    throw new AuthError("app/email-not-verified", MSG.notVerified);
  }
  const mail = user.email ?? normalizeEmail(email);
  return { email: mail, name: user.displayName?.trim() || mail.split("@")[0] };
}

/** Re-sends the verification email (needs the password to prove ownership first). */
export async function resendVerification(email: string, password: string): Promise<void> {
  const a = auth();
  try {
    const { user } = await signInWithEmailAndPassword(a, normalizeEmail(email), password);
    await sendEmailVerification(user);
  } catch (err) {
    throw toAuthError(err);
  } finally {
    await signOut(a).catch(() => undefined);
  }
}

/** FR-03: always resolves with the same message, whether or not the email exists (no account discovery). */
export async function requestPasswordReset(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(auth(), normalizeEmail(email));
  } catch (err) {
    const e = toAuthError(err);
    if (e.code === "auth/user-not-found") return;
    throw e;
  }
}

/** Re-proves the signed-in user's password (Firebase requires a recent login for sensitive changes). */
async function reauthenticate(password: string) {
  const user = auth().currentUser;
  if (!user?.email) throw new AuthError("auth/requires-recent-login", MSG.sessionExpired);
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  return user;
}

/** Settings → Update login details. */
export async function changePassword(current: string, next: string): Promise<void> {
  try {
    await updatePassword(await reauthenticate(current), next);
  } catch (err) {
    throw toAuthError(err);
  }
}

/**
 * Settings → Delete account: re-authenticate with the password, then ask the API to erase the
 * account's data (ApiError propagates with its own message), then end the session.
 */
export async function deleteAccount(password: string): Promise<void> {
  try {
    await reauthenticate(password);
  } catch (err) {
    throw toAuthError(err);
  }
  await deleteAccountRequest();
  await signOut(auth()).catch(() => undefined);
}

export async function logOut(): Promise<void> {
  try {
    await signOut(auth());
  } catch {
    /* already signed out / not configured: nothing to do */
  }
}
