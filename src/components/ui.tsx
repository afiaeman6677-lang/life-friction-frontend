"use client";

import Link from "next/link";
import { AlertTriangle, Eye, EyeOff, Loader2, RefreshCw } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";

const base =
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50";

const variants = {
  primary: "bg-brand-600 text-white shadow-sm shadow-brand-600/25 hover:bg-brand-700",
  secondary: "border border-brand-200 bg-white text-navy-800 hover:bg-brand-50",
  ghost: "text-navy-700 hover:bg-brand-50",
  danger: "border border-red-200 bg-white text-red-600 hover:bg-red-50",
};

const sizes = { md: "px-5 py-2.5 text-sm", lg: "px-8 py-3.5 text-base" };

type Variant = keyof typeof variants;
type Size = keyof typeof sizes;

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...props} />;
}

/**
 * `glass` gives the frosted look used on the dashboard (needs the soft orbs from <Decor /> behind it).
 * `delay` (ms) staggers a fade-up entrance; leave it out for no entrance animation.
 */
export function Card({
  className = "",
  children,
  glass = false,
  delay,
}: {
  className?: string;
  children: ReactNode;
  glass?: boolean;
  delay?: number;
}) {
  const look = glass
    ? "glass glass-hover rounded-2xl p-5"
    : "rounded-2xl border border-brand-100 bg-white/90 p-5 shadow-sm shadow-brand-900/5 backdrop-blur";
  return (
    <div
      className={`${look} ${delay !== undefined ? "animate-fade-up" : ""} ${className}`}
      style={delay !== undefined ? { animationDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}

/** Shown while a page's first request is in flight (the hosted API can take a few seconds to wake up). */
export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-muted">
      <Loader2 className="h-8 w-8 animate-spin text-brand-600" aria-hidden />
      <p className="text-sm">{label}</p>
    </div>
  );
}

/** A failed request: the backend's message (already user-friendly) plus a retry button. */
export function ErrorCard({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card className="mx-auto max-w-md text-center">
      <AlertTriangle className="mx-auto h-8 w-8 text-amber-500" aria-hidden />
      <p role="alert" className="mt-3 text-navy-900">
        {message}
      </p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" aria-hidden /> Try again
        </Button>
      )}
    </Card>
  );
}

export function PageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-6 text-center">
      <h1 className="text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">{title}</h1>
      {subtitle && <p className="mt-2 text-muted">{subtitle}</p>}
    </div>
  );
}

const inputBase =
  "w-full rounded-xl border bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:ring-4";
const inputOk = "border-brand-200 focus:border-brand-500 focus:ring-brand-100";
const inputError = "border-red-500 focus:border-red-500 focus:ring-red-100";

/** Text input with label. `error` outlines it in red and shows the message under it (UI-5). */
export function Field({
  label,
  error,
  id,
  ...props
}: ComponentProps<"input"> & { label: string; error?: string }) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const isPassword = props.type === "password";
  const [shown, setShown] = useState(false);
  return (
    <div>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-navy-800">
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`${inputBase} ${error ? inputError : inputOk} ${isPassword ? "pr-12" : ""}`}
          {...props}
          type={isPassword && shown ? "text" : props.type}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-label={`${shown ? "Hide" : "Show"} ${label.toLowerCase()}`}
            aria-pressed={shown}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-muted transition hover:text-navy-800 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-500"
          >
            {shown ? <EyeOff className="h-5 w-5" aria-hidden /> : <Eye className="h-5 w-5" aria-hidden />}
          </button>
        )}
      </div>
      {error && (
        <p id={errorId} className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

/** Form-level message (e.g. "Incorrect email or password"). Announced to screen readers. */
export function FormAlert({ tone = "error", children }: { tone?: "error" | "success" | "info"; children: ReactNode }) {
  const styles = {
    error: "border-red-200 bg-red-50 text-red-700",
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    info: "border-brand-200 bg-brand-50 text-navy-800",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm ${styles}`}>
      {children}
    </div>
  );
}
