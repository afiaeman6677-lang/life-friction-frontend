"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { HeartHandshake, RotateCcw, SendHorizontal } from "lucide-react";
import { sendChat, useChatUi } from "@/lib/chat";
import { useQuery } from "@/lib/query";

/** The API rejects longer messages (MSG_TOO_LONG). */
const MAX_MESSAGE = 1000;

/**
 * Full chat (AI Coach page), or `compact` entry box (Forecast widget): the compact box sends the
 * message and takes the user to /coach, where the conversation and reply are shown.
 */
export function ChatPanel({ compact = false, vent = false }: { compact?: boolean; vent?: boolean }) {
  const { data: me } = useQuery("me");
  const { data: history, error: historyError, reload } = useQuery("coachHistory");
  const ui = useChatUi();
  const router = useRouter();
  const [text, setText] = useState("");
  const inputId = useId(); // unique: the Forecast page renders two compact panels (desktop card + mobile popup)
  const endRef = useRef<HTMLDivElement>(null);
  const count = (history?.length ?? 0) + (ui.pending ? 1 : 0);

  useEffect(() => {
    if (!compact) endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [count, ui.typing, compact]);

  const first = me?.fullName.split(" ")[0] ?? "You";
  const opener = vent
    ? `Hi ${first}, this is a safe space. How are you really feeling today?`
    : `Hi ${first}, how may I help you? Ask me about your focus, sleep, scores or motivation.`;
  const mode = vent ? "vent" : "coach";

  function send(e: FormEvent) {
    e.preventDefault();
    const msg = text.trim();
    if (!msg || ui.typing) return;
    setText("");
    void sendChat(msg, mode);
    if (compact) router.push("/coach");
  }

  const form = (
    <form onSubmit={send} className={`flex items-center gap-2 rounded-2xl bg-brand-100/80 ${compact ? "p-1.5" : "mt-4 p-2"}`}>
      <label htmlFor={inputId} className="sr-only">
        Message
      </label>
      <input
        id={inputId}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={MAX_MESSAGE}
        placeholder={compact ? "Ask your AI Coach..." : "Type your message..."}
        className={`min-w-0 flex-1 bg-transparent px-3 outline-none placeholder:text-slate-500 ${compact ? "py-1.5 text-sm" : "py-2.5"}`}
      />
      <button type="submit" disabled={!text.trim() || ui.typing} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-800 text-white disabled:opacity-40" aria-label="Send">
        <SendHorizontal className="h-5 w-5" aria-hidden />
      </button>
      {!compact && text.length > MAX_MESSAGE - 100 && (
        <span className="shrink-0 text-xs text-muted" aria-live="polite">
          {text.length}/{MAX_MESSAGE}
        </span>
      )}
    </form>
  );

  if (compact)
    return (
      <div>
        {form}
        <p className="mt-2 text-center text-xs text-muted">Your message opens in the AI Coach.</p>
      </div>
    );

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-[40vh] flex-1 space-y-4 overflow-y-auto" aria-live="polite">
        {history === undefined && !historyError && <p className="py-6 text-center text-sm text-muted">Loading your conversation…</p>}
        {historyError && history === undefined && (
          <p className="py-6 text-center text-sm text-muted">
            {historyError.message}{" "}
            <button type="button" onClick={reload} className="font-semibold text-brand-600 underline">
              Retry
            </button>
          </p>
        )}
        {history?.length === 0 && !ui.pending && <Bubble role="coach" text={opener} name={first} />}
        {history?.map((m) => <Bubble key={m.id} role={m.sender} text={m.text} name={first} />)}
        {ui.pending && <Bubble role="user" text={ui.pending.text} name={first} />}
        {ui.typing && (
          <div className="flex gap-1 px-2 py-1" aria-label="AI Coach is typing">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-brand-400" style={{ animationDelay: `${i * 0.15}s` }} />
            ))}
          </div>
        )}
        {ui.error && (
          <p role="alert" className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {ui.error}
            {ui.failedText && (
              <button type="button" onClick={() => void sendChat(ui.failedText!, mode)} className="inline-flex items-center gap-1 font-semibold underline">
                <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Resend
              </button>
            )}
          </p>
        )}
        {ui.crisis && (
          <div role="alert" className="flex gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            <HeartHandshake className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden />
            <div>
              <p className="font-semibold">You don&apos;t have to go through this alone.</p>
              {ui.crisis.helpline && <p className="mt-1">{ui.crisis.helpline}</p>}
              {ui.crisis.disclaimer && <p className="mt-1 text-red-800/80">{ui.crisis.disclaimer}</p>}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>
      {form}
    </div>
  );
}

function Bubble({ role, text, name }: { role: "user" | "coach"; text: string; name: string }) {
  const me = role === "user";
  return (
    <div className={`flex ${me ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${me ? "rounded-br-sm bg-navy-800 text-white" : "rounded-bl-sm border border-brand-100 bg-white text-navy-900"}`}>
        <p className={`mb-0.5 text-xs font-semibold ${me ? "text-brand-200" : "text-brand-700"}`}>{me ? `You (${name})` : "AI Coach"}</p>
        <p className="whitespace-pre-wrap leading-relaxed">{text}</p>
      </div>
    </div>
  );
}
