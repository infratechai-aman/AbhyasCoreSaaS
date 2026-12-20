"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft, BookOpenText, Sigma, Layers, BarChart3, Clock, Check, ChevronLeft, ChevronRight,
  RotateCcw, ShieldCheck, Play, Search, Zap, Lightbulb,
} from "lucide-react";
import type { ChapterNotes, ChapterPyqStats, MarkerColor, NoteSection } from "@/lib/notes/types";

const colorOf = (s: NoteSection, i: number): MarkerColor => s.color ?? MARKERS[i % MARKERS.length];
import { NoteBlockView, MARKERS, INK } from "./note-blocks";
import { RichText, MathBlock, stripMarkup } from "./rich-text";

type Tab = "notes" | "formulas" | "cards" | "pyq";

const TABS: { id: Tab; label: string; compact: string; icon: React.ElementType }[] = [
  { id: "notes", label: "Notes", compact: "Notes", icon: BookOpenText },
  { id: "formulas", label: "Formula sheet", compact: "Formulas", icon: Sigma },
  { id: "cards", label: "Flashcards", compact: "Flashcards", icon: Layers },
  { id: "pyq", label: "PYQ insights", compact: "PYQs", icon: BarChart3 },
];

function useDoneSections(chapterId: string) {
  const key = `notes_done_${chapterId}`;
  const [done, setDone] = useState<Set<string>>(new Set());
  useEffect(() => {
    try {
      setDone(new Set(JSON.parse(localStorage.getItem(key) || "[]")));
    } catch {
      /* ignore */
    }
  }, [key]);
  const toggle = (id: string) =>
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(key, JSON.stringify(Array.from(next)));
      } catch {
        /* ignore */
      }
      return next;
    });
  return { done, toggle };
}

// KaTeX-heavy chapters can create thousands of nodes in one commit. Mount one
// section at a time, keeping navigation and the first section interactive.
const ChapterBlock = React.memo(NoteBlockView);

