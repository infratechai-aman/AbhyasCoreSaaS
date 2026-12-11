import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { XMLParser } from "fast-xml-parser";
import { requireAuth } from "@/lib/auth-middleware";
import { isRateLimited } from "@/lib/rate-limit";
import { sanitizeChapterId } from "@/lib/sanitize";
import { processQuestion, shuffleArray } from "@/lib/exam-utils";
import { PYQ_CHAPTER_CATALOG } from "@/lib/pyq-chapter-catalog";

export const dynamic = "force-dynamic";

export interface SurvivalQuestionPayload {
  id: string;
  tier: "easy" | "medium" | "hard";
  subject: string;
  chapterName: string;
  text: string;
  image?: string;
  images?: string[];
  options: { id: string; text: string; image?: string }[];
  correctOptionId: string;
  hint: string;
  explanation: string;
  explanationImage?: string;
}

function buildHint(explanation: string, subject: string, chapterName: string): string {
  const clean = (explanation || "").replace(/\s+/g, " ").trim();
  if (!clean || clean.length < 18) {
    return `Focus on core ${chapterName} (${subject}) principles — eliminate extreme values first.`;
  }
  const firstSentence = clean.split(/(?<=[.!?])\s+/)[0] || clean;
  if (firstSentence.length <= 135) return firstSentence;
  return `${firstSentence.slice(0, 132).trim()}...`;
}

export async function GET(request: Request) {
  try {
    const authResult = await requireAuth(request);
    if (authResult instanceof NextResponse) return authResult;

    if (await isRateLimited(`games:${authResult.uid}`, 40, 60_000)) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }

    const { searchParams } = new URL(request.url);
    const exam = (searchParams.get("exam") || "JEE").toUpperCase() === "NEET" ? "NEET" : "JEE";
    const subjectFilter = searchParams.get("subject") || "ALL";

    const allowedSubjects =
      exam === "NEET"
        ? new Set(["Physics", "Chemistry", "Biology"])
        : new Set(["Physics", "Chemistry", "Mathematics"]);

    const eligibleChapters = PYQ_CHAPTER_CATALOG.filter((ch) => {
      if (!allowedSubjects.has(ch.subject)) return false;
      if (subjectFilter !== "ALL" && ch.subject !== subjectFilter) return false;
      return true;
    });

    if (eligibleChapters.length === 0) {
      return NextResponse.json({ error: "No chapters match filter" }, { status: 400 });
    }

    const pickedChapters = shuffleArray(eligibleChapters).slice(0, 12);
    const rawDir = path.join(process.cwd(), "raw_questions");
    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });

    const buckets: Record<"easy" | "medium" | "hard", SurvivalQuestionPayload[]> = {
      easy: [],
      medium: [],
      hard: [],
    };

    for (const ch of pickedChapters) {
      const safeId = sanitizeChapterId(ch.fileId);
      if (!safeId) continue;
      const xmlPath = path.join(rawDir, `${safeId}.xml`);
      if (!fs.existsSync(xmlPath)) continue;

      const parsed = parser.parse(fs.readFileSync(xmlPath, "utf-8"));
      const rootChapter = parsed?.chapter;
      if (!rootChapter) continue;

      for (const tier of ["easy", "medium", "hard"] as const) {
        const node = rootChapter[tier]?.question;
        if (!node) continue;
        const arr = shuffleArray(Array.isArray(node) ? node : [node]).slice(0, 4);
        for (const rawQ of arr) {
          const processed = processQuestion(rawQ, buckets[tier].length, tier);
          if (!processed || !processed.answer) continue;
          // Prefer crisp concise questions for fast-paced survival gameplay
          if ((processed.text || "").length > 360) continue;

          buckets[tier].push({
            id: `${safeId}_${processed.id}`,
            tier,
            subject: ch.subject,
            chapterName: ch.name,
            text: processed.text,
            ...(processed.image && { image: processed.image }),
            ...(processed.images && { images: processed.images }),
            options: processed.options,
            correctOptionId: processed.answer,
            hint: buildHint(processed.explanation || "", ch.subject, ch.name),
            explanation: processed.explanation || "",
            ...(processed.explanationImage && {
              explanationImage: processed.explanationImage,
            }),
          });
        }
      }
    }

    const easyLadder = shuffleArray(buckets.easy).slice(0, 7);
    const mediumLadder = shuffleArray(buckets.medium).slice(0, 7);
    const hardLadder = shuffleArray(buckets.hard).slice(0, 7);

    return NextResponse.json({
      exam,
      subject: subjectFilter,
      easy: easyLadder,
      medium: mediumLadder,
      hard: hardLadder,
    });
  } catch (error) {
    console.error("Survival game API error:", error);
    return NextResponse.json({ error: "Failed to build survival run" }, { status: 500 });
  }
}
