"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import {
  BellRing,
  Check,
  ChevronRight,
  FileText,
  HeartPulse,
  Info,
  KeyRound,
  Languages,
  LogOut,
  PencilLine,
  ShieldCheck,
  Target,
  Trash2,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { ErrorCard, Loading, PageTitle } from "@/components/ui";
import { Select } from "@/components/Select";
import { FACTORS, TYPES, optionTitle } from "@/components/profileOptions";
import { ApiError, updateMe } from "@/lib/api";
import { changePassword, deleteAccount, logOut } from "@/lib/auth";
import { toAuthError } from "@/lib/authErrors";
import { resetChatUi } from "@/lib/chat";
import { MSG } from "@/lib/messages";
import { clearQueries, mergeMe, setQueryData, useQuery } from "@/lib/query";
import { endSession } from "@/lib/session";
import { validateNewPassword } from "@/lib/validation";
import type { UserUpdate } from "@/types";

/**
 * Same look as the dashboard <Card> (rounded-2xl, border-brand-100, soft shadow).
 * Cards don't stretch: rows have a fixed height, so groups line up when closed and only the
 * group you expand grows. `overflow-visible` lets the language dropdown extend past the card.
 */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold text-navy-900">{title}</h2>
      <div className="divide-y divide-brand-100 rounded-2xl border border-brand-100 bg-white/90 text-navy-900 shadow-sm shadow-brand-900/5 backdrop-blur [&>*:first-child]:rounded-t-2xl [&>*:last-child]:rounded-b-2xl">
        {children}
      </div>
    </section>
  );
}

/** Every row has the same fixed height, whatever control it holds, so the cards line up. */
function Row({ icon: Icon, children, onClick }: { icon: LucideIcon; children: ReactNode; onClick?: () => void }) {
  const cls = "flex min-h-16 w-full items-center gap-3 px-5 py-3 text-left";
  const content = (
    <>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
        <Icon className="h-4.5 w-4.5" aria-hidden />
      </span>
      <span className="flex flex-1 items-center justify-between gap-3">{children}</span>
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} transition hover:bg-brand-50`}>
      {content}
    </button>
  ) : (
    <div className={cls}>{content}</div>
  );
}

function Toggle({ checked, onChange, labelledBy }: { checked: boolean; onChange: (v: boolean) => void; labelledBy: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${
        checked ? "bg-brand-600" : "bg-slate-300"
      }`}
    >
      <span
        className={`flex h-5 w-5 items-center justify-center rounded-full bg-white shadow transition-transform ${checked ? "translate-x-6" : "translate-x-1"}`}
      >
        {checked && <Check className="h-3 w-3 text-brand-600" strokeWidth={3} aria-hidden />}
      </span>
    </button>
  );
}

/** Onboarding answers (GET /api/profile), with a link to change them. */
function ProfileSummary() {
  const { data: profile, error, reload } = useQuery("profile");
  const chips = (items: string[]) => (
    <span className="flex flex-wrap gap-1.5">
      {items.map((t) => (
        <span key={t} className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-navy-800 ring-1 ring-brand-100">
          {t}
        </span>
      ))}
    </span>
  );
  return (
    <Group title="Your Profile">
      <div className="space-y-4 px-5 py-4 text-sm">
        {error && !profile ? (
          <p className="text-muted">
            {error.message}{" "}
            <button type="button" onClick={reload} className="font-semibold text-brand-600 underline">
              Retry
            </button>
          </p>
        ) : profile === undefined ? (
          <p className="text-muted">Loading…</p>
        ) : profile === null ? (
          <p className="text-muted">You haven&apos;t answered the getting-to-know-you questions yet.</p>
        ) : (
          <>
            <div>
              <p className="mb-1.5 font-medium text-muted">How you describe yourself</p>
              {chips(profile.behaviorTypes.map((id) => optionTitle(TYPES, id)))}
            </div>
            <div>
              <p className="mb-1.5 font-medium text-muted">What affects you most</p>
              {chips(
                profile.frictionFactors.map((id) =>
                  id === "other" && profile.otherFactor ? `Other: ${profile.otherFactor}` : optionTitle(FACTORS, id),
                ),
              )}
            </div>
            <div>
              <p className="mb-1.5 font-medium text-muted">Your goals</p>
              {chips(profile.goals)}
            </div>
          </>
        )}
      </div>
      <Link href="/onboarding?edit=1" className="flex min-h-14 items-center gap-3 px-5 py-3 font-medium transition hover:bg-brand-50">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
          <Target className="h-4.5 w-4.5" aria-hidden />
        </span>
        <span className="flex-1">{profile ? "Update your answers" : "Answer the questions"}</span>
        <ChevronRight className="h-5 w-5 text-muted" aria-hidden />
      </Link>
    </Group>
  );
}

