import { prepareExam } from "@/lib/exam-preview";
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { XMLParser } from 'fast-xml-parser';
import { requireAuth } from '@/lib/auth-middleware';
import { isRateLimited } from '@/lib/rate-limit';
import { checkExamAccess } from '@/lib/subscription-middleware';
import { sanitizeChapterId } from '@/lib/sanitize';
import {
  buildAnswerKey,
  extractQuestionMedia,
  extractXmlText,
  formatRawOptions,
  hasQuestionContent,
  padOptionsToFour,
  reassignShuffledOptions,
} from '@/lib/exam-utils';

export const dynamic = 'force-dynamic';

// Seeded pseudo-random number generator (Mulberry32)
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(array: T[], seed: number): T[] {
  const arr = [...array];
  const rand = mulberry32(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Get today's date string in IST (UTC+5:30)
function getISTDateString(): string {
  const now = new Date();
  const istOffset = 5.5 * 60 * 60 * 1000; // 5h30m in ms
  const istDate = new Date(now.getTime() + istOffset);
  return istDate.toISOString().split('T')[0]; // YYYY-MM-DD
}

// Simple string hash → stable numeric seed
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    hash = (hash << 5) - hash + c;
    hash |= 0;
  }
  return Math.abs(hash);
}


const JEE_CHAPTERS = [
  "kinematics","laws_of_motion","work_energy_power","gravitation",
  "current_electricity","electrostatic_potential_and_capacitance",
  "moving_charges_and_magnetism","ray_optics_and_optical_instruments",
  "some_basic_concepts_of_chemistry","equilibrium","chemical_kinetics",
  "electrochemistry","organic_chemistry_some_basic_principles_and_techniques",  
  "complex_numbers_and_quadratic_equations","sequences_and_series",
  "application_of_derivatives","integrals","probability_12"
];

const NEET_CHAPTERS = [
  "cell_the_unit_of_life","biological_classification","plant_kingdom",
  "human_health_and_disease","molecular_basis_of_inheritance",
  "evolution","neural_control_and_coordination",
  "human_reproduction","reproductive_health",
  "photosynthesis_in_higher_plants","respiration_in_plants",
  "current_electricity","electrostatic_potential_and_capacitance",
  "dual_nature_of_radiation","atoms",
  "some_basic_concepts_of_chemistry","equilibrium","chemical_kinetics",
  "coordination_compounds"
];

