"use client";

import React, { useEffect, useState, Suspense } from "react";
import { Clock, LayoutTemplate, AlertCircle, ChevronRight, Bookmark, X, Loader2 } from "lucide-react";
import { SubmitConfirm } from "@/components/exam/submit-confirm";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useExamStart } from "@/lib/hooks/useExamStart";
import { useAuth } from "@/lib/auth-context";
import { authenticatedFetch } from "@/lib/api";
import { TestQuestionView } from "@/components/exam/test-question-view";
import { ExamInstructionsModal } from "@/components/exam/exam-instructions-modal";
import { formatStopwatch } from "@/lib/exam-draft";
import { useExamTimingAndDraft } from "@/lib/hooks/useExamTimingAndDraft";


function CustomExamConsoleInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [data, setData] = useState<{ chapterName: string; subject: string; questions: any[]; examSessionId?: string } | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const access = useExamStart();
  const [hasStarted, setHasStarted] = useState(false);

  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const [customTestId, setCustomTestId] = useState(`tiered_0_tmp`);
  const tieredDraftKey = `tiered_${searchParams.get("tier") || "1"}_${searchParams.get("exam") || "JEE"}`;

  useEffect(() => {
    const tier = searchParams.get("tier");
    if (tier) {
      setCustomTestId(`tiered_${tier}_${Date.now()}`);
    }
  }, [searchParams]);

  useEffect(() => {
    const tier = searchParams.get("tier");
    const exam = searchParams.get("exam");

    if (!tier || !exam) {
      setLoading(false);
      return;
    }

    if (authLoading) return;
    const draft = loadDraft();
    if (draft && draft.data?.questions?.length) {
      setData(draft.data);
      setAnswers(draft.answers);
      setStatuses(draft.statuses);
      setCurrentIndex(draft.currentIndex);
      setTimeLeft(draft.timeLeft);
      hydrateQuestionTimes(draft.questionTimes);
      setHasStarted(true);
      setLoading(false);
      return;
    }
    setTimeLeft(10800); // 3 hours

    authenticatedFetch(`/api/exam/tiered?tier=${tier}&exam=${exam}`)
      .then(res => res.json())
      .then(json => {
        if (json.code === "FREE_TEST_USED") access.block();
        if (json.questions) {
          setData(json);
          const initialStatuses: any = {};
          json.questions.forEach((question: any, i: number) => {
            // using index as key backup if ID is not unique across mixed files
            const safeId = question.id + '_' + i;
            question._safeId = safeId;
            initialStatuses[safeId] = i === 0 ? "not_answered" : "not_visited";
          });
          setStatuses(initialStatuses);
        }
        setLoading(false);
      })
      .catch(e => {
        console.error(e);
        setLoading(false);
      });
  }, [searchParams, authLoading]);

  useEffect(() => {
    if (loading || !hasStarted) return;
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
  }, [loading, hasStarted]);

  const formatTime = (seconds: number) => {
    const min = Math.floor(seconds / 60);
    const sec = seconds % 60;
    return `${min.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  };

  const currentQ = data?.questions[currentIndex];
  // use the safeId
  const currentSafeId = currentQ?._safeId;

  const {
    currentQuestionSeconds,
    getQuestionTimes,
    loadDraft,
    hydrateQuestionTimes,
    clearDraft,
  } = useExamTimingAndDraft({
    draftKey: user?.uid + "_" + tieredDraftKey,
    activeKey: currentSafeId,
    isActive: !loading && !submitting && hasStarted,
    data,
    answers,
    statuses,
    currentIndex,
    timeLeft,
  });

  const handleOptionSelect = (optionId: string) => {
    setAnswers({ ...answers, [currentSafeId]: optionId });
  };

  const handleSaveAndNext = () => {
    const isAnswered = !!answers[currentSafeId];
    setStatuses(prev => ({
      ...prev,
      [currentSafeId]: isAnswered ? "answered" : "not_answered"
    }));

    if (currentIndex < data!.questions.length - 1) {
      const nextId = data!.questions[currentIndex + 1]._safeId;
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
      [currentSafeId]: "marked"
    }));
    if (currentIndex < data!.questions.length - 1) {
      const nextId = data!.questions[currentIndex + 1]._safeId;
      setStatuses(prev => ({
        ...prev,
        [nextId]: prev[nextId] === "not_visited" ? "not_answered" : prev[nextId]
      }));
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handleClearResponse = () => {
    const newAnswers = { ...answers };
    delete newAnswers[currentSafeId];
    setAnswers(newAnswers);
  };

  const jumpToQuestion = (index: number) => {
    const currentId = data!.questions[currentIndex]._safeId;
    if (statuses[currentId] === "not_visited") {
      setStatuses(prev => ({ ...prev, [currentId]: "not_answered" }));
    }
    setCurrentIndex(index);
    setIsPaletteOpen(false);
    const jumpId = data!.questions[index]._safeId;
    if (statuses[jumpId] === "not_visited") {
      setStatuses(prev => ({ ...prev, [jumpId]: "not_answered" }));
    }
  };

  const submitExam = async () => {
    if (!data || submitting) return;
    setSubmitting(true);

    try {
      const totalAllocatedTime = 10800;
      const timeUsed = Math.max(0, totalAllocatedTime - timeLeft);
      const safeTimes = getQuestionTimes();

      // Map _safeId answers back to original question IDs for server
      const serverAnswers: Record<string, string> = {};
      const serverTimes: Record<string, number> = {};
      data.questions.forEach((q: any) => {
        const userAns = answers[q._safeId];
        if (userAns) {
          serverAnswers[q.id] = userAns;
        }
        if (safeTimes[q._safeId] > 0) {
          serverTimes[q.id] = safeTimes[q._safeId];
        }
      });

      // Submit to server-side grading endpoint
      const res = await authenticatedFetch("/api/exam/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          examSessionId: (data as any).examSessionId,
          answers: serverAnswers,
          timeTaken: timeUsed,
          questionTimes: serverTimes,
        }),
      });

      const result = await res.json();
      if (result.code === "FREE_TEST_USED") { clearDraft(); access.block(); return; }
      if (!res.ok) {
        if (res.status === 409 || res.status === 410) clearDraft();
        throw new Error(result.error || "Submission failed");
      }

      clearDraft();

      // Store server-graded results for the results page
      localStorage.setItem(`test_results_${customTestId}`, JSON.stringify({
        chapterId: customTestId,
        chapterName: result.chapterName || "Custom Generation Drill",
        subject: result.subject || "Mixed Syllabus",
        questions: data.questions.map((q: any) => {
          const graded = result.gradedQuestions?.find((g: any) => g.id === q.id);
          return {
            ...q,
            id: q._safeId,
            answer: graded?.correctAnswer,
            explanation: graded?.explanation,
            ...(graded?.explanationImage && { explanationImage: graded.explanationImage }),
          };
        }),
        answers,
        questionTimes: safeTimes,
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

      if (result.freeTest) sessionStorage.setItem("freeTestResult", result.resultId);
      router.push(`/test-results/${customTestId}`);
    } catch (error: any) {
      console.error("Submission failed:", error);
      setSubmitError(error.message || "Failed to submit your test. Please check your connection.");
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "answered": return "bg-emerald-500 text-white border-emerald-600";
      case "not_answered": return "bg-rose-500 text-white border-rose-600";
      case "marked": return "bg-indigo-500 text-white border-indigo-600";
      case "not_visited":
      default: return "bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200";
    }
  };

  if (access.gate) return access.gate;
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white">
        <Loader2 className="w-12 h-12 text-rose-500 animate-spin mb-4" />
        <h2 className="font-display text-2xl font-bold tracking-widest">ABHYASCORE</h2>
        <p className="text-slate-400 mt-2 tracking-widest text-sm uppercase">Synthesizing Custom Test...</p>
      </div>
    );
  }

  if (!data || !searchParams.get("tier")) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center text-center p-4">
        <AlertCircle className="w-16 h-16 text-red-500 mb-4" />
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Invalid Configuration</h2>
        <p className="text-slate-500 mb-6 max-w-md">No valid chapters were selected or the questions could not be generated.</p>
        <Link href="/dashboard/tests">
          <button className="px-6 py-3 bg-slate-900 text-white font-bold rounded-xl shadow-lg">Return to Test Library</button>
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
        onStart={() => access.start(data.examSessionId, questions => {
          setData({ ...data, questions });
          setHasStarted(true);
        })}
        onCancel={() => router.back()}
        examTitle={`Tiered Simulation Mock — Tier ${searchParams.get("tier") || "1"}`}
        examLabel={searchParams.get("exam") === "NEET" ? "NEET Pattern" : "JEE Pattern"}
        questionCount={data.questions.length}
        durationMinutes={180}
      />

      {/* ─── Header ─── */}
      <header className="h-[calc(56px+env(safe-area-inset-top,0px))] md:h-[60px] pt-[env(safe-area-inset-top,0px)] md:pt-0 bg-slate-900 text-white flex items-center justify-between px-3 md:px-6 shrink-0 shadow-md relative z-20">
        <div className="flex items-center gap-3 md:gap-4 flex-1 min-w-0 pr-2">
          <div className="hidden md:flex w-8 h-8 bg-rose-500 rounded-md items-center justify-center shadow-inner shrink-0">
            <LayoutTemplate className="w-4 h-4 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-[13px] md:text-[14px] font-bold tracking-wide truncate">Tiered Simulation Mock</h1>
            <div className="text-[11px] text-rose-300 font-bold tracking-wider uppercase truncate">{searchParams.get("exam") === "NEET" ? "Physics • Chemistry • Biology" : "Physics • Chemistry • Mathematics"} • {data.questions.length} Qs</div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4 md:gap-6 shrink-0">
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

          <div className="px-4 md:px-8 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-[14px] md:text-[15px] font-display font-bold text-slate-900">Question {currentIndex + 1}</span>
              <span className="text-[12px] md:text-[13px] font-medium text-slate-400">of {data.questions.length}</span>
            </div>
            <div className="flex items-center gap-2 px-2.5 py-1 rounded bg-slate-200 text-slate-600 text-[11px] md:text-[11px] font-bold uppercase tracking-wider">
              Source: {currentQ?.chapterSource?.replace(/_/g, ' ')}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 md:p-8 custom-scrollbar relative z-0">
            <div className="max-w-3xl pb-6">
              <TestQuestionView
                question={currentQ}
                questionNumber={currentIndex + 1}
                selectedOptionId={answers[currentSafeId]}
                onSelectOption={handleOptionSelect}
              />
            </div>
          </div>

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

        {/* Right Side: Palette Window */}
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

          <div className="flex-1 overflow-y-auto p-5 custom-scrollbar">
            <div className="grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-5 gap-2">
              {data.questions.map((q: any, i: number) => {
                const status = statuses[q._safeId] || "not_visited";
                const isCurrent = currentIndex === i;

                const exam = searchParams.get("exam");
                let subjectHeader = null;
                if (exam === "NEET") {
                  if (i === 0) subjectHeader = "Physics";
                  if (i === 45) subjectHeader = "Chemistry";
                  if (i === 90) subjectHeader = "Biology";
                } else {
                  if (i === 0) subjectHeader = "Physics";
                  if (i === 30) subjectHeader = "Chemistry";
                  if (i === 60) subjectHeader = "Mathematics";
                }

                return (
                  <React.Fragment key={q._safeId}>
                    {subjectHeader && (
                      <div className="col-span-5 text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-4 mb-2 first:mt-0 border-b border-slate-200 pb-1">
                        {subjectHeader}
                      </div>
                    )}
                    <button
                      onClick={() => jumpToQuestion(i)}
                      className={`
                             w-full aspect-square rounded-md border flex items-center justify-center text-[13px] font-bold transition-all relative
                             ${getStatusColor(status)}
                             ${isCurrent ? 'ring-2 ring-offset-2 ring-indigo-500 scale-110 z-10 shadow-lg' : ''}
                           `}
                    >
                      {i + 1}
                    </button>
                  </React.Fragment>
                )
              })}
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

export default function CustomExamConsole() {
  return (
    <Suspense fallback={<div className="flex h-screen items-center justify-center text-slate-500 font-bold bg-slate-900 text-xl tracking-widest uppercase">Loading Core...</div>}>
      <CustomExamConsoleInner />
    </Suspense>
  )
}
