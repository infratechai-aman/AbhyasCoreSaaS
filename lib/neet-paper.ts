// Full NEET / AIPMT archive papers only. A chapter quiz or mixed drill
// must keep its own question count, even if it includes NEET questions.
export function neetPaperRules(paper: string, count: number) {
  if (!/^neet_\d{4}(?:_[a-z0-9_]+)?$/.test(paper)) return undefined;
  if (count !== 120 && count !== 180 && count !== 200) return undefined;
  return {
    attemptLimit: Math.min(count, 180),
    maxScore: 720,
    minutes: count === 200 && /^neet_202[234]/.test(paper) ? 200 : 180,
  };
}

export type PaperRules = NonNullable<ReturnType<typeof neetPaperRules>>;

export function scorePaper(count: number, correct: number, wrong: number, rules?: PaperRules) {
  const limit = rules?.attemptLimit ?? count;
  if (correct + wrong > limit) return null;
  const rawScore = correct * 4 - wrong;
  const maxScore = rules?.maxScore ?? count * 4;
  const score = rules ? rawScore * maxScore / (limit * 4) : rawScore;
  return {
    score, maxScore,
    skippedCount: limit - correct - wrong,
    percentage: Math.round((rules ? score / maxScore : correct / count) * 100),
    ...(rules && { rawScore, attemptLimit: limit, offeredQuestions: count }),
  };
}
