"use client";

import { Suspense, useState } from "react";
// import { useSearchParams } from "next/navigation"; // needed again if the Coach tab is restored
import { Info, RotateCcw, Wind } from "lucide-react"; // add MessageCircle back with the Coach tab
import { Card, PageTitle } from "@/components/ui";
import { ChatPanel } from "@/components/ChatPanel";
import { clearChat } from "@/lib/chat";
import { useQuery } from "@/lib/query";

const PROMPTS = ["I wanted to check my recent focus trends.", "I feel overwhelmed.", "I'm so tired today.", "How is my consistency?"];

function Coach() {
  // Client request: show only Vent Mode for now. To bring the Coach tab back, restore these two lines
  // and uncomment the "Coach" tab entry below.
  // const params = useSearchParams();
  // const [vent, setVent] = useState(params.get("mode") === "vent");
  const [vent, setVent] = useState(true);
  const [clearError, setClearError] = useState("");
  const { data: history } = useQuery("coachHistory");
  const { data: dash } = useQuery("dashboard");
  const { data: disclaimer } = useQuery("coachDisclaimer");

  async function onClear() {
    setClearError("");
    try {
      await clearChat();
    } catch (err) {
      setClearError(err instanceof Error ? err.message : "Couldn't clear the chat. Please try again.");
    }
  }

  return (
    <div className="animate-fade-up mx-auto max-w-4xl">
      <PageTitle title="AI Coach" subtitle={vent ? "Vent Mode — a calm space to talk things through" : "Ask about your data and get specific, personalised advice"} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full bg-white p-1 shadow-sm ring-1 ring-brand-100" role="tablist">
          {[
            // { v: false, label: "Coach", icon: MessageCircle },
            { v: true, label: "Vent Mode", icon: Wind },
          ].map(({ v, label, icon: Icon }) => (
            <button
              key={label}
              role="tab"
              aria-selected={vent === v}
              onClick={() => setVent(v)}
              className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition ${vent === v ? "bg-navy-800 text-white" : "text-navy-700 hover:bg-brand-50"}`}
            >
              <Icon className="h-4 w-4" aria-hidden /> {label}
            </button>
          ))}
        </div>
        {dash?.friction && dash.productivity && (
          <p className="text-xs text-muted">
            Context loaded: friction <span className="font-semibold text-navy-800">{dash.friction.label}</span> · productivity{" "}
            <span className="font-semibold text-navy-800">{dash.productivity.level}</span> · consistency{" "}
            <span className="font-semibold text-navy-800">{dash.consistency}</span>
          </p>
        )}
      </div>

      <Card className={vent ? "border-violet-200 bg-violet-50/60" : ""}>
        <ChatPanel vent={vent} />
      </Card>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {PROMPTS.map((p) => (
          <span key={p} className="rounded-full border border-brand-200 bg-white px-3 py-1.5 text-xs text-navy-700">
            Try: &ldquo;{p}&rdquo;
          </span>
        ))}
        {history && history.length > 0 && (
          <button onClick={onClear} className="ml-auto inline-flex items-center gap-1 text-xs text-muted hover:text-navy-800">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Clear chat
          </button>
        )}
      </div>
      {clearError && (
        <p role="alert" className="mt-2 text-right text-xs text-red-600">
          {clearError}
        </p>
      )}

      <p className="mt-6 flex items-start gap-2 rounded-xl bg-white/80 p-3 text-xs text-muted">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        {/* Server text (GET /api/coach/disclaimer); the built-in copy shows while it loads or if it fails, so it is never missing. */}
        <span>
          {disclaimer?.disclaimer || "The AI Coach is a behavioral coach, not a replacement for a certified clinical psychologist or professional therapy."} If you
          are in crisis, please contact a professional or your university counselling service.
        </span>
      </p>
    </div>
  );
}

export default function CoachPage() {
  return (
    <Suspense>
      <Coach />
    </Suspense>
  );
}
