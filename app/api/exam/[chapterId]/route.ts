import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { XMLParser } from "fast-xml-parser";
import fs from "fs/promises";
import path from "path";
import { requireAuth } from "@/lib/auth-middleware";
import { isRateLimited } from "@/lib/rate-limit";
import { checkExamAccess } from "@/lib/subscription-middleware";
import { sanitizeChapterId } from "@/lib/sanitize";
import {
  shuffleArray,
  shuffleOptionsAndAnswer,
  sampleQuestions,
  formatMathText,
  sanitizeOptionText,
  padOptionsToFour,
  processQuestion,
  stripAnswersForClient,
  formatRawOptions,
  buildAnswerKey,
} from "@/lib/exam-utils";



export async function GET(req: NextRequest, { params }: { params: { chapterId: string } }) {
  try {
    // Auth check
    const authResult = await requireAuth(req);
    if (authResult instanceof NextResponse) return authResult;

    // Rate limit: 30 per minute per user
    if (await isRateLimited(`exam:${authResult.uid}`, 30, 60_000)) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }

    // Server-side subscription enforcement
    const subCheck = await checkExamAccess(authResult);
    if (subCheck instanceof NextResponse) return subCheck;

    // Sanitize chapterId to prevent path traversal (CRITICAL-17)
    const chapterId = sanitizeChapterId(params.chapterId);
    if (!chapterId) {
      return NextResponse.json({ error: "Invalid chapter ID." }, { status: 400 });
    }

    const rawDir = path.join(process.cwd(), "raw_questions");
    const filePath = path.join(rawDir, `${chapterId}.xml`);

    // Defense in depth: verify resolved path is within raw_questions
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(path.resolve(rawDir) + path.sep)) {
      return NextResponse.json({ error: "Invalid chapter ID." }, { status: 400 });
    }
    
    // Check if file exists
    try {
      await fs.access(filePath);
    } catch (e) {
      return NextResponse.json({ error: "Chapter data not found." }, { status: 404 });
    }

    const xmlData = await fs.readFile(filePath, "utf-8");
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: "@_"
    });
    const result = parser.parse(xmlData);

    if (!result.chapter) {
      return NextResponse.json({ error: "Invalid XML structure." }, { status: 500 });
    }

    const { searchParams } = new URL(req.url);
    const examParam = searchParams.get("exam")?.toUpperCase() || "JEE";
    const rawMode = (searchParams.get("mode") || "mixed").toLowerCase();
    const difficultyMode = (["easy", "medium", "hard", "mixed"].includes(rawMode)
      ? rawMode
      : "mixed") as "easy" | "medium" | "hard" | "mixed";

    const toArr = (v: any) => (Array.isArray(v) ? v : v ? [v] : []);
    const easy = toArr(result.chapter.easy?.question);
    const medium = toArr(result.chapter.medium?.question);
    const hard = toArr(result.chapter.hard?.question);

    let drillQuestions: any[] = [];
    if (difficultyMode === "mixed") {
      let countEasy = 10, countMed = 10, countHard = 10;
      if (examParam === "NEET") {
        countEasy = 15; countMed = 15; countHard = 15;
      } else if (examParam === "JEE") {
        countEasy = 8; countMed = 8; countHard = 9;
      }

      const sampledEasy = sampleQuestions(easy, countEasy).map(q => ({ ...q, difficulty: 'easy' }));
      const sampledMedium = sampleQuestions(medium, countMed).map(q => ({ ...q, difficulty: 'medium' }));
      const sampledHard = sampleQuestions(hard, countHard).map(q => ({ ...q, difficulty: 'hard' }));
      drillQuestions = [...sampledEasy, ...sampledMedium, ...sampledHard];
    } else {
      const targetCount = examParam === "NEET" ? 30 : 25;
      const pools: Record<"easy" | "medium" | "hard", any[]> = { easy, medium, hard };
      const primary = sampleQuestions(pools[difficultyMode], targetCount).map((q) => ({
        ...q,
        difficulty: difficultyMode,
      }));
      drillQuestions = [...primary];

      // Top up cleanly if a specific difficulty bucket has slightly fewer than targetCount (e.g. 29 hard vs 30)
      if (drillQuestions.length < targetCount) {
        const fallbackOrder: Array<"easy" | "medium" | "hard"> =
          difficultyMode === "hard"
            ? ["medium", "easy"]
            : difficultyMode === "easy"
            ? ["medium", "hard"]
            : ["hard", "easy"];
        for (const fb of fallbackOrder) {
          if (drillQuestions.length >= targetCount) break;
          const needed = targetCount - drillQuestions.length;
          const extra = sampleQuestions(pools[fb], needed).map((q) => ({
            ...q,
            difficulty: fb,
          }));
          drillQuestions.push(...extra);
        }
      }
    }

    // Process questions and format options cleanly
    drillQuestions = drillQuestions
      .map((q: any, i: number) => processQuestion(q, i, q.difficulty))
      .filter(Boolean);

    const modeSuffix =
      difficultyMode === "mixed"
        ? ""
        : ` • ${difficultyMode[0].toUpperCase()}${difficultyMode.slice(1)} Mode`;
    const resolvedChapterName = `${result.chapter["@_name"] || "Practice Drill"}${modeSuffix}`;
    const resolvedSessionChapterId =
      difficultyMode === "mixed" ? chapterId : `${chapterId}_${difficultyMode}`;
    const recommendedDurationSeconds =
      examParam === "NEET"
        ? (difficultyMode === "mixed" ? 45 : 30) * 60
        : 60 * 60;

    // ── SECURITY: Store answer key server-side, send only questions to client ──
    const { adminDb } = await import("@/lib/firebase-admin");
    const examSessionId = crypto.randomUUID();

    // Build answer key map (server-side only)
    const answerKey = buildAnswerKey(drillQuestions);

    // Store answer key in Firestore (readable only by Admin SDK)
    if (adminDb) {
      await adminDb.collection("exam_sessions").doc(examSessionId).set({
        userId: authResult.uid,
        chapterId: resolvedSessionChapterId,
        chapterName: resolvedChapterName,
        subject: result.chapter["@_subject"] || "Unknown",
        answerKey,
        questionCount: drillQuestions.length,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(), // 4 hours
      });
    }

    // Strip answers and explanations from client response
    const clientQuestions = stripAnswersForClient(drillQuestions);

    return NextResponse.json({
      examSessionId,
      chapterName: resolvedChapterName,
      subject: result.chapter["@_subject"] || "Unknown",
      difficultyMode,
      recommendedDurationSeconds,
      questions: clientQuestions
    });

  } catch (error: any) {
    console.error("API Error:", error);
    return NextResponse.json({ error: "Failed to generate drill." }, { status: 500 });
  }
}
