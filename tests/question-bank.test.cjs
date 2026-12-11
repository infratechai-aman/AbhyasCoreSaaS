// Data integrity for raw_questions: XML parses, answer keys match real options, drills have 4 genuine options, no empty explanations.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { XMLParser } = require("fast-xml-parser");

const dir = path.join(__dirname, "..", "raw_questions");
const parser = new XMLParser({ ignoreAttributes: false });

function textOf(v) {
  if (v === undefined || v === null) return "";
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return String(v);
  if (typeof v === "object" && !Array.isArray(v)) {
    if (v["#text"] !== undefined) return textOf(v["#text"]);
    if (v.text !== undefined) return textOf(v.text);
  }
  return "";
}

function collectQuestions(node, out = []) {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    for (const item of node) collectQuestions(item, out);
    return out;
  }
  if (node.question) {
    const qs = Array.isArray(node.question) ? node.question : [node.question];
    out.push(...qs);
  }
  for (const [k, v] of Object.entries(node)) {
    if (k !== "question" && !k.startsWith("@_") && !k.startsWith("?")) collectQuestions(v, out);
  }
  return out;
}

let cachedBank = null;
function loadBank() {
  if (cachedBank) return cachedBank;
  cachedBank = fs
    .readdirSync(dir)
    .filter((x) => x.endsWith(".xml") && x !== "template.xml")
    .sort()
    .map((f) => ({
      file: f,
      isDrill: !f.startsWith("jee_") && !f.startsWith("neet_"),
      questions: collectQuestions(parser.parse(fs.readFileSync(path.join(dir, f), "utf8"))),
    }));
  return cachedBank;
}

test("every answer key matches an option id", () => {
  const broken = [];
  for (const { file, questions } of loadBank()) {
    for (const q of questions) {
      const opts = Array.isArray(q.option) ? q.option : q.option ? [q.option] : [];
      const ids = opts.map((o) => String(o?.["@_id"] ?? "").trim());
      const ans = textOf(q.answer).trim();
      if (ids.length && !ids.includes(ans)) broken.push(`${file}: ${textOf(q.text).slice(0, 60)}`);
    }
  }
  assert.deepEqual(broken, [], `${broken.length} broken answer keys`);
});

test("every chapter drill question has 4 genuine non-filler options", () => {
  const fillerRe = /\b(none of the above|all of the above|cannot be determined|not applicable|both [a-d] and [a-d]|incorrect option|wrong option)\b/i;
  const lt4 = [];
  const fillers = [];
  for (const { file, isDrill, questions } of loadBank()) {
    if (!isDrill) continue;
    questions.forEach((q, qi) => {
      const opts = Array.isArray(q.option) ? q.option : q.option ? [q.option] : [];
      const ans = textOf(q.answer).trim();
      const ids = opts.map((o) => String(o?.["@_id"] ?? "").trim());
      if (opts.length < 4 || new Set(ids).size < 4) {
        lt4.push(`${file}#${qi}: ${opts.length} options (unique=${new Set(ids).size})`);
      }
      for (const o of opts) {
        const oid = String(o?.["@_id"] ?? "").trim();
        const otxt = textOf(o).trim();
        if (oid !== ans && fillerRe.test(otxt)) fillers.push(`${file}#${qi} (${oid}): ${otxt}`);
      }
    });
  }
  assert.deepEqual(lt4.slice(0, 10), [], `${lt4.length} drill questions have fewer than 4 options`);
  assert.deepEqual(fillers.slice(0, 10), [], `${fillers.length} drill questions contain filler distractors`);
});

test("no question has an empty explanation", () => {
  const missing = [];
  for (const { file, questions } of loadBank()) {
    questions.forEach((q, qi) => {
      const exp = textOf(q.explanation).trim();
      if (!exp || /^(\.+|-+|none|null|n\/a|tbd|def\.?|property\.?|formula\.?)$/i.test(exp)) {
        missing.push(`${file}#${qi}`);
      }
    });
  }
  assert.deepEqual(missing.slice(0, 10), [], `${missing.length} questions have empty/placeholder explanations`);
});

// Options are reshuffled per student, so an explanation that names a letter points at the wrong option.
// The few PYQ hits left are stem labels such as "Assertion (A)" or "Point (A)", not option references.
test("drill explanations never refer to an option by letter", () => {
  const hits = [];
  for (const { file, isDrill, questions } of loadBank()) {
    if (!isDrill) continue;
    questions.forEach((q, qi) => {
      if (/\b[Oo]ption\s*\(?[A-D]\)?\b|\([A-D]\)\s+is\s+(correct|right|wrong|incorrect)/.test(textOf(q.explanation))) {
        hits.push(`${file}#${qi}`);
      }
    });
  }
  assert.deepEqual(hits.slice(0, 10), [], `${hits.length} drill explanations name an option letter`);
});

// A literal backslash-n (two characters) shows up as "\n" on the results page.
test("explanations contain no literal \\n escape sequences", () => {
  const latexN = /^\\n(u|eq|e|abla|ewline|ot|otin|i|onumber|eg|leq|geq|mid|less|gtr|sim|cong|parallel|exists|subseteq|atural|earrow|warrow|Rightarrow|rightarrow|leftarrow|approx)(?![a-zA-Z])/;
  const hits = [];
  for (const { file, questions } of loadBank()) {
    questions.forEach((q, qi) => {
      const exp = textOf(q.explanation);
      for (const m of exp.matchAll(/(?<!\\)\\n/g)) {
        if (!latexN.test(exp.slice(m.index))) { hits.push(`${file}#${qi}`); break; }
      }
    });
  }
  assert.deepEqual(hits.slice(0, 10), [], `${hits.length} explanations contain a literal \\n`);
});
