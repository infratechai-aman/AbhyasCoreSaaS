const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { XMLParser } = require("fast-xml-parser");
const { loadTs } = require("./load-ts.cjs");
const { neetPaperRules, scorePaper } = loadTs("lib/neet-paper.ts");
const { PYQ_CATALOG } = loadTs("lib/pyq-catalog.ts");
const { processQuestion, buildAnswerKey } = loadTs("lib/exam-utils.ts");

test("every archived medical paper has all its graded questions and scores out of 720", () => {
  const parser = new XMLParser({ ignoreAttributes: false });
  const papers = PYQ_CATALOG.filter(p => p.exam === "NEET");
  assert.ok(papers.length >= 27);
  for (const paper of papers) {
    const xml = fs.readFileSync("raw_questions/" + paper.id + ".xml", "utf8");
    const { chapter } = parser.parse(xml);
    const questions = ["easy", "medium", "hard"].flatMap(level => chapter[level]?.question || [])
      .map((q, i) => processQuestion(q, i)).filter(Boolean);
    const count = Object.keys(buildAnswerKey(questions)).length;
    assert.equal(count, paper.count, paper.id);
    assert.equal(count, questions.length, "IDs must be unique");
    const rules = neetPaperRules(paper.id, count);
    const limit = Math.min(180, count);
    assert.equal(rules.attemptLimit, limit);
    const full = scorePaper(count, limit, 0, rules);
    assert.equal(full.score, 720);
    assert.equal(full.maxScore, 720);
    assert.equal(full.skippedCount, 0);
    assert.equal(full.percentage, 100);
    assert.equal(scorePaper(count, 0, 0, rules).skippedCount, limit);
    if (count === 200) assert.equal(scorePaper(count, 179, 2, rules), null);
  }
});

test("raw negative marking precedes scaling, without rounding half marks", () => {
  const rules = neetPaperRules("neet_2010_mains", 120);
  const result = scorePaper(120, 100, 5, rules);
  assert.equal(result.rawScore, 395);
  assert.equal(result.score, 592.5);
  assert.equal(result.skippedCount, 15);
  assert.equal(scorePaper(120, 0, 1, rules).score, -1.5);
  const optional = scorePaper(200, 160, 10, neetPaperRules("neet_2024", 200));
  assert.equal(optional.score, 630);
  assert.equal(optional.skippedCount, 10);
});

test("chapter sets, mixed drills and JEE keep their own marks", () => {
  for (const id of ["pyq_ch_physics", "pyq_universe_hybrid_neet", "jee_main_2025", "custom"]) {
    const rules = neetPaperRules(id, 120);
    assert.equal(rules, undefined);
    assert.equal(scorePaper(120, 120, 0, rules).score, 480);
  }
});

test("both restored questions are indexed and their options survive shuffling", () => {
  const parser = new XMLParser({ ignoreAttributes: false });
  const { chapters } = require("../data/pyq-chapter-index.json");
  for (const [paper, chapter, id, expected] of [
    ["neet_2016", "alternating_current", "neet_2016_z_q3", "0.51 W"],
    ["neet_2010_mains", "ecosystem", "neet_2010_mains_forest_q115", "Diagram C"],
  ]) {
    assert.ok(chapters[chapter][paper].includes(id));
    const { chapter: c } = parser.parse(fs.readFileSync("raw_questions/" + paper + ".xml", "utf8"));
    const raw = [...c.medium.question, ...c.hard.question].find(q => q["@_id"] === id);
    const q = processQuestion(raw, 0);
    assert.equal(q.options.find(o => o.id === q.answer).text, expected);
    if (chapter === "ecosystem") assert.ok(fs.existsSync("public" + q.image));
  }
});
