import Link from "next/link";

export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
      <path
        d="M14 36c-5 0-9-3.8-9-8.6 0-4 2.8-7.4 6.6-8.3C12.4 13.4 17 9 22.6 9c4.4 0 8.2 2.7 9.8 6.6.7-.2 1.5-.3 2.3-.3 4.9 0 8.8 3.9 8.8 8.7 0 .4 0 .8-.1 1.2 1.6 1.4 2.6 3.3 2.6 5.5 0 4.3-3.6 5.3-8 5.3H14Z"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M24 30.5s-6-3.6-6-7.6a3.3 3.3 0 0 1 6-1.9 3.3 3.3 0 0 1 6 1.9c0 4-6 7.6-6 7.6Z"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ stacked = false, href = "/" }: { stacked?: boolean; href?: string }) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center text-brand-600 ${stacked ? "flex-col gap-0.5" : "gap-2"}`}
    >
      <LogoMark className={stacked ? "h-10 w-10" : "h-8 w-8"} />
      <span className="text-lg tracking-tight text-navy-800">
        <span className="font-bold text-brand-600">Life</span>Friction
      </span>
    </Link>
  );
}
