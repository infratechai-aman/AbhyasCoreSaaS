const test = require("node:test");
const assert = require("node:assert/strict");
const { loadTs } = require("./load-ts.cjs");
const U = loadTs("lib/exam-utils.ts");

const raw = (answer, opts) => ({
  text: "Which particle orbits the nucleus?",
  option: opts.map(([id, t]) => ({ "@_id": id, "#text": t })),
  answer,
  explanation: "Electrons orbit the nucleus.",
});

test("shuffled options keep the correct answer text", () => {
  for (let i = 0; i < 200; i++) {
    const q = U.processQuestion(raw("C", [["A", "Proton"], ["B", "Neutron"], ["C", "Electron"], ["D", "Photon"]]), 0, "easy");
    const picked = q.options.find((o) => o.id === q.answer);
    assert.equal(picked.text, "Electron");
  }
});

test("every question is shown with four options", () => {
  const q = U.processQuestion(raw("A", [["A", "Invertebrates"], ["B", "Vertebrates"]]), 0, "easy");
  assert.equal(q.options.length, 4);
  assert.equal(q.options.find((o) => o.id === q.answer).text, "Invertebrates");
});

test("a key that points at a missing option is skipped", () => {
  assert.equal(U.processQuestion(raw("A", [["B", "-A"], ["C", "A'"], ["D", "I"]]), 0, "easy"), null);
});

test("answers never reach the client payload", () => {
  const q = U.processQuestion(raw("B", [["A", "x"], ["B", "y"], ["C", "z"], ["D", "w"]]), 0, "easy");
  const [client] = U.stripAnswersForClient([q]);
  assert.equal(client.answer, undefined);
  assert.equal(client.explanation, undefined);
  assert.equal(U.buildAnswerKey([q])[q.id].answer, q.answer);
});

test("sampling never repeats a question text within one test", () => {
  const pool = [];
  for (let i = 0; i < 30; i++) pool.push({ text: `Q${i % 10}` });
  for (let run = 0; run < 50; run++) {
    const s = U.sampleQuestions(pool, 25);
    assert.equal(new Set(s.map((q) => q.text)).size, s.length);
    assert.equal(s.length, 10);
  }
});
