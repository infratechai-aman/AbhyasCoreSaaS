// Checks every data/notes/*.json: KaTeX renders, markup balanced, ids valid.
// Usage: node scripts/notes/check-notes.js [file.json ...] [--pending-images]
//   no files: checks every data/notes/*.json
//   --pending-images: a missing image file is a warning, not an error (while Flow images are being made)
const fs = require("fs");
const path = require("path");
const katex = require("katex");
const dir = path.join(__dirname, "..", "..", "data", "notes");
const diagSrc = fs.readFileSync(path.join(__dirname, "..", "..", "components", "notes", "diagrams.tsx"), "utf8");
const diagIds = new Set([...diagSrc.slice(diagSrc.indexOf("NOTE_DIAGRAMS")).matchAll(/^\s*"([\w-]+)":/gm)].map((m) => m[1]));
// the same line-splitting the app applies to display formulas (components/notes/rich-text.tsx)
const rtSrc = fs.readFileSync(path.join(__dirname, "..", "..", "components", "notes", "rich-text.tsx"), "utf8");
const pdStart = rtSrc.indexOf("export function prepareDisplay");
const prepareDisplay = new Function(
  rtSrc.slice(pdStart, pdStart + rtSrc.slice(pdStart).search(/\r?\n\}\r?\n/) + 3)
    .replace("export function prepareDisplay(tex: string): string", "function prepareDisplay(tex)")
    .replace(/: string\[\]/g, "").replace(/: RegExpExecArray \| null/g, "") + "; return prepareDisplay;"
)();
const typesSrc = fs.readFileSync(path.join(__dirname, "..", "..", "lib", "notes", "types.ts"), "utf8");
const union = (name) => new Set([...typesSrc.slice(typesSrc.indexOf(`export type ${name} =`)).split(";")[0].matchAll(/"([\w-]+)"/g)].map((m) => m[1]));
const COLORS = union("MarkerColor"), ICONS = union("PanelIcon"), CALLOUTS = union("CalloutKind");
const BLOCKS = {
  text: ["text"], definition: ["term", "text"], formula: ["label", "tex"], callout: ["kind", "text"], list: ["items"],
  table: ["head", "rows"], diagram: ["id", "caption"], image: ["src", "alt", "caption"], example: ["question", "steps", "answer"],
  mnemonic: ["title", "key", "expansion"], panels: ["items"], compare: ["left", "right"], svg: ["svg", "caption", "alt"],
};
let failed = 0;
const args = process.argv.slice(2);
const PENDING = args.includes("--pending-images");
const given = args.filter((a) => !a.startsWith("--"));
const files = given.length ? given.map((g) => path.resolve(g)) : fs.readdirSync(dir).filter((f) => f.endsWith(".json") && !f.endsWith(".pyq.json")).map((f) => path.join(dir, f));
for (const full of files) {
  const f = path.basename(full);
  const errs = [], warns = [];
  let d;
  try { d = JSON.parse(fs.readFileSync(full, "utf8")); } catch (e) { console.log(`${f}: not valid JSON: ${e.message}`); failed++; continue; }
  const chk = (t, disp) => { try { katex.renderToString(t, { displayMode: disp, throwOnError: true, strict: false }); } catch (e) { errs.push(`KaTeX: ${t.slice(0, 60)} | ${e.message.slice(0, 80)}`); } };
  const walk = (o, k) => {
    if (typeof o === "string") {
      if (k === "tex") { chk(o, true); const p = prepareDisplay(o); if (p !== o) chk(p, true); return; }
      if (k === "symbol") return chk(o, false);
      if (["match", "id", "section", "src", "chapterId", "svg", "image"].includes(k)) return;
      for (const m of o.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g)) chk(m[1] || m[2], !!m[1]);
      if ((o.replace(/\$\$/g, "").match(/\$/g) || []).length % 2) errs.push(`Unpaired $: ${o.slice(0, 60)}`);
      const plain = o.replace(/\$\$?[^$]+\$\$?/g, "");
      for (const mk of ["**", "==", "__"]) if (plain.split(mk).length % 2 === 0) errs.push(`Unpaired ${mk}: ${o.slice(0, 60)}`);
    } else if (Array.isArray(o)) o.forEach((v) => walk(v, k));
    else if (o && typeof o === "object") for (const [kk, v] of Object.entries(o)) walk(v, kk);
  };
  walk(d);
  for (const s of d.sections) for (const b of s.blocks) if (b.type === "diagram" && !diagIds.has(b.id)) errs.push(`Diagram not drawn yet: ${b.id}`);
  // ---- format checks (types.ts) ----
  const need = (o, keys, where) => keys.forEach((k) => { if (o[k] === undefined || o[k] === "") errs.push(`${where}: missing "${k}"`); });
  need(d, ["chapterId", "name", "subject", "cls", "exams", "source", "intro", "readMinutes", "sections", "formulaSheet", "flashcards", "pyqTopics"], "chapter");
  if (d.chapterId && d.chapterId + ".json" !== f) errs.push(`chapterId "${d.chapterId}" does not match file name`);
  const missing = (src) => src && !fs.existsSync(path.join(__dirname, "..", "..", "public", src.replace(/^\//, "")));
  // returns true (= report) only when images are not allowed to be pending
  const pub = (src) => { if (!missing(src)) return false; if (PENDING) { warns.push(`image still to make: ${src}`); return false; } return true; };
  const svgIds = new Map();
  for (const s of d.sections || []) {
    const w = `section ${s.id}`;
    need(s, ["id", "title", "summary", "blocks"], w);
    if (s.color && !COLORS.has(s.color)) errs.push(`${w}: bad color ${s.color}`);
    if (s.cover && pub(s.cover.src)) errs.push(`${w}: cover image not found ${s.cover.src}`);
    (s.blocks || []).forEach((b, i) => {
      const bw = `${w} block ${i} (${b.type})`;
      const req = BLOCKS[b.type];
      if (!req) return errs.push(`${bw}: unknown block type`);
      need(b, req, bw);
      if (b.type === "callout" && !CALLOUTS.has(b.kind)) errs.push(`${bw}: bad callout kind ${b.kind}`);
      if (b.type === "image" && pub(b.src)) errs.push(`${bw}: image not found ${b.src}`);
      if (b.type === "svg") {
        const s = b.svg || "";
        if (!/^\s*<svg[\s>]/.test(s) || !/<\/svg>\s*$/.test(s)) errs.push(`${bw}: must be one complete <svg>...</svg>`);
        if (!/viewBox="[\d.\s-]+"/.test(s)) errs.push(`${bw}: needs a viewBox`);
        if (/\swidth="\d/.test(s.slice(0, s.indexOf(">")))) errs.push(`${bw}: no fixed width on <svg>; use viewBox only`);
        if (/<script|<foreignObject|<iframe|<image|\son\w+\s*=|javascript:|href="http/i.test(s)) errs.push(`${bw}: forbidden element or attribute`);
        for (const m of s.matchAll(/font-size="([\d.]+)"/g)) if (+m[1] < 12) errs.push(`${bw}: font-size ${m[1]} is too small (min 12)`);
        for (const m of s.matchAll(/\sid="([^"]+)"/g)) {
          if (svgIds.has(m[1])) errs.push(`${bw}: id "${m[1]}" also used in ${svgIds.get(m[1])}; ids must be unique in the chapter`);
          else svgIds.set(m[1], bw);
        }
        const opens = (s.match(/<[a-zA-Z][^>]*?(?<!\/)>/g) || []).length, closes = (s.match(/<\/[a-zA-Z]+>/g) || []).length;
        if (opens !== closes) errs.push(`${bw}: unbalanced tags (${opens} open, ${closes} close); self-close empty elements with />`);
      }
      if (b.type === "mnemonic" && b.color && !COLORS.has(b.color)) errs.push(`${bw}: bad color`);
      if (b.type === "panels") {
        if (!Array.isArray(b.items) || b.items.length < 2 || b.items.length > 6) errs.push(`${bw}: needs 2-6 items`);
        (b.items || []).forEach((it, k) => {
          need(it, ["title", "points"], `${bw} item ${k}`);
          if (it.icon && !ICONS.has(it.icon)) errs.push(`${bw} item ${k}: unknown icon ${it.icon}`);
          if (it.color && !COLORS.has(it.color)) errs.push(`${bw} item ${k}: bad color`);
          if (it.image && pub(it.image)) errs.push(`${bw} item ${k}: image not found ${it.image}`);
        });
      }
      if (b.type === "table" && (b.rows || []).some((r) => r.length !== b.head.length)) errs.push(`${bw}: row length differs from head`);
    });
  }
  (d.flashcards || []).forEach((c, i) => need(c, ["front", "back"], `flashcards[${i}]`));
  const ids = new Set(d.sections.map((s) => s.id));
  if (ids.size !== d.sections.length) errs.push("Duplicate section ids");
  for (const x of [...d.formulaSheet, ...d.pyqTopics]) if (!ids.has(x.section)) errs.push(`Unknown section: ${x.section}`);
  for (const t of d.pyqTopics) for (const r of t.match) { try { new RegExp(r, "i"); } catch { errs.push(`Bad regex: ${r}`); } }
  console.log(`${f}: ${errs.length ? errs.length + " problem(s)" : "ok"}${warns.length ? `, ${warns.length} image(s) still to make` : ""}`);
  errs.forEach((e) => console.log("  " + e));
  warns.forEach((e) => console.log("  (pending) " + e));
  failed += errs.length;
}
process.exit(failed ? 1 : 0);
