import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { parseBodyWithLimit } from "@/lib/body-limit";
import { adminDb } from "@/lib/firebase-admin";
import { freeTestLimit } from "@/lib/subscription-middleware";
import { effectivePlan, freeTestAvailable } from "@/lib/free-access";
import { unpackQuestions } from "@/lib/exam-preview";
import { isRateLimited } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const user = await requireAuth(request);
  if (user instanceof NextResponse) return user;
  if (!adminDb) return NextResponse.json({ error: "Unavailable" }, { status: 503 });
  if (await isRateLimited(`start:${user.uid}`, 30, 60_000)) {
    return NextResponse.json({ error: "Try again in a minute." }, { status: 429 });
  }
  const body = await parseBodyWithLimit(request, "1kb");
  if (body instanceof NextResponse) return body;
  const id = body?.examSessionId;
  if (typeof id !== "string" || !/^[a-f0-9-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid session." }, { status: 400 });
  }
  const profile = adminDb.collection("users").doc(user.uid);
  const session = adminDb.collection("exam_sessions").doc(id);
  return adminDb.runTransaction(async tx => {
    const [accountSnap, sessionSnap] = await tx.getAll(profile, session);
    const account = accountSnap.data();
    const exam = sessionSnap.data();
    if (!account || !exam || exam.userId !== user.uid || exam.submitted ||
        !(Date.parse(exam.expiresAt) > Date.now()) || !exam.questionCount || !exam.questionData) {
      return NextResponse.json({ error: "Session unavailable. Reopen the test." }, { status: 409 });
    }

    const questions = unpackQuestions(exam.questionData);
    // Concurrent starts serialize on this profile. Reopening this exact session is safe.
    if (effectivePlan(account.subscription) === "Free") {
      if (!freeTestAvailable(account.usage, id)) return freeTestLimit();
      if (!account.usage?.freeExamSessionId) tx.update(profile, { "usage.freeExamSessionId": id });
    }
    return NextResponse.json({ questions },
      { headers: { "Cache-Control": "private, no-store" } });
  });
}
