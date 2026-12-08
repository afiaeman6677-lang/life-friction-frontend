import Link from "next/link";
import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { Logo } from "./Logo";
import { Decor } from "./Decor";

export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-10">
      <Decor />
      <div className="animate-fade-up w-full max-w-md rounded-3xl border border-brand-100 bg-white/95 p-8 shadow-xl shadow-brand-900/5">
        <div className="mb-6 flex justify-center">
          <Logo stacked />
        </div>
        <h1 className="text-center text-2xl font-bold text-navy-900">{title}</h1>
        <p className="mt-1 text-center text-sm text-muted">{subtitle}</p>
        <div className="mt-6">{children}</div>
        <p className="mt-6 text-center text-sm text-muted">{footer}</p>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Your data is private and secure.
        </p>
      </div>
    </div>
  );
}

export function AuthLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-semibold text-brand-600 hover:underline">
      {children}
    </Link>
  );
}