export async function GET(request: Request) {
  try {
    // Auth check
    const authResult = await requireAuth(request);
    if (authResult instanceof NextResponse) return authResult;

    // Rate limit
    if (await isRateLimited(`exam:${authResult.uid}`, 30, 60_000)) {
      return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
    }

    // Server-side subscription enforcement
    const subCheck = await checkExamAccess(authResult);
    if (subCheck instanceof NextResponse) return subCheck;

    const { searchParams } = new URL(request.url);
    const exam = (searchParams.get('exam') || 'JEE').toUpperCase();
    const userId = authResult.uid; // MED-02 FIX: Use verified uid, not untrusted query param
    const count = parseInt(searchParams.get('q') || '10', 10);

    const dateStr = getISTDateString();
    // Seed = hash of "userId + date" → same user gets same questions all day, resets next day
    const seed = hashString(`${userId}-${dateStr}-${exam}`);

    const chapters = exam === 'NEET' ? NEET_CHAPTERS : JEE_CHAPTERS;
    const shuffledChapters = seededShuffle(chapters, seed);

    const rawDir = path.join(process.cwd(), 'raw_questions');
    const resolvedRawDir = path.resolve(rawDir);
    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });

    let allQuestions: any[] = [];

    for (const rawChapter of shuffledChapters) {
      // Sanitize chapter ID (CRITICAL-17)
      const chapter = sanitizeChapterId(rawChapter);
      if (!chapter) continue;

      const filePath = path.join(rawDir, `${chapter}.xml`);
      const resolvedPath = path.resolve(filePath);
      if (!resolvedPath.startsWith(resolvedRawDir + path.sep)) continue;

      if (!fs.existsSync(filePath)) continue;
      try {
        const xmlData = fs.readFileSync(filePath, 'utf-8');
        const result = parser.parse(xmlData);
        if (result.chapter) {
          const easyQs   = result.chapter.easy?.question   || [];
          const mediumQs = result.chapter.medium?.question || [];
          const hardQs   = result.chapter.hard?.question   || [];
          const easyArr   = Array.isArray(easyQs)   ? easyQs   : [easyQs];
          const mediumArr = Array.isArray(mediumQs) ? mediumQs : [mediumQs];
          const hardArr   = Array.isArray(hardQs)   ? hardQs   : [hardQs];
          const combined = [...easyArr, ...mediumArr, ...hardArr].filter(hasQuestionContent);
          const mapped = combined.map((q: any, qIdx: number) => {
            const rawOptions = q.option ? (Array.isArray(q.option) ? q.option : [q.option]) : [];
            const realOptions = formatRawOptions(rawOptions);
            // A key that points at no option can never be marked correct: skip the question.
            if (realOptions.length > 0 && !realOptions.some((o) => o.id === String(q.answer ?? "").trim())) return null;
            const formattedOptions = padOptionsToFour(realOptions);
            const media = extractQuestionMedia(q);

            // Shuffle options using seeded RNG so order is consistent per day
            const optSeed = seed + qIdx + hashString(extractXmlText(q.text) || media.image || "");
            const originalAnswer = String(q.answer ?? "");
            const seededOpts = seededShuffle(formattedOptions, optSeed);
            const { options: reassigned, answer: newAnswer } = reassignShuffledOptions(
              seededOpts,
              originalAnswer
            );

            return {
              id: q["@_id"] || Math.random().toString(36).slice(2, 9),
              text: media.text,
              ...(media.image && { image: media.image }),
              ...(media.images && { images: media.images }),
              options: reassigned,
              answer: newAnswer,
              explanation: media.explanation,
              ...(media.explanationImage && { explanationImage: media.explanationImage }),
              difficulty: q.difficulty || "medium",
              chapterSource: chapter
            };
          });
          allQuestions = allQuestions.concat(mapped.filter(Boolean));
        }
      } catch (e) {
        console.error(`Error parsing ${chapter}.xml:`, e);
      }
      if (allQuestions.length >= count * 5) break; // enough pool collected
    }

    if (allQuestions.length === 0) {
      return NextResponse.json({ error: "No questions found" }, { status: 404 });
    }

    // Deterministic selection using same seed → same 10 questions all day
    const seededPool = seededShuffle(allQuestions, seed + 1);
    // The bank repeats some question texts across chapters; never serve one twice, and keep ids unique
    // because the answer key is keyed by id.
    const seenText = new Set<string>();
    const seenId = new Set<string>();
    const uniquePool = seededPool.filter((q: any) => {
      const textKey = String(q.text || "").toLowerCase().replace(/\s+/g, " ").trim();
      if ((textKey && seenText.has(textKey)) || (q.id && seenId.has(q.id))) return false;
      if (textKey) seenText.add(textKey);
      if (q.id) seenId.add(q.id);
      return true;
    });
    const finalQuestions = uniquePool.slice(0, count).map((q: any, i: number) => ({
      ...q,
      id: q.id || `q${i + 1}`,
    }));

    // ── SECURITY: Store answer key server-side, strip from client response ──
    const { adminDb } = await import("@/lib/firebase-admin");
    const examSessionId = crypto.randomUUID();

    const answerKey = buildAnswerKey(finalQuestions);
    const { questionData, preview } = prepareExam(finalQuestions);

    if (adminDb) {
      await adminDb.collection("exam_sessions").doc(examSessionId).set({
        userId: authResult.uid,
        chapterId: `daily_${dateStr}`,
        chapterName: `Daily ${exam} Target`,
        subject: "Mixed",
        answerKey,
        questionData,
        questionCount: finalQuestions.length,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      });
    }


    // Calculate seconds until next midnight IST
    const nowUTC = Date.now();
    const istNow = nowUTC + 5.5 * 60 * 60 * 1000;
    const istMidnightToday = new Date(dateStr + 'T00:00:00+05:30').getTime();
    const istMidnightNext  = istMidnightToday + 24 * 60 * 60 * 1000;
    const secondsUntilReset = Math.floor((istMidnightNext - nowUTC) / 1000);

    return NextResponse.json({
      examSessionId,
      chapterName: `Daily ${exam} Target`,
      subject: "Mixed",
      questions: preview,
      date: dateStr,
      exam,
      secondsUntilReset,
      resetAt: new Date(istMidnightNext).toISOString()
    });

  } catch (err) {
    console.error("Daily target API error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
