import { describe, expect, it } from "vitest";
import { authMessage, toAuthError } from "./authErrors";
import { MSG } from "./messages";
import { normalizeEmail, validateEmail, validateLogin, validateNewPassword, validateSignup } from "./validation";

describe("validateEmail (UT-01, UT-02)", () => {
  it.each(["student@example.com", "a.b+tag@uni.edu.pk", "  spaced@example.com  "])("accepts %s", (v) => {
    expect(validateEmail(v)).toBeUndefined();
  });

  it.each([
    ["", MSG.required],
    ["   ", MSG.required],
    ["student.example.com", MSG.invalidEmail],
    ["student@", MSG.invalidEmail],
    ["@example.com", MSG.invalidEmail],
    ["student@example", MSG.invalidEmail],
    ["stu dent@example.com", MSG.invalidEmail],
    ["student@@example.com", MSG.invalidEmail],
    ["student@example.c", MSG.invalidEmail],
  ])("rejects %j", (v, msg) => {
    expect(validateEmail(v)).toBe(msg);
  });

  it("normalizes for sign-in (trim + lower-case)", () => {
    expect(normalizeEmail("  Student@Example.COM ")).toBe("student@example.com");
  });
});

describe("validateNewPassword (UT-03, BR-11)", () => {
  it.each(["Secret123", "abcdefg1", "12345678a"])("accepts %s", (v) => {
    expect(validateNewPassword(v)).toBeUndefined();
  });
  it.each([
    ["", MSG.required],
    ["Abc123", MSG.weakPassword], // too short
    ["abcdefgh", MSG.weakPassword], // no number
    ["12345678", MSG.weakPassword], // no letter
  ])("rejects %j", (v, msg) => {
    expect(validateNewPassword(v)).toBe(msg);
  });
});

describe("validateLogin", () => {
  it("requires both fields", () => {
    expect(validateLogin({ email: "", password: "" })).toEqual({ email: MSG.required, password: MSG.required });
  });
  it("does not apply the sign-up password policy at login", () => {
    expect(validateLogin({ email: "a@example.com", password: "x" })).toEqual({});
  });
});

describe("validateSignup", () => {
  const ok = { name: "Sara", email: "sara@example.com", password: "Secret123", confirm: "Secret123" };
  it("passes valid input", () => expect(validateSignup(ok)).toEqual({}));
  it("flags a password mismatch (MSG-05)", () => {
    expect(validateSignup({ ...ok, confirm: "Secret124" })).toEqual({ confirm: MSG.passwordMismatch });
  });
  it("flags a blank name and a too-long name", () => {
    expect(validateSignup({ ...ok, name: "  " }).name).toBe(MSG.required);
    expect(validateSignup({ ...ok, name: "x".repeat(101) }).name).toBe(MSG.nameTooLong);
  });
});

describe("Firebase error mapping", () => {
  it.each([
    ["auth/invalid-credential", MSG.wrongCredentials],
    ["auth/wrong-password", MSG.wrongCredentials],
    ["auth/user-not-found", MSG.wrongCredentials], // never reveals which field was wrong
    ["auth/too-many-requests", MSG.tooManyAttempts],
    ["auth/email-already-in-use", MSG.emailTaken],
    ["auth/weak-password", MSG.weakPassword],
    ["auth/network-request-failed", MSG.network],
    ["auth/something-new", MSG.server],
  ])("%s -> SRS message", (code, msg) => {
    expect(authMessage(code)).toBe(msg);
  });

  it("wraps unknown errors without leaking their text", () => {
    const e = toAuthError(new Error("internal stack details"));
    expect(e.message).toBe(MSG.server);
    expect(toAuthError({ code: "auth/too-many-requests" }).message).toBe(MSG.tooManyAttempts);
  });
});
