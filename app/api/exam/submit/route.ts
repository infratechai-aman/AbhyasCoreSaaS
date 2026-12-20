import { effectivePlan, freeTestAvailable } from "@/lib/free-access";
import { freeTestLimit } from "@/lib/subscription-middleware";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { isRateLimited } from "@/lib/rate-limit";
import { adminDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { parseBodyWithLimit } from "@/lib/body-limit";

/**
 * POST /api/exam/submit
 * 
 * Server-side exam grading. The client sends their answers + examSessionId.
 * The server retrieves the answer key from Firestore, grades it, stores the result,
 * and returns the scored results with answers and explanations.
 * 
 * This fixes:
 * - Finding #2: Answers no longer exposed before submission
 * - Finding #3: Score validated server-side (no client-side fabrication)
 * - Finding #4: Usage counter incremented atomically in same transaction
 */
export async function POST(request: Request) {
  // 1. Authenticate
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;

  // 2. Rate limit: 10 submissions per minute
  if (await isRateLimited(`submit:${authResult.uid}`, 10, 60_000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  if (!adminDb) {
    return NextResponse.json({ error: "Server not configured." }, { status: 500 });
  }

  try {
    const body = await parseBodyWithLimit(request, "1mb");
    if (body instanceof NextResponse) return body;
    const { examSessionId, answers, timeTaken, questionTimes } = body;

    const sanitizedQuestionTimes: Record<string, number> = {};
    if (questionTimes && typeof questionTimes === "object" && !Array.isArray(questionTimes)) {
      for (const [k, v] of Object.entries(questionTimes)) {
        if (typeof k === "string" && typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 86400) {
          sanitizedQuestionTimes[k] = Math.round(v);
        }
      }
    }

    // Validate input
    if (typeof examSessionId !== "string" || !/^[a-f0-9-]{36}$/i.test(examSessionId)) {
      return NextResponse.json({ error: "Missing exam session ID." }, { status: 400 });
    }
    if (!answers || typeof answers !== "object") {
      return NextResponse.json({ error: "Missing answers." }, { status: 400 });
    }
    if (typeof timeTaken !== "number" || timeTaken < 0) {
      return NextResponse.json({ error: "Invalid time." }, { status: 400 });
    }

    // 3. Fetch the exam session (answer key) from Firestore
    const sessionRef = adminDb.collection("exam_sessions").doc(examSessionId);
    const sessionSnap = await sessionRef.get();

    if (!sessionSnap.exists) {
      return NextResponse.json({ error: "Exam session not found or expired." }, { status: 404 });
    }

    const session = sessionSnap.data()!;

    // Verify the session belongs to this user
    if (session.userId !== authResult.uid) {
      return NextResponse.json({ error: "Unauthorized exam session." }, { status: 403 });
    }

    // Check expiry (4 hours)
    if (new Date() > new Date(session.expiresAt)) {
      return NextResponse.json({ error: "Exam session expired." }, { status: 410 });
    }

    // Check if already submitted
    if (session.submitted) {
      return NextResponse.json({ error: "Exam already submitted." }, { status: 409 });
    }

    // 4. Grade the exam server-side
    const answerKey: Record<string, { answer: string; explanation: string; explanationImage?: string }> = session.answerKey;
    const totalQuestions = session.questionCount || Object.keys(answerKey).length;

    let correctCount = 0;
    let wrongCount = 0;
    let skippedCount = 0;

    // Build graded results with answers + explanations (now safe to send)
    const gradedQuestions: Array<{
      id: string;
      userAnswer: string | null;
      correctAnswer: string;
      explanation: string;
      explanationImage?: string;
      isCorrect: boolean;
    }> = [];

    for (const qId of Object.keys(answerKey)) {
      const userAnswer = answers[qId] || null;
      const correct = answerKey[qId].answer;
      const isCorrect = userAnswer === correct;

      if (!userAnswer) {
        skippedCount++;
      } else if (isCorrect) {
        correctCount++;
      } else {
        wrongCount++;
      }

      gradedQuestions.push({
        id: qId,
        userAnswer,
        correctAnswer: correct,
        explanation: answerKey[qId].explanation,
        ...(answerKey[qId].explanationImage && { explanationImage: answerKey[qId].explanationImage }),
        isCorrect,
      });
    }

    // JEE/NEET marking scheme: +4 correct, -1 wrong
    const score = correctCount * 4 - wrongCount * 1;
    const maxScore = totalQuestions * 4;
    const percentage = Math.round((correctCount / totalQuestions) * 100);

    // 5. Atomically: mark session as submitted + increment usage counter + save result
    const today = new Date().toISOString().split("T")[0];
    const userRef = adminDb.collection("users").doc(authResult.uid);

    const resultRef = adminDb.collection("results").doc();
    const resultData = {
      userId: authResult.uid,
      examSessionId,
      chapterId: session.chapterId,
      chapterName: session.chapterName,
      subject: session.subject,
      correctCount,
      wrongCount,
      skippedCount,
      totalQuestions,
      score,
      maxScore,
      percentage,
      timeTaken,
      ...(Object.keys(sanitizedQuestionTimes).length > 0 && { questionTimes: sanitizedQuestionTimes }),
      timestamp: FieldValue.serverTimestamp(),
    };

    // Increment daily exam counter atomically (Fix #4: TOCTOU race prevention)
    const updateData: any = {
      "usage.examsAttemptedToday": FieldValue.increment(1),
      "usage.lastTrackedDate": today,
      [`usage.completedExamIds`]: FieldValue.arrayUnion(session.chapterId),
    };

    if (session.isCustom) {
      const currentWeek = (() => {
        const now = new Date();
        const oneJan = new Date(now.getFullYear(), 0, 1);
        const days = Math.floor((now.getTime() - oneJan.getTime()) / 86_400_000);
        const weekNumber = Math.ceil((days + oneJan.getDay() + 1) / 7);
        return `${now.getFullYear()}-W${weekNumber.toString().padStart(2, "0")}`;
      })();
      updateData["usage.customExamsCreatedToday"] = FieldValue.increment(1);
      updateData["usage.customExamsCreatedWeek"] = FieldValue.increment(1);
      updateData["usage.lastTrackedWeek"] = currentWeek;
    }

    const freeTest = await adminDb.runTransaction(async tx => {
      const [accountSnap, latest] = await tx.getAll(userRef, sessionRef);
      const account = accountSnap.data();
      if (!account || !latest.exists || latest.get("submitted") ||
          !latest.updateTime?.isEqual(sessionSnap.updateTime!)) {
        return NextResponse.json({ error: "This session is no longer available." }, { status: 409 });
      }
      const free = effectivePlan(account.subscription) === "Free";
      if (free && !freeTestAvailable(account.usage, examSessionId)) return freeTestLimit();
      // A legacy session may have started before the Start endpoint was deployed.
      tx.update(userRef, free ? { ...updateData, "usage.freeExamSessionId": examSessionId } : updateData);
      tx.update(sessionRef, { submitted: true, submittedAt: new Date().toISOString(), questionData: FieldValue.delete() });
      tx.set(resultRef, resultData);
      return free;
    });
    if (freeTest instanceof NextResponse) return freeTest;

    // 6. Return graded results (answers are now safe to reveal)
    return NextResponse.json({
      freeTest,
      resultId: resultRef.id,
      chapterName: session.chapterName,
      subject: session.subject,
      totalQuestions,
      correctCount,
      wrongCount,
      skippedCount,
      score,
      maxScore,
      percentage,
      timeTaken,
      ...(Object.keys(sanitizedQuestionTimes).length > 0 && { questionTimes: sanitizedQuestionTimes }),
      gradedQuestions,
    });
  } catch (error: any) {
    console.error("[exam/submit] Error:", error);
    return NextResponse.json({ error: "Failed to submit exam." }, { status: 500 });
  }
}
