import { Zap } from "lucide-react";
import type { Friction } from "@/types";

/** One color per friction type (class names written out in full so Tailwind generates them). */
const FRICTION_STYLE: Record<Friction, string> = {
  Fatigue: "bg-amber-50 text-amber-700 border-amber-200",
  Distraction: "bg-pink-50 text-pink-700 border-pink-200",
  "Low Motivation": "bg-violet-50 text-violet-700 border-violet-200",
  "Cognitive Overload": "bg-red-50 text-red-700 border-red-200",
};

export function FrictionBadge({ friction, className = "" }: { friction: Friction; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold ${FRICTION_STYLE[friction]} ${className}`}>
      <Zap className="h-4 w-4" aria-hidden />
      {friction}
    </span>
  );
}
