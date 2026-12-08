/**
 * Marker cookie set after a successful Firebase login, so `src/proxy.ts` can redirect logged-out
 * visitors on the server before any page renders. It is only an optimistic check: the real
 * authorization is the Firebase ID token the API verifies on every request (see api.ts).
 * It is a session cookie (no expiry), so closing the browser logs the user out.
 */
export const SESSION_COOKIE = "lf_session";

export function startSession() {
  document.cookie = `${SESSION_COOKIE}=1; path=/; SameSite=Lax`;
}

export function endSession() {
  document.cookie = `${SESSION_COOKIE}=; path=/; Max-Age=0; SameSite=Lax`;
}

/** Only allow same-site relative paths as a post-login redirect (blocks `//evil.com` open redirects). */
export function safeNext(next: string | null, fallback: string) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}
