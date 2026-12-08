/**
 * Firebase client (browser only). Configure in `.env.local` (see `.env.example`).
 * Only Firebase **Auth** is used in the browser; app data goes through the backend API, and
 * Firestore rules deny all direct client access.
 */
import { getApp, getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import { MSG } from "./messages";

// process.env.NEXT_PUBLIC_* must be referenced literally so Next.js can inline them at build time.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};
const emulatorHost = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST; // e.g. 127.0.0.1:9099

/** FR-01: unverified accounts can't log in. Set to "false" only for local experiments. */
export const REQUIRE_EMAIL_VERIFICATION = process.env.NEXT_PUBLIC_REQUIRE_EMAIL_VERIFICATION !== "false";

let auth: Auth | null = null;

export function firebaseAuth(): Auth {
  if (auth) return auth;
  if (!config.apiKey || !config.projectId) throw new Error(MSG.notConfigured);
  const app = getApps().length ? getApp() : initializeApp(config);
  auth = getAuth(app);
  if (emulatorHost) connectAuthEmulator(auth, `http://${emulatorHost}`, { disableWarnings: true });
  return auth;
}
