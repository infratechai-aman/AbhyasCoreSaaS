/**
 * Shared exam utilities used across all exam API routes.
 * Eliminates ~400 lines of duplicated code.
 */

import type { Option } from "./types";

// ── Array Shuffle ──
export function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ── Reassign Option IDs After Any Shuffle While Remapping Answer ──
export function reassignShuffledOptions(
  shuffled: Option[],
  answer: string
): { options: Option[]; answer: string } {
  const ids = ["A", "B", "C", "D"];
  let newAnswer = answer;
  const reassigned = shuffled.map((opt, idx) => {
    const newId = ids[idx] || opt.id;
    if (opt.id === answer) newAnswer = newId;
    return {
      id: newId,
      text: opt.text,
      ...(opt.image && { image: opt.image }),
    };
  });
  return { options: reassigned, answer: newAnswer };
}

// ── Shuffle Options & Remap Correct Answer ──
export function shuffleOptionsAndAnswer(
  options: Option[],
  answer: string
) {
  const shuffled = shuffleArray(options);
  return reassignShuffledOptions(shuffled, answer);
}

// ── Math Symbol Formatting ──
export function formatMathText(str: string): string {
  if (!str) return "";
  return str
    .replace(/(^|\b|\d)phi(\b|$)/g, "$1φ$2")
    .replace(/(^|\b|\d)theta(\b|$)/g, "$1θ$2")
    .replace(/(^|\b|\d)alpha(\b|$)/g, "$1α$2")
    .replace(/(^|\b|\d)beta(\b|$)/g, "$1β$2")
    .replace(/(^|\b|\d)gamma(\b|$)/g, "$1γ$2")
    .replace(/(^|\b|\d)lambda(\b|$)/g, "$1λ$2")
    .replace(/(^|\b|\d)mu(\b|$)/g, "$1μ$2")
    .replace(/(^|\b|\d)pi(\b|$)/g, "$1π$2")
    .replace(/(^|\b|\d)omega(\b|$)/g, "$1ω$2")
    .replace(/(^|\b|\d)sigma(\b|$)/g, "$1σ$2")
    .replace(/(^|\b|\d)Delta(\b|$)/g, "$1Δ$2")
    .replace(/(^|\b|\d)infty(\b|$)/g, "$1∞$2")
    .replace(/\*/g, "·");
}

// ── Option Text Sanitization ──
export function sanitizeOptionText(str: string): string {
  let cleaned = formatMathText(str).trim();
  // Remove leading "Option X:" or "X)" prefixes
  cleaned = cleaned.replace(/^(Option\s*)?[A-Da-d][\.)\:\-]\s*/i, "");
  const lower = cleaned.toLowerCase();
  if (
    cleaned.length === 0 ||
    /^[A-D]$/i.test(cleaned) ||
    lower === "none" ||
    lower === "phi" ||
    cleaned === "φ" ||
    lower === "null" ||
    lower === "undefined" ||
    lower === "n/a"
  ) {
    return "None of the above";
  }
  return cleaned;
}

// ── Pad Options to Exactly 4 ──
export function padOptionsToFour(options: Option[]): Option[] {
  const ids = ["A", "B", "C", "D"];
  const fillers = [
    "None of the above",
    "All of the above",
    "Cannot be determined",
    "Not applicable",
  ];
  while (options.length < 4) {
    const nextId = ids[options.length];
    const existingTexts = options.map((o) => o.text.toLowerCase());
    const fillerText =
      fillers.find((f) => !existingTexts.includes(f.toLowerCase())) ||
      "None of the above";
    options.push({ id: nextId, text: fillerText });
  }
  return options;
}

// ── Sample Random Questions ──
export function sampleQuestions(questions: any[], count: number): any[] {
  if (!questions) return [];
  const validQuestions = Array.isArray(questions) ? questions : [questions];
  const shuffled = shuffleArray(validQuestions);
  // The bank holds ~1,000 repeated question texts; never serve the same one twice in a test.
  const seen = new Set<string>();
  const picked: any[] = [];
  for (const q of shuffled) {
    if (picked.length >= count) break;
    const key = questionKey(q);
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    picked.push(q);
  }
  return picked;
}

function questionKey(q: any): string {
  try {
    return extractXmlText(q?.text).toLowerCase().replace(/\s+/g, " ").trim();
  } catch {
    return "";
  }
}

// ── Sanitize Diagram / Image Paths ──
export function sanitizeQuestionImage(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed || /[\r\n\0]/.test(trimmed)) return undefined;

  const normalizedSlashes = trimmed.replace(/\\/g, "/");
  if (normalizedSlashes.includes("..")) return undefined;

  // Allow safe local relative assets under /question-images/, /diagrams/, or /assets/
  if (/^\/(question-images|diagrams|assets)\//i.test(normalizedSlashes)) {
    return normalizedSlashes;
  }

  // Allow base64 raster data URIs (exclude svg+xml to prevent inline scripts)
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }

  // Allow explicit https:// URLs only
  if (/^https:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:") return parsed.toString();
    } catch {
      return undefined;
    }
  }

  return undefined;
}