type Panel = null | "account" | "login" | "terms" | "privacy" | "delete";
type Notice = { tone: "ok" | "error"; text: string };

export default function SettingsPage() {
  const { data: me, error, reload } = useQuery("me");
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  /** Inline error for the open panel (kept apart from the page-level notice). */
  const [panelError, setPanelError] = useState("");

  if (error && !me) return <ErrorCard message={error.message} onRetry={reload} />;
  if (!me) return <Loading />;

  const togglePanel = (p: Exclude<Panel, null>) => {
    setPanel(panel === p ? null : p);
    setPanelError("");
  };

  /** Optimistic preference change: flips at once, rolls back (with a message) if the API refuses. */
  async function savePreference(patch: UserUpdate) {
    const before = me!;
    setQueryData("me", { ...before, ...patch });
    setNotice(null);
    try {
      mergeMe(await updateMe(patch));
    } catch (err) {
      setQueryData("me", before);
      setNotice({ tone: "error", text: err instanceof ApiError ? err.message : MSG.server });
    }
  }

  async function saveAccount(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const name = String(new FormData(e.currentTarget).get("name") ?? "").trim();
    if (!name) return setPanelError(MSG.required);
    if (name.length > 100) return setPanelError(MSG.nameTooLong);
    setBusy(true);
    setPanelError("");
    try {
      mergeMe(await updateMe({ fullName: name }));
      setNotice({ tone: "ok", text: "Account updated." });
      setPanel(null);
    } catch (err) {
      setPanelError(err instanceof ApiError ? err.message : MSG.server);
    } finally {
      setBusy(false);
    }
  }

  async function savePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const f = new FormData(form);
    const current = String(f.get("current") ?? "");
    const next = String(f.get("next") ?? "");
    const weak = validateNewPassword(next);
    if (!current) return setPanelError(MSG.required);
    if (weak) return setPanelError(weak);
    setBusy(true);
    setPanelError("");
    try {
      await changePassword(current, next);
      form.reset();
      setNotice({ tone: "ok", text: "Password updated." });
      setPanel(null);
    } catch (err) {
      setPanelError(toAuthError(err).message);
    } finally {
      setBusy(false);
    }
  }

  async function removeAccount(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    if (!password) return setPanelError(MSG.required);
    setBusy(true);
    setPanelError("");
    try {
      await deleteAccount(password);
      endSession();
      clearQueries();
      resetChatUi();
      router.push("/");
    } catch (err) {
      setPanelError(err instanceof ApiError ? err.message : toAuthError(err).message);
      setBusy(false);
    }
  }

  async function signOutNow() {
    await logOut(); // end the Firebase session too
    endSession();
    clearQueries();
    resetChatUi();
    router.push("/login");
  }

  const input = "mt-1 w-full rounded-lg border border-brand-200 bg-white px-3 py-2 text-navy-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100 disabled:bg-slate-50 disabled:text-muted";
  const saveBtn = "rounded-lg bg-navy-800 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-50";
  const chevron = <ChevronRight className="h-5 w-5 text-muted" aria-hidden />;
  const panelErr = panelError && (
    <p role="alert" className="text-sm text-red-600">
      {panelError}
    </p>
  );

  return (
    <div className="animate-fade-up mx-auto max-w-4xl">
      <PageTitle title="General Settings" />
      {notice && (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={`mb-4 rounded-xl px-4 py-2 text-center text-sm ${notice.tone === "ok" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}
        >
          {notice.text}
        </p>
      )}

      <div className="grid items-start gap-8 md:grid-cols-2">
        <Group title="Account">
          <Row icon={UserRound} onClick={() => togglePanel("account")}>
            <span className="font-medium">{me.fullName}&apos;s Account</span>
            {chevron}
          </Row>
          {panel === "account" && (
            <form onSubmit={saveAccount} className="space-y-3 bg-brand-50/40 px-5 py-4">
              <label className="block text-sm font-medium">
                Name <input name="name" defaultValue={me.fullName} maxLength={100} required className={input} />
              </label>
              <label className="block text-sm font-medium">
                Email <input value={me.email} disabled readOnly className={input} />
                <span className="mt-1 block text-xs font-normal text-muted">Your email is tied to your login and can&apos;t be changed here.</span>
              </label>
              {panelErr}
              <button disabled={busy} className={saveBtn}>
                {busy ? "Saving…" : "Save"}
              </button>
            </form>
          )}
          <Row icon={KeyRound} onClick={() => togglePanel("login")}>
            <span className="font-medium">Update Login Details</span>
            <PencilLine className="h-5 w-5 text-muted" aria-hidden />
          </Row>
          {panel === "login" && (
            <form onSubmit={savePassword} className="space-y-3 bg-brand-50/40 px-5 py-4">
              <label className="block text-sm font-medium">
                Current password <input name="current" type="password" autoComplete="current-password" required className={input} />
              </label>
              <label className="block text-sm font-medium">
                New password <input name="next" type="password" autoComplete="new-password" minLength={8} required className={input} />
                <span className="mt-1 block text-xs font-normal text-muted">At least 8 characters, with a letter and a number.</span>
              </label>
              {panelErr}
              <button disabled={busy} className={saveBtn}>
                {busy ? "Updating…" : "Update password"}
              </button>
            </form>
          )}
        </Group>

        <Group title="App Preferences">
          <Row icon={BellRing}>
            <span id="notif-label" className="font-medium">
              Nudges &amp; risk alerts
            </span>
            <Toggle checked={me.notificationsEnabled} onChange={(v) => savePreference({ notificationsEnabled: v })} labelledBy="notif-label" />
          </Row>
          <Row icon={HeartPulse}>
            <span id="consent-label" className="font-medium">
              Help improve predictions
              <span className="block text-xs font-normal text-muted">Allow anonymised check-ins to retrain the models</span>
            </span>
            <Toggle checked={me.retrainingConsent} onChange={(v) => savePreference({ retrainingConsent: v })} labelledBy="consent-label" />
          </Row>
          <Row icon={Languages}>
            <span id="lang-label" className="font-medium">
              System Language
            </span>
            {/* English is the only language the backend accepts for now. */}
            <Select value="English" options={["English"]} onChange={() => savePreference({ language: "en" })} labelledBy="lang-label" />
          </Row>
        </Group>
      </div>

      <div className="mx-auto mt-8 max-w-xl">
        <div className="mb-8">
          <ProfileSummary />
        </div>
        <Group title="About">
          <Row icon={Info}>
            <span className="font-medium">LifeFriction</span>
            <span className="text-sm text-muted">v0.1</span>
          </Row>
          <Row icon={FileText} onClick={() => togglePanel("terms")}>
            <span className="font-medium">Terms of Service</span>
            {chevron}
          </Row>
          {panel === "terms" && <p className="bg-brand-50/40 px-5 py-4 text-sm text-muted">Terms of Service will be added before launch.</p>}
          <Row icon={ShieldCheck} onClick={() => togglePanel("privacy")}>
            <span className="font-medium">Privacy Policy</span>
            {chevron}
          </Row>
          {panel === "privacy" && (
            <p className="bg-brand-50/40 px-5 py-4 text-sm text-muted">
              Your logs, predictions and chat history are private, encrypted and never shared. The AI Coach is not a replacement for professional
              therapy.
            </p>
          )}
        </Group>

        {panel === "delete" && (
          <form onSubmit={removeAccount} className="mt-6 space-y-3 rounded-2xl border border-red-200 bg-red-50/60 px-5 py-4">
            <p className="text-sm font-semibold text-red-800">Delete your account?</p>
            <p className="text-sm text-red-900/80">This permanently erases your check-ins, habits and chat history. It can&apos;t be undone. Enter your password to confirm.</p>
            <label className="block text-sm font-medium text-navy-900">
              Password <input name="password" type="password" autoComplete="current-password" required className={input} />
            </label>
            {panelErr}
            <div className="flex gap-2">
              <button disabled={busy} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">
                {busy ? "Deleting…" : "Delete my account"}
              </button>
              <button type="button" onClick={() => togglePanel("delete")} className="rounded-lg px-4 py-2 text-sm font-medium text-navy-800 hover:bg-white">
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            onClick={signOutNow}
            className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" aria-hidden /> Log out
          </button>
          <button
            onClick={() => togglePanel("delete")}
            className="inline-flex items-center gap-2 rounded-xl border border-brand-200 bg-white px-4 py-2.5 text-sm font-medium text-navy-700 hover:bg-brand-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden /> Delete account
          </button>
        </div>
      </div>
    </div>
  );
}
