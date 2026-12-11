"use client";

import { useCallback, useEffect, useState } from "react";
import { authenticatedFetch } from "@/lib/api";
import type { SurvivalQuestionPayload } from "@/app/api/games/survival/route";
import { recordArcadeScore, type ArcadeStats } from "@/lib/games-data";
import {
  ArrowLeft,
  CheckCircle2,
  Crown,
  Lightbulb,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Shuffle,
  Sparkles,
  Trophy,
  XCircle,
} from "lucide-react";

const LADDER_TIERS = [
  { level: 1, title: "Top 50%", xp: 10 },
  { level: 2, title: "Top 40%", xp: 20 },
  { level: 3, title: "Top 30%", xp: 30 },
  { level: 4, title: "Top 25%", xp: 45 },
  { level: 5, title: "Top 20% • Checkpoint", xp: 65 },
  { level: 6, title: "Top 15%", xp: 85 },
  { level: 7, title: "Top 10%", xp: 110 },
  { level: 8, title: "Top 7%", xp: 140 },
  { level: 9, title: "Top 5%", xp: 175 },
  { level: 10, title: "AIR < 5000 • Checkpoint", xp: 220 },
  { level: 11, title: "AIR < 2500", xp: 270 },
  { level: 12, title: "AIR < 1500", xp: 330 },
  { level: 13, title: "AIR < 1000", xp: 400 },
  { level: 14, title: "AIR < 500", xp: 500 },
  { level: 15, title: "AIR < 100 BOSS 🏆", xp: 650 },
];

