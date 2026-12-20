type Attempt = {
  score?: number;
  totalScore?: number;
  maxScore?: number;
  totalQuestions?: number;
  questionCount?: number;
  correctCount?: number;
  wrongCount?: number;
  accuracy?: number;
};

// Preserve scaled and negative scores. Accuracy counts answers only.
export function attemptSummary(result: Attempt) {
  const { correctCount = 0, wrongCount = 0 } = result;
  const answered = correctCount + wrongCount;
  const count = result.totalQuestions ?? result.questionCount;
  const hasCounts = result.correctCount != null || result.wrongCount != null;
  return {
    score: result.score ?? result.totalScore ?? (hasCounts ? 4 * correctCount - wrongCount : null),
    maxScore: result.maxScore ?? (count ? count * 4 : null),
    accuracy: answered ? Math.round(100 * correctCount / answered) : Math.round(result.accuracy ?? 0),
  };
}
