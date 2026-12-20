import { neetPaperRules } from "@/lib/neet-paper";
import { prepareExam } from "@/lib/exam-preview";
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { XMLParser } from 'fast-xml-parser';
import { requireAuth } from '@/lib/auth-middleware';
import { isRateLimited } from '@/lib/rate-limit';
import { checkExamAccess } from '@/lib/subscription-middleware';
import { Syllabus } from '@/lib/syllabus';
import { sanitizeChapterId } from '@/lib/sanitize';
import { PYQ_CATALOG } from '@/lib/pyq-catalog';
import { PYQ_CHAPTER_CATALOG, type PyqChapterMeta } from '@/lib/pyq-chapter-catalog';
import {
  shuffleArray,
  shuffleOptionsAndAnswer,
  formatMathText,
  sanitizeOptionText,
  padOptionsToFour,
  processQuestion,
  buildAnswerKey,
  hasQuestionContent,
  distributeQuestionsBySubject,
} from "@/lib/exam-utils";

export const dynamic = 'force-dynamic';

let cachedPyqIndex: Record<string, Record<string, string[]>> | null = null;
const pyqTitleMap = new Map(PYQ_CATALOG.map((p) => [p.id, p.title]));

function getPyqChapterIndex(): Record<string, Record<string, string[]>> | null {
  if (cachedPyqIndex) return cachedPyqIndex;
  const indexPath = path.join(process.cwd(), "data", "pyq-chapter-index.json");
  if (!fs.existsSync(indexPath)) return null;
  const parsed = JSON.parse(fs.readFileSync(indexPath, "utf-8"));
  cachedPyqIndex = parsed?.chapters || {};
  return cachedPyqIndex;
}

function readQuestionsFromXmlFile(
  fileId: string,
  parser: XMLParser,
  baseDir: string,
  opts?: {
    wantedQids?: Set<string>;
    fallbackSubject?: string;
    paperTitle?: string;
    onlyLevels?: ReadonlyArray<"easy" | "medium" | "hard">;
  }
): any[] {
  const safeId = sanitizeChapterId(fileId);
  if (!safeId) return [];
  const xmlPath = path.join(baseDir, `${safeId}.xml`);
  if (!fs.existsSync(xmlPath)) return [];

  const xmlContent = fs.readFileSync(xmlPath, "utf-8");
  const parsed = parser.parse(xmlContent);
  const rootChapter = parsed?.chapter;
  if (!rootChapter) return [];

  const levels = opts?.onlyLevels || (["easy", "medium", "hard"] as const);
  const out: any[] = [];
  for (const level of levels) {
    const node = rootChapter[level]?.question;
    if (!node) continue;
    const arr = Array.isArray(node) ? node : [node];
    for (const rawQ of arr) {
      const qid = String(rawQ?.["@_id"] || "");
      if (opts?.wantedQids && (!qid || !opts.wantedQids.has(qid))) continue;
      const processed = processQuestion(rawQ, out.length, level);
      if (!processed) continue;
      if (qid) processed.id = qid;
      processed.chapterSource = fileId;
      processed.inferredSubject =
        processed.subject ||
        opts?.fallbackSubject ||
        rootChapter["@_subject"] ||
        "Mixed";
      if (opts?.paperTitle) processed.paperTitle = opts.paperTitle;
      out.push(processed);
    }
  }
  return out;
}

