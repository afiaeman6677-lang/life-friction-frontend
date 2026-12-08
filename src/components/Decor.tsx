/** Soft background blobs, dots and leaves used across the prototypes. Purely decorative. */
function Leaf({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 80 160" className={className} aria-hidden>
      <path d="M40 158C40 110 42 60 40 4" stroke="currentColor" strokeWidth="2" fill="none" />
      {[20, 45, 70, 95, 120].map((y, i) => (
        <g key={y}>
          <ellipse cx="24" cy={y + 8} rx="15" ry="7" transform={`rotate(-35 24 ${y + 8})`} fill="currentColor" opacity={0.8 - i * 0.08} />
          <ellipse cx="56" cy={y} rx="15" ry="7" transform={`rotate(35 56 ${y})`} fill="currentColor" opacity={0.8 - i * 0.08} />
        </g>
      ))}
    </svg>
  );
}

function Dots({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 60 60" className={className} aria-hidden>
      {Array.from({ length: 16 }, (_, i) => (
        <circle key={i} cx={8 + (i % 4) * 15} cy={8 + Math.floor(i / 4) * 15} r="2.5" fill="currentColor" />
      ))}
    </svg>
  );
}

export function Decor() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      {/* Soft drifting colour behind the page: it's what the frosted-glass cards blur. */}
      <div className="animate-drift absolute -left-24 top-20 h-96 w-96 rounded-full bg-brand-300/35 blur-3xl" />
      <div className="animate-drift absolute -right-24 top-1/3 h-104 w-104 rounded-full bg-medium/50 blur-3xl [animation-delay:-6s]" />
      <div className="animate-drift absolute -bottom-24 left-1/3 h-96 w-96 rounded-full bg-brand-200/45 blur-3xl [animation-delay:-11s]" />
      <div className="absolute -bottom-24 -left-24 h-80 w-80 rounded-[45%] bg-brand-100/70" />
      <div className="absolute -right-28 -top-28 h-80 w-80 rounded-[45%] bg-brand-100/60" />
      <Leaf className="animate-sway absolute left-2 top-1/4 hidden h-48 -rotate-12 text-brand-200/70 md:block" />
      <Leaf className="animate-sway absolute bottom-10 right-4 hidden h-48 rotate-12 text-brand-200/70 md:block" />
      <Dots className="absolute right-10 top-24 hidden h-16 text-brand-200 md:block" />
      <Dots className="absolute bottom-24 left-16 hidden h-16 text-brand-200 md:block" />
    </div>
  );
}
