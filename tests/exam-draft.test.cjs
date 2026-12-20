const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadTs } = require("./load-ts.cjs");
const { saveExamDraft, loadExamDraft, clearExamDraft } = loadTs("lib/exam-draft.ts");

test("draft checkpoints reuse a paper, survive resume and clear both records", () => {
  let paperWrites = 0;
  global.window = {};
  global.localStorage = {
    getItem(key) { return this[key] ?? null; },
    setItem(key, value) {
      if (key.startsWith("exam_paper_")) paperWrites++;
      this[key] = value;
    },
    removeItem(key) { delete this[key]; },
  };
  try {
    const data = { examSessionId: "first", questions: [{ id: "q1", text: "Example" }] };
    const payload = { data, timeLeft: 900, currentIndex: 0, answers: {}, statuses: {}, questionTimes: {} };
    // Read existing inline drafts and migrate on the next save.
    localStorage.setItem("exam_draft_user", JSON.stringify({ ...payload, savedAt: Date.now() }));
    assert.deepEqual(loadExamDraft("user").data, data);
    saveExamDraft("user", payload);
    saveExamDraft("user", { ...payload, answers: { q1: "D" }, timeLeft: 850 });
    assert.equal(paperWrites, 1);
    assert.equal(loadExamDraft("user").answers.q1, "D");
    assert.equal(loadExamDraft("user").timeLeft, 850);
    assert.deepEqual(loadExamDraft("user").data, data);
    saveExamDraft("user", { ...payload, data: { ...data, examSessionId: "second" } });
    assert.equal(paperWrites, 2);
    assert.equal(loadExamDraft("user").data.examSessionId, "second");
    clearExamDraft("user");
    assert.equal(loadExamDraft("user"), null);
    assert.equal(localStorage.getItem("exam_paper_user"), null);
  } finally {
    delete global.window;
    delete global.localStorage;
  }
});