function loadPyqChapterQuestions(
  rawChapterId: string,
  examFilter: string,
  limit: number
):
  | { questions: any[]; meta: PyqChapterMeta; totalAvailable: number }
  | { error: string; status: number } {
  const safeChapterId = sanitizeChapterId(rawChapterId);
  const meta = safeChapterId
    ? PYQ_CHAPTER_CATALOG.find((c) => c.fileId === safeChapterId)
    : undefined;
  if (!safeChapterId || !meta) {
    return { error: "Invalid PYQ chapter requested", status: 400 };
  }

  const chapterIndex = getPyqChapterIndex();
  if (!chapterIndex) {
    return { error: "PYQ chapter index not available", status: 500 };
  }

  const paperMap = chapterIndex[meta.fileId] || {};
  const candidatePairs: { paperId: string; qid: string }[] = [];

  for (const [paperId, qids] of Object.entries(paperMap)) {
    if (examFilter === "JEE" && !paperId.startsWith("jee_")) continue;
    if (examFilter === "NEET" && !paperId.startsWith("neet_")) continue;
    for (const qid of qids) {
      candidatePairs.push({ paperId, qid });
    }
  }

  if (candidatePairs.length === 0) {
    return {
      error: `No ${examFilter === "ALL" ? "" : examFilter + " "}PYQs found for ${meta.name}.`,
      status: 404,
    };
  }

  const targetPool = shuffleArray(candidatePairs).slice(
    0,
    Math.min(candidatePairs.length, limit + 15)
  );
  const wantedByPaper = new Map<string, Set<string>>();
  for (const pair of targetPool) {
    let set = wantedByPaper.get(pair.paperId);
    if (!set) {
      set = new Set<string>();
      wantedByPaper.set(pair.paperId, set);
    }
    set.add(pair.qid);
  }

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
  });
  const baseDir = path.join(process.cwd(), "raw_questions");
  const loadedQuestions: any[] = [];

  for (const [paperId, wantedQids] of Array.from(wantedByPaper.entries())) {
    const items = readQuestionsFromXmlFile(paperId, parser, baseDir, {
      wantedQids,
      fallbackSubject: meta.subject,
      paperTitle: pyqTitleMap.get(paperId) || paperId,
    });
    for (const item of items) {
      item.inferredSubject = meta.subject;
      loadedQuestions.push(item);
    }
  }

  if (loadedQuestions.length === 0) {
    return { error: "Failed to load PYQ chapter questions", status: 500 };
  }

  return {
    questions: shuffleArray(loadedQuestions).slice(0, limit),
    meta,
    totalAvailable: candidatePairs.length,
  };
}

function loadPyqUniverseQuestions(
  rawUniverseMode: string,
  examFilter: string,
  limit: number
):
  | { questions: any[]; totalAvailable: number; modeTitle: string }
  | { error: string; status: number } {
  const mode = (["all", "recent", "hybrid"].includes(rawUniverseMode.toLowerCase())
    ? rawUniverseMode.toLowerCase()
    : "all") as "all" | "recent" | "hybrid";
  const targetExam = examFilter === "NEET" ? "NEET" : "JEE";

  let matchingPapers = PYQ_CATALOG.filter((p) => p.exam === targetExam);
  if (mode === "recent") {
    const recentOnly = matchingPapers.filter((p) => p.year >= 2022);
    if (recentOnly.length > 0) matchingPapers = recentOnly;
  }

  if (matchingPapers.length === 0) {
    return { error: "No matching PYQ papers found for PYQs Universe", status: 404 };
  }

  const totalAvailable = matchingPapers.reduce((acc, p) => acc + p.count, 0);
  const pickedPapers = shuffleArray(matchingPapers).slice(0, 12);
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
  });
  const baseDir = path.join(process.cwd(), "raw_questions");

  const pyqPool: any[] = [];
  for (const paper of pickedPapers) {
    const items = readQuestionsFromXmlFile(paper.id, parser, baseDir, {
      paperTitle: paper.title,
    });
    pyqPool.push(...items);
  }

  let combinedPool = pyqPool;
  if (mode === "hybrid") {
    // Blend high-difficulty chapter mock questions alongside real PYQs
    const allowedSubjects =
      targetExam === "NEET"
        ? new Set(["Physics", "Chemistry", "Biology"])
        : new Set(["Physics", "Chemistry", "Mathematics"]);
    const candidateChapters = shuffleArray(
      PYQ_CHAPTER_CATALOG.filter((c) => allowedSubjects.has(c.subject))
    ).slice(0, 9);
    const mockPool: any[] = [];
    for (const ch of candidateChapters) {
      mockPool.push(
        ...readQuestionsFromXmlFile(ch.fileId, parser, baseDir, {
          fallbackSubject: ch.subject,
          paperTitle: `${ch.name} Mock Bank`,
          onlyLevels: ["medium", "hard"],
        })
      );
    }
    const halfPyq = Math.ceil(limit * 0.65);
    const halfMock = Math.max(0, limit - halfPyq);
    const pickedPyq = distributeQuestionsBySubject(pyqPool, halfPyq, targetExam);
    const pickedMock = distributeQuestionsBySubject(mockPool, halfMock, targetExam);
    combinedPool = [...pickedPyq, ...pickedMock];
  } else {
    combinedPool = distributeQuestionsBySubject(pyqPool, limit, targetExam);
  }

  if (combinedPool.length === 0) {
    return { error: "Failed to build PYQs Universe test", status: 500 };
  }

  const deduped: any[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < combinedPool.length; i++) {
    const q = combinedPool[i];
    const uid = q.id && !seenIds.has(q.id) ? q.id : `pyqu_${i + 1}`;
    seenIds.add(uid);
    deduped.push({ ...q, id: uid });
  }

  const modeTitle =
    mode === "recent"
      ? `PYQs Universe • ${targetExam} Recent Surge (2022–2026)`
      : mode === "hybrid"
      ? `PYQs Universe • ${targetExam} PYQ × Mock Fusion`
      : `PYQs Universe • ${targetExam} ${deduped.length}-PYQ Mega Marathon`;

  return {
    questions: deduped.slice(0, limit),
    totalAvailable,
    modeTitle,
  };
}