export function RankerSurvivalGame({
  targetExam,
  onExit,
  onStatsUpdated,
}: {
  targetExam: "JEE" | "NEET";
  onExit: () => void;
  onStatsUpdated: (stats: ArcadeStats) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ladderQs, setLadderQs] = useState<SurvivalQuestionPayload[]>([]);
  const [backupPool, setBackupPool] = useState<{
    easy: SurvivalQuestionPayload[];
    medium: SurvivalQuestionPayload[];
    hard: SurvivalQuestionPayload[];
  }>({ easy: [], medium: [], hard: [] });

  const [levelIdx, setLevelIdx] = useState(0); // 0..14
  const [used5050, setUsed5050] = useState(false);
  const [usedHint, setUsedHint] = useState(false);
  const [usedSwap, setUsedSwap] = useState(false);

  const [hiddenOptIds, setHiddenOptIds] = useState<string[]>([]);
  const [revealedHint, setRevealedHint] = useState<string | null>(null);
  const [pickedOpt, setPickedOpt] = useState<string | null>(null);
  const [runOutcome, setRunOutcome] = useState<"PLAYING" | "WON" | "WALKED" | "KNOCKED">("PLAYING");
  const [bankedXp, setBankedXp] = useState(0);

  const fetchRun = useCallback(async () => {
    setLoading(true);
    setError(null);
    setLevelIdx(0);
    setUsed5050(false);
    setUsedHint(false);
    setUsedSwap(false);
    setHiddenOptIds([]);
    setRevealedHint(null);
    setPickedOpt(null);
    setRunOutcome("PLAYING");
    setBankedXp(0);

    try {
      const res = await authenticatedFetch(`/api/games/survival?exam=${targetExam}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not load survival questions");

      const easy: SurvivalQuestionPayload[] = json.easy || [];
      const medium: SurvivalQuestionPayload[] = json.medium || [];
      const hard: SurvivalQuestionPayload[] = json.hard || [];

      const main15 = [
        ...easy.slice(0, 5),
        ...medium.slice(0, 5),
        ...hard.slice(0, 5),
      ];
      if (main15.length < 5) throw new Error("Not enough survival questions found.");

      setLadderQs(main15);
      setBackupPool({
        easy: easy.slice(5),
        medium: medium.slice(5),
        hard: hard.slice(5),
      });
    } catch (e: any) {
      setError(e.message || "Failed to initialize game");
    } finally {
      setLoading(false);
    }
  }, [targetExam]);

  useEffect(() => {
    fetchRun();
  }, [fetchRun]);

  const currentQ = ladderQs[levelIdx];
  const currentTierMeta = LADDER_TIERS[levelIdx] || LADDER_TIERS[0];

  const finishRun = (outcome: "WON" | "WALKED" | "KNOCKED", clearedLevels: number) => {
    const score = clearedLevels;
    let xp = 0;
    if (outcome === "WON") {
      xp = LADDER_TIERS[Math.min(14, clearedLevels - 1)]?.xp || 650;
    } else if (outcome === "WALKED" && clearedLevels > 0) {
      xp = LADDER_TIERS[clearedLevels - 1]?.xp || 10;
    } else {
      // Checkpoints at level 5 (65 XP) and 10 (220 XP), or 10 base XP
      if (clearedLevels >= 10) xp = 220;
      else if (clearedLevels >= 5) xp = 65;
      else xp = 10 + clearedLevels * 4;
    }
    setBankedXp(xp);
    const updated = recordArcadeScore("survival", score, xp);
    onStatsUpdated(updated);
    setRunOutcome(outcome);
  };

  const handleSelectAnswer = (optId: string) => {
    if (!currentQ || pickedOpt || runOutcome !== "PLAYING") return;
    setPickedOpt(optId);
    const isRight = optId === currentQ.correctOptionId;

    if (isRight) {
      setTimeout(() => {
        setPickedOpt(null);
        setHiddenOptIds([]);
        setRevealedHint(null);
        if (levelIdx + 1 >= ladderQs.length) {
          finishRun("WON", ladderQs.length);
        } else {
          setLevelIdx((idx) => idx + 1);
        }
      }, 900);
    } else {
      finishRun("KNOCKED", levelIdx);
    }
  };

  const apply5050 = () => {
    if (!currentQ || used5050 || pickedOpt) return;
    const wrongOpts = currentQ.options
      .filter((o) => o.id !== currentQ.correctOptionId)
      .map((o) => o.id);
    setHiddenOptIds(wrongOpts.slice(0, 2));
    setUsed5050(true);
  };

  const applyHint = () => {
    if (!currentQ || usedHint || pickedOpt) return;
    setRevealedHint(currentQ.hint);
    setUsedHint(true);
  };

  const applySwap = () => {
    if (!currentQ || usedSwap || pickedOpt) return;
    const pool = backupPool[currentQ.tier];
    const replacement = pool[0] || backupPool.medium[0] || backupPool.easy[0] || backupPool.hard[0];
    if (!replacement) return;
    setLadderQs((prev) => prev.map((q, idx) => (idx === levelIdx ? replacement : q)));
    setBackupPool((prev) => ({
      ...prev,
      [currentQ.tier]: prev[currentQ.tier].slice(1),
    }));
    setHiddenOptIds([]);
    setRevealedHint(null);
    setUsedSwap(true);
  };

  if (loading) {
    return (
      <div className="bg-white rounded-[28px] border border-slate-200 p-16 text-center space-y-3">
        <Loader2 className="w-10 h-10 text-indigo-600 animate-spin mx-auto" />
        <h3 className="text-[18px] font-bold text-slate-900">Building 15-Level Boss Ladder...</h3>
        <p className="text-[13px] text-slate-500">Pulling real Easy, Medium & Hard {targetExam} questions</p>
      </div>
    );
  }

  if (error || !currentQ) {
    return (
      <div className="bg-white rounded-[28px] border border-slate-200 p-10 text-center space-y-4">
        <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
        <p className="text-[15px] font-bold text-slate-800">{error || "Could not load ladder"}</p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={fetchRun}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-[13px] font-bold"
          >
            Retry
          </button>
          <button
            type="button"
            onClick={onExit}
            className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-[13px] font-bold"
          >
            Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-display font-bold text-slate-900 flex items-center gap-2">
            <Crown className="w-5 h-5 text-amber-500" />
            1-Life Ranker Survival Ladder
          </h2>
          <p className="text-[12px] text-slate-500">
            Climb from Easy → Hard across {ladderQs.length} levels. One wrong move ends the run!
          </p>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-[12px] font-bold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Hub
        </button>
      </div>

      {/* Finished Banner */}
      {runOutcome !== "PLAYING" ? (
        <div className="bg-white rounded-[28px] border border-slate-200 p-8 space-y-6 shadow-sm">
          <div className="text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white mx-auto flex items-center justify-center shadow-lg mb-3">
              <Trophy className="w-8 h-8" />
            </div>
            <h3 className="text-[26px] font-display font-bold text-slate-900">
              {runOutcome === "WON"
                ? "ALL 15 LEVELS CONQUERED!"
                : runOutcome === "WALKED"
                ? `Banked Level ${levelIdx}!`
                : `Knocked Out at Level ${levelIdx + 1}`}
            </h3>
            <p className="text-[14px] text-slate-500 mt-1">
              Earned <span className="font-bold text-indigo-600">+{bankedXp} Arcade XP</span> • Peak Stage:{" "}
              <span className="font-bold text-slate-800">{currentTierMeta.title}</span>
            </p>
          </div>

          {runOutcome === "KNOCKED" && currentQ && (
            <div className="p-5 rounded-2xl bg-rose-50/70 border border-rose-200 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                Correct Answer & Solution
              </div>
              <div className="text-[14px] font-bold text-slate-900 whitespace-pre-line">{currentQ.text}</div>
              <div className="text-[14px] font-bold text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Option {currentQ.correctOptionId}:{" "}
                {currentQ.options.find((o) => o.id === currentQ.correctOptionId)?.text}
              </div>
              {currentQ.explanation && (
                <div className="text-[13px] text-slate-700 whitespace-pre-line bg-white p-3.5 rounded-xl border border-rose-100">
                  {currentQ.explanation}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={fetchRun}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[13px] font-bold shadow-md"
            >
              <RotateCcw className="w-4 h-4" /> New Survival Run
            </button>
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[13px] font-bold"
            >
              Back to Hub
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          {/* Main Play Card */}
          <div className="lg:col-span-3 bg-white rounded-[28px] border border-slate-200 p-6 md:p-7 space-y-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-indigo-600 text-white text-[11px] font-bold">
                  Level {levelIdx + 1} / {ladderQs.length}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                  {currentQ.subject} • {currentQ.chapterName}
                </span>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    currentQ.tier === "hard"
                      ? "bg-rose-50 text-rose-700 border border-rose-200"
                      : currentQ.tier === "medium"
                      ? "bg-amber-50 text-amber-700 border border-amber-200"
                      : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  }`}
                >
                  {currentQ.tier}
                </span>
              </div>

              {levelIdx > 0 && (
                <button
                  type="button"
                  onClick={() => finishRun("WALKED", levelIdx)}
                  className="text-[12px] font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 px-3 py-1.5 rounded-xl border border-amber-200"
                >
                  Walk Away (+{LADDER_TIERS[levelIdx - 1]?.xp || 10} XP)
                </button>
              )}
            </div>

            {/* Lifelines */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={used5050 || Boolean(pickedOpt)}
                onClick={apply5050}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-[12px] font-bold bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Sparkles className="w-3.5 h-3.5" /> 50 : 50
              </button>
              <button
                type="button"
                disabled={usedHint || Boolean(pickedOpt)}
                onClick={applyHint}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-[12px] font-bold bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Lightbulb className="w-3.5 h-3.5" /> Teacher Clue
              </button>
              <button
                type="button"
                disabled={usedSwap || Boolean(pickedOpt)}
                onClick={applySwap}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-[12px] font-bold bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Shuffle className="w-3.5 h-3.5" /> Swap Q
              </button>
            </div>

            {revealedHint && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-[13px] font-semibold text-amber-900 flex items-start gap-2">
                <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>{revealedHint}</span>
              </div>
            )}

            <div className="space-y-3">
              <p className="text-[16px] md:text-[18px] font-semibold text-slate-900 leading-relaxed whitespace-pre-line">
                {currentQ.text}
              </p>
              {currentQ.image && (
                <img
                  src={currentQ.image}
                  alt="Question diagram"
                  className="max-h-52 rounded-xl border border-slate-200 bg-white p-2 mx-auto object-contain"
                />
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {currentQ.options.map((opt) => {
                const isHidden = hiddenOptIds.includes(opt.id);
                const isSelected = pickedOpt === opt.id;
                const isCorrect = opt.id === currentQ.correctOptionId;

                let cls =
                  "bg-slate-50 border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 text-slate-800";
                if (pickedOpt) {
                  if (isCorrect) cls = "bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-200";
                  else if (isSelected) cls = "bg-rose-50 border-rose-500 text-rose-900 ring-2 ring-rose-200";
                  else cls = "bg-slate-50 border-slate-100 opacity-50";
                } else if (isHidden) {
                  cls = "bg-slate-50 border-slate-100 text-slate-300 opacity-35 line-through cursor-not-allowed";
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isHidden || Boolean(pickedOpt)}
                    onClick={() => handleSelectAnswer(opt.id)}
                    className={`text-left p-4 rounded-2xl border-2 transition-all flex items-start gap-3 ${cls}`}
                  >
                    <span className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[12px] font-bold shrink-0">
                      {opt.id}
                    </span>
                    <div className="flex-1 text-[14px] font-semibold">
                      {opt.text}
                      {opt.image && (
                        <img src={opt.image} alt="" className="mt-2 max-h-20 rounded bg-white p-1" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Ladder Tracker */}
          <div className="bg-slate-950 text-white rounded-[24px] p-4 flex flex-col justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-indigo-300 mb-3 px-1">
                Rank Ladder ({currentTierMeta.xp} XP Target)
              </div>
              <div className="space-y-1">
                {Array.from({ length: ladderQs.length }, (_, i) => ladderQs.length - 1 - i).map((idx) => {
                  const t = LADDER_TIERS[idx];
                  const isCurrent = idx === levelIdx;
                  const isCleared = idx < levelIdx;
                  const isCheckpoint = idx === 4 || idx === 9 || idx === 14;
                  return (
                    <div
                      key={idx}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between ${
                        isCurrent
                          ? "bg-indigo-600 text-white font-bold shadow"
                          : isCleared
                          ? "bg-emerald-500/20 text-emerald-300"
                          : isCheckpoint
                          ? "bg-amber-500/15 text-amber-300 font-semibold"
                          : "text-slate-400"
                      }`}
                    >
                      <span>
                        L{idx + 1} • {t?.title}
                      </span>
                      <span className="font-mono">{t?.xp}XP</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
