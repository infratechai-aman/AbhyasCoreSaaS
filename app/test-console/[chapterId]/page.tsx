"use client";

import React, { Suspense, useEffect, useState } from "react";
import { Clock, LayoutTemplate, AlertCircle, ChevronRight, Bookmark, X, PlayCircle, Loader2, Lock, Crown, ShieldAlert } from "lucide-react";
import { SubmitConfirm } from "@/components/exam/submit-confirm";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { usePremium } from "@/lib/hooks/usePremium";
import { authenticatedFetch } from "@/lib/api";
import { TestQuestionView } from "@/components/exam/test-question-view";
import { ExamInstructionsModal } from "@/components/exam/exam-instructions-modal";
import { formatStopwatch } from "@/lib/exam-draft";
import { useExamTimingAndDraft } from "@/lib/hooks/useExamTimingAndDraft";

function ExamConsoleInner({ chapterId }: { chapterId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, userData } = useAuth();
  const { canAttemptExam, canRepeatExam, remainingExamsToday, isPro } = usePremium();
  const rawMode = (searchParams.get("mode") || "mixed").toLowerCase();
  const modeParam = (["easy", "medium", "hard", "mixed"].includes(rawMode) ? rawMode : "mixed") as
    | "easy"
    | "medium"
    | "hard"
    | "mixed";
  const repeatKey = modeParam === "mixed" ? chapterId : `${chapterId}_${modeParam}`;
  
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [data, setData] = useState<{ chapterName: string; subject: string; questions: any[]; examSessionId?: string } | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [blockReason, setBlockReason] = useState("");
  
  const [currentIndex, setCurrentIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(3600); // 1 hour for 30 questions
  const [initialTime, setInitialTime] = useState(3600);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);
  
  // States: 'not_visited', 'not_answered', 'answered', 'marked'
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const examDraftKey = `chapter_${repeatKey}_${userData?.targetExam || "JEE"}`;

  useEffect(() => {
    // Check exam access before fetching
    if (!canAttemptExam) {
      setBlocked(true);
      setBlockReason("You have reached your daily exam limit (1 exam/day on Free plan). Upgrade to Pro for unlimited exams.");
      setLoading(false);
      return;
    }
    if (!canRepeatExam(repeatKey)) {
      setBlocked(true);
      setBlockReason("You have already attempted this exam. Free plan users cannot repeat exams. Upgrade to Pro for unlimited retakes.");
      setLoading(false);
      return;
    }

    // Set dynamic timer based on exam & difficulty mode
    const examTarget = userData?.targetExam || "JEE";
    const examTime = examTarget === "NEET" ? (modeParam === "mixed" ? 2700 : 1800) : 3600;
    setInitialTime(examTime);

    const existingDraft = loadDraft();
    if (existingDraft && existingDraft.data?.questions?.length) {
      setData(existingDraft.data);
      setAnswers(existingDraft.answers || {});
      setStatuses(existingDraft.statuses || {});
      setCurrentIndex(Math.min(existingDraft.currentIndex || 0, existingDraft.data.questions.length - 1));
      setTimeLeft(Math.max(10, existingDraft.timeLeft || examTime));
      hydrateQuestionTimes(existingDraft.questionTimes);
      setHasStarted(true);
      setRestoredDraft(true);
      setLoading(false);
      return;
    }

    setTimeLeft(examTime);

    // Fetch test data
    authenticatedFetch(`/api/exam/${chapterId}?exam=${examTarget}&mode=${modeParam}`)
      .then(res => res.json())
      .then(json => {
        if (json.questions) {
          setData({ ...json, examSessionId: json.examSessionId });
          if (typeof json.recommendedDurationSeconds === "number" && json.recommendedDurationSeconds > 0) {
            setInitialTime(json.recommendedDurationSeconds);
            setTimeLeft(json.recommendedDurationSeconds);
          }
          // Initialize statuses
          const initialStatuses: any = {};
          json.questions.forEach((q: any, i: number) => {
            initialStatuses[q.id] = i === 0 ? "not_answered" : "not_visited";
          });
          setStatuses(initialStatuses);
        }
        setLoading(false);
      })
      .catch(e => {
        console.error(e);
        setLoading(false);
      });
  }, [chapterId, repeatKey, modeParam, canAttemptExam, userData?.targetExam]);

  // Timer logic
  useEffect(() => {
    if (loading || submitting || !hasStarted) return;
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          submitExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [loading, submitting, hasStarted]);

  const formatTime = (seconds: number) => {
    const min = Math.floor(seconds / 60);
    const sec = seconds % 60;
    return `${min.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  };

  const currentQ = data?.questions[currentIndex];

  const {
    currentQuestionSeconds,
    getQuestionTimes,
    hydrateQuestionTimes,
    loadDraft,
    clearDraft,
  } = useExamTimingAndDraft({
    draftKey: examDraftKey,
    activeKey: currentQ?.id,
    isActive: !loading && !submitting && !blocked && hasStarted,
    data,
    answers,
    statuses,
    currentIndex,
    timeLeft,
  });

  const handleOptionSelect = (optionId: string) => {
    setAnswers({ ...answers, [currentQ.id]: optionId });
  };

  const handleSaveAndNext = () => {
    const isAnswered = !!answers[currentQ.id];
    setStatuses(prev => ({
      ...prev,
      [currentQ.id]: isAnswered ? "answered" : "not_answered"
    }));
    
    if (currentIndex < data!.questions.length - 1) {
      const nextId = data!.questions[currentIndex + 1].id;
      setStatuses(prev => ({
        ...prev,
        [nextId]: prev[nextId] === "not_visited" ? "not_answered" : prev[nextId]
      }));
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handleMarkForReview = () => {
    setStatuses(prev => ({
      ...prev,
      [currentQ.id]: "marked"
    }));
    if (currentIndex < data!.questions.length - 1) {
      const nextId = data!.questions[currentIndex + 1].id;
      setStatuses(prev => ({
        ...prev,
        [nextId]: prev[nextId] === "not_visited" ? "not_answered" : prev[nextId]
      }));
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handleClearResponse = () => {
    const newAnswers = { ...answers };
    delete newAnswers[currentQ.id];
    setAnswers(newAnswers);
  };

  const jumpToQuestion = (index: number) => {
    // Current Q status update before leaving if it's "not_answered" / "not_visited"
    const currentId = data!.questions[currentIndex].id;
    if (statuses[currentId] === "not_visited") {
       setStatuses(prev => ({...prev, [currentId]: "not_answered"}));
    }
    
    setCurrentIndex(index);
    
    setIsPaletteOpen(false);
    const jumpId = data!.questions[index].id;
    if (statuses[jumpId] === "not_visited") {
       setStatuses(prev => ({...prev, [jumpId]: "not_answered"}));
    }
  };

  const submitExam = async () => {
    if (!data || submitting) return;
    setSubmitting(true);

    try {
      const timeUsed = Math.max(0, initialTime - timeLeft);
      const qTimes = getQuestionTimes();

      // Submit to server-side grading endpoint (answers validated server-side)
      const res = await authenticatedFetch("/api/exam/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          examSessionId: (data as any).examSessionId,
          answers,
          timeTaken: timeUsed,
          questionTimes: qTimes,
        }),
      });

      const result = await res.json();

      if (!res.ok) {
        if (res.status === 409 || res.status === 410) clearDraft();
        throw new Error(result.error || "Submission failed");
      }

      clearDraft();

      // Store server-graded results for the results page
      localStorage.setItem(`test_results_${chapterId}`, JSON.stringify({
        chapterId: repeatKey,
        chapterName: result.chapterName,
        subject: result.subject,
        questions: data.questions.map((q: any) => {
          const graded = result.gradedQuestions?.find((g: any) => g.id === q.id);
          return {
            ...q,
            answer: graded?.correctAnswer,
            explanation: graded?.explanation,
            ...(graded?.explanationImage && { explanationImage: graded.explanationImage }),
          };
        }),
        answers,
        questionTimes: qTimes,
        correctCount: result.correctCount,
        wrongCount: result.wrongCount,
        skippedCount: result.skippedCount,
        totalScore: result.score,
        maxScore: result.maxScore,
        timeTaken: timeUsed,
        accuracy: (result.correctCount + result.wrongCount) > 0
          ? (result.correctCount / (result.correctCount + result.wrongCount)) * 100 : 0,
        resultId: result.resultId,
      }));

      router.push(`/test-results/${chapterId}`);
    } catch (error: any) {
      console.error("Submission failed:", error);
      setSubmitError(error.message || "Failed to submit your test. Please check your connection.");
    } finally {
      setSubmitting(false);
    }
  };

  // UI Status color config
  const getStatusColor = (status: string) => {
    switch(status) {
      case "answered": return "bg-emerald-500 text-white border-emerald-600";
      case "not_answered": return "bg-rose-500 text-white border-rose-600";
      case "marked": return "bg-indigo-500 text-white border-indigo-600";
      case "not_visited": 
      default: return "bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200";
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white">
         <Loader2 className="w-12 h-12 text-indigo-500 animate-spin mb-4" />
         <h2 className="font-display text-2xl font-bold tracking-widest">ABHYASCORE</h2>
         <p className="text-slate-400 mt-2 tracking-widest text-sm uppercase">Initializing Exam Environment...</p>
      </div>
    );
  }

  if (blocked) {
    return (
      <div className="min-h-screen bg-[#fafafc] flex flex-col items-center justify-center text-center p-6">
         <div className="relative mx-auto w-20 h-20 mb-6">
           <div className="absolute inset-0 bg-red-500/15 rounded-full blur-[30px] animate-pulse" />
           <div className="relative w-20 h-20 bg-gradient-to-br from-red-500 to-rose-600 rounded-[24px] flex items-center justify-center shadow-2xl shadow-red-600/25">
             <ShieldAlert className="w-9 h-9 text-white" />
           </div>
         </div>
         <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-[11px] font-bold tracking-[0.2em] uppercase mb-4">
           <Lock className="w-3.5 h-3.5" /> Exam Access Restricted
         </div>
         <h2 className="text-2xl font-display font-bold text-slate-900 mb-3 max-w-md">You cannot attempt this exam right now</h2>
         <p className="text-slate-500 text-[14px] max-w-md mb-8 leading-relaxed">{blockReason}</p>
         <div className="flex flex-col sm:flex-row gap-3">
           <Link href="/dashboard?checkout=Pro%20Monthly">
              <button className="px-8 py-3.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-bold rounded-2xl shadow-xl shadow-indigo-600/25 hover:scale-[1.02] transition-all flex items-center gap-2">
                <Crown className="w-5 h-5" /> Upgrade to Pro — ₹7 Trial
              </button>
            </Link>
           <Link href="/dashboard/tests">
             <button className="px-8 py-3.5 bg-white border border-slate-200 text-slate-700 font-bold rounded-2xl shadow-sm hover:bg-slate-50 transition-all">
               Back to Test Library
             </button>
           </Link>
         </div>
         {!isPro && (
           <p className="mt-5 text-[11px] text-slate-400 font-medium">Free plan: 1 exam/day • No repeats • Upgrade anytime</p>
         )}
      </div>
    );
  }

  if (!data || !data.questions.length) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center text-center p-4">
         <AlertCircle className="w-16 h-16 text-red-500 mb-4" />
         <h2 className="text-2xl font-bold text-slate-900 mb-2">Drill Initialization Failed</h2>
         <p className="text-slate-500 mb-6 max-w-md">The selected chapter dataset could not be parsed or was not found in the raw_questions directory.</p>
         <Link href="/dashboard/practice-mode">
           <button className="px-6 py-3 bg-slate-900 text-white font-bold rounded-xl shadow-lg">Return to Dashboard</button>
         </Link>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] w-full bg-[#fafafc] flex flex-col overflow-hidden font-sans selection:bg-indigo-100">
      
      {/* Submit Error Banner */}
      {submitError && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-[100] max-w-md w-full mx-auto">
          <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 backdrop-blur-xl">
            <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
            <p className="text-[13px] font-semibold flex-1">{submitError}</p>
            <button onClick={() => setSubmitError(null)} className="text-red-400 hover:text-red-600 shrink-0"><X className="w-4 h-4" /></button>
          </div>
        </div>
      )}

      {/* Pre-Exam Instructions Window */}
      <ExamInstructionsModal
        isOpen={!hasStarted}
        onStart={() => setHasStarted(true)}
        onCancel={() => router.back()}
        examTitle={data.chapterName}
        examLabel={`${data.subject} Chapter Test`}
        questionCount={data.questions.length}
        durationMinutes={Math.round(initialTime / 60)}
        sections={[{ name: data.subject, count: data.questions.length }]}
      />

      {/* ─── Header ─── */}
      <header className="h-[calc(56px+env(safe-area-inset-top,0px))] md:h-[60px] pt-[env(safe-area-inset-top,0px)] md:pt-0 bg-slate-900 text-white flex items-center justify-between px-3 md:px-6 shrink-0 shadow-md relative z-20">
         <div className="flex items-center gap-3 md:gap-4 flex-1 min-w-0 pr-2">
            <div className="hidden md:flex w-8 h-8 bg-indigo-500 rounded-md items-center justify-center shadow-inner shrink-0">
               <LayoutTemplate className="w-4 h-4 text-white" />
            </div>
            <div className="flex-1 min-w-0">
               <h1 className="text-[13px] md:text-[14px] font-bold tracking-wide truncate">{data.chapterName}</h1>
               <div className="text-[11px] text-indigo-300 font-bold tracking-wider uppercase truncate">{data.subject} Drill • {data.questions.length} Qs</div>
            </div>
         </div>
         
         <div className="flex items-center gap-2 sm:gap-4 md:gap-6 shrink-0">
            {restoredDraft && (
              <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 bg-emerald-900/60 border border-emerald-700 rounded-md text-[11px] font-bold text-emerald-200 uppercase tracking-wider">
                Draft Restored
              </div>
            )}
            <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-rose-900/50 border border-rose-700 rounded-md">
               <span className="text-[11px] font-bold text-rose-200 uppercase tracking-wider">Negative Marking active</span>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-slate-800/80 border border-slate-700 rounded-md text-[11px] font-bold text-slate-300" title="Time spent on current question">
               <span>Q: {formatStopwatch(currentQuestionSeconds)}</span>
            </div>
            <div className="flex items-center gap-1.5 md:gap-2 px-3 md:px-4 py-1.5 bg-slate-800 rounded-md md:rounded-lg border border-slate-700">
               <Clock className="w-3.5 h-3.5 md:w-4 md:h-4 text-emerald-400 animate-pulse" />
               <span className="font-display text-[15px] md:text-[18px] font-bold tracking-wider text-emerald-400">{formatTime(timeLeft)}</span>
            </div>
            <button onClick={() => setConfirmSubmit(true)} disabled={submitting} className="min-h-[44px] md:min-h-0 px-3.5 md:px-5 py-1.5 md:py-2 bg-rose-600 hover:bg-rose-500 transition-colors text-white text-[11px] md:text-[12px] font-bold uppercase tracking-widest rounded-md md:rounded-lg shadow-lg disabled:opacity-50 disabled:cursor-not-allowed">
               Submit
            </button>
         </div>
      </header>

      {/* ─── Main Content ─── */}
      <div className="flex flex-1 overflow-hidden relative">
        
        {/* Left Side: Question Panel */}
        <div className="flex-1 flex flex-col relative bg-white border-r border-slate-200 shadow-[20px_0_40px_rgba(0,0,0,0.02)] z-10">
           
           {/* Info Bar */}
           <div className="px-4 md:px-8 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 shrink-0">
              <div className="flex items-center gap-2">
                 <span className="text-[14px] md:text-[15px] font-display font-bold text-slate-900">Question {currentIndex + 1}</span>
                 <span className="text-[12px] md:text-[13px] font-medium text-slate-400">of {data.questions.length}</span>
              </div>
              <div className="flex items-center gap-2 px-2.5 py-1 rounded bg-slate-200 text-slate-600 text-[11px] md:text-[11px] font-bold uppercase tracking-wider">
                 Difficulty: {currentQ.difficulty}
              </div>
           </div>

           {/* Question Viewer */}
           <div className="flex-1 overflow-y-auto p-4 md:p-8 custom-scrollbar relative z-0">
              <div className="max-w-3xl pb-6">
                 <TestQuestionView
                   question={currentQ}
                   questionNumber={currentIndex + 1}
                   selectedOptionId={answers[currentQ.id]}
                   onSelectOption={handleOptionSelect}
                 />
              </div>
           </div>

           {/* Bottom Action Bar */}
           <div className="min-h-[64px] md:h-[70px] pb-[env(safe-area-inset-bottom,0px)] md:pb-0 bg-white border-t border-slate-200 px-3 md:px-8 flex items-center justify-between gap-2 shadow-[0_-10px_20px_rgba(0,0,0,0.02)] shrink-0 z-10 w-full">
              <div className="flex gap-2">
                 <button onClick={handleClearResponse} className="h-11 md:h-auto px-3.5 md:px-5 md:py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-[12px] md:text-[13px] font-bold transition-colors flex items-center gap-1.5 md:gap-2">
                    <X className="w-4 h-4 hidden sm:block" /> Clear
                 </button>
                 <button onClick={handleMarkForReview} className="h-11 md:h-auto px-3.5 md:px-5 md:py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 outline outline-1 outline-indigo-200 rounded-xl text-[12px] md:text-[13px] font-bold transition-colors flex items-center gap-1.5 md:gap-2 whitespace-nowrap">
                    <Bookmark className="w-4 h-4 hidden sm:block" /> Review
                 </button>
              </div>
              
              <div className="flex items-center gap-2">
                 <button onClick={() => setIsPaletteOpen(true)} aria-label="Question palette" className="lg:hidden h-11 w-11 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl flex items-center justify-center transition-colors">
                    <LayoutTemplate className="w-4 h-4 md:w-5 md:h-5" />
                 </button>
                 <button onClick={handleSaveAndNext} className="h-11 md:h-auto px-5 md:px-8 md:py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-[13px] md:text-[14px] font-bold tracking-wide shadow-lg shadow-emerald-600/20 transition-all hover:-translate-y-0.5 flex items-center gap-1.5 md:gap-2 whitespace-nowrap">
                    <span className="hidden sm:inline">Save & Next</span>
                    <span className="sm:hidden">Next</span>
                    <ChevronRight className="w-4 h-4" />
                 </button>
              </div>
           </div>
        </div>

        {/* Right Side: Palette Window Modal/Drawer */}
        {/* Backdrop for mobile */}
        {isPaletteOpen && (
          <div 
            className="fixed inset-0 z-[60] bg-slate-900/40 backdrop-blur-sm lg:hidden pointer-events-auto transition-opacity"
            onClick={() => setIsPaletteOpen(false)}
          />
        )}
        
        <div className={`
          fixed inset-x-0 bottom-0 max-h-[80dvh] rounded-t-[28px] overflow-hidden lg:overflow-visible lg:rounded-none lg:max-h-none z-[70] w-full lg:w-[320px] bg-slate-50 flex flex-col shrink-0 shadow-2xl lg:shadow-none transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]
          lg:translate-y-0 lg:static
          ${isPaletteOpen ? 'translate-y-0' : 'translate-y-full'}
        `}>
           {/* Legend */}
           <div className="p-4 md:p-5 border-b border-slate-200 bg-white relative">
              <div className="lg:hidden -mt-1.5 mb-3 flex justify-center"><span className="h-1.5 w-10 rounded-full bg-slate-300" /></div>
              <h3 className="text-[12px] md:text-[13px] font-bold text-slate-800 mb-4 uppercase tracking-wider pr-8">Question Palette</h3>
              <button 
                onClick={() => setIsPaletteOpen(false)} 
                aria-label="Close palette"
                className="lg:hidden absolute top-2 right-2 w-11 h-11 flex items-center justify-center bg-slate-100 text-slate-500 hover:bg-slate-200 rounded-full transition-colors"
              >
                 <X className="w-4 h-4" />
              </button>
              <div className="grid grid-cols-2 gap-y-3 gap-x-2">
                 <div className="flex items-center gap-2 text-[11px] font-medium text-slate-600">
                    <div className="w-4 h-4 rounded-sm bg-emerald-500 border border-emerald-600" /> Answered
                 </div>
                 <div className="flex items-center gap-2 text-[11px] font-medium text-slate-600">
                    <div className="w-4 h-4 rounded-sm bg-rose-500 border border-rose-600" /> Not Answered
                 </div>
                 <div className="flex items-center gap-2 text-[11px] font-medium text-slate-600">
                    <div className="w-4 h-4 rounded-sm bg-slate-100 border border-slate-300" /> Not Visited
                 </div>
                 <div className="flex items-center gap-2 text-[11px] font-medium text-slate-600">
                    <div className="w-4 h-4 rounded-sm bg-indigo-500 border border-indigo-600" /> Marked
                 </div>
              </div>
           </div>
           
           {/* Palette Grid */}
           <div className="flex-1 overflow-y-auto p-5 custom-scrollbar">
              <div className="grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-5 gap-2">
                 {data.questions.map((q, i) => {
                    const status = statuses[q.id] || "not_visited";
                    const isCurrent = currentIndex === i;
                    
                    return (
                      <button
                         key={q.id}
                         onClick={() => jumpToQuestion(i)}
                         className={`
                           w-full aspect-square rounded-md border flex items-center justify-center text-[13px] font-bold transition-all relative
                           ${getStatusColor(status)}
                           ${isCurrent ? 'ring-2 ring-offset-2 ring-indigo-500 scale-110 z-10 shadow-lg' : ''}
                         `}
                      >
                         {i + 1}
                      </button>
                    )
                 })}
              </div>
           </div>
           
           {/* User Profile Mini */}
           <div className="p-4 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] lg:pb-4 bg-white border-t border-slate-200 flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-600 rounded-full text-white font-bold flex items-center justify-center shrink-0">
                {(userData?.name || user?.displayName || "A").charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                 <div className="text-[13px] font-semibold text-slate-900 truncate">{userData?.name || user?.displayName || "Aspirant"}</div>
                 <div className="text-[11px] text-indigo-600 font-medium">{userData?.subscription?.plan && userData.subscription.plan !== "Free" ? "Pro student" : "Student"}</div>
              </div>
           </div>
        </div>

      </div>

      <SubmitConfirm
        open={confirmSubmit}
        submitting={submitting}
        statuses={statuses}
        answers={answers}
        total={data?.questions?.length ?? 0}
        timeLeft={timeLeft}
        onCancel={() => setConfirmSubmit(false)}
        onConfirm={async () => {
          await submitExam();
          setConfirmSubmit(false);
        }}
      />
    </div>
  );
}

export default function ExamConsole({ params }: { params: { chapterId: string } }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white">
          <Loader2 className="w-12 h-12 text-indigo-500 animate-spin mb-4" />
          <h2 className="font-display text-2xl font-bold tracking-widest">ABHYASCORE</h2>
          <p className="text-slate-400 mt-2 tracking-widest text-sm uppercase">Loading Exam Console...</p>
        </div>
      }
    >
      <ExamConsoleInner chapterId={params.chapterId} />
    </Suspense>
  );
}