// ── Extract Plain Text Value From Scalar or XML Object Node ──
export function extractXmlText(raw: unknown): string {
  if (typeof raw === "string") return raw;
  if (typeof raw === "number" || typeof raw === "boolean") return String(raw);
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    if (obj["#text"] !== undefined) return extractXmlText(obj["#text"]);
    if (obj.text !== undefined) return extractXmlText(obj.text);
    if (obj.label !== undefined) return extractXmlText(obj.label);
  }
  return "";
}

function collectImagesFromKeys(obj: any, keys: string[]): string[] {
  if (!obj || typeof obj !== "object") return [];
  const results: string[] = [];
  const addCandidate = (val: unknown) => {
    if (Array.isArray(val)) {
      val.forEach(addCandidate);
      return;
    }
    const candidate = typeof val === "string" ? val : extractXmlText(val);
    const safe = sanitizeQuestionImage(candidate);
    if (safe && !results.includes(safe)) results.push(safe);
  };

  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null) {
      addCandidate(obj[key]);
    }
  }
  return results;
}

export function extractNodeImages(node: any): string[] {
  return collectImagesFromKeys(node, [
    "@_image",
    "@_diagram",
    "@_img",
    "image",
    "diagram",
    "img",
  ]);
}

export function extractQuestionMedia(q: any): {
  text: string;
  image?: string;
  images?: string[];
  explanation: string;
  explanationImage?: string;
} {
  const rawText = extractXmlText(q?.text);
  const questionImages = [
    ...extractNodeImages(q),
    ...extractNodeImages(q?.text),
  ].filter((img, idx, arr) => arr.indexOf(img) === idx);

  const rawExplanation = extractXmlText(q?.explanation);
  const expImages = [
    ...extractNodeImages(q?.explanation),
    ...collectImagesFromKeys(q, [
      "@_explanationImage",
      "@_explanationDiagram",
      "explanationImage",
      "explanationDiagram",
    ]),
  ].filter((img, idx, arr) => arr.indexOf(img) === idx);

  return {
    text: formatMathText(rawText),
    ...(questionImages[0] && { image: questionImages[0] }),
    ...(questionImages.length > 1 && { images: questionImages }),
    explanation: formatMathText(rawExplanation),
    ...(expImages[0] && { explanationImage: expImages[0] }),
  };
}

export function hasQuestionContent(q: any): boolean {
  if (!q) return false;
  if (extractXmlText(q.text).trim().length > 0) return true;
  if (extractNodeImages(q).length > 0) return true;
  return extractNodeImages(q.text).length > 0;
}

// ── Format Raw XML Options Into Structured Array ──
export function formatRawOptions(rawOptions: any[]): Option[] {
  return rawOptions.map((opt: any) => {
    if (typeof opt === "string" || typeof opt === "number") {
      return { id: "?", text: sanitizeOptionText(String(opt)) };
    }
    const image = extractNodeImages(opt)[0];
    const rawText = extractXmlText(opt);
    // Keep image-only options blank rather than inserting "None of the above"
    const text =
      image && rawText.trim().length === 0 ? "" : sanitizeOptionText(rawText);
    return {
      id: String(opt?.["@_id"] ?? ""),
      text,
      ...(image && { image }),
    };
  });
}

// ── Process a Single Raw Question From XML ──
export function processQuestion(q: any, index: number, difficulty?: string): any | null {
  if (!hasQuestionContent(q)) return null;

  const rawOptions = q.option
    ? Array.isArray(q.option)
      ? q.option
      : [q.option]
    : [];

  let formattedOptions = formatRawOptions(rawOptions);
  const originalAnswer = String(q.answer ?? "").trim();
  // A key that points at an option that doesn't exist can never be marked correct: skip it.
  if (formattedOptions.length > 0 && !formattedOptions.some((o) => o.id === originalAnswer)) return null;
  formattedOptions = padOptionsToFour(formattedOptions);
  const { options: shuffledOpts, answer: newAnswer } = shuffleOptionsAndAnswer(
    formattedOptions,
    originalAnswer
  );
  const media = extractQuestionMedia(q);

  return {
    id: q["@_id"] || `q${index + 1}`,
    text: media.text,
    ...(media.image && { image: media.image }),
    ...(media.images && { images: media.images }),
    options: shuffledOpts,
    answer: newAnswer,
    explanation: media.explanation,
    ...(media.explanationImage && { explanationImage: media.explanationImage }),
    difficulty: difficulty || q.difficulty || "medium",
    ...(q.subject && { subject: String(q.subject) }),
  };
}

export type AnswerKeyEntry = {
  answer: string;
  explanation: string;
  explanationImage?: string;
};

// ── Build Server-Side Answer Key Safely ──
export function buildAnswerKey(questions: any[]): Record<string, AnswerKeyEntry> {
  const answerKey: Record<string, AnswerKeyEntry> = {};
  questions.forEach((q: any) => {
    answerKey[q.id] = {
      answer: q.answer,
      explanation: q.explanation,
      ...(q.explanationImage && { explanationImage: q.explanationImage }),
    };
  });
  return answerKey;
}

