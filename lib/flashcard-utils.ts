import { flashcardDecks, type Flashcard } from "./flashcard-data";
import { shuffleArray } from "./exam-utils";

export const STARRED_STORAGE_KEY = "abhyas_starred_flashcards";
export const BLITZ_BEST_STORAGE_KEY = "abhyas_formula_blitz_best";

export interface FormulaQuizOption {
  id: string;
  text: string;
}

export interface FormulaQuizQuestion {
  id: string;
  card: Flashcard;
  direction: "concept-to-formula" | "formula-to-concept";
  promptLabel: string;
  prompt: string;
  topicBadge: string;
  options: FormulaQuizOption[];
  correctOptionId: string;
  correctText: string;
}

/** Returns all flashcards applicable to an exam track without duplicates. */
export function getAllFlashcards(exam: "JEE" | "NEET" | "ALL"): Flashcard[] {
  const allowedSubjects =
    exam === "JEE"
      ? new Set(["Physics", "Chemistry", "Mathematics"])
      : exam === "NEET"
      ? new Set(["Physics", "Chemistry", "Biology"])
      : new Set(["Physics", "Chemistry", "Mathematics", "Biology"]);

  const combined: Flashcard[] = [];
  for (const cards of Object.values(flashcardDecks)) {
    for (const c of cards) {
      if (allowedSubjects.has(c.subject)) combined.push(c);
    }
  }
  return combined;
}

export function loadStarredFlashcards(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(STARRED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

export function saveStarredFlashcards(ids: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STARRED_STORAGE_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage quota errors
  }
}

export function getBlitzHighScore(trackKey: string): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = localStorage.getItem(BLITZ_BEST_STORAGE_KEY);
    if (!raw) return 0;
    const map = JSON.parse(raw);
    return typeof map?.[trackKey] === "number" ? map[trackKey] : 0;
  } catch {
    return 0;
  }
}

export function saveBlitzHighScore(trackKey: string, score: number): number {
  if (typeof window === "undefined") return score;
  try {
    const raw = localStorage.getItem(BLITZ_BEST_STORAGE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    const prev = typeof map?.[trackKey] === "number" ? map[trackKey] : 0;
    const best = Math.max(prev, score);
    map[trackKey] = best;
    localStorage.setItem(BLITZ_BEST_STORAGE_KEY, JSON.stringify(map));
    return best;
  } catch {
    return score;
  }
}

/** Builds a 4-option formula recognition question with topic/subject-matched distractors. */
export function buildFormulaQuizQuestion(
  card: Flashcard,
  fullPool: Flashcard[],
  direction: "concept-to-formula" | "formula-to-concept"
): FormulaQuizQuestion {
  const targetField: "back" | "front" =
    direction === "concept-to-formula" ? "back" : "front";
  const formatAnswer = (c: Flashcard) =>
    direction === "concept-to-formula" ? c.back : c.front;

  const correctText = formatAnswer(card);
  const seen = new Set<string>([correctText.trim().toLowerCase()]);

  // Prioritize distractors from the same topic, then same subject, then rest of pool
  const sameTopic = shuffleArray(
    fullPool.filter((c) => c.id !== card.id && c.topic === card.topic)
  );
  const sameSubject = shuffleArray(
    fullPool.filter(
      (c) => c.id !== card.id && c.topic !== card.topic && c.subject === card.subject
    )
  );
  const others = shuffleArray(
    fullPool.filter((c) => c.id !== card.id && c.subject !== card.subject)
  );

  const distractors: string[] = [];
  for (const candidate of [...sameTopic, ...sameSubject, ...others]) {
    if (distractors.length >= 3) break;
    const txt = formatAnswer(candidate);
    const key = txt.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    // Also skip identically worded prompt collisions in reverse mode
    if (targetField === "front" && candidate.back.trim().toLowerCase() === card.back.trim().toLowerCase()) {
      continue;
    }
    seen.add(key);
    distractors.push(txt);
  }

  const rawOptions = shuffleArray([
    { text: correctText, isCorrect: true },
    ...distractors.map((text) => ({ text, isCorrect: false })),
  ]);

  const ids = ["A", "B", "C", "D"];
  let correctOptionId = "A";
  const options: FormulaQuizOption[] = rawOptions.map((opt, idx) => {
    const id = ids[idx] || String(idx + 1);
    if (opt.isCorrect) correctOptionId = id;
    return { id, text: opt.text };
  });

  return {
    id: card.id,
    card,
    direction,
    promptLabel:
      direction === "concept-to-formula"
        ? "Select Correct Formula / Rule"
        : "Identify Law / Concept For Formula",
    prompt: direction === "concept-to-formula" ? card.front : card.back,
    topicBadge: `${card.subject} • ${card.topic}`,
    options,
    correctOptionId,
    correctText,
  };
}

export function generateFormulaQuiz(
  cards: Flashcard[],
  distractorPool: Flashcard[],
  count: number,
  mode: "forward" | "reverse" | "mixed" = "mixed"
): FormulaQuizQuestion[] {
  if (cards.length === 0) return [];
  const shuffled = shuffleArray(cards);
  const picked = shuffled.slice(0, Math.min(count, shuffled.length));

  return picked.map((card, i) => {
    const direction: "concept-to-formula" | "formula-to-concept" =
      mode === "forward"
        ? "concept-to-formula"
        : mode === "reverse"
        ? "formula-to-concept"
        : i % 2 === 0
        ? "concept-to-formula"
        : "formula-to-concept";
    return buildFormulaQuizQuestion(card, distractorPool, direction);
  });
}
