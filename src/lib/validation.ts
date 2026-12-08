/**
 * Client-side form validation for the auth screens (FR-01..FR-03, BR-11).
 * Pure functions (no React) so they're easy to unit-test. Firebase validates again on its side.
 */
import { MSG } from "./messages";

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

// Practical email check: something@something.tld, no spaces, TLD of 2+ letters.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmail(email: string): string | undefined {
  const v = email.trim();
  if (!v) return MSG.required;
  if (v.length > 254 || !EMAIL_RE.test(v)) return MSG.invalidEmail;
  return undefined;
}

/** BR-11: at least 8 characters with at least one letter and one number. */
export function validateNewPassword(password: string): string | undefined {
  if (!password) return MSG.required;
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) return MSG.weakPassword;
  return undefined;
}

function clean<K extends string>(errors: Record<K, string | undefined>): FieldErrors<K> {
  return Object.fromEntries(Object.entries(errors).filter(([, v]) => v)) as FieldErrors<K>;
}

export function validateLogin(values: { email: string; password: string }): FieldErrors<"email" | "password"> {
  // Login only checks presence + email format: the password policy is not revealed at login.
  return clean({ email: validateEmail(values.email), password: values.password ? undefined : MSG.required });
}

export function validateSignup(values: {
  name: string;
  email: string;
  password: string;
  confirm: string;
}): FieldErrors<"name" | "email" | "password" | "confirm"> {
  const name = values.name.trim();
  return clean({
    name: !name ? MSG.required : name.length > 100 ? MSG.nameTooLong : undefined,
    email: validateEmail(values.email),
    password: validateNewPassword(values.password),
    confirm: !values.confirm ? MSG.required : values.confirm !== values.password ? MSG.passwordMismatch : undefined,
  });
}

export function hasErrors(errors: object): boolean {
  return Object.keys(errors).length > 0;
}