async function finalizeCustomExamSession({
  userId,
  finalQuestionsArray,
  resolvedChapterId,
  resolvedChapterName,
  resolvedSubject,
  isPyqPaper,
  recommendedDurationSeconds,
  totalAvailable,
}: {
  userId: string;
  finalQuestionsArray: any[];
  resolvedChapterId: string;
  resolvedChapterName: string;
  resolvedSubject: string;
  isPyqPaper: boolean;
  recommendedDurationSeconds: number;
  totalAvailable: number;
}) {
  const finalQuestions = finalQuestionsArray.map((q: any, i: number) => ({
    ...q,
    id: q.id || `q${i + 1}`,
  }));

  // ── SECURITY: Store answer key server-side, strip from client response ──
  const { adminDb } = await import("@/lib/firebase-admin");
  const examSessionId = crypto.randomUUID();
  const paperRules = isPyqPaper ? neetPaperRules(resolvedChapterId, finalQuestions.length) : undefined;
  const answerKey = buildAnswerKey(finalQuestions);
  const { questionData, preview } = prepareExam(finalQuestions);

  if (adminDb) {
    const batch = adminDb.batch();
    batch.set(adminDb.collection("exam_sessions").doc(examSessionId), {
      userId,
      chapterId: resolvedChapterId,
      chapterName: resolvedChapterName,
      subject: resolvedSubject,
      answerKey,
      questionData,
      questionCount: finalQuestions.length,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
      isCustom: true,
      isPyq: isPyqPaper,
    });
    await batch.commit();
  }


  return NextResponse.json({
    examSessionId,
    chapterName: resolvedChapterName,
    subject: resolvedSubject,
    isPyq: isPyqPaper,
    paperRules,
    recommendedDurationSeconds: paperRules ? paperRules.minutes * 60 : recommendedDurationSeconds,
    questions: preview,
    totalAvailable,
  });
}



