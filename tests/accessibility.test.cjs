const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

function walkTsx(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== "node_modules" && entry.name !== ".next") {
      out.push(...walkTsx(full));
    } else if (entry.isFile() && entry.name.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

test("no UI component uses text under 11px", () => {
  const root = path.join(__dirname, "..");
  const files = [...walkTsx(path.join(root, "app")), ...walkTsx(path.join(root, "components"))];
  const violations = [];
  for (const f of files) {
    const txt = fs.readFileSync(f, "utf8");
    const m = txt.match(/text-\[(?:7|8|9|10)px\]/g);
    if (m) violations.push(`${path.relative(root, f)}: ${m.length}`);
  }
  assert.deepEqual(violations, [], `Found sub-11px classes:\n${violations.join("\n")}`);
});

test("all test consoles include an h1 landmark", () => {
  const root = path.join(__dirname, "..");
  const consoles = [
    "app/test-console/[chapterId]/page.tsx",
    "app/test-console/custom/page.tsx",
    "app/test-console/daily/page.tsx",
    "app/test-console/tiered/page.tsx",
    "app/exam/take/[examCode]/page.tsx",
  ];
  for (const rel of consoles) {
    const txt = fs.readFileSync(path.join(root, rel), "utf8");
    assert.match(txt, /<h1\b/, `${rel} must contain an <h1> heading`);
  }
});

test("results page renders math/LaTeX and wraps long explanations", () => {
  const root = path.join(__dirname, "..");
  const txt = fs.readFileSync(path.join(root, "app/test-results/[chapterId]/page.tsx"), "utf8");
  assert.match(txt, /FormulaText/, "results page must render FormulaText for LaTeX");
  assert.match(txt, /break-words/, "results page must wrap long text safely");
});
