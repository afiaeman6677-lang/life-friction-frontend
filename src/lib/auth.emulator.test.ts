// @vitest-environment node
/**
 * Integration test: the real auth functions against the Firebase Auth EMULATOR (no mocks).
 * Run with the emulators up (repo root: `firebase emulators:start --only auth,firestore`):
 *     npm run test:emulator
 */
import { beforeAll, describe, expect, it } from "vitest";

const HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9099";
const PROJECT = "demo-lifefriction";
process.env.NEXT_PUBLIC_FIREBASE_API_KEY = "demo-api-key";
process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = PROJECT;
process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN = "localhost";
process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST = HOST;

const { requestPasswordReset, signIn, signUp } = await import("./auth");
const { MSG } = await import("./messages");

const email = `tc-${Date.now()}@example.com`;
const password = "Secret123";

/** Click the verification link the emulator "sent" (it keeps out-of-band codes for inspection). */
async function verifyEmail(address: string) {
  const res = await fetch(`http://${HOST}/emulator/v1/projects/${PROJECT}/oobCodes`);
  const { oobCodes } = (await res.json()) as { oobCodes: { email: string; requestType: string; oobLink: string }[] };
  const link = oobCodes.filter((c) => c.email === address && c.requestType === "VERIFY_EMAIL").at(-1);
  expect(link, "verification email was sent").toBeTruthy();
  await fetch(link!.oobLink);
}

beforeAll(async () => {
  const up = await fetch(`http://${HOST}/`).then(() => true, () => false);
  if (!up) throw new Error("Auth emulator not running: firebase emulators:start --only auth,firestore");
});

describe("Firebase Auth emulator (real calls)", () => {
  it("IT-A01 sign-up creates the account and sends a verification email", async () => {
    await expect(signUp({ name: "Test Student", email, password })).resolves.toBeUndefined();
  });

  it("IT-A02 signing up again with the same email returns MSG-03", async () => {
    await expect(signUp({ name: "Again", email, password })).rejects.toMatchObject({ message: MSG.emailTaken });
  });

  it("IT-A03 login before verifying the email is blocked", async () => {
    await expect(signIn(email, password)).rejects.toMatchObject({ code: "app/email-not-verified" });
  });

  it("IT-A04 wrong password returns MSG-01 (does not say which field was wrong)", async () => {
    await verifyEmail(email);
    await expect(signIn(email, "WrongPass1")).rejects.toMatchObject({ message: MSG.wrongCredentials });
  });

  it("IT-A05 unknown email returns the same MSG-01", async () => {
    await expect(signIn(`nobody-${Date.now()}@example.com`, password)).rejects.toMatchObject({
      message: MSG.wrongCredentials,
    });
  });

  it("IT-A06 verified student logs in (email normalized) and gets their name", async () => {
    await expect(signIn(`  ${email.toUpperCase()} `, password)).resolves.toEqual({ email, name: "Test Student" });
  });

  it("IT-A07 password reset resolves for known and unknown emails alike", async () => {
    await expect(requestPasswordReset(email)).resolves.toBeUndefined();
    await expect(requestPasswordReset(`nobody-${Date.now()}@example.com`)).resolves.toBeUndefined();
  });
});