export async function GET(request: Request) {
    try {
        // Auth check
        const authResult = await requireAuth(request);
        if (authResult instanceof NextResponse) return authResult;

        // Rate limit
        if (await isRateLimited(`exam:${authResult.uid}`, 30, 60_000)) {
          return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
        }

        const { searchParams } = new URL(request.url);
        const chaptersParam = searchParams.get('c');
        const pyqChapterParam = searchParams.get('pyqChapter');
        const pyqUniverseParam = searchParams.get('pyqUniverse');
        const examFilterParam = (searchParams.get('exam') || 'ALL').toUpperCase();
        const countParam = searchParams.get('q') || '30';
        
        if (!chaptersParam && !pyqChapterParam && !pyqUniverseParam) {
            return NextResponse.json({ error: "No chapters provided" }, { status: 400 });
        }

        const chapters = (chaptersParam || '').split(',').filter(Boolean);
        const parsedCount = countParam.toLowerCase() === 'all' ? 300 : parseInt(countParam, 10);
        const limit = Math.min(Math.max(Number.isFinite(parsedCount) ? parsedCount : 30, 1), 300); // Cap at 300 to allow full NEET papers

        // Server-side subscription enforcement
        const subInfo = await checkExamAccess(authResult);
        if (subInfo instanceof NextResponse) return subInfo;
        // Pro users: enforce daily custom exam limit
        if (subInfo.isPro && subInfo.usage.customExamsCreatedToday >= subInfo.limits.customExamsPerDay) {
          return NextResponse.json({ error: 'Daily custom exam limit reached.' , limitReached: true }, { status: 403 });
        }

        if (pyqUniverseParam) {
          const uniResult = loadPyqUniverseQuestions(pyqUniverseParam, examFilterParam, limit);
          if ("error" in uniResult) {
            return NextResponse.json({ error: uniResult.error }, { status: uniResult.status });
          }
          const targetExam = examFilterParam === "NEET" ? "NEET" : "JEE";
          return finalizeCustomExamSession({
            userId: authResult.uid,
            finalQuestionsArray: uniResult.questions,
            resolvedChapterId: `pyq_universe_${pyqUniverseParam.toLowerCase()}_${targetExam.toLowerCase()}`,
            resolvedChapterName: uniResult.modeTitle,
            resolvedSubject: targetExam === "NEET" ? "NEET (UG) Official PYQs" : "JEE Main / AIEEE Official PYQs",
            isPyqPaper: true,
            recommendedDurationSeconds:
              targetExam === "NEET" ? uniResult.questions.length * 60 : 180 * 60,
            totalAvailable: uniResult.totalAvailable,
          });
        }

        if (pyqChapterParam) {
          const pyqResult = loadPyqChapterQuestions(pyqChapterParam, examFilterParam, limit);
          if ("error" in pyqResult) {
            return NextResponse.json({ error: pyqResult.error }, { status: pyqResult.status });
          }
          return finalizeCustomExamSession({
            userId: authResult.uid,
            finalQuestionsArray: pyqResult.questions,
            resolvedChapterId: `pyq_ch_${pyqResult.meta.fileId}`,
            resolvedChapterName: `${pyqResult.meta.name} • PYQs (2010–2026)`,
            resolvedSubject: pyqResult.meta.subject,
            isPyqPaper: true,
            recommendedDurationSeconds:
              pyqResult.questions.length * (examFilterParam === "NEET" ? 60 : 120),
            totalAvailable: pyqResult.totalAvailable,
          });
        }
        
        const rawDir = path.join(process.cwd(), 'raw_questions');
        const resolvedRawDir = path.resolve(rawDir);
        const parser = new XMLParser({
            ignoreAttributes: false,
            attributeNamePrefix: "@_"
        });

        let allQuestions: any[] = [];

        for (const rawChapter of chapters) {
            // Sanitize each chapter ID to prevent path traversal (CRITICAL-17)
            const chapter = sanitizeChapterId(rawChapter);
            if (!chapter) continue;

            const filePath = path.join(rawDir, `${chapter}.xml`);

            // Defense in depth: verify resolved path is within raw_questions
            const resolvedPath = path.resolve(filePath);
            if (!resolvedPath.startsWith(resolvedRawDir + path.sep)) continue;

            if (fs.existsSync(filePath)) {
                try {
                    const xmlData = fs.readFileSync(filePath, 'utf-8');
                    const result = parser.parse(xmlData);
                    
                    if (result.chapter) {
                        const easyQs = result.chapter.easy?.question || [];
                        const mediumQs = result.chapter.medium?.question || [];
                        const hardQs = result.chapter.hard?.question || [];
                        
                        const easyArr = Array.isArray(easyQs) ? easyQs : [easyQs];
                        const mediumArr = Array.isArray(mediumQs) ? mediumQs : [mediumQs];
                        const hardArr = Array.isArray(hardQs) ? hardQs : [hardQs];
                        
                        // Combine handling difficulty tags
                        const combined = [
                            ...easyArr.map((q: any) => ({ ...q, difficulty: 'easy' })),
                            ...mediumArr.map((q: any) => ({ ...q, difficulty: 'medium' })),
                            ...hardArr.map((q: any) => ({ ...q, difficulty: 'hard' }))
                        ].filter(hasQuestionContent); // filter out empty

                        const mapped = combined
                            .map((q: any, i: number) => {
                                const processed = processQuestion(q, i, q.difficulty);
                                if (processed) {
                                    processed.chapterSource = chapter;
                                }
                                return processed;
                            })
                            .filter(Boolean);

                        allQuestions = allQuestions.concat(mapped);
                    }
                } catch (e) {
                    console.error(`Error parsing ${chapter}.xml:`, e);
                }
            }
        }

        if (allQuestions.length === 0) {
            return NextResponse.json({ error: "No valid questions found for the selected chapters" }, { status: 404 });
        }

        // --- EQUAL DISTRIBUTION BY SUBJECT LOGIC ---
        function getSubjectForChapter(chapterFile: string, questionObj: any = {}) {
          // If the XML has an explicit <subject> tag (added by our cleanup script)
          if (questionObj.subject) {
             return questionObj.subject;
          }

          let matchedSubject = "Physics"; // fallback
          let found = false;
          
          Object.values(Syllabus).forEach((classData) => {
            Object.entries(classData).forEach(([subject, chapters]) => {
              if (chapters.some((c: any) => c.file === chapterFile + ".xml" || c.file === chapterFile)) {
                matchedSubject = subject;
                found = true;
              }
            });
          });
          
          // NEET specialization
          if (matchedSubject === "Biology") {
            return "Biology"; // No longer split into Botany/Zoology per previous fix
          }
          if (!found) return "Mixed";
          return matchedSubject;
        }

        const questionsBySubject: Record<string, any[]> = {};
        for (const q of allQuestions) {
           const subject = getSubjectForChapter(q.chapterSource, q);
           if (!questionsBySubject[subject]) questionsBySubject[subject] = [];
           // Attach the classified subject so the frontend can use it!
           q.inferredSubject = subject;
           questionsBySubject[subject].push(q);
        }

        const subjects = Object.keys(questionsBySubject).sort((a,b) => {
            const order = ["Physics", "Chemistry", "Botany", "Zoology", "Biology", "Mathematics"];
            return order.indexOf(a) - order.indexOf(b);
        });

        const isPyq = chapters.length === 1 && (chapters[0].startsWith("jee_") || chapters[0].startsWith("neet_"));
        const finalQuestionsArray: any[] = [];
        
        if (isPyq) {
            // For PYQs, do not apply quotas. Just sort them by subject and push them all.
            subjects.forEach(subject => {
                finalQuestionsArray.push(...questionsBySubject[subject]);
            });
            // Old archive links may still carry q=179 or q=119. Never truncate a full NEET paper.
            const official = PYQ_CATALOG.find(p => p.exam === "NEET" && p.id === chapters[0]);
            if (official && finalQuestionsArray.length !== official.count) {
              return NextResponse.json({ error: "Incomplete paper. Try again later." }, { status: 503 });
            }
            if (!official && finalQuestionsArray.length > limit) {
                finalQuestionsArray.length = limit;
            }
        } else {
            // 1. Determine strict quota based on weight
            const totalWeight = subjects.reduce((sum, s) => sum + (s === "Biology" ? 2 : 1), 0);
            const baseUnit = Math.floor(limit / totalWeight);
            let remainder = limit % totalWeight;
    
            const quotas: Record<string, number> = {};
            
            // Assign weighted quota
            subjects.forEach((s) => {
                let weight = s === "Biology" ? 2 : 1;
                let target = baseUnit * weight;
                
                // Distribute remainder one by one
                while (remainder > 0 && weight > 0) {
                   target += 1;
                   remainder -= 1;
                   weight -= 1;
                }
                
                // Cap at available questions
                quotas[s] = Math.min(target, questionsBySubject[s].length);
            });
    
            subjects.forEach(subject => {
                const shuffled = shuffleArray(questionsBySubject[subject]);
                finalQuestionsArray.push(...shuffled.slice(0, quotas[subject]));
            });
        }

        const uniqueSources = Array.from(new Set(finalQuestionsArray.map((q: any) => q.chapterSource).filter(Boolean))) as string[];
        const singlePyqSource = uniqueSources.length === 1 && /^(jee_main_|neet_)/.test(uniqueSources[0]) ? uniqueSources[0] : null;
        const pyqMeta = singlePyqSource ? PYQ_CATALOG.find((p) => p.id === singlePyqSource) : undefined;
        const resolvedChapterId = pyqMeta ? pyqMeta.id : "custom";
        const resolvedChapterName = pyqMeta ? pyqMeta.title : "Custom Drill";
        const resolvedSubject = pyqMeta ? (pyqMeta.exam === "NEET" ? "NEET (UG) Official Paper" : "JEE Main Official Paper") : "Mixed";
        const isPyqPaper = Boolean(pyqMeta);
        const recommendedDurationSeconds = pyqMeta ? 180 * 60 : finalQuestionsArray.length * 120;

        return finalizeCustomExamSession({
          userId: authResult.uid,
          finalQuestionsArray,
          resolvedChapterId,
          resolvedChapterName,
          resolvedSubject,
          isPyqPaper,
          recommendedDurationSeconds,
          totalAvailable: allQuestions.length,
        });

    } catch (error) {
         console.error("Custom API error:", error);
         return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}
