"use client";

import { FormulaText } from "@/components/ui/formula-text";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useAuth } from "@/lib/auth-context";
import type { Flashcard } from "@/lib/flashcard-data";
import {
  buildFormulaQuizQuestion,
  generateFormulaQuiz,
  getAllFlashcards,
  getBlitzHighScore,
  loadStarredFlashcards,
  saveBlitzHighScore,
  saveStarredFlashcards,
  type FormulaQuizQuestion,
} from "@/lib/flashcard-utils";
import { recordArcadeScore } from "@/lib/games-data";
import { shuffleArray } from "@/lib/exam-utils";
import {
  Gamepad2,
  Flame,
  Timer,
  Target,
  Trophy,
  Star,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Zap,
  ArrowLeft,
  ChevronRight,
  Sparkles,
} from "lucide-react";

type GameMode = "BLITZ" | "TEST";
type ScopeSubject = "ALL" | "Physics" | "Chemistry" | "Mathematics" | "Biology";
type QuizDirection = "mixed" | "forward" | "reverse";

interface AttemptRecord {
  question: FormulaQuizQuestion;
  selectedOptionId: string;
  isCorrect: boolean;
}

export default function FormulaBlitzPage() {
  const { userData } = useAuth();
  const targetExam: "JEE" | "NEET" = userData?.targetExam === "NEET" ? "NEET" : "JEE";

  const [scopeSubject, setScopeSubject] = useState<ScopeSubject>("ALL");
  const [selectedTopic, setSelectedTopic] = useState<string>("ALL");
  const [directionMode, setDirectionMode] = useState<QuizDirection>("mixed");

  const [phase, setPhase] = useState<"SETUP" | "PLAYING" | "SUMMARY">("SETUP");
  const [gameMode, setGameMode] = useState<GameMode>("BLITZ");

  // Active Game State
  const [questions, setQuestions] = useState<FormulaQuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [startedAt, setStartedAt] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [feedback, setFeedback] = useState<{
    selectedId: string;
    isCorrect: boolean;
  } | null>(null);
  const [history, setHistory] = useState<AttemptRecord[]>([]);
  const [bestScore, setBestScore] = useState(0);
  const [starredIds, setStarredIds] = useState<Set<string>>(new Set());

  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const allExamCards = useMemo(() => getAllFlashcards(targetExam), [targetExam]);

  const subjectOptions: ScopeSubject[] = useMemo(
    () =>
      targetExam === "NEET"
        ? ["ALL", "Physics", "Chemistry", "Biology"]
        : ["ALL", "Physics", "Chemistry", "Mathematics"],
    [targetExam]
  );

  useEffect(() => {
    if (!subjectOptions.includes(scopeSubject)) {
      setScopeSubject("ALL");
      setSelectedTopic("ALL");
    }
  }, [subjectOptions, scopeSubject]);

  const subjectCards = useMemo(() => {
    if (scopeSubject === "ALL") return allExamCards;
    return allExamCards.filter((c) => c.subject === scopeSubject);
  }, [allExamCards, scopeSubject]);

  const topics = useMemo(
    () => Array.from(new Set(subjectCards.map((c) => c.topic))).sort(),
    [subjectCards]
  );

  useEffect(() => {
    if (selectedTopic !== "ALL" && !topics.includes(selectedTopic)) {
      setSelectedTopic("ALL");
    }
  }, [topics, selectedTopic]);

  const playableCards = useMemo(() => {
    if (selectedTopic === "ALL") return subjectCards;
    return subjectCards.filter((c) => c.topic === selectedTopic);
  }, [subjectCards, selectedTopic]);

  const trackKey = `${targetExam}_${scopeSubject}`;

  useEffect(() => {
    setBestScore(getBlitzHighScore(trackKey));
    setStarredIds(loadStarredFlashcards());
  }, [trackKey]);

  const finishGame = useCallback(
    (finalScore: number, mode: GameMode) => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      setElapsedSec(Math.max(1, Math.round((Date.now() - startedAt) / 1000)));
      if (mode === "BLITZ") {
        const updated = saveBlitzHighScore(trackKey, finalScore);
        setBestScore(updated);
      }
      const earnedXp = Math.max(10, Math.round(finalScore / 2));
      recordArcadeScore("formula-blitz", finalScore, earnedXp);
      setPhase("SUMMARY");
    },
    [startedAt, trackKey]
  );

  const startGame = (mode: GameMode) => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    const poolForQuiz =
      mode === "BLITZ"
        ? // Build a deep shuffled deck (cycles if topic filter has fewer than 60)
          (() => {
            const out: Flashcard[] = [];
            while (out.length < 75 && playableCards.length > 0) {
              out.push(...shuffleArray(playableCards));
            }
            return out
              .slice(0, 75)
              .map((card, i) =>
                buildFormulaQuizQuestion(
                  card,
                  allExamCards,
                  directionMode === "forward"
                    ? "concept-to-formula"
                    : directionMode === "reverse"
                    ? "formula-to-concept"
                    : i % 2 === 0
                    ? "concept-to-formula"
                    : "formula-to-concept"
                )
              );
          })()
        : generateFormulaQuiz(playableCards, allExamCards, 25, directionMode);

    if (poolForQuiz.length === 0) return;

    setGameMode(mode);
    setQuestions(poolForQuiz);
    setCurrentIndex(0);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setHistory([]);
    setFeedback(null);
    setTimeLeft(60);
    setStartedAt(Date.now());
    setPhase("PLAYING");
  };

  // Countdown for Blitz mode
  useEffect(() => {
    if (phase !== "PLAYING" || gameMode !== "BLITZ") return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [phase, gameMode]);

  useEffect(() => {
    if (phase === "PLAYING" && gameMode === "BLITZ" && timeLeft === 0) {
      finishGame(score, "BLITZ");
    }
  }, [phase, gameMode, timeLeft, score, finishGame]);

  const currentQ = questions[currentIndex];

  const handleSelectOption = useCallback(
    (optId: string) => {
      if (phase !== "PLAYING" || !currentQ || feedback) return;

      const isCorrect = optId === currentQ.correctOptionId;
      let nextScore = score;
      let nextStreak = streak;

      if (isCorrect) {
        nextStreak = streak + 1;
        const multiplier = Math.min(5, 1 + Math.floor(streak / 3));
        nextScore = gameMode === "BLITZ" ? score + 10 * multiplier : score + 4;
      } else {
        nextStreak = 0;
        nextScore = gameMode === "BLITZ" ? score : score - 1;
      }

      setScore(nextScore);
      setStreak(nextStreak);
      setMaxStreak((prev) => Math.max(prev, nextStreak));
      setFeedback({ selectedId: optId, isCorrect });
      setHistory((prev) => [
        ...prev,
        { question: currentQ, selectedOptionId: optId, isCorrect },
      ]);

      const delay = isCorrect ? 420 : 950;
      advanceTimerRef.current = setTimeout(() => {
        setFeedback(null);
        if (currentIndex + 1 >= questions.length) {
          finishGame(nextScore, gameMode);
        } else {
          setCurrentIndex((idx) => idx + 1);
        }
      }, delay);
    },
    [phase, currentQ, feedback, score, streak, gameMode, currentIndex, questions.length, finishGame]
  );

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    };
  }, []);

  // Keyboard 1 / 2 / 3 / 4 shortcuts while playing
  useEffect(() => {
    if (phase !== "PLAYING" || !currentQ || feedback) return;
    const onKey = (e: KeyboardEvent) => {
      const idx = ["1", "2", "3", "4"].indexOf(e.key);
      if (idx !== -1 && currentQ.options[idx]) {
        e.preventDefault();
        handleSelectOption(currentQ.options[idx].id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, currentQ, feedback, handleSelectOption]);

  const toggleStar = (id: string) => {
    setStarredIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveStarredFlashcards(next);
      return next;
    });
  };

  const starAllMissed = () => {
    const missed = history.filter((h) => !h.isCorrect).map((h) => h.question.id);
    if (missed.length === 0) return;
    setStarredIds((prev) => {
      const next = new Set(prev);
      missed.forEach((id) => next.add(id));
      saveStarredFlashcards(next);
      return next;
    });
  };

  const correctCount = history.filter((h) => h.isCorrect).length;
  const wrongItems = history.filter((h) => !h.isCorrect);
  const accuracyPct =
    history.length > 0 ? Math.round((correctCount / history.length) * 100) : 0;

  return (
    <DashboardShell>
      <div className="p-3.5 sm:p-6 md:p-8 max-w-5xl mx-auto space-y-4 sm:space-y-6 pb-24">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/20 shrink-0">
              <Gamepad2 className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[22px] sm:text-[28px] font-display font-bold text-slate-900 leading-tight">
                  Formula Blitz Arena
                </h1>
                <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                  {allExamCards.length} Formulas
                </span>
              </div>
              <p className="text-slate-500 text-[12px] sm:text-[14px] mt-0.5">
                Speed formula matching game &amp; +4/-1 recall test across all concepts or per subject.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
            <Link
              href="/dashboard/games"
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 text-white text-[12px] font-bold hover:bg-slate-800 active:scale-[0.98] touch-manipulation transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Arcade Hub
            </Link>
            <Link
              href="/dashboard/flashcard-drive"
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-[12px] font-bold text-slate-700 hover:border-indigo-300 hover:text-indigo-600 active:scale-[0.98] touch-manipulation transition-colors"
            >
              <Zap className="w-3.5 h-3.5 text-violet-600" />
              Flashcards
            </Link>
          </div>
        </div>

        {phase === "SETUP" && (
          <div className="space-y-4 sm:space-y-6">
            {/* Scope & Topic Controls */}
            <div className="bg-white rounded-2xl sm:rounded-[24px] border border-slate-200 p-4 sm:p-6 space-y-4 sm:space-y-5 shadow-sm">
              <div>
                <div className="text-[11px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  1. Choose Concept Pool (Combined or Subject-Wise)
                </div>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                  {subjectOptions.map((sub) => {
                    const count =
                      sub === "ALL"
                        ? allExamCards.length
                        : allExamCards.filter((c) => c.subject === sub).length;
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => {
                          setScopeSubject(sub);
                          setSelectedTopic("ALL");
                        }}
                        className={`min-h-[44px] px-3 sm:px-4 py-2.5 rounded-xl text-[12px] sm:text-[13px] font-bold transition-all border active:scale-[0.98] touch-manipulation ${
                          scopeSubject === sub
                            ? "bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-500/20"
                            : "bg-slate-50 text-slate-700 border-slate-200 hover:border-indigo-300"
                        }`}
                      >
                        {sub === "ALL" ? `All ${targetExam}` : sub} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label htmlFor="formula-blitz-topic" className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                    2. Topic Filter (Optional)
                  </label>
                  <select
                    id="formula-blitz-topic"
                    aria-label="Filter formulas by topic"
                    value={selectedTopic}
                    onChange={(e) => setSelectedTopic(e.target.value)}
                    className="w-full px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-50 border border-slate-200 text-[13px] font-bold text-slate-800 focus:outline-none focus:border-indigo-400"
                  >
                    <option value="ALL">All Topics ({subjectCards.length} formulas)</option>
                    {topics.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    3. Question Style
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    {(
                      [
                        { id: "mixed", label: "Both Ways" },
                        { id: "forward", label: "Law → Formula" },
                        { id: "reverse", label: "Formula → Law" },
                      ] as const
                    ).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDirectionMode(d.id)}
                        className={`min-h-[44px] py-2 px-2 rounded-lg text-[11px] font-bold transition-all ${
                          directionMode === d.id
                            ? "bg-white text-indigo-700 shadow-sm"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* 2 Playable Arena Formats */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Arcade 60s Blitz */}
              <div className="relative rounded-2xl sm:rounded-[28px] bg-slate-950 text-white p-5 sm:p-7 overflow-hidden border border-white/10 shadow-xl flex flex-col justify-between">
                <div className="absolute -right-12 -top-12 w-40 h-40 bg-indigo-500/25 rounded-full blur-[50px] pointer-events-none" />
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4">
                    <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-[11px] font-bold uppercase tracking-wider">
                      <Flame className="w-3.5 h-3.5" /> Arcade Streak
                    </span>
                    <span className="text-[12px] font-bold text-indigo-300">
                      Best: {bestScore} pts
                    </span>
                  </div>

                  <h2 className="text-[20px] sm:text-[24px] font-display font-bold mb-1.5 sm:mb-2">
                    60-Second Formula Blitz
                  </h2>
                  <p className="text-[12px] sm:text-[13px] text-slate-400 leading-relaxed mb-5 sm:mb-6">
                    Answer as many formulas as possible in 60 seconds! Consecutive hits stack up to{" "}
                    <span className="text-amber-300 font-bold">5× Streak Multiplier</span>.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => startGame("BLITZ")}
                  disabled={playableCards.length < 4}
                  className="w-full py-3.5 px-5 rounded-xl sm:rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.98] touch-manipulation disabled:opacity-40 text-white font-bold text-[13px] sm:text-[14px] flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-600/30"
                >
                  <Timer className="w-4 h-4" />
                  Start 60s Blitz ({playableCards.length} Ready)
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* 25-Formula Recall Test */}
              <div className="relative rounded-2xl sm:rounded-[28px] bg-white p-5 sm:p-7 border border-slate-200 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4">
                    <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold uppercase tracking-wider">
                      <Target className="w-3.5 h-3.5" /> NTA Accuracy Test
                    </span>
                    <span className="text-[12px] font-bold text-slate-400">
                      +4 / -1 Marking
                    </span>
                  </div>

                  <h2 className="text-[20px] sm:text-[24px] font-display font-bold text-slate-900 mb-1.5 sm:mb-2">
                    25-Formula Precision Test
                  </h2>
                  <p className="text-[12px] sm:text-[13px] text-slate-500 leading-relaxed mb-5 sm:mb-6">
                    Recall test of {Math.min(25, playableCards.length)} random formulas with real{" "}
                    <span className="font-bold text-slate-700">+4 / -1</span> negative marking and mistake bookmarking.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => startGame("TEST")}
                  disabled={playableCards.length < 4}
                  className="w-full py-3.5 px-5 rounded-xl sm:rounded-2xl bg-slate-900 hover:bg-slate-800 active:scale-[0.98] touch-manipulation disabled:opacity-40 text-white font-bold text-[13px] sm:text-[14px] flex items-center justify-center gap-2 transition-all"
                >
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  Start {Math.min(25, playableCards.length)}-Formula Test
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {phase === "PLAYING" && currentQ && (
          <div className="space-y-5">
            {/* Live HUD */}
            <div className="grid grid-cols-3 gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                  {gameMode === "BLITZ" ? <Timer className="w-5 h-5" /> : <Target className="w-5 h-5" />}
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {gameMode === "BLITZ" ? "Time Left" : "Progress"}
                  </div>
                  <div
                    className={`text-[18px] font-mono font-bold ${
                      gameMode === "BLITZ" && timeLeft <= 10 ? "text-rose-600 animate-pulse" : "text-slate-900"
                    }`}
                  >
                    {gameMode === "BLITZ"
                      ? `${timeLeft}s`
                      : `${currentIndex + 1} / ${questions.length}`}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-3 border-x border-slate-100">
                <div className="text-center">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Score
                  </div>
                  <div className="text-[20px] font-mono font-bold text-indigo-600">{score}</div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3">
                <div className="text-right">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Streak
                  </div>
                  <div className="text-[18px] font-bold text-amber-600 flex items-center justify-end gap-1">
                    <Flame className="w-4 h-4" />
                    {streak}
                    {gameMode === "BLITZ" && streak >= 3 && (
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 ml-1">
                        {Math.min(5, 1 + Math.floor(streak / 3))}x
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Question Card */}
            <div className="bg-white rounded-2xl sm:rounded-[28px] border border-slate-200 p-4 sm:p-8 shadow-sm space-y-4 sm:space-y-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-[11px] font-bold uppercase tracking-wider px-2.5 sm:px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                  {currentQ.topicBadge}
                </span>
                <button
                  type="button"
                  onClick={() => setPhase("SETUP")}
                  className="inline-flex items-center gap-1 text-[12px] font-bold text-slate-400 hover:text-slate-700"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Quit
                </button>
              </div>

              <div>
                <div className="text-[11px] sm:text-[11px] font-bold uppercase tracking-[0.15em] text-slate-400 mb-1.5 sm:mb-2">
                  {currentQ.promptLabel}
                </div>
                {currentQ.direction === "concept-to-formula" ? (
                  <h2 className="text-[20px] sm:text-[26px] font-sans font-bold tracking-normal text-slate-900 leading-snug">
                    <FormulaText text={currentQ.prompt} />
                  </h2>
                ) : (
                  <div className="text-[16px] sm:text-[22px] font-sans font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl sm:rounded-2xl p-4 sm:p-5 whitespace-pre-wrap leading-relaxed">
                    <FormulaText text={currentQ.prompt} />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
                {currentQ.options.map((opt, idx) => {
                  const isCorrectOpt = opt.id === currentQ.correctOptionId;
                  const isPicked = feedback?.selectedId === opt.id;
                  let style =
                    "bg-slate-50 border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 text-slate-800";
                  if (feedback) {
                    if (isCorrectOpt) {
                      style = "bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-200";
                    } else if (isPicked && !isCorrectOpt) {
                      style = "bg-rose-50 border-rose-500 text-rose-900 ring-2 ring-rose-200";
                    } else {
                      style = "bg-slate-50 border-slate-100 text-slate-400 opacity-60";
                    }
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() => handleSelectOption(opt.id)}
                      className={`text-left p-3.5 sm:p-4 rounded-2xl border-2 active:scale-[0.98] touch-manipulation transition-all flex items-start gap-2.5 sm:gap-3 ${style}`}
                    >
                      <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[11px] sm:text-[12px] font-bold text-slate-600 shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span className="font-sans text-[14px] sm:text-[15px] font-semibold leading-snug whitespace-pre-wrap flex-1">
                        <FormulaText text={opt.text} />
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="hidden md:block text-center text-[11px] font-semibold text-slate-400">
                Tip: Press keys <span className="font-mono">1</span> – <span className="font-mono">4</span> to answer faster
              </div>
            </div>
          </div>
        )}

        {phase === "SUMMARY" && (
          <div className="space-y-6">
            <div className="bg-white rounded-[28px] border border-slate-200 p-8 text-center shadow-sm">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white mx-auto flex items-center justify-center shadow-xl shadow-indigo-500/20 mb-4">
                <Trophy className="w-8 h-8" />
              </div>
              <h2 className="text-[28px] font-display font-bold text-slate-900">
                {gameMode === "BLITZ" ? "Time's Up! Blitz Complete" : "Formula Test Complete"}
              </h2>
              <p className="text-[13px] text-slate-500 mt-1">
                {scopeSubject === "ALL" ? `All ${targetExam} Subjects` : scopeSubject} • Answered {history.length} formulas in {elapsedSec}s
              </p>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 max-w-2xl mx-auto">
                <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4">
                  <div className="text-[24px] font-sans tabular-nums font-bold text-indigo-700">{score}</div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-500">
                    {gameMode === "BLITZ" ? "Blitz Score" : `Marks / ${questions.length * 4}`}
                  </div>
                </div>
                <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4">
                  <div className="text-[24px] font-sans tabular-nums font-bold text-emerald-700">
                    {accuracyPct}%
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-500">
                    Accuracy ({correctCount}/{history.length})
                  </div>
                </div>
                <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4">
                  <div className="text-[24px] font-sans tabular-nums font-bold text-amber-700">{maxStreak}</div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
                    Max Streak
                  </div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                  <div className="text-[24px] font-sans tabular-nums font-bold text-slate-800">
                    {gameMode === "BLITZ" ? bestScore : `${Math.round((elapsedSec / Math.max(1, history.length)) * 10) / 10}s`}
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {gameMode === "BLITZ" ? "Personal Best" : "Avg Time / Q"}
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-center gap-2.5 sm:gap-3 mt-7">
                <button
                  type="button"
                  onClick={() => startGame(gameMode)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[13px] font-bold shadow-md"
                >
                  <RotateCcw className="w-4 h-4" /> Play Again
                </button>
                <button
                  type="button"
                  onClick={() => setPhase("SETUP")}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[13px] font-bold"
                >
                  Switch Subject / Mode
                </button>
              </div>
            </div>

            {wrongItems.length > 0 && (
              <div className="bg-white rounded-[24px] border border-slate-200 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-[18px] font-bold text-slate-900 flex items-center gap-2">
                      <XCircle className="w-5 h-5 text-rose-500" /> Missed Formulas ({wrongItems.length})
                    </h3>
                    <p className="text-[12px] text-slate-500">
                      Star these so they appear in your Flashcard Formula Drive Saved tab.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={starAllMissed}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-[12px] font-bold"
                  >
                    <Star className="w-3.5 h-3.5 fill-current" /> Star All Missed
                  </button>
                </div>

                <div className="space-y-3">
                  {wrongItems.map((item, idx) => {
                    const isStar = starredIds.has(item.question.id);
                    return (
                      <div
                        key={`${item.question.id}_${idx}`}
                        className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                            {item.question.topicBadge}
                          </span>
                          <div className="text-[15px] font-sans font-bold text-slate-900">
                            <FormulaText text={item.question.card.front} />
                          </div>
                          <div className="text-[13px] font-sans font-semibold text-emerald-700 mt-1 flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span className="whitespace-pre-wrap">
                              <FormulaText text={item.question.card.back} />
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleStar(item.question.id)}
                          className={`self-start sm:self-center p-2 rounded-xl border transition-colors ${
                            isStar
                              ? "bg-amber-50 border-amber-200 text-amber-500"
                              : "bg-white border-slate-200 text-slate-400 hover:text-amber-500"
                          }`}
                        >
                          <Star className={`w-4 h-4 ${isStar ? "fill-current" : ""}`} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
