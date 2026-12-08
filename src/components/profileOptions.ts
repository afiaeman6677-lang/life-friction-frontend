/**
 * Onboarding answers (PUT /api/profile): the option ids are what the API stores, so they must not change.
 * Shared by the onboarding flow and the profile summary in Settings.
 */
import {
  BatteryLow,
  Brain,
  CalendarCheck,
  Clock,
  Crosshair,
  Frown,
  Globe,
  Moon,
  MoreHorizontal,
  Smartphone,
  SmartphoneNfc,
  TrendingUp,
  Zap,
  type LucideIcon,
} from "lucide-react";

/** BR-07: at most two behavior types. */
export const MAX_TYPES = 2;

/** The API accepts 1-5 goals of at most 200 characters each. */
export const MAX_GOALS = 5;
export const MAX_GOAL_LENGTH = 200;

export type Option = { id: string; title: string; text: string; icon: LucideIcon; tone?: string };

export const TYPES: Option[] = [
  { id: "distracted", title: "Easily distracted", text: "I get distracted often and find it hard to focus.", icon: SmartphoneNfc },
  { id: "overthinker", title: "Overthinker", text: "My mind is always busy with too many thoughts.", icon: Brain },
  { id: "low-motivation", title: "Low motivation", text: "I struggle to find motivation to start things.", icon: Frown },
  { id: "tired", title: "Consistent but tired", text: "I try to stay consistent but always feel exhausted.", icon: BatteryLow },
  { id: "last-minute", title: "Last-minute worker", text: "I work best under pressure and at the last moment.", icon: Clock },
];

export const FACTORS: Option[] = [
  { id: "tired", title: "Tired", text: "I feel physically or mentally exhausted often.", icon: Moon, tone: "amber" },
  { id: "distracted", title: "Distracted", text: "I get distracted easily, especially by my phone.", icon: Smartphone, tone: "pink" },
  { id: "confused", title: "Confused", text: "I get stuck or unclear about what to do.", icon: Zap, tone: "violet" },
  { id: "no-motivation", title: "No motivation", text: "I struggle to find the will to start anything.", icon: Frown, tone: "amber" },
  { id: "environment", title: "Environment", text: "My surroundings or situation affect my productivity.", icon: Globe, tone: "teal" },
  { id: "other", title: "Other", text: "Something else affects my productivity.", icon: MoreHorizontal, tone: "slate" },
];

export const GOALS: Option[] = [
  { id: "Improve focus", title: "Improve focus", text: "Stay focused and get more done.", icon: Crosshair },
  { id: "Study consistently", title: "Study consistently", text: "Build a consistent study routine.", icon: CalendarCheck },
  { id: "Reduce procrastination", title: "Reduce procrastination", text: "Stop delaying and take action on time.", icon: Clock },
  { id: "Improve productivity", title: "Improve productivity", text: "Make the most of your time every day.", icon: TrendingUp },
];

/** Readable title for a stored option id (custom goals and unknown ids are shown as typed). */
export const optionTitle = (options: Option[], id: string) => options.find((o) => o.id === id)?.title ?? id;
