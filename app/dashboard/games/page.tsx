"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useAuth } from "@/lib/auth-context";
import {
  getArcadeRank,
  loadArcadeStats,
  type ArcadeStats,
} from "@/lib/games-data";
import {
  ArcadeSprintGame,
  type ArcadeSprintGameId,
} from "@/components/games/arcade-sprint-game";
import { RankerSurvivalGame } from "@/components/games/ranker-survival-game";
import {
  Atom,
  Beaker,
  ChevronRight,
  Crown,
  Flame,
  Gamepad2,
  ShieldAlert,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";

type ActiveGameId = ArcadeSprintGameId | "survival";
type CategoryFilter = "ALL" | "SPEED" | "STRATEGY";

interface GameCardMeta {
  id: ActiveGameId | "formula-blitz";
  title: string;
  tag: string;
  category: "SPEED" | "STRATEGY";
  subjectTag: string;
  desc: string;
  metric: string;
  gradient: string;
  icon: any;
  href?: string;
}

const ARCADE_GAMES: GameCardMeta[] = [
  {
    id: "formula-blitz",
    title: "Formula Blitz Arena",
    tag: "60s Streak + 25Q Test",
    category: "SPEED",
    subjectTag: "All Subjects · 605 Formulas",
    desc: "Match concepts to exact formulas at lightning speed with 5x combo multipliers or take a +4/-1 test.",
    metric: "Best",
    gradient: "from-indigo-600 to-violet-600",
    icon: Zap,
    href: "/dashboard/formula-blitz",
  },
  {
    id: "fact-trap",
    title: "NCERT Fact vs Trap",
    tag: "8s Swipe · 3 Hearts",
    category: "SPEED",
    subjectTag: "Phys · Chem · Bio / Math",
    desc: "Spot single-word NTA traps hidden inside NCERT statements and Assertion–Reason claims before the 8s fuse burns out.",
    metric: "Best",
    gradient: "from-rose-600 to-orange-500",
    icon: ShieldAlert,
  },
  {
    id: "survival",
    title: "1-Life Ranker Survival",
    tag: "15-Level Boss Ladder",
    category: "STRATEGY",
    subjectTag: "Real PYQ/Chapter Qs",
    desc: "Climb Easy → Medium → Hard questions with 50:50, Teacher Clue & Swap lifelines. Reach AIR < 100 Boss!",
    metric: "Max Lvl",
    gradient: "from-amber-500 to-rose-600",
    icon: Crown,
  },
  {
    id: "dimensions",
    title: "Unit & Dimension Hacker",
    tag: "60s Speed Duel",
    category: "SPEED",
    subjectTag: "Physics Option Hack",
    desc: "Master [M L T A K] analysis to crush Planck, Stefan, ε₀ & time constants in under 10 seconds.",
    metric: "Best",
    gradient: "from-sky-600 to-indigo-600",
    icon: Atom,
  },
  {
    id: "reagents",
    title: "Reaction & Reagent Sprint",
    tag: "60s Organic Blitz",
    category: "SPEED",
    subjectTag: "Organic & Named Rxns",
    desc: "Pick the exact reagent bridging substrate to product across Wolff-Kishner, Reimer-Tiemann, PCC, Etard & Lucas tests.",
    metric: "Best",
    gradient: "from-emerald-600 to-teal-600",
    icon: Beaker,
  },
  {
    id: "exceptions",
    title: "Exception Hunter Duel",
    tag: "60s Trap Breaker",
    category: "STRATEGY",
    subjectTag: "Inorganic & NCERT Bio",
    desc: "Beat the famous exam exceptions — Cr/Cu configs, NF₃ vs NH₃ dipole, Group 13 IE order, Ribozymes & Ornithorhynchus.",
    metric: "Best",
    gradient: "from-fuchsia-600 to-indigo-600",
    icon: Flame,
  },
];

function BrainGamesInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { userData } = useAuth();
  const targetExam: "JEE" | "NEET" = userData?.targetExam === "NEET" ? "NEET" : "JEE";

  const playParam = searchParams.get("play");
  const activeGame: ActiveGameId | null =
    playParam === "fact-trap" ||
    playParam === "dimensions" ||
    playParam === "reagents" ||
    playParam === "exceptions" ||
    playParam === "survival"
      ? playParam
      : null;

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("ALL");
  const [stats, setStats] = useState<ArcadeStats>({
    totalXp: 0,
    gamesPlayed: 0,
    bestScores: {},
  });

  useEffect(() => {
    setStats(loadArcadeStats());
  }, []);

  const rank = useMemo(() => getArcadeRank(stats.totalXp), [stats.totalXp]);
  const rankProgress = Math.min(100, Math.round((stats.totalXp / rank.nextXp) * 100));

  const visibleGames = useMemo(
    () =>
      ARCADE_GAMES.filter((g) => {
        if (categoryFilter === "ALL") return true;
        return g.category === categoryFilter;
      }),
    [categoryFilter]
  );

  const launchGame = (game: GameCardMeta) => {
    if (game.href) {
      router.push(game.href);
      return;
    }
    router.push(`/dashboard/games?play=${game.id}`);
  };

  const launchRandomGame = () => {
    const picked = ARCADE_GAMES[Math.floor(Math.random() * ARCADE_GAMES.length)];
    launchGame(picked);
  };

  const exitActiveGame = () => {
    setStats(loadArcadeStats());
    router.push("/dashboard/games");
  };

  if (activeGame === "survival") {
    return (
      <DashboardShell>
        <div className="p-4 md:p-8 max-w-6xl mx-auto pb-20">
          <RankerSurvivalGame
            targetExam={targetExam}
            onExit={exitActiveGame}
            onStatsUpdated={setStats}
          />
        </div>
      </DashboardShell>
    );
  }

  if (activeGame) {
    return (
      <DashboardShell>
        <div className="p-4 md:p-8 max-w-4xl mx-auto pb-20">
          <ArcadeSprintGame
            gameId={activeGame}
            targetExam={targetExam}
            onExit={exitActiveGame}
            onStatsUpdated={setStats}
          />
        </div>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell>
      <div className="p-3.5 sm:p-6 md:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-8 pb-24">
        {/* Hero Arcade Banner */}
        <section className="relative rounded-2xl sm:rounded-[32px] overflow-hidden bg-slate-950 p-5 sm:p-8 md:p-10 text-white shadow-2xl border border-white/10">
          <div className="absolute top-0 right-0 w-1/2 h-full bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.35),transparent_70%)] pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-amber-500 rounded-full blur-[120px] opacity-20 pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-8">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full bg-white/10 border border-white/15 text-amber-300 text-[11px] font-bold tracking-widest uppercase mb-3 sm:mb-4">
                <Gamepad2 className="w-3.5 h-3.5" /> Study Arcade • {targetExam}
              </div>
              <h1 className="text-[26px] sm:text-4xl md:text-5xl font-display font-bold tracking-tight mb-2 sm:mb-3 leading-[1.12]">
                Learn Faster.{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-indigo-300 to-cyan-300">
                  Play Smarter.
                </span>
              </h1>
              <p className="text-slate-300 text-[13px] sm:text-base leading-relaxed mb-4 sm:mb-6 max-w-xl">
                6 fast-paced JEE &amp; NEET skill games for formulas, NCERT traps, reagents, dimensions &amp; exceptions.
              </p>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={launchRandomGame}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-3 sm:py-3.5 rounded-xl sm:rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:opacity-95 active:scale-[0.98] touch-manipulation text-white text-[12px] sm:text-[13px] font-bold shadow-lg shadow-indigo-500/30 transition-all"
                >
                  <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Surprise Game</span>
                </button>
                <Link
                  href="/dashboard/flashcard-drive"
                  className="inline-flex items-center justify-center gap-1 sm:gap-2 px-3.5 sm:px-5 py-3 sm:py-3.5 rounded-xl sm:rounded-2xl bg-white/10 hover:bg-white/15 active:scale-[0.98] touch-manipulation border border-white/15 text-white text-[12px] sm:text-[13px] font-bold transition-all"
                >
                  <span>Flashcards</span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </Link>
              </div>
            </div>

            {/* Player Arcade Card */}
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl sm:rounded-[24px] p-4 sm:p-5 w-full lg:w-[320px] shrink-0 space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-widest text-slate-300">
                  Arcade Rank
                </span>
                <span className={`text-[12px] font-bold ${rank.color}`}>{rank.title}</span>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[26px] sm:text-[32px] font-mono font-bold text-white leading-none">
                    {stats.totalXp} <span className="text-[12px] font-sans text-slate-300 font-semibold">XP</span>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-300 mt-1">
                    {stats.gamesPlayed} Runs Completed
                  </div>
                </div>
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-amber-400/20 border border-amber-400/30 flex items-center justify-center text-amber-300">
                  <Trophy className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-bold text-slate-300 mb-1">
                  <span>Next Tier</span>
                  <span>
                    {stats.totalXp} / {rank.nextXp} XP
                  </span>
                </div>
                <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-indigo-400 rounded-full transition-all duration-500"
                    style={{ width: `${rankProgress}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Filter Pills */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm gap-1 overflow-x-auto scrollbar-hide flex-nowrap w-full sm:w-auto">
            {(
              [
                { id: "ALL", label: "All Games (6)" },
                { id: "SPEED", label: "60s Speed Sprints" },
                { id: "STRATEGY", label: "Boss & Traps" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`shrink-0 flex-1 sm:flex-none px-3.5 sm:px-4 py-2 rounded-xl text-[12px] font-bold transition-all ${
                  categoryFilter === tab.id
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] sm:text-[12px] font-semibold text-slate-500 px-1">
            Zero daily limits — earn XP anytime
          </span>
        </div>

        {/* 6 Games Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
          {visibleGames.map((game) => {
            const Icon = game.icon;
            const best = stats.bestScores[game.id] || 0;
            return (
              <div
                key={game.id}
                onClick={() => launchGame(game)}
                className="group bg-white rounded-2xl sm:rounded-[26px] border border-slate-200 p-4 sm:p-6 hover:border-indigo-300 hover:shadow-xl hover:shadow-indigo-500/10 active:scale-[0.98] touch-manipulation transition-all cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3 sm:mb-4">
                    <div
                      className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-gradient-to-br ${game.gradient} text-white flex items-center justify-center shadow-md shrink-0`}
                    >
                      <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {game.tag}
                      </span>
                      {best > 0 && (
                        <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                          {game.metric}: {best}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-[11px] sm:text-[11px] font-bold text-indigo-600 uppercase tracking-wider mb-1">
                    {game.subjectTag}
                  </div>
                  <h2 className="text-[18px] sm:text-[20px] font-display font-bold text-slate-900 mb-1.5 sm:mb-2 group-hover:text-indigo-600 transition-colors">
                    {game.title}
                  </h2>
                  <p className="text-[12px] sm:text-[13px] text-slate-500 leading-relaxed mb-4 sm:mb-6">
                    {game.desc}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[13px] font-bold text-indigo-600">
                  <span>Play Now</span>
                  <span className="w-8 h-8 rounded-full bg-indigo-50 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </DashboardShell>
  );
}

export default function BrainGamesPage() {
  return (
    <Suspense
      fallback={
        <DashboardShell>
          <div className="p-8 text-slate-500 text-sm">Loading Study Arcade...</div>
        </DashboardShell>
      }
    >
      <BrainGamesInner />
    </Suspense>
  );
}
