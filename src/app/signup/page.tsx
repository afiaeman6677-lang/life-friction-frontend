"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AuthCard, AuthLink } from "@/components/AuthCard";
import { Button, ButtonLink, Field, FormAlert } from "@/components/ui";
import { getHealth } from "@/lib/api";
import { signUp } from "@/lib/auth";
import { toAuthError } from "@/lib/authErrors";
import { MSG } from "@/lib/messages";
import { hasErrors, validateSignup, type FieldErrors } from "@/lib/validation";
import { useSlow } from "@/lib/useSlow";

type Fields = "name" | "email" | "password" | "confirm";

export default function SignupPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<FieldErrors<Fields>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const slow = useSlow(busy, 8000);

  // Start waking the hosted API now, so logging in and onboarding after verification are quick.
  useEffect(() => {
    getHealth().catch(() => undefined);
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const found = validateSignup({ name, email, password, confirm });
    setErrors(found);
    setFormError(null);
    if (hasErrors(found)) return;

    setBusy(true);
    try {
      await signUp({ name, email, password });
      setDone(true);
    } catch (err) {
      const e = toAuthError(err);
      if (e.code === "auth/email-already-in-use") setErrors({ email: e.message });
      else if (e.code === "auth/weak-password" || e.code === "auth/password-does-not-meet-requirements")
        setErrors({ password: e.message });
      else setFormError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <AuthCard title="Check your inbox" subtitle="One last step" footer={<>Wrong email? <AuthLink href="/signup">Start again</AuthLink></>}>
        <FormAlert tone="success">{MSG.accountCreated}</FormAlert>
        <p className="mt-4 text-center text-sm text-muted">The link is valid for 24 hours. After verifying, log in to start onboarding.</p>
        <ButtonLink href="/login" size="lg" className="mt-6 w-full">
          Go to log in
        </ButtonLink>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Start understanding your productivity"
      footer={
        <>
          Already have an account? <AuthLink href="/login">Log in</AuthLink>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && <FormAlert>{formError}</FormAlert>}
        <Field label="Full name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Sara Jensen" error={errors.name} />
        <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@university.edu" error={errors.email} />
        <Field
          label="Password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 8 characters, a letter and a number"
          error={errors.password}
        />
        <Field
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Repeat password"
          error={errors.confirm}
        />
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}
        </Button>
        {slow && (
          <p role="status" className="text-center text-xs text-muted">
            This is taking longer than usual. Please keep this page open and check your internet connection.
          </p>
        )}
      </form>
    </AuthCard>
  );
}
