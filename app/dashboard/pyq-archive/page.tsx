"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Card } from "@/components/ui/card";
import { History, Calendar, Play, Layers, Search, CheckCircle2, X, ArrowLeft, ChevronRight, BookOpen } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { PYQ_CATALOG } from "@/lib/pyq-catalog";
import { PYQ_CHAPTER_CATALOG } from "@/lib/pyq-chapter-catalog";

function paperFormat(paper: typeof PYQ_CATALOG[number]) {
  if (paper.exam !== "NEET") return paper.subtitle;
  if (paper.count === 200) return "Choose 180 of 200 · 720 marks";
  if (paper.count === 120) return "120 questions · Score scaled to 720";
  return "180 questions · 720 marks";
}

function PyqArchiveInner() {
  const { userData } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const defaultExam: "JEE" | "NEET" = userData?.targetExam === "NEET" ? "NEET" : "JEE";
  const initialMode: "PAPERS" | "CHAPTERS" =
    searchParams.get("mode")?.toLowerCase() === "chapters" ? "CHAPTERS" : "PAPERS";
  const [selectedExam, setSelectedExam] = useState<"JEE" | "NEET">(defaultExam);
  const [archiveMode, setArchiveMode] = useState<"PAPERS" | "CHAPTERS">(initialMode);
  const [selectedSubject, setSelectedSubject] = useState<"Physics" | "Chemistry" | "Mathematics" | "Biology">("Physics");
  const [selectedClass, setSelectedClass] = useState<"ALL" | "Class11" | "Class12">("ALL");
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "UNATTEMPTED" | "ATTEMPTED">("ALL");

  useEffect(() => {
    if (userData?.targetExam === "NEET" || userData?.targetExam === "JEE") {
      setSelectedExam(userData.targetExam);
      setSelectedSubject((prev) => {
        if (userData.targetExam === "NEET" && prev === "Mathematics") return "Biology";
        if (userData.targetExam === "JEE" && prev === "Biology") return "Mathematics";
        return prev;
      });
      setSelectedYear(null);
      setSearchQuery("");
      setStatusFilter("ALL");
    }
  }, [userData?.targetExam]);

  const completedIds = useMemo(
    () =>
      new Set<string>(
        Array.isArray(userData?.usage?.completedExamIds)
          ? userData.usage.completedExamIds
          : []
      ),
    [userData]
  );

  const examPapers = useMemo(
    () => PYQ_CATALOG.filter((p) => p.exam === selectedExam),
    [selectedExam]
  );

  const years = useMemo(
    () => Array.from(new Set(examPapers.map((p) => p.year))).sort((a, b) => b - a),
    [examPapers]
  );

  const yearGroups = useMemo(() => {
    return years.map((yr) => {
      const papers = examPapers.filter((p) => p.year === yr);
      const totalQ = papers.reduce((sum, p) => sum + p.count, 0);
      const totalDiag = papers.reduce((sum, p) => sum + p.diagrams, 0);
      const attemptedCount = papers.filter((p) => completedIds.has(p.id)).length;
      const heading =
        selectedExam === "JEE"
          ? yr <= 2012
            ? `AIEEE ${yr}`
            : `JEE Main ${yr}`
          : yr <= 2015 && yr !== 2013
            ? `AIPMT ${yr}`
            : `NEET ${yr}`;
      return { year: yr, heading, papers, totalQ, totalDiag, attemptedCount };
    });
  }, [years, examPapers, completedIds, selectedExam]);

  const completedInExam = useMemo(
    () => examPapers.filter((p) => completedIds.has(p.id)).length,
    [examPapers, completedIds]
  );

  const isFilteringDirectly = selectedYear !== null || searchQuery.trim().length > 0 || statusFilter !== "ALL";

  const filteredPapers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return examPapers.filter((p) => {
      if (selectedYear !== null && p.year !== selectedYear) return false;
      if (statusFilter === "ATTEMPTED" && !completedIds.has(p.id)) return false;
      if (statusFilter === "UNATTEMPTED" && completedIds.has(p.id)) return false;
      if (q) {
        const hay = `${p.title} ${p.subtitle} ${p.year}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [examPapers, selectedYear, searchQuery, statusFilter, completedIds]);

  const totalQuestions = useMemo(
    () => examPapers.reduce((acc, p) => acc + p.count, 0),
    [examPapers]
  );

  const examSubjects = useMemo(
    () =>
      selectedExam === "NEET"
        ? (["Physics", "Chemistry", "Biology"] as const)
        : (["Physics", "Chemistry", "Mathematics"] as const),
    [selectedExam]
  );

  const filteredChapters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PYQ_CHAPTER_CATALOG.map((ch) => ({
      ...ch,
      examCount: selectedExam === "NEET" ? ch.neet : ch.jee,
    })).filter((ch) => {
      if (ch.examCount <= 0) return false;
      if (ch.subject !== selectedSubject) return false;
      if (selectedClass !== "ALL" && ch.cls !== selectedClass) return false;
      const doneKey = `pyq_ch_${ch.fileId}`;
      if (statusFilter === "ATTEMPTED" && !completedIds.has(doneKey)) return false;
      if (statusFilter === "UNATTEMPTED" && completedIds.has(doneKey)) return false;
      if (q && !ch.name.toLowerCase().includes(q) && !ch.subject.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [selectedExam, selectedSubject, selectedClass, statusFilter, searchQuery, completedIds]);

  const totalExamChapters = useMemo(
    () =>
      PYQ_CHAPTER_CATALOG.filter((ch) => {
        if (!examSubjects.includes(ch.subject as any)) return false;
        return (selectedExam === "NEET" ? ch.neet : ch.jee) > 0;
      }).length,
    [selectedExam, examSubjects]
  );

  return (
    <DashboardShell>
      <div className="p-4 md:p-8 space-y-6 max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-100 flex items-center justify-center shrink-0">
              <History className="w-6 h-6 text-indigo-600" />
            </div>
            <div>
              <h1 className="text-[28px] font-display font-bold text-slate-900 flex flex-wrap items-center gap-3">
                PYQ Archive
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md uppercase tracking-wider mt-1 md:mt-0">
                  {examPapers.length} Official Papers • {totalQuestions.toLocaleString()} Real PYQs
                </span>
                {completedInExam > 0 && (
                  <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-md uppercase tracking-wider mt-1 md:mt-0">
                    {completedInExam} Attempted
                  </span>
                )}
              </h1>
              <p className="text-slate-500 text-[14px]">
                Real historical {selectedExam === "NEET" ? "NEET (UG) & AIPMT" : "JEE Main & AIEEE"} shifts with clean diagrams, official keys, and solutions.
              </p>
            </div>
          </div>

          <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => {
                setSelectedExam("JEE");
                if (selectedSubject === "Biology") setSelectedSubject("Mathematics");
                setSelectedYear(null);
                setSearchQuery("");
                setStatusFilter("ALL");
              }}
              className={`min-h-[44px] px-4 py-2 rounded-lg text-[13px] font-bold transition-all ${selectedExam === "JEE"
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
                }`}
            >
              JEE Main / AIEEE ({PYQ_CATALOG.filter((p) => p.exam === "JEE").length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedExam("NEET");
                if (selectedSubject === "Mathematics") setSelectedSubject("Biology");
                setSelectedYear(null);
                setSearchQuery("");
                setStatusFilter("ALL");
              }}
              className={`min-h-[44px] px-4 py-2 rounded-lg text-[13px] font-bold transition-all ${selectedExam === "NEET"
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
                }`}
            >
              NEET / AIPMT ({PYQ_CATALOG.filter((p) => p.exam === "NEET").length})
            </button>
          </div>
        </div>

        {/* Mode Toggle: Official Full Papers vs Chapter-Wise PYQs (2010-2026) */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-2">
          <div className="inline-flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setArchiveMode("PAPERS");
                setSearchQuery("");
                setStatusFilter("ALL");
              }}
              className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-bold transition-all ${archiveMode === "PAPERS"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
            >
              <History className="w-4 h-4" />
              Official Full Papers ({examPapers.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setArchiveMode("CHAPTERS");
                setSelectedYear(null);
                setSearchQuery("");
                setStatusFilter("ALL");
              }}
              className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-bold transition-all ${archiveMode === "CHAPTERS"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                }`}
            >
              <BookOpen className="w-4 h-4" />
              Chapter-Wise PYQs (2010–2026) • {totalExamChapters}
            </button>
          </div>
          <span className="text-[11px] font-semibold text-slate-500 px-3">
            {archiveMode === "CHAPTERS"
              ? `Topic-tagged across ${totalQuestions.toLocaleString()} official ${selectedExam} PYQs`
              : `Full official shift timing & NTA pre-exam console`}
          </span>
        </div>

        {/* Search & Status Filters */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="pyq-search"
              aria-label="Search PYQ chapters or paper shifts"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                archiveMode === "CHAPTERS"
                  ? `Search ${selectedSubject} chapters (e.g. Electrostatics, Equilibrium)...`
                  : selectedExam === "JEE"
                    ? "Search shift or date (e.g. 27 Jan, April, AIEEE)..."
                    : "Search paper or phase (e.g. Re-Exam, Manipur, AIPMT)..."
              }
              className="w-full pl-10 pr-9 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-200 text-[13px] font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200 self-start sm:self-auto">
            {(["ALL", "UNATTEMPTED", "ATTEMPTED"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all ${statusFilter === status
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                  }`}
              >
                {status === "ALL" ? "All" : status === "UNATTEMPTED" ? "Unattempted" : `Attempted (${completedInExam})`}
              </button>
            ))}
          </div>
        </div>

        {archiveMode === "CHAPTERS" ? (
          <>
            {/* Subject & Class Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="inline-flex flex-wrap gap-2">
                {examSubjects.map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSelectedSubject(sub)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-[13px] font-bold border transition-all ${selectedSubject === sub
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                        : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-600"
                      }`}
                  >
                    {sub}
                  </button>
                ))}
              </div>

              <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200 self-start sm:self-auto">
                {(["ALL", "Class11", "Class12"] as const).map((cls) => (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => setSelectedClass(cls)}
                    className={`min-h-[44px] px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all ${selectedClass === cls
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-500 hover:text-slate-800"
                      }`}
                  >
                    {cls === "ALL" ? "All Classes" : cls === "Class11" ? "Class 11" : "Class 12"}
                  </button>
                ))}
              </div>
            </div>

            {filteredChapters.length === 0 ? (
              <div className="bg-white rounded-[24px] border border-slate-200 p-10 text-center">
                <p className="text-[15px] font-bold text-slate-800 mb-1">No matching chapters found</p>
                <p className="text-[13px] text-slate-500 mb-4">
                  Try clearing your search or switching subject/class filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedClass("ALL");
                    setSearchQuery("");
                    setStatusFilter("ALL");
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-600 text-white text-[12px] font-bold hover:bg-indigo-500 transition-colors"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 pb-20">
                {filteredChapters.map((ch) => {
                  const isAttempted = completedIds.has(`pyq_ch_${ch.fileId}`);
                  const maxLaunch = Math.min(ch.examCount, 300);
                  const launchChapter = (count: number) => {
                    router.push(
                      `/test-console/custom?pyqChapter=${ch.fileId}&exam=${selectedExam}&q=${count}`
                    );
                  };
                  return (
                    <Card
                      key={ch.fileId}
                      className="rounded-[24px] border-slate-200 bg-white p-5 hover:border-indigo-300 hover:shadow-xl hover:shadow-indigo-500/5 transition-all flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/60 uppercase tracking-wider">
                            {ch.cls === "Class11" ? "Class 11" : "Class 12"} • {ch.subject}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {isAttempted && (
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider">
                                Attempted
                              </span>
                            )}
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                              {ch.examCount} PYQs
                            </span>
                          </div>
                        </div>

                        <h3 className="text-[16px] font-bold text-slate-900 mb-1 leading-snug">
                          {ch.name}
                        </h3>
                        <p className="text-[12px] text-slate-500 mb-4">
                          {selectedExam} PYQs from 2010–2026
                          {ch.figs > 0 ? ` • ${ch.figs} clean diagrams` : ""}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                        {ch.examCount > 15 && (
                          <button
                            type="button"
                            onClick={() => launchChapter(15)}
                            className="min-h-[44px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[12px] font-bold transition-colors"
                          >
                            15 Qs
                          </button>
                        )}
                        {ch.examCount > 30 && (
                          <button
                            type="button"
                            onClick={() => launchChapter(30)}
                            className="min-h-[44px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[12px] font-bold transition-colors"
                          >
                            30 Qs
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => launchChapter(maxLaunch)}
                          className="ml-auto min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[12px] font-bold transition-colors shadow-sm"
                        >
                          <Play className="w-3 h-3" />
                          {ch.examCount > 300 ? "Drill 300" : `All (${ch.examCount})`}
                        </button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <>
            {/* Year Filter Pills */}
            <div className="flex flex-wrap items-center gap-2 pb-1">
              <button
                type="button"
                onClick={() => setSelectedYear(null)}
                className={`min-h-[44px] px-3.5 py-1.5 rounded-full text-[12px] font-bold transition-colors border ${selectedYear === null
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-600"
                  }`}
              >
                All Years ({years.length})
              </button>
              {yearGroups.map((yg) => (
                <button
                  key={yg.year}
                  type="button"
                  onClick={() => setSelectedYear(yg.year)}
                  className={`min-h-[44px] px-3.5 py-1.5 rounded-full text-[12px] font-bold transition-colors border ${selectedYear === yg.year
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-600"
                    }`}
                >
                  {yg.year} {yg.papers.length > 1 ? `(${yg.papers.length})` : ""}
                </button>
              ))}
            </div>

            {selectedYear !== null && (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-indigo-50/70 border border-indigo-200/70 rounded-2xl px-4 py-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedYear(null)}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[12px] font-bold text-slate-700 hover:border-indigo-300 hover:text-indigo-600 transition-colors shadow-sm"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    All Years
                  </button>
                  <div>
                    <h2 className="text-[16px] font-bold text-slate-900">
                      {selectedExam === "JEE" ? (selectedYear <= 2012 ? `AIEEE ${selectedYear}` : `JEE Main ${selectedYear}`) : `NEET / AIPMT ${selectedYear}`}
                    </h2>
                    <p className="text-[12px] text-slate-500">
                      Showing {filteredPapers.length} {selectedExam === "JEE" ? (filteredPapers.length === 1 ? "shift" : "shifts & sessions") : (filteredPapers.length === 1 ? "paper" : "papers & phases")}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {!isFilteringDirectly ? (
              <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-5 pb-20">
                {yearGroups.map((yg) => {
                  const singlePaper = yg.papers.length === 1 ? yg.papers[0] : null;
                  return (
                    <Card
                      key={yg.year}
                      onClick={() => {
                        if (singlePaper) {
                          router.push(`/test-console/custom?c=${singlePaper.id}&q=${singlePaper.count}`);
                        } else {
                          setSelectedYear(yg.year);
                        }
                      }}
                      className="group relative h-full rounded-[24px] border-slate-200 bg-white p-6 hover:border-indigo-300 hover:shadow-xl hover:shadow-indigo-500/5 transition-all cursor-pointer flex flex-col justify-between overflow-hidden"
                    >
                      <div className="absolute top-0 right-0 p-4 opacity-[0.03] text-indigo-900 group-hover:scale-110 transition-transform duration-500">
                        <Calendar className="w-24 h-24" />
                      </div>

                      <div className="relative z-10">
                        <div className="flex items-center justify-between gap-2 mb-4">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${yg.attemptedCount === yg.papers.length && yg.attemptedCount > 0
                              ? "bg-emerald-50 text-emerald-600"
                              : "bg-slate-50 text-slate-500 group-hover:bg-indigo-50 group-hover:text-indigo-600"
                            }`}>
                            {yg.attemptedCount === yg.papers.length && yg.attemptedCount > 0 ? (
                              <CheckCircle2 className="w-5 h-5" />
                            ) : yg.papers.length > 1 ? (
                              <Layers className="w-5 h-5" />
                            ) : (
                              <History className="w-5 h-5" />
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {yg.attemptedCount > 0 && (
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider">
                                {yg.attemptedCount}/{yg.papers.length} Done
                              </span>
                            )}
                            <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${yg.papers.length > 1
                                ? "bg-indigo-50 text-indigo-600"
                                : "bg-slate-100 text-slate-600"
                              }`}>
                              {yg.papers.length > 1
                                ? `${yg.papers.length} ${selectedExam === "JEE" ? "Shifts" : "Papers"}`
                                : `${yg.totalQ} Qs`}
                            </span>
                          </div>
                        </div>

                        <h3 className="text-[17px] font-bold text-slate-900 mb-1.5">
                          {yg.heading}
                        </h3>
                        <p className="text-[13px] text-slate-500 leading-relaxed mb-4">
                          {yg.papers.length > 1
                            ? `Browse all ${yg.papers.length} official ${selectedExam === "JEE" ? "shifts & sessions" : "papers & phases"} (${yg.totalQ.toLocaleString()} real Qs).`
                            : `${paperFormat(yg.papers[0])}${yg.totalDiag > 0 ? ` • ${yg.totalDiag} figs` : ""}`}
                        </p>
                      </div>

                      <div className="relative z-10 flex items-center justify-between text-[13px] font-bold text-indigo-600 pt-2 border-t border-slate-100">
                        <span className="flex items-center">
                          {yg.papers.length > 1 ? `View All ${yg.papers.length} ${selectedExam === "JEE" ? "Shifts" : "Papers"}` : "Start Simulation"}
                          <span className="w-6 h-6 rounded-full bg-indigo-50 flex items-center justify-center ml-2 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                            {yg.papers.length > 1 ? <ChevronRight className="w-3.5 h-3.5" /> : <Play className="w-3 h-3 translate-x-[1px]" />}
                          </span>
                        </span>
                        {yg.totalDiag > 0 && yg.papers.length > 1 && (
                          <span className="text-[11px] font-semibold text-slate-400">
                            {yg.totalDiag} figs
                          </span>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            ) : filteredPapers.length === 0 ? (
              <div className="bg-white rounded-[24px] border border-slate-200 p-10 text-center">
                <p className="text-[15px] font-bold text-slate-800 mb-1">No matching papers found</p>
                <p className="text-[13px] text-slate-500 mb-4">
                  Try clearing your search or switching year/attempt filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedYear(null);
                    setSearchQuery("");
                    setStatusFilter("ALL");
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-600 text-white text-[12px] font-bold hover:bg-indigo-500 transition-colors"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-5 pb-20">
                {filteredPapers.map((paper) => {
                  const isAttempted = completedIds.has(paper.id);
                  return (
                    <Card
                      key={paper.id}
                      onClick={() => router.push(`/test-console/custom?c=${paper.id}&q=${paper.count}`)}
                      className="group relative h-full rounded-[24px] border-slate-200 bg-white p-6 hover:border-indigo-300 hover:shadow-xl hover:shadow-indigo-500/5 transition-all cursor-pointer flex flex-col justify-between overflow-hidden"
                    >
                      <div className="absolute top-0 right-0 p-4 opacity-[0.03] text-indigo-900 group-hover:scale-110 transition-transform duration-500">
                        <Calendar className="w-24 h-24" />
                      </div>

                      <div className="relative z-10">
                        <div className="flex items-center justify-between gap-2 mb-4">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${isAttempted
                              ? "bg-emerald-50 text-emerald-600"
                              : "bg-slate-50 text-slate-500 group-hover:bg-indigo-50 group-hover:text-indigo-600"
                            }`}>
                            {isAttempted ? <CheckCircle2 className="w-5 h-5" /> : (paper.isPrimary ? <History className="w-5 h-5" /> : <Layers className="w-5 h-5" />)}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {isAttempted && (
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider">
                                Done
                              </span>
                            )}
                            <span
                              className={`text-[11px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${paper.isPrimary
                                  ? "bg-indigo-50 text-indigo-600"
                                  : "bg-slate-100 text-slate-600"
                                }`}
                            >
                              {paper.year}
                            </span>
                          </div>
                        </div>
                        <h3 className="font-bold text-slate-900 mb-1">
                          {paper.title}
                        </h3>
                        <p className="text-[13px] text-slate-500 line-clamp-2 mb-4">
                          {paperFormat(paper)}
                        </p>
                      </div>

                      <div className="relative z-10 flex items-center justify-between text-[13px] font-bold text-indigo-600 pt-2 border-t border-slate-100">
                        <span className="flex items-center">
                          {isAttempted ? "Re-attempt Paper" : "Start Paper"}
                          <span className="w-6 h-6 rounded-full bg-indigo-50 flex items-center justify-center ml-2 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                            <Play className="w-3 h-3 translate-x-[1px]" />
                          </span>
                        </span>
                        {paper.diagrams > 0 && (
                          <span className="text-[11px] font-semibold text-slate-400">
                            {paper.diagrams} figs
                          </span>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </DashboardShell>
  );
}

export default function PyqArchivePage() {
  return (
    <Suspense
      fallback={
        <DashboardShell>
          <div className="p-8 text-slate-500 text-sm">Loading PYQ Archive...</div>
        </DashboardShell>
      }
    >
      <PyqArchiveInner />
    </Suspense>
  );
}
