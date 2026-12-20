"use client";

import { neetPaperRules } from "@/lib/neet-paper";
import { useMemo } from "react";
import Link from "next/link";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useAuth } from "@/lib/auth-context";
import { PYQ_CATALOG } from "@/lib/pyq-catalog";
import { PlayCircle, Clock, Trophy, BarChart2, Star, Sparkles, ChevronRight, FileText, CheckCircle2, History } from "lucide-react";

export default function MockTestsPage() {
  const { userData } = useAuth();
  const targetExam: "JEE" | "NEET" = userData?.targetExam === "NEET" ? "NEET" : "JEE";

  const completedIds = useMemo(
    () =>
      new Set<string>(
        Array.isArray(userData?.usage?.completedExamIds)
          ? userData.usage.completedExamIds
          : []
      ),
    [userData]
  );

  const jeeCount = useMemo(() => PYQ_CATALOG.filter((p) => p.exam === "JEE").length, []);
  const neetCount = useMemo(() => PYQ_CATALOG.filter((p) => p.exam === "NEET").length, []);
  const attemptedPyqCount = useMemo(
    () => PYQ_CATALOG.filter((p) => completedIds.has(p.id)).length,
    [completedIds]
  );

  const latestJee = useMemo(() => PYQ_CATALOG.find((p) => p.exam === "JEE"), []);
  const latestNeet = useMemo(() => PYQ_CATALOG.find((p) => p.exam === "NEET"), []);

  const vaultPapers = useMemo(() => {
    const preferredIds =
      targetExam === "NEET"
        ? ["neet_2025", "neet_2024", "neet_2024_re_exam", "neet_2023", "jee_main_2026", "jee_main_2025"]
        : ["jee_main_2026", "jee_main_2025", "jee_main_2024", "neet_2025", "neet_2024", "neet_2024_re_exam"];
    return preferredIds
      .map((id) => PYQ_CATALOG.find((p) => p.id === id))
      .filter((p): p is (typeof PYQ_CATALOG)[number] => Boolean(p));
  }, [targetExam]);

  return (
    <DashboardShell>
      <div className="flex flex-col h-full bg-[var(--app-bg)] md:bg-[#fafafc] px-4 pt-2 pb-4 md:p-8 overflow-x-hidden overflow-y-auto">
        
        {/* Header Section */}
        <div className="flex items-end justify-between mb-10">
           <div>
             <div className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-[11px] font-bold tracking-[0.2em] uppercase mb-4 shadow-sm">
               <Sparkles className="w-3.5 h-3.5" /> Premium Testing Engine
             </div>
             <h1 className="text-[24px] md:text-[32px] font-display font-bold text-slate-900 tracking-tight leading-tight md:leading-none mb-2 md:mb-3">Mock Tests Arena</h1>
             <p className="text-slate-500 text-[14px] max-w-xl">
               Full-scale exam simulations calibrated with NTA-level difficulty. Experience the exact CBT interface of JEE & NEET.
             </p>
           </div>
           
           <div className="hidden lg:flex items-center gap-4">
              <div className="bg-white rounded-xl border border-slate-200/60 p-3 shadow-sm flex items-center gap-4 h-[60px]">
                 <div>
                    <div className="text-[11px] font-bold tracking-[0.1em] text-slate-400 uppercase">Official Vault</div>
                    <div className="text-[16px] font-bold text-slate-900">{PYQ_CATALOG.length}<span className="text-[12px] text-slate-400 font-medium"> Papers</span></div>
                 </div>
                 <div className="w-[1px] h-full bg-slate-200" />
                 <div>
                    <div className="text-[11px] font-bold tracking-[0.1em] text-slate-400 uppercase">Attempted</div>
                    <div className="text-[16px] font-bold text-emerald-600">{attemptedPyqCount}</div>
                 </div>
              </div>
           </div>
        </div>
        
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-8">
           
           {/* Left Section: Available Mocks */}
           <div>
             <h3 className="text-[15px] font-bold text-slate-900 mb-5 flex items-center gap-2">
               Recommended for You <span className="flex h-5 items-center rounded bg-indigo-100 px-2 text-[11px] text-indigo-700">NEW</span>
             </h3>
             
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-10">
               {[
                 latestJee && {
                   title: latestJee.title,
                   type: `Official JEE Main Shift (${latestJee.year})`,
                   time: "3 Hours",
                   qps: `${latestJee.count} Questions`,
                   href: `/test-console/custom?c=${latestJee.id}&q=${latestJee.count}`,
                   cta: "Start Paper",
                   color: "from-cyan-500 to-blue-600",
                   tag: targetExam === "JEE" ? "RECOMMENDED" : undefined,
                 },
                 latestNeet && {
                   title: latestNeet.title,
                   type: `Official NEET (UG) Paper (${latestNeet.year})`,
                   time: `${neetPaperRules(latestNeet.id, latestNeet.count)?.minutes ?? 180} mins`,
                   qps: `${latestNeet.count} Questions`,
                   href: `/test-console/custom?c=${latestNeet.id}&q=${latestNeet.count}`,
                   cta: "Start Paper",
                   color: "from-emerald-500 to-teal-600",
                   tag: targetExam === "NEET" ? "RECOMMENDED" : undefined,
                 },
                 {
                   title: "Custom Multi-Chapter Mock",
                   type: "Mixed Chapters • Custom Length",
                   time: "Flexible Timer",
                   qps: "15–90 Questions",
                   href: "/dashboard/custom-test",
                   cta: "Build Custom Mock",
                   color: "from-indigo-500 to-indigo-600",
                   tag: "ADAPTIVE",
                 },
               ]
                 .filter((x): x is NonNullable<typeof x> => Boolean(x))
                 .map((test, i) => (
                 <div key={i} className="group relative bg-white rounded-[24px] border border-slate-200/60 overflow-hidden shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-xl hover:shadow-indigo-500/10 hover:border-indigo-200 transition-all duration-300 flex flex-col">
                    <div className={`h-2 w-full bg-gradient-to-r ${test.color}`} />
                    <div className="p-6 flex flex-col flex-1">
                       <div className="flex justify-between items-start mb-4">
                          <div className={`w-12 h-12 rounded-[14px] flex items-center justify-center bg-gradient-to-br ${test.color} text-white shadow-md`}>
                            <PlayCircle className="w-6 h-6" />
                          </div>
                          {test.tag && (
                             <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-600 text-[11px] font-bold uppercase tracking-wider">
                               <div className="w-1.5 h-1.5 rounded-full bg-indigo-500" /> {test.tag}
                             </span>
                          )}
                       </div>
                       
                       <h3 className="text-[16px] font-bold text-slate-900 mb-1">{test.title}</h3>
                       <div className="text-[12px] font-medium text-slate-500 mb-6">{test.type}</div>
                       
                       <div className="grid grid-cols-2 gap-3 mb-6 mt-auto">
                          <div className="bg-slate-50 rounded-xl p-2.5">
                             <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-0.5 flex items-center gap-1"><Clock className="w-3 h-3" /> Duration</div>
                             <div className="text-[13px] font-bold text-slate-700">{test.time}</div>
                          </div>
                          <div className="bg-slate-50 rounded-xl p-2.5">
                             <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-0.5 flex items-center gap-1"><FileText className="w-3 h-3" /> Qs</div>
                             <div className="text-[13px] font-bold text-slate-700">{test.qps}</div>
                          </div>
                       </div>
                       
                       <Link href={test.href} className="w-full min-h-[44px] py-3 bg-slate-900 text-white group-hover:bg-indigo-600 transition-colors font-bold text-[13px] rounded-xl flex items-center justify-center gap-2">
                          {test.cta} <ChevronRight className="w-4 h-4" />
                       </Link>
                    </div>
                 </div>
               ))}
             </div>
             
             {/* Previous Papers Table */}
             <div className="bg-white rounded-[24px] border border-slate-200/60 shadow-[0_2px_12px_rgba(0,0,0,0.03)] overflow-hidden">
                <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
                   <h3 className="text-[15px] font-bold text-slate-900">Previous Year Papers Vault</h3>
                   <Link href="/dashboard/pyq-archive" className="min-h-[44px] inline-flex items-center text-[11px] font-bold text-indigo-600 uppercase tracking-wider hover:text-indigo-800">View All ({PYQ_CATALOG.length})</Link>
                </div>
                <div className="divide-y divide-slate-100">
                   {vaultPapers.map((paper) => {
                     const isAttempted = completedIds.has(paper.id);
                     const durationLabel = `${neetPaperRules(paper.id, paper.count)?.minutes ?? 180} mins`;
                     return (
                       <Link
                         key={paper.id}
                         href={`/test-console/custom?c=${paper.id}&q=${paper.count}`}
                         className="flex items-center justify-between p-4 hover:bg-slate-50 transition-colors group gap-4"
                       >
                          <div className="flex items-center gap-4 min-w-0">
                             <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                               isAttempted
                                 ? "bg-emerald-50 text-emerald-600"
                                 : "bg-slate-100 text-slate-400 group-hover:bg-indigo-100 group-hover:text-indigo-600"
                             }`}>
                                {isAttempted ? <CheckCircle2 className="w-5 h-5" /> : <History className="w-5 h-5" />}
                             </div>
                             <div className="min-w-0">
                                <div className="text-[14px] font-bold text-slate-900 truncate">{paper.title}</div>
                                <div className="text-[12px] text-slate-500 truncate">
                                  {paper.subtitle}{paper.diagrams > 0 ? ` • ${paper.diagrams} figs` : ""}
                                </div>
                             </div>
                          </div>
                          <div className="flex items-center gap-4 sm:gap-8 shrink-0">
                             <div className="text-right hidden sm:block">
                                <div className="text-[13px] font-bold text-slate-900">{paper.exam} • {paper.count} Qs</div>
                                <div className="text-[11px] font-medium text-slate-500">{durationLabel}{isAttempted ? " • Attempted" : ""}</div>
                             </div>
                             <span className="text-[12px] font-bold text-indigo-600 border border-indigo-200 rounded-lg px-4 py-1.5 group-hover:bg-indigo-600 group-hover:text-white group-hover:border-indigo-600 transition-colors">
                               {isAttempted ? "Re-attempt" : "Start Paper"}
                             </span>
                          </div>
                       </Link>
                     );
                   })}
                </div>
             </div>
             
           </div>
           
           {/* Right Section: Archive Overview & Shortcuts */}
           <div className="flex flex-col gap-6">
              <div className="bg-slate-900 rounded-[24px] p-6 text-white overflow-hidden relative shadow-xl">
                 <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500 rounded-full blur-[60px] opacity-50 mix-blend-screen" />
                 <div className="relative z-10">
                    <div className="flex items-center gap-2 text-indigo-300 font-bold tracking-[0.15em] text-[11px] uppercase mb-4">
                       <Trophy className="w-3.5 h-3.5" /> Official PYQ Coverage
                    </div>
                    <div className="text-[32px] font-display font-bold leading-none mb-1">{PYQ_CATALOG.length} Papers</div>
                    <div className="text-[13px] text-slate-400 mb-6">2010–2026 official shifts with clean diagrams and solutions.</div>
                    
                    <div className="space-y-4">
                       <div>
                          <div className="flex justify-between text-[11px] font-bold mb-1.5">
                             <span className="text-slate-300">JEE Main & AIEEE Shifts</span>
                             <span className="text-white">{jeeCount}</span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-800 rounded-full">
                             <div className="h-full bg-cyan-400 rounded-full" style={{ width: '100%' }} />
                          </div>
                       </div>
                       <div>
                          <div className="flex justify-between text-[11px] font-bold mb-1.5">
                             <span className="text-slate-300">NEET & AIPMT Papers</span>
                             <span className="text-white">{neetCount}</span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-800 rounded-full">
                             <div className="h-full bg-emerald-400 rounded-full" style={{ width: '100%' }} />
                          </div>
                       </div>
                    </div>

                    <Link href="/dashboard/performance" className="mt-6 w-full min-h-[44px] py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-[12px] font-bold flex items-center justify-center gap-2 transition-colors">
                       View Performance Analytics <ChevronRight className="w-4 h-4" />
                    </Link>
                 </div>
              </div>
              
              <div className="bg-white rounded-[24px] border border-slate-200/60 p-6 shadow-sm">
                 <h3 className="text-[14px] font-bold text-slate-900 mb-4">Quick Practice Modes</h3>
                 <div className="space-y-3">
                    {[
                      { t: "Browse all 196 Official PYQ Shifts (2010–2026)", href: "/dashboard/pyq-archive", icon: Clock },
                      { t: "Chapter-wise Practice & Concept Drills", href: "/dashboard/tests", icon: Star },
                      { t: "Create a Custom Multi-Chapter Test", href: "/dashboard/custom-test", icon: BarChart2 }
                    ].map((item, i) => {
                       const Icon = item.icon;
                       return (
                         <Link key={i} href={item.href} className="flex gap-3 items-center p-3 rounded-[12px] bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 transition-colors group">
                           <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 shadow-sm flex items-center justify-center group-hover:border-indigo-200 group-hover:text-indigo-600 text-slate-400 transition-colors">
                             <Icon className="w-4 h-4" />
                           </div>
                           <span className="text-[12px] font-bold text-slate-700 group-hover:text-indigo-700 line-clamp-2 leading-snug">{item.t}</span>
                         </Link>
                       )
                    })}
                 </div>
              </div>
           </div>
           
        </div>
      </div>
    </DashboardShell>
  );
}
