const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadTs } = require("./load-ts.cjs");
const { effectivePlan, freeTestAvailable, notesAvailable, trialCheckout } = loadTs("lib/free-access.ts");
const { prepareExam, unpackQuestions } = loadTs("lib/exam-preview.ts");

test("one chapter per account, including repeat reads", () => {
  assert.equal(notesAvailable(undefined, "atoms"), true);
  const usage = { freeNotesChapter: "atoms" };
  assert.equal(notesAvailable(usage, "atoms"), true);
  assert.equal(notesAvailable(usage, "optics"), false);
  assert.equal(freeTestAvailable(usage), true);
});

test("test allowance survives midnight and only resumes the original attempt", () => {
  assert.equal(freeTestAvailable({ completedExamIds: [] }), true);
  assert.equal(freeTestAvailable({ completedExamIds: ["past"], examsAttemptedToday: 0 }), false);
  assert.equal(freeTestAvailable({ examsAttemptedToday: 1 }), false);
  const usage = { freeExamSessionId: "a", lastTrackedDate: "2020-01-01" };
  assert.equal(freeTestAvailable(usage), false);
  assert.equal(freeTestAvailable(usage, "b"), false);
  assert.equal(freeTestAvailable(usage, "a"), true);
});

test("only current paid entitlements and valid trials unlock content", () => {
  const now = Date.parse("2026-01-01");
  const active = { status: "active", plan: "Pro Monthly" };
  assert.equal(effectivePlan(active, now), "Pro Monthly");
  assert.equal(effectivePlan({ ...active, status: "canceled" }, now), "Free");
  assert.equal(effectivePlan({ ...active, status: "past_due" }, now), "Free");
  for (const plan of ["Pro Trial", "Weekly Pass", "Pro Yearly"]) {
    const sub = { status: "cancelling", plan };
    assert.equal(effectivePlan({ ...sub, expiryDate: "2027-01-01" }, now), plan);
    assert.equal(effectivePlan({ ...sub, expiryDate: "2025-12-31" }, now), "Free");
  }
});

test("question previews and start payloads never reveal the answer key", () => {
  const q = { id: "1", difficulty: "easy", text: "Example?", options: [{ id: "A", text: "one" }],
    answer: "A", explanation: "secret" };
  const { preview, questionData } = prepareExam([q]);
  assert.equal(preview[0].id, "1");
  for (const field of ["answer", "explanation", "text", "options"]) assert.equal(field in preview[0], false);
  const [question] = unpackQuestions(questionData);
  assert.equal(question.text, "Example?");
  assert.deepEqual(question.options, q.options);
  assert.equal("answer" in question, false);
  assert.equal("explanation" in question, false);
});

test("the monthly trial CTA also honors the offer for referrals without changing direct purchases", () => {
  for (const referred of [true, false]) {
    assert.equal(trialCheckout(true, referred, false, true), true);
    assert.equal(trialCheckout(true, referred, true, false), false);
  }
  assert.equal(trialCheckout(false, true, false, true), false);
  assert.equal(trialCheckout(true, true, false, false), false);
});
