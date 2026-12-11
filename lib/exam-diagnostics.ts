export interface DiagnosticQuestion {
  id: string;
  answer: string;
  difficulty?: string;
  subject?: string;
  inferredSubject?: string;
  chapterSource?: string;
}

export interface SubjectDiagnostic {
  name: string;
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
  score: number;
  maxScore: number;
  accuracy: number;
  totalTimeSec: number;
  avgTimeSec: number;
  recoverableMarks: number;
}

export type QuestionSpeedTag =
  | "In-Time"
  | "Over-time"
  | "Rushed"
  | "Time Trap"
  | "Concept Gap"
  | "Time Lost";

export interface ExamDiagnostics {
  hasTimingData: boolean;
  idealSecPerQuestion: number;
  subjectStats: SubjectDiagnostic[];
  inTimeCorrect: number;
  overTimeCorrect: number;
  rushedWrong: number;
  timeTrapWrong: number;
  conceptGapWrong: number;
  overTimeSkipped: number;
  totalRecoverableMarks: number;
  biggestOpportunity: SubjectDiagnostic | null;
  perQuestionTag: Record<string, { timeSec: number; tag?: QuestionSpeedTag }>;
}

export function computeExamDiagnostics(params: {
  questions: DiagnosticQuestion[];
  answers: Record<string, string>;
  questionTimes?: Record<string, number>;
  subjectFallback?: string;
}): ExamDiagnostics {
  const { questions, answers, questionTimes = {}, subjectFallback = "General" } = params;
  const total = questions.length;
  const isNeetStyle =
    subjectFallback.toLowerCase().includes("neet") || total >= 150;
  const idealSec = isNeetStyle ? 60 : 120;
  const rushedThreshold = 25;
  const trapThreshold = Math.round(idealSec * 1.4);

  const hasTimingData = Object.values(questionTimes).some(
    (v) => typeof v === "number" && v > 0
  );

  const subMap = new Map<string, SubjectDiagnostic>();
  const perQuestionTag: Record<string, { timeSec: number; tag?: QuestionSpeedTag }> = {};

  let inTimeCorrect = 0;
  let overTimeCorrect = 0;
  let rushedWrong = 0;
  let timeTrapWrong = 0;
  let conceptGapWrong = 0;
  let overTimeSkipped = 0;

  for (const q of questions) {
    const rawSub = (q.inferredSubject || q.subject || subjectFallback || "General").trim();
    const subName = rawSub === "Mixed" ? subjectFallback || "General" : rawSub;
    let stat = subMap.get(subName);
    if (!stat) {
      stat = {
        name: subName,
        total: 0,
        correct: 0,
        wrong: 0,
        skipped: 0,
        score: 0,
        maxScore: 0,
        accuracy: 0,
        totalTimeSec: 0,
        avgTimeSec: 0,
        recoverableMarks: 0,
      };
      subMap.set(subName, stat);
    }

    const ans = answers[q.id];
    const isCorrect = Boolean(ans) && ans === q.answer;
    const isWrong = Boolean(ans) && ans !== q.answer;
    const timeSec = Math.max(0, Math.round(Number(questionTimes[q.id] || 0)));

    stat.total += 1;
    stat.maxScore += 4;
    stat.totalTimeSec += timeSec;

    let tag: QuestionSpeedTag | undefined;

    if (isCorrect) {
      stat.correct += 1;
      stat.score += 4;
      if (hasTimingData && timeSec > 0) {
        if (timeSec <= idealSec) {
          inTimeCorrect += 1;
          tag = "In-Time";
        } else {
          overTimeCorrect += 1;
          tag = "Over-time";
        }
      }
    } else if (isWrong) {
      stat.wrong += 1;
      stat.score -= 1;
      stat.recoverableMarks += 5; // Recover -1 penalty +4 gain
      if (hasTimingData) {
        if (timeSec > 0 && timeSec <= rushedThreshold) {
          rushedWrong += 1;
          tag = "Rushed";
        } else if (timeSec > trapThreshold) {
          timeTrapWrong += 1;
          tag = "Time Trap";
        } else {
          conceptGapWrong += 1;
          tag = "Concept Gap";
        }
      } else {
        conceptGapWrong += 1;
      }
    } else {
      stat.skipped += 1;
      stat.recoverableMarks += 4;
      if (hasTimingData && timeSec >= 45) {
        overTimeSkipped += 1;
        tag = "Time Lost";
      }
    }

    perQuestionTag[q.id] = { timeSec, tag };
  }

  const subjectStats = Array.from(subMap.values()).map((s) => {
    const attempted = s.correct + s.wrong;
    return {
      ...s,
      accuracy: attempted > 0 ? Math.round((s.correct / attempted) * 100) : 0,
      avgTimeSec: s.total > 0 ? Math.round(s.totalTimeSec / s.total) : 0,
    };
  });

  const biggestOpportunity =
    subjectStats
      .filter((s) => s.recoverableMarks > 0)
      .sort((a, b) => b.recoverableMarks - a.recoverableMarks)[0] || null;

  const totalRecoverableMarks = subjectStats.reduce(
    (sum, s) => sum + s.recoverableMarks,
    0
  );

  return {
    hasTimingData,
    idealSecPerQuestion: idealSec,
    subjectStats,
    inTimeCorrect,
    overTimeCorrect,
    rushedWrong,
    timeTrapWrong,
    conceptGapWrong,
    overTimeSkipped,
    totalRecoverableMarks,
    biggestOpportunity,
    perQuestionTag,
  };
}
