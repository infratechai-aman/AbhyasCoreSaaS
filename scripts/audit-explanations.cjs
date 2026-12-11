#!/usr/bin/env node
/**
 * Audits <explanation> tags across all raw_questions/*.xml files.
 * - Lists every question whose explanation is missing or under 80 characters,
 *   including filename, question text, and answer key.
 * - Prints a per-file summary table and writes JSON/Markdown artifacts if --out is passed.
 */

const fs = require("fs");
const path = require("path");
const { XMLParser } = require("fast-xml-parser");

const RAW_DIR = path.join(__dirname, "..", "raw_questions");
const parser = new XMLParser({ ignoreAttributes: false });

function textOf(val) {
  if (val === undefined || val === null) return "";
  if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
    return String(val);
  }
  if (typeof val === "object" && !Array.isArray(val)) {
    if (val["#text"] !== undefined) return textOf(val["#text"]);
    if (val.text !== undefined) return textOf(val.text);
  }
  return "";
}

function collectQuestions(node, bucket = "unknown", out = []) {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    for (const item of node) collectQuestions(item, bucket, out);
    return out;
  }
  if (node.question) {
    const qs = Array.isArray(node.question) ? node.question : [node.question];
    for (const q of qs) out.push({ bucket, q });
  }
  for (const [k, v] of Object.entries(node)) {
    if (k !== "question" && !k.startsWith("@_") && !k.startsWith("?")) {
      collectQuestions(v, k === "easy" || k === "medium" || k === "hard" ? k : bucket, out);
    }
  }
  return out;
}

function isPlaceholderExplanation(raw) {
  const s = raw.trim();
  if (!s) return true;
  if (/^(none|null|n\/a|pending|todo|tbd|\.+|-+)$/i.test(s)) return true;
  return false;
}

function runAudit() {
  const files = fs
    .readdirSync(RAW_DIR)
    .filter((f) => f.endsWith(".xml") && f !== "template.xml")
    .sort();

  const perFile = [];
  const findings = [];
  let grandTotal = 0;
  let grandMissing = 0;
  let grandUnder80 = 0;

  for (const file of files) {
    const full = path.join(RAW_DIR, file);
    const parsed = parser.parse(fs.readFileSync(full, "utf8"));
    const items = collectQuestions(parsed);

    let missing = 0;
    let under80 = 0;
    items.forEach(({ bucket, q }, idx) => {
      const qText = textOf(q.text).replace(/\s+/g, " ").trim();
      const answer = textOf(q.answer).trim();
      const opts = Array.isArray(q.option) ? q.option : q.option ? [q.option] : [];
      const ansOpt = opts.find((o) => String(o?.["@_id"] ?? "").trim() === answer);
      const ansText = textOf(ansOpt).replace(/\s+/g, " ").trim();
      const exp = textOf(q.explanation).trim();

      if (isPlaceholderExplanation(exp)) {
        missing++;
        findings.push({
          file,
          index: idx,
          bucket,
          status: "missing",
          length: exp.length,
          answer: ansText ? `${answer}: ${ansText}` : answer,
          question: qText,
          explanation: exp,
        });
      } else if (exp.length < 80) {
        under80++;
        findings.push({
          file,
          index: idx,
          bucket,
          status: "short",
          length: exp.length,
          answer: ansText ? `${answer}: ${ansText}` : answer,
          question: qText,
          explanation: exp,
        });
      }
    });

    grandTotal += items.length;
    grandMissing += missing;
    grandUnder80 += under80;

    perFile.push({
      file,
      isDrill: !file.startsWith("jee_") && !file.startsWith("neet_"),
      total: items.length,
      missing,
      under80,
      flagged: missing + under80,
    });
  }

  findings.sort((a, b) => a.length - b.length || a.file.localeCompare(b.file));

  return {
    summary: {
      files: files.length,
      totalQuestions: grandTotal,
      missing: grandMissing,
      under80: grandUnder80,
      totalFlagged: grandMissing + grandUnder80,
    },
    perFile,
    findings,
  };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const jsonOutIdx = args.indexOf("--json");
  const listLimitIdx = args.indexOf("--limit");
  const limit = listLimitIdx >= 0 ? Number(args[listLimitIdx + 1]) || 50 : 50;

  const result = runAudit();
  console.log("=== EXPLANATION AUDIT SUMMARY ===");
  console.log(result.summary);
  console.log("\n=== TOP FILES BY FLAGGED EXPLANATIONS (<80 chars or missing) ===");
  const topFiles = [...result.perFile]
    .filter((f) => f.flagged > 0)
    .sort((a, b) => b.flagged - a.flagged)
    .slice(0, 30);
  for (const f of topFiles) {
    console.log(
      `${f.file.padEnd(46)} total=${String(f.total).padStart(4)}  missing=${String(f.missing).padStart(3)}  short(<80)=${String(f.under80).padStart(4)}`
    );
  }

  console.log(`\n=== SHORTEST ${Math.min(limit, result.findings.length)} QUESTIONS ===`);
  for (const item of result.findings.slice(0, limit)) {
    console.log(
      `[${item.file} #${item.index} len=${item.length}] Q: ${item.question.slice(0, 90)} | Ans: ${item.answer.slice(0, 50)} | Exp: ${JSON.stringify(item.explanation)}`
    );
  }

  if (jsonOutIdx >= 0 && args[jsonOutIdx + 1]) {
    const outPath = path.resolve(args[jsonOutIdx + 1]);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(result, null, 2), "utf8");
    console.log(`\nWrote full audit JSON (${result.findings.length} entries) to ${outPath}`);
  }
}

module.exports = { runAudit };
