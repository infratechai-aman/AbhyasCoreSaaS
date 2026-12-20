"use client";

import { useEffect } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";

type Props = {
  open: boolean;
  submitting?: boolean;
  statuses: Record<string, string>;
  answers: Record<string, string>;
  total: number;
  attemptLimit?: number;
  timeLeft: number;
  onCancel: () => void;
  onConfirm: () => void;
};

const fmt = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m ${sec.toString().padStart(2, "0")}s`;
};

/**
 * Confirmation step before an exam is submitted. A single accidental tap on
 * "Submit" used to end the whole attempt; this mirrors the NTA summary screen.
 */
export function SubmitConfirm({ open, submitting, statuses, answers, total, attemptLimit = total, timeLeft, onCancel, onConfirm }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !submitting && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, submitting, onCancel]);

  if (!open) return null;

  const answered = Object.values(answers).filter(Boolean).length;
  const marked = Object.values(statuses).filter((s) => s === "marked").length;
  const visited = Object.values(statuses).filter((s) => s !== "not_visited").length;
  const unanswered = Math.max(0, attemptLimit - answered);
  const notVisited = Math.min(unanswered, Math.max(0, total - Math.max(visited, answered)));

  const rows = [
    { label: "Answered", value: answered, dot: "bg-emerald-500" },
    { label: "Not answered", value: unanswered - notVisited, dot: "bg-rose-500" },
    { label: "Marked for review", value: marked, dot: "bg-violet-600" },
    { label: "Not visited", value: notVisited, dot: "bg-slate-300" },
  ];

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-labelledby="submit-confirm-title">
      <div className="absolute inset-0 bg-slate-950/50 animate-fade-in" onClick={() => !submitting && onCancel()} />
      <div className="relative max-h-[calc(100dvh-var(--safe-top)-12px)] overflow-y-auto overscroll-contain w-full max-w-md rounded-t-[28px] bg-white p-6 pb-[calc(env(safe-area-inset-bottom,0px)+24px)] shadow-2xl md:rounded-[24px] md:pb-6">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-200 md:hidden" />
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2 id="submit-confirm-title" className="text-[18px] font-semibold text-slate-900">Submit your test?</h2>
            <p className="mt-0.5 text-[14px] text-slate-500">
              {fmt(timeLeft)} left. You can&apos;t change answers after submitting.
            </p>
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-2">
          {rows.map((r) => (
            <div key={r.label} className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5">
              <dt className="flex items-center gap-1.5 text-[12px] text-slate-500">
                <span className={`h-2 w-2 rounded-full ${r.dot}`} /> {r.label}
              </dt>
              <dd className="mt-0.5 text-[20px] font-semibold tabular-nums text-slate-900">{r.value}</dd>
            </div>
          ))}
        </dl>

        {attemptLimit < total && (
          <p className="mt-3 text-sm text-indigo-800">{answered} of {attemptLimit} attempted. The {total - attemptLimit} optional questions do not affect your score.</p>
        )}
        {unanswered > 0 && (
          <p className="mt-4 rounded-xl bg-rose-50 px-3 py-2.5 text-[13px] text-rose-700">
            {unanswered} of {attemptLimit} questions are still unanswered.
          </p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            autoFocus
            className="h-12 rounded-xl border border-slate-200 text-[15px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Keep going
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-rose-600 text-[15px] font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? "Submitting" : "Submit test"}
          </button>
        </div>
      </div>
    </div>
  );
}
