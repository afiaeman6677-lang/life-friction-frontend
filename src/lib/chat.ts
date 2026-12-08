/**
 * Chat send-state for the AI Coach. It lives outside React so a message sent from the Forecast
 * widget keeps going (and its reply still lands) while the user is taken to /coach.
 * The conversation itself is the `coachHistory` query; this only tracks what's in flight.
 */
import { useSyncExternalStore } from "react";
import { ApiError, clearCoachHistory, sendCoachMessage } from "./api";
import { MSG } from "./messages";
import { invalidate, loadQuery, peekQuery, setQueryData } from "./query";
import type { ChatMessage, ChatMode } from "@/types";

export interface ChatUi {
  /** The user's message while the reply is still on its way. */
  pending: ChatMessage | null;
  typing: boolean;
  error: string | null;
  /** The text of a message that failed to send, so it can be retried. */
  failedText: string | null;
  /** Set when the backend flags a crisis message: shows the helpline. */
  crisis: { helpline: string | null; disclaimer: string } | null;
}

const EMPTY: ChatUi = { pending: null, typing: false, error: null, failedText: null, crisis: null };
let ui: ChatUi = EMPTY;
const listeners = new Set<() => void>();

const set = (patch: Partial<ChatUi>) => {
  ui = { ...ui, ...patch };
  listeners.forEach((l) => l());
};

export const useChatUi = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => ui,
    () => EMPTY,
  );

export async function sendChat(text: string, mode: ChatMode = "vent") {
  if (ui.typing) return;
  set({
    pending: { id: "pending", sender: "user", mode, text, sentAt: new Date().toISOString() },
    typing: true,
    error: null,
    failedText: null,
  });
  try {
    const r = await sendCoachMessage(text, mode);
    if (peekQuery("coachHistory") !== undefined) {
      setQueryData("coachHistory", (prev) => [...(prev ?? []), r.userMessage, r.reply]);
    } else {
      // History hasn't loaded yet: appending would hide the earlier messages, so fetch it instead.
      invalidate("coachHistory");
      loadQuery("coachHistory");
    }
    set({ pending: null, typing: false, crisis: r.crisis ? { helpline: r.helpline, disclaimer: r.disclaimer } : null });
  } catch (err) {
    set({
      pending: null,
      typing: false,
      error: err instanceof ApiError ? err.message : MSG.server,
      failedText: text,
    });
  }
}

export async function clearChat() {
  await clearCoachHistory();
  setQueryData("coachHistory", []);
  set({ ...EMPTY });
}

export function resetChatUi() {
  set({ ...EMPTY });
}
