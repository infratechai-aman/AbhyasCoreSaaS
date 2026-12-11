"use client";

import { FormulaText } from "@/components/ui/formula-text";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FACT_TRAP_BANK,
  DIMENSION_HACKER_BANK,
  REACTION_SPRINT_BANK,
  EXCEPTION_HUNTER_BANK,
  type FactTrapQuestion,
  type SprintMcqQuestion,
  recordArcadeScore,
  type ArcadeStats,
} from "@/lib/games-data";
import { shuffleArray } from "@/lib/exam-utils";
import {
  ArrowLeft,
  CheckCircle2,
  Flame,
  Heart,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
  XCircle,
} from "lucide-react";

export type ArcadeSprintGameId = "fact-trap" | "dimensions" | "reagents" | "exceptions";

interface ShuffledMcqItem {
  id: string;
  subject: string;
  badge: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  takeaway: string;
}

interface ReviewMiss {
  prompt: string;
  correctAnswer: string;
  reason: string;
}

const GAME_META: Record<
  ArcadeSprintGameId,
  {
    title: string;
    subtitle: string;
    accent: string;
    bgGrad: string;
    mode: "SWIPE_3_HEARTS" | "BLITZ_60S";
  }
> = {
  "fact-trap": {
    title: "NCERT Fact vs Trap",
    subtitle: "8 seconds per statement • 3 Hearts • Dodge twisted NTA traps!",
    accent: "text-rose-600",
    bgGrad: "from-rose-600 to-orange-500",
    mode: "SWIPE_3_HEARTS",
  },
  dimensions: {
    title: "Unit & Dimension Hacker",
    subtitle: "60-second Physics [M L T A] speed duel • Combo up to 5x!",
    accent: "text-sky-600",
    bgGrad: "from-sky-600 to-indigo-600",
    mode: "BLITZ_60S",
  },
  reagents: {
    title: "Reaction & Reagent Sprint",
    subtitle: "60-second Organic & Named Reaction blitz • Master selectivity!",
    accent: "text-emerald-600",
    bgGrad: "from-emerald-600 to-teal-600",
    mode: "BLITZ_60S",
  },
  exceptions: {
    title: "Exception Hunter Duel",
    subtitle: "60-second Chemistry & NCERT anomaly showdown • Spot every outlier!",
    accent: "text-amber-600",
    bgGrad: "from-amber-500 to-rose-500",
    mode: "BLITZ_60S",
  },
};

function prepareMcqQueue(
  items: SprintMcqQuestion[],
  targetExam: "JEE" | "NEET"
): ShuffledMcqItem[] {
  const filtered = items.filter((q) => q.exam === "BOTH" || q.exam === targetExam);
  const shuffled = shuffleArray(filtered);
  return shuffled.map((q) => {
    const tagged = q.options.map((opt, idx) => ({
      text: opt,
      isCorrect: idx === q.correctIndex,
    }));
    const mixed = shuffleArray(tagged);
    return {
      id: q.id,
      subject: q.subject,
      badge: q.badge,
      prompt: q.prompt,
      options: mixed.map((m) => m.text),
      correctIndex: Math.max(0, mixed.findIndex((m) => m.isCorrect)),
      takeaway: q.takeaway,
    };
  });
}

