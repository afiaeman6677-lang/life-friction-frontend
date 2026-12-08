"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Lock } from "lucide-react";
import { AuthCard, AuthLink } from "@/components/AuthCard";
import { Button, Field, FormAlert } from "@/components/ui";
import { ApiError, getHealth, getMe } from "@/lib/api";
import { logOut, resendVerification, signIn } from "@/lib/auth";
import { toAuthError } from "@/lib/authErrors";
import { MSG } from "@/lib/messages";
import { clearQueries } from "@/lib/query";
import { endSession, safeNext, startSession } from "@/lib/session";
import { hasErrors, validateLogin, type FieldErrors } from "@/lib/validation";

type Alert = { tone: "error" | "success" | "info"; text: string; canResend?: boolean };

export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors<"email" | "password">>({});
  const [alert, setAlert] = useState<Alert | null>(null);
  const [busy, setBusy] = useState(false);
  /** Which step is running, so a slow step is visible instead of a silent spinner. */
  const [stage, setStage] = useState<"signin" | "account">("signin");
  const [slow, setSlow] = useState(false);

  // Wake the hosted API (it sleeps when idle) while the student types, so GET /auth/me after login is fast.
  useEffect(() => {
    getHealth().catch(() => undefined);
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const found = validateLogin({ email, password });
    setErrors(found);
    setAlert(null);
    if (hasErrors(found)) return;

    setBusy(true);
    setStage("signin");
    setSlow(false);
    let slowTimer: ReturnType<typeof setTimeout> | undefined;
    try {
      await signIn(email, password);
      clearQueries(); // never show a previous account's cached data
      // First API call after login: creates the profile on first use and says where to go next.
      setStage("account");
      slowTimer = setTimeout(() => setSlow(true), 6000); // the hosted server can take a while to wake up
      const me = await getMe();
      startSession();
      router.push(me.next === "onboarding" ? "/onboarding" : safeNext(next, me.next === "dashboard" ? "/dashboard" : "/check-in"));
    } catch (err) {
      console.error("Login failed:", err);
      if (err instanceof ApiError) {
        // Firebase accepted the login but the app server didn't: don't leave a half-signed-in session behind.
        await logOut();
        endSession();
        setAlert({ tone: "error", text: err.message });
        setPassword("");
        setBusy(false);
        return;
      }
      const e = toAuthError(err);
      setAlert({ tone: "error", text: e.message, canResend: e.code === "app/email-not-verified" });
      setPassword("");
      setBusy(false);
    } finally {
      clearTimeout(slowTimer);
      setSlow(false);
    }
  }

  async function onResend() {
    setBusy(true);
    try {
      await resendVerification(email, password);
      setAlert({ tone: "success", text: MSG.verificationResent });
    } catch (err) {
      setAlert({ tone: "error", text: toAuthError(err).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Log in to continue your progress"
      footer={
        <>
          New to LifeFriction? <AuthLink href="/signup">Create an account</AuthLink>
        </>
      }
    >
      {next && !alert && (
        <p className="mb-4 flex items-center justify-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-sm text-navy-800">
          <Lock className="h-4 w-4 text-brand-600" aria-hidden /> Please log in to continue.
        </p>
      )}
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {alert && (
          <FormAlert tone={alert.tone}>
            {alert.text}
            {alert.canResend && (
              <>
                {" "}
                {password ? (
                  <button type="button" onClick={onResend} disabled={busy} className="font-semibold underline">
                    Resend link
                  </button>
                ) : (
                  <span>Enter your password again to resend the link.</span>
                )}
              </>
            )}
          </FormAlert>
        )}
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@university.edu"
          error={errors.email}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          error={errors.password}
        />
        <div className="text-right text-sm">
          <AuthLink href="/forgot-password">Forgot password?</AuthLink>
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? (stage === "account" ? "Loading your account…" : "Logging in…") : "Log in"}
        </Button>
        {busy && slow && <p role="status" className="text-center text-xs text-muted">Waking up the server, this can take up to a minute the first time.</p>}
      </form>
    </AuthCard>
  );
}
