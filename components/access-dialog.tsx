"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { CalendarDays, Crown, ArrowRight, X } from "lucide-react";
import { PRICING } from "@/lib/pricing";

type Props = {
  kind: "coming" | "notes" | "test" | "result";
  chapter?: string;
  onClose: () => void;
};

export function AccessDialog({ kind, chapter, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    const root = document.documentElement;
    const oldOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    el.showModal();
    return () => {
      root.style.overflow = oldOverflow;
      el.close();
    };
  }, []);
  const coming = kind === "coming";
  const Icon = coming ? CalendarDays : Crown;
  const title = {
    coming: "Coming this Thursday",
    notes: "Unlock every chapter",
    test: "Ready for another test?",
    result: "Your results are ready",
  }[kind];
  return (
    <dialog style={{ top: "var(--safe-top)", bottom: "var(--safe-bottom)" }} ref={dialog} aria-labelledby="access-title" onCancel={onClose}
      onClick={e => { if (e.target === dialog.current) onClose(); }}
      className="m-auto max-h-[calc(100dvh-var(--safe-top)-var(--safe-bottom)-24px)] overflow-y-auto overscroll-contain w-[calc(100%-2rem)] max-w-[410px] rounded-[28px] bg-white p-0 text-left shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm">
      <div className="relative bg-gradient-to-b from-indigo-50 via-white to-white p-7 text-slate-900">
        <button aria-label="Close" onClick={onClose} className="absolute right-4 top-4 rounded-full p-2 text-slate-500 hover:bg-white"><X size={20} /></button>
        <div className="mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-indigo-700">
          <span className="rounded-2xl bg-indigo-600 p-3 text-white shadow-lg shadow-indigo-200"><Icon size={22} /></span>
          {coming ? "Chapter notes" : "AbhyasCore Pro"}
        </div>
        <h2 id="access-title" className="text-2xl font-bold tracking-tight">{title}</h2>
        {coming ? (
          <>
            <p className="mt-3 text-sm leading-6 text-slate-600">We’re putting the finishing touches on <strong>{chapter}</strong>. The remaining chapter notes are scheduled for Thursday.</p>
            <button onClick={onClose} className="mt-6 w-full rounded-xl bg-indigo-600 py-3 font-bold text-white hover:bg-indigo-700">Browse available notes</button>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {kind === "notes" ? "Your free chapter stays unlocked. Get all published notes, formula sheets and flashcards with Pro." :
                "You’ve used your free test. Keep practising with Pro and get access to all published chapter notes."}
            </p>
            <div className="my-5 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
              <strong className="text-xl text-indigo-950">₹{PRICING.TRIAL_UPFRONT} for {PRICING.TRIAL_DAYS} days</strong>
              <p className="mt-1 text-[13px] leading-5 text-slate-700">Then ₹{PRICING.MONTHLY}/month via AutoPay until cancelled. Cancel before renewal to avoid the next charge.</p>
            </div>
            <Link href="/dashboard?checkout=Pro%20Monthly&offer=trial" className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 font-bold text-white hover:bg-indigo-700">
              Join Pro for ₹{PRICING.TRIAL_UPFRONT} <ArrowRight size={18} />
            </Link>
            <button onClick={onClose} className="mt-2 w-full pt-3 text-sm font-semibold text-slate-600">{kind === "result" ? "See my results" : "Maybe later"}</button>
          </>
        )}
      </div>
    </dialog>
  );
}
