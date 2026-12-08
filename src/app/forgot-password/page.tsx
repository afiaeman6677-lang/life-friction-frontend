"use client";

import { useState, type FormEvent } from "react";
import { AuthCard, AuthLink } from "@/components/AuthCard";
import { Button, Field, FormAlert } from "@/components/ui";
import { requestPasswordReset } from "@/lib/auth";
import { toAuthError } from "@/lib/authErrors";
import { MSG } from "@/lib/messages";
import { validateEmail } from "@/lib/validation";

/** FR-03: same confirmation whether or not the email is registered (prevents account discovery). */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [alert, setAlert] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const found = validateEmail(email);
    setError(found);
    setAlert(null);
    if (found) return;
    setBusy(true);
    try {
      await requestPasswordReset(email);
      setAlert({ tone: "success", text: MSG.resetSent });
    } catch (err) {
      setAlert({ tone: "error", text: toAuthError(err).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title="Reset your password"
      subtitle="We'll email you a link to choose a new one"
      footer={
        <>
          Remembered it? <AuthLink href="/login">Back to log in</AuthLink>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {alert && <FormAlert tone={alert.tone}>{alert.text}</FormAlert>}
        <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@university.edu" error={error} />
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? "Sending…" : "Send reset link"}
        </Button>
      </form>
    </AuthCard>
  );
}
