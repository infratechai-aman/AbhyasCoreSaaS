"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Target, Clock, Trophy, ChevronRight, LayoutGrid, Rocket, Bookmark, Shield, Flame, Lock, X, CheckCircle, AlertTriangle, Sparkles, History, BookOpen } from "lucide-react";
import { Syllabus, SubjectSyllabus } from "@/lib/syllabus";
import { useAuth } from "@/lib/auth-context";

export default function TestsPage() {
  const router = useRouter();
  const { userData } = useAuth();
  const [activeClass, setActiveClass] = useState<keyof typeof Syllabus>("Class11");
  const [activeSubject, setActiveSubject] = useState<keyof SubjectSyllabus>("Physics");
  const [showUniverseModal, setShowUniverseModal] = useState(false);
  const universeDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = universeDialog.current;
    if (!showUniverseModal || !dialog) return;
    // The native top layer sits above the fixed tab bar and traps focus.
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      root.style.overflow = previousOverflow;
    };
  }, [showUniverseModal]);

  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const targetExam = userData?.targetExam || "JEE";
  const latestPaperYear = targetExam === "NEET" ? 2025 : 2026;
  const totalMaxTierPassed = userData?.maxTierPassed || 0;
  
  const handleTieredMock = (level: number, isUniverse?: boolean) => {
    if (isUniverse) {
      setShowUniverseModal(true);
      return;
    }
    if (level > totalMaxTierPassed + 1) return;
    router.push(`/test-console/tiered?tier=${level}&exam=${targetExam}`);
  };
  const allSubjects = Object.keys(Syllabus.Class11) as Array<keyof SubjectSyllabus>;
  const allowedSubjects = allSubjects.filter(sub => {
    if (targetExam === "JEE" && sub === "Biology") return false;
    if (targetExam === "NEET" && sub === "Mathematics") return false;
    return true;
  });

  // Ensure activeSubject is valid for the current track
  useEffect(() => {
    if (allowedSubjects.length > 0 && !allowedSubjects.includes(activeSubject)) {
      setActiveSubject(allowedSubjects[0]);
    }
  }, [activeSubject, allowedSubjects]);

  const syllabusData = Syllabus[activeClass][activeSubject];

  return (
    <DashboardShell>
      <div className="flex flex-col h-full bg-[var(--app-bg)] md:bg-[#fafafc] px-4 pt-2 pb-4 md:p-8">
        
        {/* Header */}
        <div className="mb-6 md:mb-10 max-w-2xl">
          <div className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-[11px] font-bold tracking-[0.2em] uppercase mb-4 shadow-sm">
             <Target className="w-3.5 h-3.5" /> Official Exam Patterns
          </div>
          <h1 className="text-[24px] md:text-[32px] font-display font-bold text-slate-900 tracking-tight leading-tight md:leading-none mb-2 md:mb-3">Test Library</h1>
          <p className="text-slate-500 text-[14px]">
            Simulate the actual examination environment. Mocks are generated using historical data and proper marking schemes.
          </p>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setShowUniverseModal(true)}
            className="tap mt-4 flex min-h-[48px] w-full items-center gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50 px-4 text-sm font-semibold text-indigo-700 md:hidden"
          >
            <History className="h-4 w-4" aria-hidden />
            Previous year papers &amp; PYQs
            <ChevronRight className="ml-auto h-4 w-4" aria-hidden />
          </button>
        </div>

        {/* Global Full Syllabus Mocks */}
        <div className="mb-8">
            <h3 className="font-display text-[20px] font-bold text-slate-900 mb-5 flex items-center gap-2">
               <Rocket className="w-5 h-5 text-indigo-600" /> Full Syllabus Simulations
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-8">
              {targetExam === "JEE" ? (
                // JEE Full Mock Card
                <div onClick={() => setToast({ message: "Full Grand Simulations are currently being populated. Check back within 48 hours!", type: "success" })} className="relative bg-slate-900 text-white rounded-[24px] p-6 shadow-xl overflow-hidden group cursor-pointer hover:shadow-2xl transition-all">
                  <div className="absolute -right-8 -top-8 w-40 h-40 bg-indigo-500 rounded-full blur-[50px] opacity-30 group-hover:opacity-50 transition-all" />
                  
                  <div className="flex justify-between items-start mb-6 relative z-10">
                     <div className="bg-white/10 border border-white/20 backdrop-blur-md px-3 py-1.5 rounded-lg text-[11px] font-bold tracking-widest uppercase">
                       JEE Main Pattern
                     </div>
                     <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center">
                        <Trophy className="w-5 h-5 text-white" />
                     </div>
                  </div>
                  
                  <div className="relative z-10">
                     <h4 className="text-[24px] font-bold mb-2">Grand JEE Simulation</h4>
                     <p className="text-[13px] text-slate-400 mb-6 max-w-[85%]">
                       Full syllabus mock covering Physics, Chemistry, and Mathematics identically modeled after NTA guidelines.
                     </p>
                     
                     <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-6 text-[12px] font-semibold text-slate-300">
                        <div className="flex items-center gap-2"><Clock className="w-4 h-4 text-emerald-400" /> 180 Mins</div>
                        <div className="flex items-center gap-2"><LayoutGrid className="w-4 h-4 text-emerald-400" /> 90 Questions</div>
                        <div className="flex items-center gap-2"><Target className="w-4 h-4 text-emerald-400" /> 300 Marks</div>
                     </div>
                     
                     <div className="flex items-center justify-between border-t border-white/10 pt-4">
                        <span className="text-[11px] font-medium text-slate-400">Marking: +4 (Correct), -1 (Incorrect)</span>
                        <span aria-hidden="true" className="flex items-center justify-center w-8 h-8 rounded-full bg-white text-slate-900 hover:scale-110 transition-transform">
                          <ChevronRight className="w-4 h-4" />
                        </span>
                     </div>
                  </div>
                </div>
              ) : (
                // NEET Full Mock Card
                <div onClick={() => setToast({ message: "Full Grand Simulations are currently being populated. Check back within 48 hours!", type: "success" })} className="relative bg-slate-900 text-white rounded-[24px] p-6 shadow-xl overflow-hidden group cursor-pointer hover:shadow-2xl transition-all">
                  <div className="absolute -right-8 -top-8 w-40 h-40 bg-emerald-500 rounded-full blur-[50px] opacity-30 group-hover:opacity-50 transition-all" />
                  
                  <div className="flex justify-between items-start mb-6 relative z-10">
                     <div className="bg-white/10 border border-white/20 backdrop-blur-md px-3 py-1.5 rounded-lg text-[11px] font-bold tracking-widest uppercase text-emerald-400">
                       NEET (UG) Pattern
                     </div>
                     <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center">
                        <Trophy className="w-5 h-5 text-white" />
                     </div>
                  </div>
                  
                  <div className="relative z-10">
                     <h4 className="text-[24px] font-bold mb-2">Grand NEET Simulation</h4>
                     <p className="text-[13px] text-slate-400 mb-6 max-w-[85%]">
                       Full syllabus mock covering Physics, Chemistry, and Biology identically modeled after NTA guidelines.
                     </p>
                     
                     <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-6 text-[12px] font-semibold text-slate-300">
                        <div className="flex items-center gap-2"><Clock className="w-4 h-4 text-emerald-400" /> 180 Mins</div>
                        <div className="flex items-center gap-2"><LayoutGrid className="w-4 h-4 text-emerald-400" /> 180 Questions</div>
                        <div className="flex items-center gap-2"><Target className="w-4 h-4 text-emerald-400" /> 720 Marks</div>
                     </div>
                     
                     <div className="flex items-center justify-between border-t border-white/10 pt-4">
                        <span className="text-[11px] font-medium text-slate-400">Marking: +4 (Correct), -1 (Incorrect), Attempt 180</span>
                        <span aria-hidden="true" className="flex items-center justify-center w-8 h-8 rounded-full bg-white text-slate-900 hover:scale-110 transition-transform">
                          <ChevronRight className="w-4 h-4" />
                        </span>
                     </div>
                  </div>
                </div>
              )}
            </div>

            {/* Tiered Mock Series - Horizontal Scroll */}
            <div className="mb-12">
                 <h3 className="font-display text-[20px] font-bold text-slate-900 mb-5 flex items-center gap-2">
                    <Shield className="w-5 h-5 text-indigo-600" /> Tiered Mock Series
                 </h3>
                 <div className="overflow-x-auto pb-6 custom-scrollbar -mx-4 px-4 md:mx-0 md:px-0">
                    <div className="flex gap-4 w-max">
                      {[
                        { level: 1, name: "Foundation Mock I",    difficulty: "Easy",     desc: "Warm-up level. NCERT-based conceptual questions to build exam temperament.", glow: "bg-emerald-500", badge: "text-emerald-700 bg-emerald-100" },
                        { level: 2, name: "Foundation Mock II",   difficulty: "Easy",     desc: "Slightly elevated NCERT+ problems. Builds confidence before harder papers.", glow: "bg-emerald-500", badge: "text-emerald-700 bg-emerald-100" },
                        { level: 3, name: "Momentum Mock III",    difficulty: "Moderate", desc: "Mixed difficulty. Matches the average NTA paper with standard traps.", glow: "bg-sky-500", badge: "text-sky-700 bg-sky-100" },
                        { level: 4, name: "Momentum Mock IV",     difficulty: "Moderate", desc: "Application-heavy questions testing multi-concept integration.", glow: "bg-sky-500", badge: "text-sky-700 bg-sky-100" },
                        { level: 5, name: "Challenger Mock V",    difficulty: "Hard",     desc: "Above-average difficulty. Designed to push your speed and accuracy limits.", glow: "bg-indigo-500", badge: "text-indigo-700 bg-indigo-100" },
                        { level: 6, name: "Challenger Mock VI",   difficulty: "Hard",     desc: "Tricky numeric-type and assertion-reason questions. Real exam pressure.", glow: "bg-indigo-500", badge: "text-indigo-700 bg-indigo-100" },
                        { level: 7, name: "Elite Mock VII",       difficulty: "Advanced", desc: "Advanced-level cross-topic problems. Only for serious contenders.", glow: "bg-violet-500", badge: "text-violet-700 bg-violet-100" },
                        { level: 8, name: "Elite Mock VIII",      difficulty: "Advanced", desc: "Paragraph-based and matching questions modeled after the hardest national patterns.", glow: "bg-violet-500", badge: "text-violet-700 bg-violet-100" },
                        { level: 9, name: "Apex Simulation IX",   difficulty: "Extreme",  desc: "Top 1% difficulty. Designed to simulate the hardest possible exam paper.", glow: "bg-rose-500", badge: "text-rose-700 bg-rose-100" },
                        { level: 10, name: "Apex Simulation X",   difficulty: "Extreme",  desc: "The ultimate stress test. If you conquer this, you conquer the exam.", glow: "bg-rose-500", badge: "text-rose-700 bg-rose-100" },
                        { level: 11, name: "PYQs Universe",       difficulty: "100+ PYQs • Multi-Mode", desc: "100+ PYQ marathons, mixed practice and full papers from the archive.", glow: "bg-amber-500", badge: "text-amber-800 bg-amber-100", isUniverse: true },
                      ].map((mock) => {
                        const isUniverse = Boolean((mock as any).isUniverse);
                        const isLocked = !isUniverse && mock.level > totalMaxTierPassed + 1;
                        return (
                        <div key={mock.level} onClick={() => handleTieredMock(mock.level, isUniverse)} className={`relative rounded-[20px] p-5 overflow-hidden group w-[min(300px,calc(100vw-32px))] shrink-0 flex flex-col min-h-[200px] ${isUniverse ? 'bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 border border-indigo-500/40 text-white cursor-pointer shadow-lg hover:border-amber-400 hover:shadow-xl transition-all' : `bg-white border border-slate-200 text-slate-800 ${isLocked ? 'cursor-not-allowed opacity-75' : 'cursor-pointer shadow-sm hover:border-indigo-400 hover:shadow-lg transition-all'}`}`}>
                          <div className={`absolute -right-10 -top-10 w-24 h-24 ${mock.glow} rounded-full blur-[40px] ${isUniverse ? 'opacity-25 group-hover:opacity-40' : 'opacity-10 group-hover:opacity-20'} transition-all pointer-events-none`} />
                          
                          <div className="flex justify-between items-start mb-3 relative z-10">
                             <div className={`px-2.5 py-1 rounded-md text-[11px] font-bold tracking-wider uppercase border ${isUniverse ? 'border-amber-400/30 bg-amber-500/20 text-amber-300' : `border-white/50 ${mock.badge}`}`}>
                               {mock.difficulty}
                             </div>
                             <div className={`w-7 h-7 rounded-md flex items-center justify-center text-[12px] font-bold ${isUniverse ? 'bg-white/10 border border-white/20 text-amber-300' : `bg-slate-50 border border-slate-100 text-slate-400 ${!isLocked ? 'group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors' : ''}`}`}>
                                {isLocked ? <Lock className="w-3.5 h-3.5" /> : `#${mock.level}`}
                             </div>
                          </div>
                          
                          <div className="relative z-10 flex-1 flex flex-col">
                             <h4 className={`text-[16px] font-bold mb-1.5 leading-tight ${isUniverse ? 'text-white' : 'text-slate-900'}`}>{mock.name}</h4>
                             <p className={`text-[11px] leading-relaxed mb-auto line-clamp-2 ${isUniverse ? 'text-slate-300' : 'text-slate-500'}`}>
                               {mock.desc}
                             </p>
                             
                             <div className={`flex items-center justify-between border-t pt-3 mt-4 ${isUniverse ? 'border-white/10' : 'border-slate-100'}`}>
                                <div className={`flex items-center gap-3 text-[11px] font-bold ${isUniverse ? 'text-indigo-200' : 'text-slate-400'}`}>
                                   <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {isUniverse ? '100+ Qs' : '180M'}</span>
                                   <span className="flex items-center gap-1"><Target className="w-3 h-3" /> {isUniverse ? '3 Modes' : (targetExam === "NEET" ? "720" : "300")}</span>
                                </div>
                                <span aria-hidden="true" className={`flex items-center justify-center w-6 h-6 rounded-full transition-all shadow-sm ${isUniverse ? 'bg-amber-400 text-slate-950 group-hover:scale-110' : isLocked ? 'bg-slate-100 text-slate-400' : 'bg-slate-50 text-slate-400 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                                  <ChevronRight className="w-3 h-3" />
                                </span>
                             </div>
                          </div>
                        </div>
                      )})}
                    </div>
                 </div>
              </div>

            {/* Custom Exam Builder Entry */}
            <div className="mb-14">
               <h3 className="font-display text-[20px] font-bold text-slate-900 mb-5 flex items-center gap-2">
                  <Flame className="w-5 h-5 text-rose-500" /> Custom DIY Examinations
               </h3>
               <Link href="/dashboard/custom-test" className="block">
                 <div className="relative bg-[#1e1e2f] text-white rounded-[24px] p-6 md:p-8 shadow-xl overflow-hidden group hover:shadow-2xl hover:shadow-indigo-500/10 transition-all border border-indigo-500/10">
                    <div className="absolute top-0 right-0 w-1/2 h-full bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.15),transparent_60%)] pointer-events-none" />
                    <div className="absolute bottom-0 left-10 w-32 h-32 bg-rose-500/10 rounded-full blur-[40px] pointer-events-none" />
                    
                    <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
                       <div>
                         <div className="bg-rose-500 text-white px-3 py-1 rounded-full text-[11px] font-bold tracking-widest uppercase mb-4 inline-block shadow-[0_0_15px_rgba(244,63,94,0.4)] animate-pulse">
                           Beta Feature
                         </div>
                         <h4 className="text-[24px] md:text-[28px] font-display font-bold mb-3 tracking-tight">Custom Exam Builder</h4>
                         <p className="text-[13px] md:text-[14px] text-slate-400 max-w-xl leading-relaxed">
                           Mix and match specific chapters across Physics, Chemistry, and Math. Set your own question count and time limit to target your exact weaknesses dynamically.
                         </p>
                       </div>
                       
                       <div className="shrink-0 w-full md:w-auto">
                         <button className="w-full md:w-auto bg-white text-slate-900 px-8 py-3.5 rounded-xl text-[13px] font-bold hover:bg-slate-100 transition-colors shadow-lg flex items-center justify-center gap-2 hover:scale-[1.02]">
                           Create Test Now <ChevronRight className="w-4 h-4" />
                         </button>
                       </div>
                    </div>
                 </div>
               </Link>
            </div>
        </div>

        {/* Micro Chapter Tests Section */}
        <div>
           <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
              <div>
                <h3 className="font-display text-[20px] font-bold text-slate-900 mb-1 flex flex-wrap items-center gap-2">
                   <Bookmark className="w-5 h-5 text-indigo-600" /> Chapter-wise Mocks
                   <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70 uppercase tracking-wider">
                     Easy · Medium · Hard · Mixed
                   </span>
                </h3>
                <p className="text-[12px] text-slate-500">
                  16,222 topic questions across 125 chapters — launch balanced Mixed mocks or target pure Easy, Medium, or Hard difficulty drills.
                </p>
              </div>
              
              {/* Class Toggle */}
              <div className="overflow-x-auto -mx-1 px-1 scrollbar-hide">
                <div className="flex items-center gap-1 bg-white p-1 rounded-2xl border border-slate-200/60 shadow-sm w-max shrink-0">
                  {["Class11", "Class12"].map((cls) => (
                    <button
                      key={cls}
                      onClick={() => setActiveClass(cls as any)}
                      className={`min-h-[44px] px-6 py-2 rounded-xl text-[12px] font-bold transition-all ${
                        activeClass === cls 
                          ? 'bg-indigo-600 text-white shadow-md' 
                          : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      {cls === "Class11" ? "Class XI" : "Class XII"}
                    </button>
                  ))}
                </div>
              </div>
           </div>

            {/* Modern Tabs for Subject — Color-Coded by Subject */}
            <div className="overflow-x-auto -mx-1 px-1 scrollbar-hide">
              <div className="flex items-center gap-2 mb-8 bg-white p-1.5 rounded-2xl border border-slate-200/60 shadow-sm w-max">
                 {allowedSubjects.map((sub) => {
                   const subjectConfig: Record<string, { color: string; activeColor: string; icon: string }> = {
                     Physics: { color: "text-blue-600", activeColor: "bg-blue-600", icon: "⚡" },
                     Chemistry: { color: "text-emerald-600", activeColor: "bg-emerald-600", icon: "🧪" },
                     Mathematics: { color: "text-violet-600", activeColor: "bg-violet-600", icon: "📐" },
                     Biology: { color: "text-rose-600", activeColor: "bg-rose-600", icon: "🧬" },
                   };
                   const config = subjectConfig[sub] || { color: "text-slate-600", activeColor: "bg-slate-900", icon: "📘" };
                   
                   return (
                     <button
                        key={sub}
                        onClick={() => setActiveSubject(sub)}
                        className={`min-h-[44px] px-6 py-2.5 rounded-xl text-[13px] font-bold transition-all duration-300 flex items-center gap-2 ${
                          activeSubject === sub 
                            ? `${config.activeColor} text-white shadow-md` 
                            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                        }`}
                     >
                        <span className={`text-[14px] ${activeSubject === sub ? '' : 'grayscale opacity-60'} transition-all`}>{config.icon}</span>
                        {sub}
                     </button>
                   );
                 })}
              </div>
            </div>

           {/* Square Practice Grid Layout */}
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
             {syllabusData.map((chapter) => {
               const isAvailable = chapter.hasData;
               const displayMarks = targetExam === "JEE" ? "100" : "180";
               const maxQ = targetExam === "JEE" ? "25" : "45";
               const timeMins = targetExam === "JEE" ? "60" : "45";
               const modeQ = targetExam === "JEE" ? "25" : "30";
               const slug = chapter.file?.replace(".xml", "") || "";

               return (
                 <div 
                   key={chapter.name} 
                   className={`bg-white rounded-[20px] p-6 text-left transition-all relative overflow-hidden group flex flex-col min-h-[245px] ${
                     isAvailable 
                       ? 'border border-slate-200/60 shadow-[0_2px_12px_rgba(0,0,0,0.02)] hover:border-indigo-300 hover:shadow-xl hover:shadow-indigo-500/10 hover:-translate-y-1' 
                       : 'border border-slate-100 bg-slate-50/50 opacity-70'
                   }`}
                 >
                    {isAvailable && (
                      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 to-cyan-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                    )}
                    
                    <div className="flex justify-between items-start mb-4">
                      <div className="text-[11px] font-bold uppercase tracking-[0.15em] text-slate-400">
                        Ch {chapter.chapterNumber}
                      </div>
                      {isAvailable && (
                        <div className="text-[11px] font-semibold text-slate-400">
                          {modeQ} Qs/mode
                        </div>
                      )}
                    </div>
                    
                    <h3 className={`text-[15px] font-bold leading-snug mb-2 ${isAvailable ? 'text-slate-900' : 'text-slate-500'}`}>
                      {chapter.name}
                    </h3>
                    
                    {isAvailable ? (
                      <div className="mt-auto space-y-2.5">
                        <div className="flex justify-between items-center text-[11px] font-medium text-slate-500">
                           <span className="flex items-center gap-1"><LayoutGrid className="w-3.5 h-3.5" /> {maxQ} Qs Mixed</span>
                           <span className="flex items-center gap-1"><Target className="w-3.5 h-3.5" /> {displayMarks}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <Link
                            href={`/test-console/${slug}?mode=easy`}
                            className="min-h-[44px] inline-flex items-center justify-center py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white text-[11px] font-bold border border-emerald-200/70 transition-colors"
                          >
                            Easy
                          </Link>
                          <Link
                            href={`/test-console/${slug}?mode=medium`}
                            className="min-h-[44px] inline-flex items-center justify-center py-1.5 rounded-lg bg-sky-50 hover:bg-sky-600 text-sky-700 hover:text-white text-[11px] font-bold border border-sky-200/70 transition-colors"
                          >
                            Medium
                          </Link>
                          <Link
                            href={`/test-console/${slug}?mode=hard`}
                            className="min-h-[44px] inline-flex items-center justify-center py-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-[11px] font-bold border border-rose-200/70 transition-colors"
                          >
                            Hard
                          </Link>
                        </div>
                        <Link href={`/test-console/${slug}?mode=mixed`} className="block w-full">
                          <button className="flex items-center justify-between w-full min-h-[44px] py-2.5 px-4 bg-indigo-50/50 text-indigo-700 group-hover:bg-indigo-600 group-hover:text-white transition-colors font-bold text-[12px] rounded-xl cursor-pointer">
                             <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Mixed ({timeMins}m)</span>
                             <ChevronRight className="w-4 h-4" />
                          </button>
                        </Link>
                      </div>
                    ) : (
                      <div className="mt-auto">
                         <div className="text-[11px] font-semibold text-slate-400 bg-slate-100/50 px-3 py-1.5 rounded-lg inline-block">
                           Coming Soon
                         </div>
                      </div>
                    )}
                 </div>
               )
             })}
           </div>
        </div>
        
      </div>
      {showUniverseModal && (
        <dialog
          ref={universeDialog}
          aria-labelledby="pyq-universe-heading"
          className="pyq-universe m-auto w-full max-w-2xl overflow-hidden rounded-[24px] bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/65 backdrop:backdrop-blur-sm"
          onCancel={() => setShowUniverseModal(false)}
          onClick={e => { if (e.target === e.currentTarget) setShowUniverseModal(false); }}
        >
          <div className="flex max-h-[inherit] flex-col">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 py-2 pl-4 pr-3 sm:pl-6">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" /> Tier #11 • PYQs Universe
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowUniverseModal(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div data-pyq-scroll className="min-h-0 space-y-4 overflow-y-auto overscroll-contain custom-scrollbar p-4 sm:p-6">
              <div>
                <h3 id="pyq-universe-heading" className="text-xl font-display font-bold leading-tight">
                  Choose Your PYQs Universe Mode ({targetExam})
                </h3>
                <p className="text-[13px] text-slate-600 mt-1">
                  Practise {targetExam} questions in a timed set, or browse full papers and chapter-wise PYQs.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3">
                <button
                  type="button"
                  onClick={() => router.push(`/test-console/custom?pyqUniverse=all&exam=${targetExam}&q=100`)}
                  className="text-left p-4 rounded-2xl border border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50 hover:border-indigo-400 transition-all flex items-center justify-between gap-4 group"
                >
                  <div>
                    <div className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider mb-0.5">
                      Mode 1 • 100 Real PYQs (2010–{latestPaperYear})
                    </div>
                    <div className="text-[15px] font-bold text-slate-900">100-PYQ Mega Marathon</div>
                    <div className="text-[12px] text-slate-500">
                      Full subject-balanced 100-question marathon drawn randomly across all official {targetExam} papers.
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-indigo-600 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </button>

                <button
                  type="button"
                  onClick={() => router.push(`/test-console/custom?pyqUniverse=hybrid&exam=${targetExam}&q=120`)}
                  className="text-left p-4 rounded-2xl border border-amber-200 bg-amber-50/50 hover:bg-amber-50 hover:border-amber-400 transition-all flex items-center justify-between gap-4 group"
                >
                  <div>
                    <div className="text-[11px] font-bold text-amber-800 uppercase tracking-wider mb-0.5">
                      Mode 2 • 120 Qs (PYQs + Mock Bank Fusion)
                    </div>
                    <div className="text-[15px] font-bold text-slate-900">120-Question PYQ × Mock Fusion</div>
                    <div className="text-[12px] text-slate-500">
                      Combines high-yield official PYQs with medium & hard chapter mock questions in one marathon.
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-amber-700 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </button>

                <button
                  type="button"
                  onClick={() => router.push(`/test-console/custom?pyqUniverse=recent&exam=${targetExam}&q=100`)}
                  className="text-left p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50 hover:border-emerald-400 transition-all flex items-center justify-between gap-4 group"
                >
                  <div>
                    <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider mb-0.5">
                      Mode 3 • 100 Qs (2022–{latestPaperYear})
                    </div>
                    <div className="text-[15px] font-bold text-slate-900">Recent Years NTA Shift Surge</div>
                    <div className="text-[12px] text-slate-500">
                      Practise recent exam questions, diagrams and numericals.
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-emerald-600 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </div>

              <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between text-[13px] [&>a]:min-h-[44px]">
                <Link
                  href="/dashboard/pyq-archive"
                  className="inline-flex items-center gap-1.5 font-bold text-slate-600 hover:text-indigo-600"
                >
                  <History className="w-3.5 h-3.5" /> Browse all {targetExam} papers
                </Link>
                <Link
                  href="/dashboard/pyq-archive?mode=chapters"
                  className="inline-flex items-center gap-1.5 font-bold text-indigo-600 hover:text-indigo-500"
                >
                  <BookOpen className="w-3.5 h-3.5" /> Open chapter-wise PYQs
                </Link>
              </div>
            </div>
          </div>
        </dialog>
      )}
      {toast && (
        <div className={`fixed z-[200] flex items-center gap-3 rounded-2xl shadow-2xl border backdrop-blur-xl max-w-md
          bottom-20 left-4 right-4 px-4 py-3
          md:bottom-auto md:top-6 md:left-auto md:right-6 md:px-5 md:py-4
          ${toast.type === "success" ? "bg-emerald-50/95 border-emerald-200 text-emerald-900" : "bg-red-50/95 border-red-200 text-red-900"}
        `}>
          {toast.type === "success" ? (
            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
          )}
          <p className="text-[13px] font-semibold leading-snug flex-1">{toast.message}</p>
          <button onClick={() => setToast(null)} className="shrink-0 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </DashboardShell>
  );
}
