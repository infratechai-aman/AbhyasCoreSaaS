"use client";

import { FormulaText, stripLatexForSearch } from "@/components/ui/formula-text";

import { useState, useCallback, useEffect, useMemo } from "react";
import Link from "next/link";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { flashcardDecks, allDecks, Flashcard } from "@/lib/flashcard-data";
import { shuffleArray } from "@/lib/exam-utils";
import {
  getAllFlashcards,
  loadStarredFlashcards,
  saveStarredFlashcards,
} from "@/lib/flashcard-utils";
import {
  Zap,
  RotateCcw,
  Check,
  X,
  Sparkles,
  Trophy,
  Star,
  Search,
  Layers,
  BookOpen,
  Gamepad2,
  Eye,
  EyeOff,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";

type DeckSelection = string; // "ALL_COMBINED" | deck name | "STARRED"

export default function FlashcardDrivePage() {
  const { userData } = useAuth();
  const targetExam: "JEE" | "NEET" = userData?.targetExam === "NEET" ? "NEET" : "JEE";

  const visibleDecks = useMemo(
    () =>
      allDecks.filter((deck) => {
        if (targetExam === "JEE" && deck.includes("Biology")) return false;
        if (targetExam === "NEET" && deck.includes("Mathematics")) return false;
        return true;
      }),
    [targetExam]
  );

  const allExamCards = useMemo(() => getAllFlashcards(targetExam), [targetExam]);

  const [selectedDeck, setSelectedDeck] = useState<DeckSelection>("ALL_COMBINED");
  const [selectedTopic, setSelectedTopic] = useState<string>("ALL");
  const [deckLimit, setDeckLimit] = useState<number>(30); // 20 | 40 | 0 (All)
  const [viewMode, setViewMode] = useState<"CARDS" | "DIRECTORY">("CARDS");
  const [searchQuery, setSearchQuery] = useState("");
  const [hideAnswersInDirectory, setHideAnswersInDirectory] = useState(false);

  const [starredIds, setStarredIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    setStarredIds(loadStarredFlashcards());
  }, []);

  useEffect(() => {
    if (
      selectedDeck !== "ALL_COMBINED" &&
      selectedDeck !== "STARRED" &&
      !visibleDecks.includes(selectedDeck)
    ) {
      setSelectedDeck("ALL_COMBINED");
      setSelectedTopic("ALL");
    }
  }, [visibleDecks, selectedDeck]);

  const baseDeckCards = useMemo<Flashcard[]>(() => {
    if (selectedDeck === "ALL_COMBINED") return allExamCards;
    if (selectedDeck === "STARRED") {
      return allExamCards.filter((c) => starredIds.has(c.id));
    }
    return flashcardDecks[selectedDeck] || [];
  }, [selectedDeck, allExamCards, starredIds]);

  const topics = useMemo(() => {
    const uniq = Array.from(new Set(baseDeckCards.map((c) => c.topic))).sort();
    return uniq;
  }, [baseDeckCards]);

  useEffect(() => {
    if (selectedTopic !== "ALL" && !topics.includes(selectedTopic)) {
      setSelectedTopic("ALL");
    }
  }, [topics, selectedTopic]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return baseDeckCards.filter((c) => {
      if (selectedTopic !== "ALL" && c.topic !== selectedTopic) return false;
      if (q) {
        const hay = `${stripLatexForSearch(c.front)} ${stripLatexForSearch(c.back)} ${c.topic} ${c.subject}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [baseDeckCards, selectedTopic, searchQuery]);

  // Spaced Mastery Loop Queue State
  const [activeQueue, setActiveQueue] = useState<Flashcard[]>([]);
  const [isFlipped, setIsFlipped] = useState(false);
  const [knownCount, setKnownCount] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [totalInitial, setTotalInitial] = useState(0);

  const initDeck = useCallback(() => {
    const shuffled = shuffleArray(filteredCards);
    const sliced = deckLimit > 0 ? shuffled.slice(0, deckLimit) : shuffled;
    setActiveQueue(sliced);
    setTotalInitial(sliced.length);
    setKnownCount(0);
    setReviewCount(0);
    setIsFlipped(false);
  }, [filteredCards, deckLimit]);

  useEffect(() => {
    initDeck();
  }, [initDeck]);

  const card = activeQueue[0];
  const isComplete = activeQueue.length === 0 && totalInitial > 0;
  const progress = totalInitial > 0 ? (knownCount / totalInitial) * 100 : 0;

  const handleFlip = useCallback(() => setIsFlipped((f) => !f), []);

  const markKnown = useCallback(() => {
    setIsFlipped(false);
    setActiveQueue((prev) => prev.slice(1));
    setKnownCount((k) => k + 1);
  }, []);

  const markReview = useCallback(() => {
    setIsFlipped(false);
    setActiveQueue((prev) => {
      if (prev.length <= 1) return prev;
      const [current, ...rest] = prev;
      return [...rest, current];
    });
    setReviewCount((r) => r + 1);
  }, []);

  const toggleStar = useCallback((id: string) => {
    setStarredIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveStarredFlashcards(next);
      return next;
    });
  }, []);

  // Keyboard shortcuts for quick desktop study
  useEffect(() => {
    if (viewMode !== "CARDS" || !card) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.code === "Space") {
        e.preventDefault();
        handleFlip();
      } else if (isFlipped && (e.key === "ArrowRight" || e.key.toLowerCase() === "d")) {
        e.preventDefault();
        markKnown();
      } else if (isFlipped && (e.key === "ArrowLeft" || e.key.toLowerCase() === "a")) {
        e.preventDefault();
        markReview();
      } else if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        toggleStar(card.id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewMode, card, isFlipped, handleFlip, markKnown, markReview, toggleStar]);

  return (
    <DashboardShell>
      <div className="p-3.5 sm:p-6 md:p-8 max-w-5xl mx-auto space-y-4 sm:space-y-6 pb-24">
        {/* Top Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-violet-100 flex items-center justify-center shrink-0">
              <Zap className="w-6 h-6 text-violet-600" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[28px] font-display font-bold text-slate-900">
                  Flashcard Formula Drive
                </h1>
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-violet-50 text-violet-700 border border-violet-200">
                  {allExamCards.length} {targetExam} Concepts & Formulas
                </span>
              </div>
              <p className="text-slate-500 text-[14px]">
                Spaced recall loop + searchable cheat sheet across Physics, Chemistry & {targetExam === "NEET" ? "Biology" : "Maths"}.
              </p>
            </div>
          </div>

          <Link
            href="/dashboard/formula-blitz"
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-[13px] font-bold shadow-lg shadow-indigo-500/20 hover:opacity-95 transition-all shrink-0"
          >
            <Gamepad2 className="w-4 h-4" />
            Play Formula Blitz Game
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Mode Switcher Tabs: Spaced Flashcards vs Formula Directory */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white border border-slate-200 rounded-2xl p-2">
          <div className="grid grid-cols-2 sm:inline-flex gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode("CARDS")}
              className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl text-[12px] sm:text-[13px] font-bold transition-all ${
                viewMode === "CARDS"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Layers className="w-4 h-4 shrink-0" />
              <span>Flashcards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("DIRECTORY")}
              className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl text-[12px] sm:text-[13px] font-bold transition-all ${
                viewMode === "DIRECTORY"
                  ? "bg-violet-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-violet-50 hover:text-violet-700"
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>Formula Sheet ({filteredCards.length})</span>
            </button>
          </div>

          <div className="grid grid-cols-3 sm:flex items-center gap-1.5 px-1 sm:px-2">
            {[
              { label: "20 Cards", val: 20 },
              { label: "40 Cards", val: 40 },
              { label: `All (${filteredCards.length})`, val: 0 },
            ].map((opt) => (
              <button
                key={opt.val}
                type="button"
                onClick={() => setDeckLimit(opt.val)}
                className={`min-h-[44px] px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                  deckLimit === opt.val
                    ? "bg-violet-100 text-violet-800 border border-violet-300"
                    : "text-slate-500 hover:bg-slate-100"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Deck Selector (All Combined + Subjects + Saved Stars) */}
        <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1 flex-nowrap sm:flex-wrap">
          <button
            type="button"
            onClick={() => {
              setSelectedDeck("ALL_COMBINED");
              setSelectedTopic("ALL");
            }}
            className={`shrink-0 min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl text-[12px] sm:text-[13px] font-bold transition-all ${
              selectedDeck === "ALL_COMBINED"
                ? "bg-violet-600 text-white shadow-md shadow-violet-600/20"
                : "bg-white border border-slate-200 text-slate-700 hover:border-violet-300"
            }`}
          >
            All {targetExam} ({allExamCards.length})
          </button>

          {visibleDecks.map((deck) => (
            <button
              key={deck}
              type="button"
              onClick={() => {
                setSelectedDeck(deck);
                setSelectedTopic("ALL");
              }}
              className={`shrink-0 min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl text-[12px] sm:text-[13px] font-bold transition-all ${
                selectedDeck === deck
                  ? "bg-violet-600 text-white shadow-md shadow-violet-600/20"
                  : "bg-white border border-slate-200 text-slate-700 hover:border-violet-300"
              }`}
            >
              {deck.replace(" Core Concepts", "").replace(" Laws & Reactions", "").replace(" Quick Recall", "")} ({flashcardDecks[deck]?.length || 0})
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              setSelectedDeck("STARRED");
              setSelectedTopic("ALL");
            }}
            className={`shrink-0 min-h-[44px] inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-[12px] sm:text-[13px] font-bold transition-all ${
              selectedDeck === "STARRED"
                ? "bg-amber-500 text-white shadow-md shadow-amber-500/25"
                : "bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100"
            }`}
          >
            <Star className="w-3.5 h-3.5 fill-current" />
            Saved ({starredIds.size})
          </button>
        </div>

        {/* Search & Topic Filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="flashcard-search"
              aria-label="Search flashcards by formula, law, constant, or topic"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search formula, law, constant, or topic (e.g. Bernoulli, Nernst, Bayes)..."
              className="w-full pl-10 pr-10 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-200 text-[13px] font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 min-w-[36px] min-h-[36px] flex items-center justify-center"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter flashcards by topic"
            value={selectedTopic}
            onChange={(e) => setSelectedTopic(e.target.value)}
            className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-200 text-[13px] font-bold text-slate-700 focus:outline-none focus:border-violet-400 min-w-[190px]"
          >
            <option value="ALL">All Topics ({topics.length})</option>
            {topics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        {viewMode === "DIRECTORY" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] font-semibold text-slate-500">
                Showing {filteredCards.length} formulas & rules
              </p>
              <button
                type="button"
                onClick={() => setHideAnswersInDirectory((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-[12px] font-bold text-slate-700 hover:border-violet-300"
              >
                {hideAnswersInDirectory ? (
                  <>
                    <Eye className="w-3.5 h-3.5 text-violet-600" /> Reveal All Formulas
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5 text-slate-500" /> Blur Formulas (Self-Test)
                  </>
                )}
              </button>
            </div>

            {filteredCards.length === 0 ? (
              <div className="bg-white rounded-[24px] border border-slate-200 p-10 text-center text-slate-500 text-[14px]">
                No matching formulas found. Try clearing filters or starring cards first.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredCards.map((c) => {
                  const isStar = starredIds.has(c.id);
                  return (
                    <div
                      key={c.id}
                      className="bg-white rounded-[20px] border border-slate-200 p-5 flex flex-col justify-between gap-3 hover:border-violet-300 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200/70">
                            {c.subject} • {c.topic}
                          </span>
                          <h3 className="text-[16px] font-sans font-bold tracking-normal text-slate-900 mt-2">
                            <FormulaText text={c.front} />
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleStar(c.id)}
                          aria-label="Toggle star"
                          className={`p-1.5 rounded-lg transition-colors ${
                            isStar
                              ? "text-amber-500 bg-amber-50"
                              : "text-slate-300 hover:text-amber-500"
                          }`}
                        >
                          <Star className={`w-4 h-4 ${isStar ? "fill-current" : ""}`} />
                        </button>
                      </div>
                      <div
                        className={`text-[14px] font-sans font-semibold bg-slate-50 border border-slate-100 rounded-xl p-3.5 whitespace-pre-wrap text-slate-800 leading-relaxed transition-all ${
                          hideAnswersInDirectory ? "blur-sm hover:blur-none select-none cursor-pointer" : ""
                        }`}
                      >
                        <FormulaText text={c.back} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Progress Bar */}
            {!isComplete && totalInitial > 0 && (
              <div className="flex items-center gap-4">
                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-violet-500 to-indigo-500 rounded-full transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <span className="text-[13px] font-bold text-slate-500 shrink-0">
                  {knownCount} / {totalInitial} Mastered
                </span>
              </div>
            )}

            {/* Stats Row */}
            {!isComplete && totalInitial > 0 && (
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-3 text-center">
                  <div className="text-[20px] font-bold text-emerald-700">{knownCount}</div>
                  <div className="text-[11px] font-bold text-emerald-500 uppercase tracking-wider">
                    Mastered
                  </div>
                </div>
                <div className="bg-amber-50 border border-amber-100 rounded-2xl p-3 text-center">
                  <div className="text-[20px] font-bold text-amber-700">{reviewCount}</div>
                  <div className="text-[11px] font-bold text-amber-500 uppercase tracking-wider">
                    Mistakes
                  </div>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3 text-center">
                  <div className="text-[20px] font-bold text-slate-700">{activeQueue.length}</div>
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    In Queue
                  </div>
                </div>
              </div>
            )}

            {/* Flashcard Game Area */}
            {filteredCards.length === 0 ? (
              <div className="bg-white rounded-[24px] border border-slate-200 p-12 text-center">
                <p className="text-[16px] font-bold text-slate-800 mb-1">
                  {selectedDeck === "STARRED" ? "No starred formulas yet" : "No formulas match your filter"}
                </p>
                <p className="text-[13px] text-slate-500 mb-4">
                  {selectedDeck === "STARRED"
                    ? "Tap the ★ icon on any formula card to save tricky laws and exceptions here."
                    : "Try clearing search or switching topics."}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDeck("ALL_COMBINED");
                    setSelectedTopic("ALL");
                    setSearchQuery("");
                  }}
                  className="px-5 py-2.5 rounded-xl bg-violet-600 text-white text-[13px] font-bold hover:bg-violet-500"
                >
                  Browse All Formulas
                </button>
              </div>
            ) : isComplete ? (
              <div className="py-16 text-center animate-in fade-in zoom-in duration-500">
                <div className="w-24 h-24 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-full mx-auto flex items-center justify-center shadow-2xl shadow-emerald-500/30 mb-8">
                  <Trophy className="w-10 h-10 text-white" />
                </div>
                <h2 className="text-[32px] font-display font-bold text-slate-900 mb-2">
                  Deck Mastered!
                </h2>
                <p className="text-slate-500 max-w-md mx-auto mb-8">
                  Incredible work! You locked all {totalInitial} formulas into long-term memory. Ready to test your recall speed?
                </p>
                <div className="flex flex-wrap justify-center gap-4">
                  <button
                    type="button"
                    onClick={initDeck}
                    className="flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-100 text-slate-700 font-bold text-[14px] hover:bg-slate-200 transition-all"
                  >
                    <RotateCcw className="w-4 h-4" /> Replay Deck
                  </button>
                  <Link
                    href="/dashboard/formula-blitz"
                    className="flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 text-white font-bold text-[14px] hover:bg-indigo-500 shadow-lg shadow-indigo-500/20 transition-all"
                  >
                    <Gamepad2 className="w-4 h-4" /> Test Yourself in Formula Blitz
                  </Link>
                </div>
              </div>
            ) : card ? (
              <div className="max-w-3xl mx-auto">
                <div
                  onClick={handleFlip}
                  className="relative w-full min-h-[250px] sm:min-h-[320px] cursor-pointer group touch-manipulation"
                >
                  {/* Star button floating inside card */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleStar(card.id);
                    }}
                    aria-label="Bookmark formula"
                    className={`absolute top-3 right-3 sm:top-4 sm:right-4 z-20 min-w-[44px] min-h-[44px] flex items-center justify-center p-2.5 rounded-full border transition-all ${
                      starredIds.has(card.id)
                        ? "bg-amber-50 border-amber-200 text-amber-500"
                        : "bg-white/80 border-slate-200 text-slate-400 hover:text-amber-500"
                    }`}
                  >
                    <Star className={`w-4 h-4 ${starredIds.has(card.id) ? "fill-current" : ""}`} />
                  </button>

                  {/* Front */}
                  <div
                    className={`absolute inset-0 rounded-2xl sm:rounded-[28px] border-2 p-5 sm:p-8 flex flex-col justify-center items-center text-center transition-all duration-300 ${
                      isFlipped ? "opacity-0 scale-95 pointer-events-none" : "opacity-100 scale-100"
                    } border-violet-200 bg-gradient-to-br from-violet-50 to-white hover:border-violet-300 hover:shadow-xl hover:shadow-violet-500/10`}
                  >
                    <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-violet-600 mb-3 sm:mb-4 bg-violet-100 px-3 py-1 rounded-full">
                      {card.subject} • {card.topic}
                    </div>
                    <div className="text-[20px] sm:text-[28px] font-sans font-bold tracking-normal text-slate-900 leading-tight mb-4 sm:mb-6">
                      <FormulaText text={card.front} />
                    </div>
                    <div className="flex items-center gap-2 text-[11px] sm:text-[12px] font-bold text-violet-400">
                      <Sparkles className="w-3.5 h-3.5" /> Tap card to reveal formula
                    </div>
                  </div>

                  {/* Back */}
                  <div
                    className={`absolute inset-0 rounded-2xl sm:rounded-[28px] border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-violet-50 p-5 sm:p-8 flex flex-col justify-center items-center text-center transition-all duration-300 shadow-xl shadow-indigo-500/10 ${
                      isFlipped ? "opacity-100 scale-100" : "opacity-0 scale-95 pointer-events-none"
                    }`}
                  >
                    <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-indigo-500 mb-3 sm:mb-4">
                      {card.topic} • Formula / Rule
                    </div>
                    <div className="text-[17px] sm:text-[22px] font-sans font-bold text-slate-800 leading-relaxed whitespace-pre-wrap max-w-lg">
                      <FormulaText text={card.back} />
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div
                  className={`grid grid-cols-2 sm:flex items-center justify-center gap-3 sm:gap-4 mt-5 sm:mt-8 transition-all duration-300 ${
                    isFlipped ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      markReview();
                    }}
                    className="flex items-center justify-center gap-2 px-4 sm:px-8 py-3.5 sm:py-4 rounded-2xl bg-amber-100 text-amber-800 font-bold text-[13px] sm:text-[15px] hover:bg-amber-200 active:scale-[0.97] touch-manipulation transition-all"
                  >
                    <X className="w-4 h-4 sm:w-5 sm:h-5" /> Need Review
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      markKnown();
                    }}
                    className="flex items-center justify-center gap-2 px-4 sm:px-8 py-3.5 sm:py-4 rounded-2xl bg-emerald-500 text-white font-bold text-[13px] sm:text-[15px] hover:bg-emerald-600 active:scale-[0.97] touch-manipulation shadow-lg shadow-emerald-500/30 transition-all"
                  >
                    <Check className="w-4 h-4 sm:w-5 sm:h-5" /> Got It!
                  </button>
                </div>

                <div
                  className={`hidden md:block text-center mt-6 text-[12px] font-semibold text-slate-400 transition-all ${
                    isFlipped ? "opacity-0 pointer-events-none" : "opacity-100"
                  }`}
                >
                  Shortcuts: <span className="font-mono">Space</span> flip •{" "}
                  <span className="font-mono">S</span> star •{" "}
                  <span className="font-mono">← / →</span> grade
                </div>
              </div>
            ) : null}

            {/* Global Reset */}
            {!isComplete && filteredCards.length > 0 && (
              <div className="flex justify-center pt-6 border-t border-slate-100">
                <button
                  type="button"
                  onClick={initDeck}
                  className="min-h-[44px] inline-flex items-center gap-2 px-3 text-[12px] font-bold text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reshuffle Deck From Beginning
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardShell>
  );
}