export function ArcadeSprintGame({
  gameId,
  targetExam,
  onExit,
  onStatsUpdated,
}: {
  gameId: ArcadeSprintGameId;
  targetExam: "JEE" | "NEET";
  onExit: () => void;
  onStatsUpdated: (stats: ArcadeStats) => void;
}) {
  const meta = GAME_META[gameId];
  const isSwipe = meta.mode === "SWIPE_3_HEARTS";

  const factPool = useMemo<FactTrapQuestion[]>(() => {
    return shuffleArray(
      FACT_TRAP_BANK.filter((q) => q.exam === "BOTH" || q.exam === targetExam)
    );
  }, [targetExam]);

  const [factQueue, setFactQueue] = useState<FactTrapQuestion[]>([]);
  const [mcqQueue, setMcqQueue] = useState<ShuffledMcqItem[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [cardTimer, setCardTimer] = useState(8);
  const [blitzTimer, setBlitzTimer] = useState(60);
  const [hits, setHits] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [misses, setMisses] = useState<ReviewMiss[]>([]);
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    message: string;
    pickedIndex?: number;
  } | null>(null);
  const [isFinished, setIsFinished] = useState(false);
  const [earnedXp, setEarnedXp] = useState(0);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startNewRun = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setIndex(0);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setHearts(3);
    setCardTimer(8);
    setBlitzTimer(60);
    setHits(0);
    setAttempts(0);
    setMisses([]);
    setFeedback(null);
    setIsFinished(false);
    setEarnedXp(0);

    if (gameId === "fact-trap") {
      setFactQueue(
        shuffleArray(FACT_TRAP_BANK.filter((q) => q.exam === "BOTH" || q.exam === targetExam))
      );
    } else if (gameId === "dimensions") {
      setMcqQueue(prepareMcqQueue(DIMENSION_HACKER_BANK, targetExam));
    } else if (gameId === "reagents") {
      setMcqQueue(prepareMcqQueue(REACTION_SPRINT_BANK, targetExam));
    } else {
      setMcqQueue(prepareMcqQueue(EXCEPTION_HUNTER_BANK, targetExam));
    }
  }, [gameId, targetExam]);

  useEffect(() => {
    startNewRun();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [startNewRun]);

  const endGame = useCallback(
    (finalScore: number, finalHits: number) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      const xp = Math.max(10, Math.round(finalScore / 2) + finalHits * 4);
      setEarnedXp(xp);
      const updated = recordArcadeScore(gameId, finalScore, xp);
      onStatsUpdated(updated);
      setIsFinished(true);
    },
    [gameId, onStatsUpdated]
  );

  // 60s global blitz timer
  useEffect(() => {
    if (isSwipe || isFinished) return;
    const id = setInterval(() => {
      setBlitzTimer((t) => {
        if (t <= 1) {
          clearInterval(id);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isSwipe, isFinished]);

  useEffect(() => {
    if (!isSwipe && !isFinished && blitzTimer === 0) {
      endGame(score, hits);
    }
  }, [isSwipe, isFinished, blitzTimer, score, hits, endGame]);

  // 8s per-card countdown for Fact vs Trap
  const currentFact = factQueue[index];
  const currentMcq = mcqQueue[index];

  const advanceNext = useCallback(
    (nextHearts: number, nextScore: number, nextHits: number, nextIndex: number, queueLen: number) => {
      setFeedback(null);
      if (isSwipe && nextHearts <= 0) {
        endGame(nextScore, nextHits);
        return;
      }
      if (nextIndex >= queueLen) {
        if (isSwipe) {
          endGame(nextScore, nextHits);
        } else {
          // Reshuffle fresh cycle if time remains in 60s blitz!
          const fresh =
            gameId === "dimensions"
              ? prepareMcqQueue(DIMENSION_HACKER_BANK, targetExam)
              : gameId === "reagents"
              ? prepareMcqQueue(REACTION_SPRINT_BANK, targetExam)
              : prepareMcqQueue(EXCEPTION_HUNTER_BANK, targetExam);
          setMcqQueue(fresh);
          setIndex(0);
        }
        return;
      }
      setIndex(nextIndex);
      setCardTimer(8);
    },
    [isSwipe, endGame, gameId, targetExam]
  );

  const handleFactPick = useCallback(
    (pickedFact: boolean | null) => {
      if (!currentFact || feedback || isFinished) return;
      const isCorrect = pickedFact !== null && pickedFact === currentFact.isFact;
      const nextAttempts = attempts + 1;
      const nextHits = isCorrect ? hits + 1 : hits;
      const nextStreak = isCorrect ? streak + 1 : 0;
      const mult = Math.min(5, 1 + Math.floor(streak / 3));
      const nextScore = isCorrect ? score + 10 * mult : score;
      const nextHearts = isCorrect ? hearts : hearts - 1;

      setAttempts(nextAttempts);
      setHits(nextHits);
      setStreak(nextStreak);
      setMaxStreak((m) => Math.max(m, nextStreak));
      setScore(nextScore);
      setHearts(nextHearts);
      if (!isCorrect) {
        setMisses((prev) => [
          ...prev,
          {
            prompt: currentFact.statement,
            correctAnswer: currentFact.isFact ? "FACT" : "TRAP",
            reason: currentFact.reason,
          },
        ]);
      }
      setFeedback({
        isCorrect,
        message: pickedFact === null ? `TIME UP! ${currentFact.reason}` : currentFact.reason,
      });

      timerRef.current = setTimeout(() => {
        advanceNext(nextHearts, nextScore, nextHits, index + 1, factQueue.length);
      }, isCorrect ? 1050 : 2200);
    },
    [currentFact, feedback, isFinished, attempts, hits, streak, score, hearts, index, factQueue.length, advanceNext]
  );

  useEffect(() => {
    if (!isSwipe || isFinished || feedback || !currentFact) return;
    const id = setInterval(() => {
      setCardTimer((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isSwipe, isFinished, feedback, currentFact]);

  useEffect(() => {
    if (isSwipe && !isFinished && !feedback && cardTimer === 0 && currentFact) {
      handleFactPick(null);
    }
  }, [isSwipe, isFinished, feedback, cardTimer, currentFact, handleFactPick]);

  const handleMcqPick = useCallback(
    (optIdx: number) => {
      if (!currentMcq || feedback || isFinished) return;
      const isCorrect = optIdx === currentMcq.correctIndex;
      const nextAttempts = attempts + 1;
      const nextHits = isCorrect ? hits + 1 : hits;
      const nextStreak = isCorrect ? streak + 1 : 0;
      const mult = Math.min(5, 1 + Math.floor(streak / 3));
      const nextScore = isCorrect ? score + 10 * mult : score;

      setAttempts(nextAttempts);
      setHits(nextHits);
      setStreak(nextStreak);
      setMaxStreak((m) => Math.max(m, nextStreak));
      setScore(nextScore);
      if (!isCorrect) {
        setMisses((prev) => [
          ...prev,
          {
            prompt: currentMcq.prompt,
            correctAnswer: currentMcq.options[currentMcq.correctIndex],
            reason: currentMcq.takeaway,
          },
        ]);
      }
      setFeedback({
        isCorrect,
        message: currentMcq.takeaway,
        pickedIndex: optIdx,
      });

      timerRef.current = setTimeout(() => {
        advanceNext(3, nextScore, nextHits, index + 1, mcqQueue.length);
      }, isCorrect ? 700 : 1650);
    },
    [currentMcq, feedback, isFinished, attempts, hits, streak, score, index, mcqQueue.length, advanceNext]
  );

  // Keyboard shortcuts
  useEffect(() => {
    if (isFinished || feedback) return;
    const onKey = (e: KeyboardEvent) => {
      if (isSwipe) {
        const k = e.key.toLowerCase();
        if (k === "f" || e.key === "ArrowLeft") {
          e.preventDefault();
          handleFactPick(true);
        } else if (k === "t" || e.key === "ArrowRight") {
          e.preventDefault();
          handleFactPick(false);
        }
      } else {
        const idx = ["1", "2", "3", "4"].indexOf(e.key);
        if (idx !== -1 && currentMcq?.options[idx]) {
          e.preventDefault();
          handleMcqPick(idx);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFinished, feedback, isSwipe, handleFactPick, handleMcqPick, currentMcq]);

  if (isFinished) {
    const accuracy = attempts > 0 ? Math.round((hits / attempts) * 100) : 0;
    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl sm:rounded-[28px] border border-slate-200 p-5 sm:p-8 text-center shadow-sm">
          <div className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br ${meta.bgGrad} text-white mx-auto flex items-center justify-center shadow-lg mb-3 sm:mb-4`}>
            <Trophy className="w-7 h-7 sm:w-8 sm:h-8" />
          </div>
          <h2 className="text-[22px] sm:text-[28px] font-display font-bold text-slate-900">{meta.title} Complete!</h2>
          <p className="text-[12px] sm:text-[13px] text-slate-500 mt-1">
            Earned <span className="font-bold text-indigo-600">+{earnedXp} Arcade XP</span> ({targetExam} Mode)
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 mt-5 sm:mt-6 max-w-2xl mx-auto">
            <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-3 sm:p-4">
              <div className="text-[22px] sm:text-[24px] font-mono font-bold text-indigo-700">{score}</div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-500">Final Score</div>
            </div>
            <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-3 sm:p-4">
              <div className="text-[22px] sm:text-[24px] font-mono font-bold text-emerald-700">{accuracy}%</div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                Accuracy ({hits}/{attempts})
              </div>
            </div>
            <div className="bg-amber-50 border border-amber-100 rounded-2xl p-3 sm:p-4">
              <div className="text-[22px] sm:text-[24px] font-mono font-bold text-amber-700">{maxStreak}</div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600">Best Streak</div>
            </div>
            <div className="bg-violet-50 border border-violet-100 rounded-2xl p-3 sm:p-4">
              <div className="text-[22px] sm:text-[24px] font-mono font-bold text-violet-700">+{earnedXp}</div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-violet-600">XP Gained</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-center gap-2.5 sm:gap-3 mt-6 sm:mt-7">
            <button
              type="button"
              onClick={startNewRun}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 sm:py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.98] touch-manipulation text-white text-[13px] font-bold shadow-md"
            >
              <RotateCcw className="w-4 h-4" /> Play Again
            </button>
            <button
              type="button"
              onClick={onExit}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 sm:py-3 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-[0.98] touch-manipulation text-slate-700 text-[13px] font-bold"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Games Hub
            </button>
          </div>
        </div>

        {misses.length > 0 && (
          <div className="bg-white rounded-[24px] border border-slate-200 p-6 space-y-3">
            <h3 className="text-[17px] font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" /> Traps & Key Takeaways ({misses.length})
            </h3>
            {misses.map((m, i) => (
              <div key={i} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="text-[14px] font-sans font-bold text-slate-900">
                  <FormulaText text={m.prompt} />
                </div>
                <div className="text-[13px] font-sans font-bold text-emerald-700">
                  Answer: <FormulaText text={m.correctAnswer} />
                </div>
                <div className="text-[12px] font-sans text-slate-600">
                  <FormulaText text={m.reason} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header + HUD */}
      <div className="flex items-start sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h2 className="text-[19px] sm:text-[22px] font-display font-bold text-slate-900 leading-tight">{meta.title}</h2>
          <p className="text-[11px] sm:text-[12px] text-slate-500 mt-0.5">{meta.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-[12px] font-bold text-slate-600 hover:text-slate-900 active:scale-[0.97] touch-manipulation"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Hub
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-sm">
        <div className="flex items-center gap-2.5">
          {isSwipe ? (
            <div className="flex items-center gap-1">
              {[0, 1, 2].map((h) => (
                <Heart
                  key={h}
                  className={`w-5 h-5 ${
                    h < hearts ? "text-rose-500 fill-rose-500" : "text-slate-200"
                  }`}
                />
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Timer className={`w-5 h-5 ${blitzTimer <= 10 ? "text-rose-600 animate-pulse" : "text-indigo-600"}`} />
              <span className={`text-[20px] font-mono font-bold ${blitzTimer <= 10 ? "text-rose-600" : "text-slate-900"}`}>
                {blitzTimer}s
              </span>
            </div>
          )}
        </div>

        <div className="text-center border-x border-slate-100">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Score</div>
          <div className="text-[20px] font-mono font-bold text-indigo-600">{score}</div>
        </div>

        <div className="flex items-center justify-end gap-1.5 font-bold text-amber-600 text-[18px]">
          <Flame className="w-5 h-5" />
          <span>{streak}</span>
          {streak >= 3 && (
            <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
              {Math.min(5, 1 + Math.floor(streak / 3))}x
            </span>
          )}
        </div>
      </div>

      {/* Play Card */}
      {isSwipe && currentFact ? (
        <div className="bg-white rounded-2xl sm:rounded-[28px] border border-slate-200 p-4 sm:p-7 shadow-sm space-y-4 sm:space-y-6">
          {/* 8-second card countdown bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 uppercase tracking-wider">
                {currentFact.subject}
              </span>
              <span className={`font-mono ${cardTimer <= 3 ? "text-rose-600" : "text-slate-500"}`}>
                {cardTimer}s left • {index + 1}/{factPool.length}
              </span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  cardTimer <= 3 ? "bg-rose-500" : "bg-indigo-600"
                }`}
                style={{ width: `${(cardTimer / 8) * 100}%` }}
              />
            </div>
          </div>

          <div className="py-2 sm:py-4 text-center">
            <p className="text-[17px] sm:text-[22px] font-sans font-bold tracking-normal text-slate-900 leading-snug max-w-2xl mx-auto">
              &ldquo;<FormulaText text={currentFact.statement} />&rdquo;
            </p>
          </div>

          {feedback ? (
            <div
              className={`p-3.5 sm:p-4 rounded-2xl border-2 text-[13px] sm:text-[14px] font-semibold flex items-start gap-2.5 sm:gap-3 ${
                feedback.isCorrect
                  ? "bg-emerald-50 border-emerald-400 text-emerald-900"
                  : "bg-rose-50 border-rose-400 text-rose-900"
              }`}
            >
              {feedback.isCorrect ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              )}
              <span>
                <FormulaText text={feedback.message} />
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <button
                type="button"
                onClick={() => handleFactPick(true)}
                className="min-h-[64px] py-4 px-3 rounded-2xl bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border-2 border-emerald-200 hover:border-emerald-600 font-bold text-[15px] sm:text-[16px] active:scale-[0.97] touch-manipulation transition-all flex flex-col items-center justify-center gap-0.5"
              >
                <span>TRUE FACT</span>
                <span className="hidden md:inline text-[11px] opacity-75 font-mono">Press F / ←</span>
              </button>
              <button
                type="button"
                onClick={() => handleFactPick(false)}
                className="min-h-[64px] py-4 px-3 rounded-2xl bg-rose-50 hover:bg-rose-600 text-rose-800 hover:text-white border-2 border-rose-200 hover:border-rose-600 font-bold text-[15px] sm:text-[16px] active:scale-[0.97] touch-manipulation transition-all flex flex-col items-center justify-center gap-0.5"
              >
                <span>NTA TRAP!</span>
                <span className="hidden md:inline text-[11px] opacity-75 font-mono">Press T / →</span>
              </button>
            </div>
          )}
        </div>
      ) : !isSwipe && currentMcq ? (
        <div className="bg-white rounded-2xl sm:rounded-[28px] border border-slate-200 p-4 sm:p-7 shadow-sm space-y-4 sm:space-y-6">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-[11px] font-bold uppercase tracking-wider px-2.5 sm:px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70">
              {currentMcq.subject} • {currentMcq.badge}
            </span>
            <span className="hidden md:inline text-[11px] font-semibold text-slate-400">Press 1–4</span>
          </div>

          <h3 className="text-[17px] sm:text-[21px] font-sans font-bold tracking-normal text-slate-900 leading-snug">
            <FormulaText text={currentMcq.prompt} />
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
            {currentMcq.options.map((opt, idx) => {
              const isCorrectOpt = idx === currentMcq.correctIndex;
              const isPicked = feedback?.pickedIndex === idx;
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
                  key={idx}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => handleMcqPick(idx)}
                  className={`text-left p-3.5 sm:p-4 rounded-2xl border-2 active:scale-[0.98] touch-manipulation transition-all flex items-start gap-2.5 sm:gap-3 ${style}`}
                >
                  <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[11px] sm:text-[12px] font-bold text-slate-600 shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="font-sans text-[13px] sm:text-[14px] font-semibold leading-snug">
                    <FormulaText text={opt} />
                  </span>
                </button>
              );
            })}
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-xl text-[13px] font-semibold ${
                feedback.isCorrect
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-amber-50 text-amber-900 border border-amber-200"
              }`}
            >
              <FormulaText text={feedback.message} />
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
