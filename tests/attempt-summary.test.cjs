const test = require("node:test");
const assert = require("node:assert/strict");
const { loadTs } = require("./load-ts.cjs");
const { attemptSummary } = loadTs("lib/attempt-summary.ts");

test("recent attempts display saved scaled scores and answered-only accuracy", () => {
  assert.deepEqual(attemptSummary({ score: 10.5, maxScore: 720, correctCount: 2, wrongCount: 1, totalQuestions: 120 }),
    { score: 10.5, maxScore: 720, accuracy: 67 });
  assert.deepEqual(attemptSummary({ score: 0, maxScore: 60, correctCount: 0, wrongCount: 0 }),
    { score: 0, maxScore: 60, accuracy: 0 });
});

test("legacy history supports old fields, negative results and unavailable values", () => {
  assert.deepEqual(attemptSummary({ totalScore: 80, questionCount: 25, accuracy: 83.6 }),
    { score: 80, maxScore: 100, accuracy: 84 });
  assert.equal(attemptSummary({ correctCount: 0, wrongCount: 3 }).score, -3);
  assert.equal(attemptSummary({}).score, null);
});