export function ChapterNotesView({
  notes,
  pyq,
  exam,
}: {
  notes: ChapterNotes;
  pyq: ChapterPyqStats | null;
  exam: "JEE" | "NEET";
}) {
  const [tab, setTab] = useState<Tab>("notes");
  const [sectionCount, setSectionCount] = useState(1);
  const toolbar = React.useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (tab !== "notes" || sectionCount >= notes.sections.length) return;
    const timer = window.setTimeout(() => setSectionCount(n => n + 1), 60);
    return () => window.clearTimeout(timer);
  }, [tab, sectionCount, notes.sections.length]);

  const selectTab = (next: Tab) => {
    if (next === tab) return;
    // A sticky tab can be tapped halfway down a long chapter. Start the
    // new tool at its first item instead of leaving the student at its end.
    const bar = toolbar.current;
    if (bar && bar.getBoundingClientRect().top <= parseFloat(getComputedStyle(bar).top) + 1) {
      bar.previousElementSibling?.scrollIntoView({ block: "start", behavior: "instant" });
    }
    setSectionCount(1);
    setTab(next);
  };

  const { done, toggle } = useDoneSections(notes.chapterId);
  const pct = Math.round((done.size / notes.sections.length) * 100);

  const topicBySection = useMemo(() => {
    const m: Record<string, number> = {};
    pyq?.topics.forEach((t) => (m[t.section] = (m[t.section] ?? 0) + t.count));
    return m;
  }, [pyq]);

  // figure numbers across the chapter
  const figNos = useMemo(() => {
    const m = new Map<string, number>();
    let n = 0;
    notes.sections.forEach((s, si) =>
      s.blocks.forEach((b, bi) => {
        if (b.type === "diagram" || b.type === "image" || b.type === "svg") m.set(`${si}.${bi}`, ++n);
      })
    );
    return m;
  }, [notes]);

  const goSection = (id: string) => {
    setSectionCount(n => Math.max(n, notes.sections.findIndex(s => s.id === id) + 1));
    setTab("notes");
    requestAnimationFrame(() => document.getElementById(`sec-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const pyqCount = pyq ? (exam === "NEET" ? pyq.neet : pyq.jee) : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 pb-28 md:pb-16">
      {/* Hero */}
      <div className="pt-4 md:pt-8">
        <Link href="/dashboard/notes" className="tap inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-500 hover:text-indigo-600">
          <ArrowLeft className="h-4 w-4" /> All notes
        </Link>
      </div>
      <header className="nb-paper nb-tape relative mt-4 border-2 border-slate-800/80 rounded-[28px_14px_30px_16px/16px_28px_14px_30px] px-5 pt-8 pb-6 md:px-10 md:pt-10 md:pb-8 shadow-[6px_6px_0_rgba(79,70,229,0.16)]">
        <Zap aria-hidden className="absolute right-5 top-6 hidden sm:block h-9 w-9 rotate-12 text-amber-400" />
        <Lightbulb aria-hidden className="absolute right-16 top-16 hidden md:block h-8 w-8 -rotate-12 text-pink-400" />
        <div className="flex flex-wrap items-center gap-2">
          {[notes.subject, notes.cls === "Class11" ? "Class 11" : "Class 12", ...notes.exams].map((t, i) => (
            <span key={t} className={`nb-hand nb-marker nb-mk-${MARKERS[i % MARKERS.length]} text-[15px] font-bold text-slate-800`}>{t}</span>
          ))}
        </div>
        <h1 className="nb-head mt-4 text-[clamp(28px,9vw,64px)] font-extrabold leading-[1.18] text-slate-900 [overflow-wrap:anywhere] hyphens-auto">
          <span className="nb-marker nb-mk-yellow">{notes.name}</span>
        </h1>
        <p className="mt-4 max-w-2xl text-[16px] md:text-[17px] leading-[1.75] text-slate-700">
          <RichText text={notes.intro} />
        </p>
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-w-2xl">
          {[
            { k: `${notes.readMinutes} min`, v: "to read", icon: Clock, c: "pink" },
            { k: `${notes.formulaSheet.length}`, v: "formulas", icon: Sigma, c: "sky" },
            { k: `${notes.flashcards.length}`, v: "flashcards", icon: Layers, c: "mint" },
            { k: pyq ? `${pyqCount}` : "—", v: `${exam} PYQs`, icon: BarChart3, c: "lilac" },
          ].map((s, i) => (
            <div key={s.v} className={`border-2 border-slate-800/70 bg-white px-3.5 py-3 rounded-[16px_8px_18px_10px/10px_16px_8px_18px] ${i % 2 ? "rotate-[0.8deg]" : "-rotate-[0.8deg]"}`}>
              <s.icon className="h-4 w-4 text-slate-500" aria-hidden />
              <div className="nb-head mt-1 text-[26px] font-extrabold leading-none text-slate-900">
                <span className={`nb-marker nb-mk-${s.c}`}>{s.k}</span>
              </div>
              <div className="nb-hand text-[15px] text-slate-600">{s.v}</div>
            </div>
          ))}
        </div>
        <div className="mt-6 max-w-2xl">
          <div className="nb-hand flex justify-between text-[16px] text-slate-600 mb-1.5">
            <span>Your progress</span>
            <span className="font-bold text-slate-900">{done.size}/{notes.sections.length} sections</span>
          </div>
          <div className="h-3 rounded-full border-2 border-slate-800/70 bg-white overflow-hidden">
            <div className="h-full bg-[repeating-linear-gradient(45deg,#a7e8c0_0_8px,#7ddba0_8px_16px)] transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div aria-hidden className="mt-5 scroll-mt-[calc(56px+var(--safe-top))] md:scroll-mt-0" />
      <div ref={toolbar} className="sticky top-[calc(56px+var(--safe-top))] md:top-0 z-20 -mx-4 md:mx-0 bg-[var(--app-bg)]/90 backdrop-blur px-4 md:px-0 py-2">
        <div role="tablist" aria-label="Chapter tools" className="grid grid-cols-4 gap-0.5 sm:gap-1.5 rounded-2xl bg-white border border-slate-200 p-1 sm:p-1.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-label={t.label}
              aria-selected={tab === t.id}
              onClick={() => selectTab(t.id)}
              className={`tap min-w-0 min-h-[48px] flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 rounded-xl text-[clamp(11px,3.2vw,13px)] sm:text-[13.5px] font-bold transition-colors ${
                tab === t.id ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <t.icon className="h-4 w-4" aria-hidden />
              <span className="sm:hidden">{t.compact}</span>
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {tab === "notes" && (
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
          {/* TOC */}
          <nav aria-label="Sections" className="hidden lg:block">
            <div className="nb-paper sticky top-24 border-2 border-slate-800/70 rounded-[20px_10px_22px_12px/12px_20px_10px_22px] p-3">
              <div className="nb-hand px-2 pb-2 text-[17px] font-bold text-slate-700"><span className="nb-marker nb-mk-yellow">In this chapter</span></div>
              <ol className="space-y-0.5">
                {notes.sections.map((s, i) => (
                  <li key={s.id}>
                    <button onClick={() => goSection(s.id)} className="tap w-full text-left flex items-start gap-2.5 rounded-xl px-2 py-1.5 hover:bg-white/80">
                      <span className={`nb-hand mt-0.5 h-6 w-6 shrink-0 rounded-full border-2 text-[13px] font-bold flex items-center justify-center ${done.has(s.id) ? "border-emerald-500 bg-emerald-500 text-white" : `border-current bg-white ${INK[colorOf(s, i)]}`}`}>
                        {done.has(s.id) ? <Check className="h-3 w-3" /> : i + 1}
                      </span>
                      <span className="text-[13.5px] leading-snug text-slate-700 font-semibold pt-0.5">{s.title}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </nav>

          <div className="min-w-0 space-y-6">
            {/* mobile TOC chips */}
            <div className="lg:hidden -mx-4 px-4 flex gap-2 overflow-x-auto scrollbar-hide">
              {notes.sections.map((s, i) => (
                <button key={s.id} onClick={() => goSection(s.id)} className={`tap shrink-0 max-w-full min-h-[44px] rounded-2xl border-2 px-3 py-1 text-[12.5px] font-semibold ${done.has(s.id) ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-slate-800/60 bg-[#fffdf6] text-slate-700"}`}>
                  {i + 1}. {s.title}
                </button>
              ))}
            </div>

            {notes.sections.slice(0, sectionCount).map((s, si) => (
              <section key={s.id} id={`sec-${s.id}`} className="nb-paper scroll-mt-[calc(var(--safe-top)+136px)] md:scroll-mt-24 border-2 border-slate-800/70 rounded-[26px_12px_28px_14px/14px_26px_12px_28px] p-5 md:p-8 shadow-[5px_5px_0_rgba(15,23,42,0.06)]">
                <div className="flex items-start gap-3 md:gap-4">
                  <span className={`nb-hand h-12 w-12 shrink-0 border-[2.5px] border-current rounded-[50%_45%_52%_48%/48%_52%_45%_50%] flex items-center justify-center text-[24px] font-bold ${INK[colorOf(s, si)]}`}>
                    {si + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="nb-head text-[clamp(21px,6vw,30px)] font-extrabold text-slate-900 leading-[1.25] [overflow-wrap:anywhere]">
                      <span className={`nb-marker nb-mk-${colorOf(s, si)}`}>{s.title}</span>
                    </h2>
                    <p className="nb-hand mt-1.5 text-[16.5px] text-slate-600">{s.summary}</p>
                    {topicBySection[s.id] > 0 && (
                      <span className="nb-hand mt-2 inline-flex items-center gap-1.5 rounded-full border-2 border-dashed border-violet-300 bg-white px-3 py-0.5 text-[15px] font-bold text-violet-700">
                        <BarChart3 className="h-4 w-4" /> Seen in {topicBySection[s.id]} PYQs
                      </span>
                    )}
                  </div>
                </div>
                {s.cover && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.cover.src} alt={s.cover.alt} className="mt-5 w-full rounded-2xl border-2 border-slate-800/70 object-cover" loading="lazy" />
                )}
                <div className="mt-6 space-y-5">
                  {s.blocks.map((b, bi) => (
                    <ChapterBlock key={bi} block={b} figNo={figNos.get(`${si}.${bi}`)} accent={colorOf(s, si)} />
                  ))}
                </div>
                <div className="mt-7 flex justify-end">
                  <button
                    onClick={() => toggle(s.id)}
                    className={`tap min-h-[42px] inline-flex items-center gap-2 rounded-xl px-4 text-[13px] font-bold border transition-colors ${
                      done.has(s.id) ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-white border-slate-200 text-slate-700 hover:border-indigo-300"
                    }`}
                  >
                    <Check className="h-4 w-4" />
                    {done.has(s.id) ? "Done" : "Mark as done"}
                  </button>
                </div>
              </section>
            ))}

            {sectionCount >= notes.sections.length && notes.review && (
              <p className="flex items-center gap-2 text-[12.5px] text-slate-500 px-1">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Facts checked against {notes.source}. Independent review on {notes.review.date}.
              </p>
            )}
          </div>
        </div>
      )}

      {tab === "formulas" && <FormulaSheet notes={notes} onOpen={goSection} />}
      {tab === "cards" && <Flashcards notes={notes} />}
      {tab === "pyq" && <PyqInsights notes={notes} pyq={pyq} exam={exam} onOpen={goSection} />}
    </div>
  );
}

/* ------------------------------------------------------------ formula sheet */

function FormulaSheet({ notes, onOpen }: { notes: ChapterNotes; onOpen: (id: string) => void }) {
  const [q, setQ] = useState("");
  const groups = notes.sections
    .map((s) => ({
      s,
      items: notes.formulaSheet.filter(
        (f) => f.section === s.id && (!q || (f.label + " " + stripMarkup(f.note ?? "")).toLowerCase().includes(q.toLowerCase()))
      ),
    }))
    .filter((g) => g.items.length);
  return (
    <div className="mt-4 space-y-5">
      <label className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 min-h-[48px]">
        <Search className="h-4 w-4 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search formulas" className="flex-1 bg-transparent outline-none text-[14px]" />
      </label>
      {groups.map(({ s, items }) => (
        <div key={s.id}>
          <button onClick={() => onOpen(s.id)} className="tap nb-head mb-2 px-1 text-[18px] font-extrabold text-slate-800 hover:text-indigo-600">
            <span className={`nb-marker nb-mk-${MARKERS[notes.sections.indexOf(s) % MARKERS.length]}`}>{s.title}</span> <span className="nb-hand text-slate-400">→</span>
          </button>
          <div className="grid gap-3 md:grid-cols-2">
            {items.map((f, i) => (
              <div key={i} className="nb-paper min-w-0 border-2 border-slate-800/70 rounded-[18px_8px_20px_10px/10px_18px_8px_20px] p-4">
                <div className="nb-head text-[16px] font-extrabold text-slate-900">{f.label}</div>
                <MathBlock tex={f.tex} fit className="notes-sheet-formula my-1.5 overflow-x-auto overflow-y-hidden text-slate-900" />
                {f.note && (
                  <p className="text-[12.5px] text-slate-500">
                    <RichText text={f.note} />
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* --------------------------------------------------------------- flashcards */

function Flashcards({ notes }: { notes: ChapterNotes }) {
  const cards = notes.flashcards;
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const [known, setKnown] = useState<Set<number>>(new Set());
  const go = (d: number) => {
    setFlip(false);
    setI((x) => (x + d + cards.length) % cards.length);
  };
  const mark = (k: boolean) => {
    setKnown((prev) => {
      const n = new Set(prev);
      if (k) n.add(i);
      else n.delete(i);
      return n;
    });
    go(1);
  };
  const c = cards[i];
  return (
    <div className="mt-4 mx-auto max-w-xl">
      <div className="flex items-center justify-between text-[13px] font-semibold text-slate-500 mb-3 px-1">
        <span>Card {i + 1} of {cards.length}</span>
        <span className="text-emerald-600">{known.size} known</span>
      </div>
      <button
        onClick={() => setFlip((f) => !f)}
        aria-label={flip ? "Show question" : "Show answer"}
        className="tap relative block w-full h-[300px] [perspective:1200px]"
      >
        <div className={`relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d] ${flip ? "[transform:rotateY(180deg)]" : ""}`}>
          <div className="nb-paper absolute inset-0 [backface-visibility:hidden] rounded-[26px_12px_28px_14px/14px_26px_12px_28px] border-2 border-slate-800/80 p-7 flex flex-col items-center justify-center text-center shadow-[5px_5px_0_rgba(79,70,229,0.16)]">
            <span className="nb-hand nb-marker nb-mk-sky text-[17px] font-bold text-slate-800 mb-4">Question?</span>
            <span className="nb-head text-[22px] leading-snug font-bold text-slate-900">
              <RichText text={c.front} />
            </span>
            <span className="nb-hand absolute bottom-5 text-[15px] text-slate-500">tap to flip ↻</span>
          </div>
          <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)] rounded-[26px_12px_28px_14px/14px_26px_12px_28px] border-2 border-slate-800/80 bg-[#fff6b8] p-7 flex flex-col items-center justify-center text-center shadow-[5px_5px_0_rgba(245,158,11,0.25)]">
            <span className="nb-hand nb-marker nb-mk-mint text-[17px] font-bold text-slate-800 mb-4">Answer ✓</span>
            <span className="text-[18px] leading-relaxed text-slate-900">
              <RichText text={c.back} />
            </span>
          </div>
        </div>
      </button>
      <div className="mt-4 grid grid-cols-[48px_1fr_1fr_48px] gap-2">
        <button onClick={() => go(-1)} aria-label="Previous card" className="tap min-h-[48px] rounded-xl border border-slate-200 bg-white flex items-center justify-center"><ChevronLeft className="h-5 w-5" /></button>
        <button onClick={() => mark(false)} className="tap min-h-[48px] rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-[13.5px] font-bold inline-flex items-center justify-center gap-1.5"><RotateCcw className="h-4 w-4" /> Revise again</button>
        <button onClick={() => mark(true)} className="tap min-h-[48px] rounded-xl bg-emerald-600 text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-1.5"><Check className="h-4 w-4" /> I know this</button>
        <button onClick={() => go(1)} aria-label="Next card" className="tap min-h-[48px] rounded-xl border border-slate-200 bg-white flex items-center justify-center"><ChevronRight className="h-5 w-5" /></button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- PYQ insights */

function PyqInsights({ notes, pyq, exam, onOpen }: { notes: ChapterNotes; pyq: ChapterPyqStats | null; exam: "JEE" | "NEET"; onOpen: (id: string) => void }) {
  const [hover, setHover] = useState<number | null>(null);
  if (!pyq) return <p className="mt-6 text-slate-500">PYQ data is not available for this chapter yet.</p>;
  const key = exam === "NEET" ? "neet" : "jee";
  const years = pyq.byYear.filter((y) => y[key] > 0);
  const max = Math.max(1, ...years.map((y) => y[key]));
  const topics = [...pyq.topics].sort((a, b) => b.count - a.count).filter((t) => t.count > 0);
  const tmax = Math.max(1, ...topics.map((t) => t.count));
  const total = exam === "NEET" ? pyq.neet : pyq.jee;
  const W = 640, H = 220, pad = 28;
  const bw = years.length ? (W - pad * 2) / years.length : 0;

  return (
    <div className="mt-4 space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-[12px] font-bold uppercase tracking-[0.14em] text-slate-400">{exam} PYQs in our bank</div>
          <div className="mt-1 font-display text-[40px] font-bold text-slate-900 leading-none">{total}</div>
          <div className="mt-1 text-[13px] text-slate-500">from this chapter, every paper we have</div>
        </div>
        <div className="sm:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-3">
          <p className="text-[14px] text-slate-600">
            Read the notes, then practise the real questions. Every PYQ has the official answer and a worked solution.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href={`/test-console/custom?pyqChapter=${notes.chapterId}&exam=${exam}&q=${Math.min(30, total)}`} className="tap min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 text-[13.5px] font-bold text-white hover:bg-indigo-500">
              <Play className="h-4 w-4" /> Practise {Math.min(30, total)} PYQs
            </Link>
            <Link href="/dashboard/pyq-archive?mode=chapters" className="tap min-h-[44px] inline-flex items-center rounded-xl border border-slate-200 bg-white px-4 text-[13.5px] font-bold text-slate-700 hover:border-indigo-300">
              All chapter PYQs
            </Link>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="font-display text-[17px] font-bold text-slate-900">{exam} questions from this chapter, by year</h3>
        <p className="text-[12.5px] text-slate-500">Counts from the papers in our bank. Recent years have more shifts, so more papers.</p>
        <div className="relative mt-3">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={`${exam} questions per year`}>
            <line x1={pad} y1={H - 24} x2={W - pad} y2={H - 24} stroke="#e2e8f0" />
            {years.map((y, k) => {
              const h = ((H - 50) * y[key]) / max;
              const x = pad + k * bw + 2;
              return (
                <g key={y.year} onMouseEnter={() => setHover(k)} onMouseLeave={() => setHover(null)}>
                  <rect x={pad + k * bw} y={10} width={bw} height={H - 34} fill="transparent" />
                  <path
                    d={`M${x},${H - 24} V${H - 24 - h + 4} q0,-4 4,-4 h${Math.max(0, bw - 12)} q4,0 4,4 V${H - 24} Z`}
                    fill={hover === k ? "#4338ca" : "#6366f1"}
                  />
                  {(k % Math.ceil(years.length / 9) === 0 || k === years.length - 1) && (
                    <text x={x + (bw - 4) / 2} y={H - 8} fontSize={11} fill="#64748b" textAnchor="middle">{`'${String(y.year).slice(2)}`}</text>
                  )}
                </g>
              );
            })}
          </svg>
          {hover !== null && years[hover] && (
            <div className="pointer-events-none absolute -top-1 right-0 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[12px] text-white">
              {years[hover].year}: <b>{years[hover][key]}</b> questions
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="font-display text-[17px] font-bold text-slate-900">Which topics the PYQs touch</h3>
        <p className="text-[12.5px] text-slate-500">JEE + NEET questions matched by keywords; one question can touch more than one topic. Tap a topic to read it.</p>
        <ul className="mt-4 space-y-2.5">
          {topics.map((t) => (
            <li key={t.label}>
              <button onClick={() => onOpen(t.section)} className="tap w-full text-left group">
                <div className="flex justify-between text-[13.5px]">
                  <span className="font-semibold text-slate-800 group-hover:text-indigo-600">{t.label}</span>
                  <span className="font-bold text-slate-900 tabular-nums">{t.count}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full rounded-full bg-indigo-500 group-hover:bg-indigo-600" style={{ width: `${(100 * t.count) / tmax}%` }} />
                </div>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
