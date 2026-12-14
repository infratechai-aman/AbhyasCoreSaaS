"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { NotebookPen, ArrowRight, Search, Clock } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useAuth } from "@/lib/auth-context";
import { PYQ_CHAPTER_CATALOG } from "@/lib/pyq-chapter-catalog";
import { NOTES_REGISTRY } from "@/lib/notes/registry";

type Subject = "Physics" | "Chemistry" | "Mathematics" | "Biology";

export default function NotesIndexPage() {
  const { userData } = useAuth();
  const exam: "JEE" | "NEET" = userData?.targetExam === "NEET" ? "NEET" : "JEE";
  const subjects: Subject[] = exam === "NEET" ? ["Physics", "Chemistry", "Biology"] : ["Physics", "Chemistry", "Mathematics"];
  const [subject, setSubject] = useState<Subject>("Physics");
  const [q, setQ] = useState("");

  const chapters = useMemo(
    () =>
      PYQ_CHAPTER_CATALOG.filter((c) => c.subject === subject && (exam === "NEET" ? c.neet > 0 : c.jee > 0))
        .filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => Number(Boolean(NOTES_REGISTRY[b.fileId])) - Number(Boolean(NOTES_REGISTRY[a.fileId])) || a.cls.localeCompare(b.cls)),
    [subject, exam, q]
  );

  return (
    <DashboardShell>
      <div className="p-4 md:p-8 space-y-6 max-w-6xl mx-auto pb-28 md:pb-10">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-100 flex items-center justify-center shrink-0">
            <NotebookPen className="w-6 h-6 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-[28px] font-display font-bold text-slate-900">Chapter Notes</h1>
            <p className="text-slate-500 text-[14px]">
              Clean, exam-focused notes with formula sheets, flashcards and real PYQ trends for every chapter.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200 self-start">
            {subjects.map((s) => (
              <button
                key={s}
                onClick={() => setSubject(s)}
                className={`min-h-[44px] px-4 rounded-lg text-[13px] font-bold transition-all ${subject === s ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              >
                {s}
              </button>
            ))}
          </div>
          <label className="flex-1 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 min-h-[48px]">
            <Search className="h-4 w-4 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chapters" className="flex-1 bg-transparent outline-none text-[14px]" />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {chapters.map((c) => {
            const entry = NOTES_REGISTRY[c.fileId];
            const count = exam === "NEET" ? c.neet : c.jee;
            const body = (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/60 uppercase tracking-wider">
                    {c.cls === "Class11" ? "Class 11" : "Class 12"}
                  </span>
                  {entry ? (
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider">Ready</span>
                  ) : (
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 uppercase tracking-wider">Coming soon</span>
                  )}
                </div>
                <h2 className={`mt-4 font-accent italic text-[30px] leading-[1.05] ${entry ? "text-slate-900" : "text-slate-400"}`}>{c.name}</h2>
                <div className="mt-4 flex items-center justify-between text-[12.5px] text-slate-500">
                  <span>{count} {exam} PYQs in bank</span>
                  {entry ? (
                    <span className="inline-flex items-center gap-1 font-bold text-indigo-600">
                      <Clock className="h-3.5 w-3.5" /> {entry.notes.readMinutes} min <ArrowRight className="h-4 w-4" />
                    </span>
                  ) : null}
                </div>
              </>
            );
            return entry ? (
              <Link key={c.fileId} href={`/dashboard/notes/${c.fileId}`} className="tap rounded-[24px] border border-slate-200 bg-white p-5 hover:border-indigo-300 hover:shadow-xl hover:shadow-indigo-500/5 transition-all">
                {body}
              </Link>
            ) : (
              <div key={c.fileId} className="rounded-[24px] border border-dashed border-slate-200 bg-white/60 p-5" aria-disabled>
                {body}
              </div>
            );
          })}
        </div>
      </div>
    </DashboardShell>
  );
}
