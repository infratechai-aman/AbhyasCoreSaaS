"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Card } from "@/components/ui/card";
import { History, Calendar, Play, Layers } from "lucide-react";
import { useRouter } from "next/navigation";
import { PYQ_CATALOG } from "@/lib/pyq-catalog";

export default function PyqArchivePage() {
  const { userData } = useAuth();
  const router = useRouter();

  const defaultExam: "JEE" | "NEET" = userData?.targetExam === "NEET" ? "NEET" : "JEE";
  const [selectedExam, setSelectedExam] = useState<"JEE" | "NEET">(defaultExam);
  const [selectedYear, setSelectedYear] = useState<number | "ALL">("ALL");

  useEffect(() => {
    if (userData?.targetExam === "NEET" || userData?.targetExam === "JEE") {
      setSelectedExam(userData.targetExam);
      setSelectedYear("ALL");
    }
  }, [userData?.targetExam]);

  const examPapers = useMemo(
    () => PYQ_CATALOG.filter((p) => p.exam === selectedExam),
    [selectedExam]
  );

  const years = useMemo(
    () => Array.from(new Set(examPapers.map((p) => p.year))).sort((a, b) => b - a),
    [examPapers]
  );

  const filteredPapers = useMemo(
    () => (selectedYear === "ALL" ? examPapers : examPapers.filter((p) => p.year === selectedYear)),
    [examPapers, selectedYear]
  );

  const totalQuestions = useMemo(
    () => examPapers.reduce((acc, p) => acc + p.count, 0),
    [examPapers]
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
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md uppercase tracking-wider mt-1 md:mt-0">
                  {examPapers.length} Official Papers • {totalQuestions.toLocaleString()} Real PYQs
                </span>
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
                setSelectedYear("ALL");
              }}
              className={`px-4 py-2 rounded-lg text-[13px] font-bold transition-all ${
                selectedExam === "JEE"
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
                setSelectedYear("ALL");
              }}
              className={`px-4 py-2 rounded-lg text-[13px] font-bold transition-all ${
                selectedExam === "NEET"
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              NEET / AIPMT ({PYQ_CATALOG.filter((p) => p.exam === "NEET").length})
            </button>
          </div>
        </div>

        {/* Year Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pb-1">
          <button
            type="button"
            onClick={() => setSelectedYear("ALL")}
            className={`px-3.5 py-1.5 rounded-full text-[12px] font-bold transition-colors border ${
              selectedYear === "ALL"
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-600"
            }`}
          >
            All Years ({examPapers.length})
          </button>
          {years.map((yr) => {
            const yrCount = examPapers.filter((p) => p.year === yr).length;
            return (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-bold transition-colors border ${
                  selectedYear === yr
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-600"
                }`}
              >
                {yr} {yrCount > 1 ? `(${yrCount})` : ""}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-5 pb-20">
          {filteredPapers.map((paper) => (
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
                  <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center text-slate-500 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                    {paper.isPrimary ? <History className="w-5 h-5" /> : <Layers className="w-5 h-5" />}
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                      paper.isPrimary
                        ? "bg-indigo-50 text-indigo-600"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {paper.year}
                  </span>
                </div>
                <h3 className="font-bold text-slate-900 mb-1">
                  {paper.title}
                </h3>
                <p className="text-[13px] text-slate-500 line-clamp-2 mb-4">
                  {paper.subtitle}
                </p>
              </div>

              <div className="relative z-10 flex items-center justify-between text-[13px] font-bold text-indigo-600 pt-2 border-t border-slate-100">
                <span className="flex items-center">
                  Start Paper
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
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
