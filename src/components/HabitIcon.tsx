import {
  AlertTriangle,
  BookOpen,
  Brain,
  Calendar,
  ClipboardCheck,
  Coffee,
  Dumbbell,
  Gamepad2,
  MicOff,
  Moon,
  Shuffle,
  Smartphone,
  Sparkles,
  Sun,
  Users,
  Utensils,
  type LucideIcon,
} from "lucide-react";

// The backend sends an icon name per habit; unknown names fall back to a generic icon.
const ICONS: Record<string, LucideIcon> = {
  sun: Sun,
  clipboard: ClipboardCheck,
  calendar: Calendar,
  "mic-off": MicOff,
  phone: Smartphone,
  smartphone: Smartphone,
  moon: Moon,
  shuffle: Shuffle,
  brain: Brain,
  sparkles: Sparkles,
  alert: AlertTriangle,
  book: BookOpen,
  "book-open": BookOpen,
  coffee: Coffee,
  dumbbell: Dumbbell,
  exercise: Dumbbell,
  gamepad: Gamepad2,
  "gamepad-2": Gamepad2,
  users: Users,
  utensils: Utensils,
};

export function HabitIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name.toLowerCase()] ?? Sparkles;
  return <Icon className={className} aria-hidden />;
}