// ── Strip Answers for Client Response ──
export function stripAnswersForClient(questions: any[]): any[] {
  return questions.map((q: any) => ({
    id: q.id,
    text: q.text,
    ...(q.image && { image: q.image }),
    ...(q.images && q.images.length > 0 && { images: q.images }),
    options: q.options,
    difficulty: q.difficulty,
    ...(q.chapterSource && { chapterSource: q.chapterSource }),
    ...(q.inferredSubject && { inferredSubject: q.inferredSubject }),
    ...(q.paperTitle && { paperTitle: q.paperTitle }),
  }));
}

// ── Calculate Per-Subject Question Quotas ──
/**
 * Distributes `totalQuestions` across subjects.
 * - NEET special case: Biology gets 2× weight (Botany + Zoology combined).
 *   e.g. 180 total with 3 subjects → Physics: 45, Chemistry: 45, Biology: 90
 * - General case: equal split with remainder distributed round-robin.
 *   e.g. 45 total with 3 subjects → 15 each
 */
export function calculateSubjectQuotas(
  subjects: string[],
  totalQuestions: number,
  targetExam?: string
): Record<string, number> {
  if (subjects.length === 0) return {};
  if (subjects.length === 1) return { [subjects[0]]: totalQuestions };

  const quotas: Record<string, number> = {};

  if (targetExam === "NEET" && subjects.includes("Biology")) {
    // NEET: Biology gets double weight
    // totalWeight = (number of non-Bio subjects × 1) + (Bio × 2)
    const totalWeight = subjects.length + 1; // Bio counts as 2
    const baseShare = Math.floor(totalQuestions / totalWeight);
    let remainder = totalQuestions % totalWeight;

    for (const sub of subjects) {
      const weight = sub === "Biology" ? 2 : 1;
      quotas[sub] = baseShare * weight;
    }
    // Distribute remainder: Biology first (since it has double weight), then others
    const orderedForRemainder = [...subjects].sort((a, b) =>
      a === "Biology" ? -1 : b === "Biology" ? 1 : 0
    );
    for (const sub of orderedForRemainder) {
      if (remainder <= 0) break;
      quotas[sub]++;
      remainder--;
    }
  } else {
    // General: equal split
    const perSubject = Math.floor(totalQuestions / subjects.length);
    let remainder = totalQuestions % subjects.length;
    for (const sub of subjects) {
      quotas[sub] = perSubject + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder--;
    }
  }

  return quotas;
}

// ── Distribute Questions Across Subjects Using Quotas ──
/**
 * Takes a flat list of questions (each with `inferredSubject`), groups by subject,
 * applies quotas from `calculateSubjectQuotas`, shuffles within each subject,
 * and returns a flat list ordered by subject.
 * If a subject has fewer questions than its quota, the surplus is redistributed.
 */
export function distributeQuestionsBySubject(
  allQuestions: any[],
  totalRequested: number,
  targetExam?: string
): any[] {
  // Group by subject
  const subjectGroups: Record<string, any[]> = {};
  allQuestions.forEach((q) => {
    const sub = q.inferredSubject || "Unknown";
    if (!subjectGroups[sub]) subjectGroups[sub] = [];
    subjectGroups[sub].push(q);
  });

  const subjectNames = Object.keys(subjectGroups);
  if (subjectNames.length <= 1) {
    // Single subject — just shuffle and slice
    return shuffleArray(allQuestions).slice(0, totalRequested);
  }

  // Calculate initial quotas
  const quotas = calculateSubjectQuotas(subjectNames, totalRequested, targetExam);

  // First pass: pick min(quota, available) from each subject
  const picked: Record<string, any[]> = {};
  let totalPicked = 0;
  let deficit = 0;

  for (const sub of subjectNames) {
    const pool = shuffleArray(subjectGroups[sub]);
    const quota = quotas[sub] || 0;
    const take = Math.min(quota, pool.length);
    picked[sub] = pool.slice(0, take);
    totalPicked += take;
    deficit += quota - take; // how many we couldn't fill
  }

  // Second pass: redistribute deficit to subjects that have surplus
  if (deficit > 0) {
    for (const sub of subjectNames) {
      if (deficit <= 0) break;
      const alreadyPicked = picked[sub].length;
      const available = subjectGroups[sub].length;
      const extra = Math.min(deficit, available - alreadyPicked);
      if (extra > 0) {
        const pool = shuffleArray(subjectGroups[sub]);
        picked[sub] = picked[sub].concat(
          pool.filter((q) => !picked[sub].includes(q)).slice(0, extra)
        );
        deficit -= extra;
      }
    }
  }

  // Combine in subject order (Physics → Chemistry → Maths/Bio)
  const subjectOrder = ["Physics", "Chemistry", "Mathematics", "Biology", "Unknown"];
  const ordered = subjectOrder.filter((s) => picked[s]?.length > 0);
  // Add any subjects not in the predefined order
  for (const s of subjectNames) {
    if (!ordered.includes(s) && picked[s]?.length > 0) ordered.push(s);
  }

  let result: any[] = [];
  for (const sub of ordered) {
    result = result.concat(picked[sub] || []);
  }

  return result;
}
