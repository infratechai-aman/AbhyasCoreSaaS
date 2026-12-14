"""Opens every notes chapter in a real browser at phone, tablet and desktop widths
and fails on anything that spills off screen, gets clipped, or logs an error.

Needs the dev server running (npm run dev) and Playwright with Chrome installed.
Usage: python scripts/notes/check-layout.py [chapterId ...] [--url http://localhost:3000] [--shots DIR]

It adds a temporary sign-in-free page under app/notes-layout-check-tmp/ while it runs
and always deletes it afterwards. Never commit that folder.
"""
import argparse, pathlib, shutil, sys

sys.stdout.reconfigure(encoding="utf-8")

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
TMP = ROOT / "app" / "notes-layout-check-tmp"
WIDTHS = [320, 360, 390, 768, 1366]

PAGE = """// TEMPORARY page made by scripts/notes/check-layout.py. Never commit.
import { notFound } from "next/navigation";
import { ChapterNotesView } from "@/components/notes/chapter-view";
import { NOTES_REGISTRY } from "@/lib/notes/registry";
import NotesLayout from "../../dashboard/notes/layout";

export default function Page({ params }: { params: { chapter: string } }) {
  const e = NOTES_REGISTRY[params.chapter];
  if (!e) notFound();
  return (
    <NotesLayout>
      <div className="min-h-screen bg-[var(--app-bg)]">
        <ChapterNotesView notes={e.notes} pyq={e.pyq} exam={e.notes.exams[0] === "NEET" ? "NEET" : "JEE"} />
      </div>
    </NotesLayout>
  );
}
"""

# Runs in the page. Returns a list of problems.
PROBE = r"""
() => {
  const vw = window.innerWidth, out = [];
  const label = (el) => {
    const t = (el.innerText || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 70);
    const sec = el.closest("section[id]");
    return `${sec ? sec.id + " > " : ""}<${el.tagName.toLowerCase()}> "${t}"`;
  };
  const scrollerOf = (el) => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (o === "auto" || o === "scroll") return p;
    }
    return null;
  };
  if (document.documentElement.scrollWidth > vw + 1) out.push(`page scrolls sideways: ${document.documentElement.scrollWidth}px wide at ${vw}px`);
  const seen = new Set(), spilled = [];
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || cs.position === "fixed") continue;
    // KaTeX: judge the whole formula once, never its inner pieces or the hidden MathML copy
    // (.base is KaTeX's unbreakable chunk of an inline formula)
    if (el.closest(".katex-mathml") || (el.closest(".katex") && !el.matches(".katex, .katex .base"))) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    // 1. spills past the right edge and is not inside a sideways scroller
    if (r.right > vw + 1 && !scrollerOf(el) && !el.closest("[data-allow-overflow]") && !spilled.some((s) => s.contains(el))) {
      spilled.push(el);
      out.push(`off screen by ${Math.round(r.right - vw)}px: ${el.matches(".katex, .katex .base") ? "formula " : ""}${label(el)}`);
    }
    // 2. text cut off by overflow:hidden
    if ((cs.overflowX === "hidden" || cs.overflow === "hidden") && el.scrollWidth > el.clientWidth + 2 && el.innerText && el.innerText.trim()
        && !el.matches(".katex, .katex *") && cs.textOverflow !== "ellipsis") {
      const k = "clip:" + label(el);
      if (!seen.has(k)) { seen.add(k); out.push(`text clipped (${el.scrollWidth}>${el.clientWidth}px): ${label(el)}`); }
    }
  }
  // 3. a formula wider than its box (it scrolls, but on phones that is hard to read)
  for (const f of document.querySelectorAll(".notes-formula")) {
    if (f.scrollWidth > f.clientWidth + 2) out.push(`formula needs sideways scroll (${f.scrollWidth}>${f.clientWidth}px): ${label(f)}`);
  }
  // 4. svg figures: labels overlapping each other or poking out of the figure
  document.querySelectorAll(".notes-svg svg").forEach((svg, fi) => {
    const box = svg.getBoundingClientRect();
    const where = (svg.closest("section[id]") || {}).id || "";
    const texts = [...svg.querySelectorAll("text")].filter((t) => (t.textContent || "").trim());
    const rs = texts.map((t) => t.getBoundingClientRect());
    texts.forEach((t, i) => {
      const r = rs[i];
      if (r.left < box.left - 2 || r.right > box.right + 2 || r.top < box.top - 2 || r.bottom > box.bottom + 2)
        out.push(`${where} figure ${fi + 1}: label "${t.textContent.trim()}" sticks out of the figure`);
      for (let j = i + 1; j < texts.length; j++) {
        const q = rs[j];
        const w = Math.min(r.right, q.right) - Math.max(r.left, q.left), h = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
        if (w > 2 && h > 2 && w * h > 0.15 * Math.min(r.width * r.height, q.width * q.height))
          out.push(`${where} figure ${fi + 1}: labels overlap: "${t.textContent.trim()}" / "${texts[j].textContent.trim()}"`);
      }
    });
  });
  for (const e of document.querySelectorAll(".katex-error")) out.push(`KaTeX error: ${label(e)}`);
  for (const e of document.querySelectorAll("body *")) {
    if (e.children.length === 0 && /^Missing diagram/.test(e.textContent || "")) out.push(`missing diagram: ${e.textContent}`);
  }
  for (const img of document.querySelectorAll("img")) if (img.complete && img.naturalWidth === 0) out.push(`image failed to load: ${img.getAttribute("src")}`);
  return out;
}
"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("chapters", nargs="*")
    ap.add_argument("--url", default="http://localhost:3000")
    ap.add_argument("--shots", help="save a full-page screenshot per chapter and width here")
    a = ap.parse_args()
    ids = a.chapters or sorted(p.stem for p in (ROOT / "data" / "notes").glob("*.json") if not p.name.endswith(".pyq.json"))
    (TMP / "[chapter]").mkdir(parents=True, exist_ok=True)
    (TMP / "[chapter]" / "page.tsx").write_text(PAGE, encoding="utf-8")
    total = 0
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path=r"C:/Program Files/Google/Chrome/Application/chrome.exe")
            for cid in ids:
                problems = {}
                for w in WIDTHS:
                    pg = b.new_page(viewport={"width": w, "height": 900})
                    errs = []
                    pg.on("console", lambda m, errs=errs: errs.append(m.text[:160]) if m.type == "error" else None)
                    pg.on("pageerror", lambda e, errs=errs: errs.append("page error: " + str(e)[:160]))
                    pg.goto(f"{a.url}/notes-layout-check-tmp/{cid}", wait_until="networkidle", timeout=240000)
                    pg.wait_for_timeout(1800)
                    found = list(pg.evaluate(PROBE))
                    # every tab must render too
                    for tab in ["Formula sheet", "Flashcards", "PYQ insights"]:
                        try:
                            pg.get_by_role("tab", name=tab).click(timeout=20000)
                        except Exception:
                            found.append(f"[{tab}] tab did not open")
                            continue
                        pg.wait_for_timeout(300)
                        found += [f"[{tab}] {x}" for x in pg.evaluate(PROBE)]
                    pg.get_by_role("tab", name="Notes").click(timeout=20000)
                    found += [f"console: {e}" for e in errs if "React DevTools" not in e]
                    if a.shots:
                        pathlib.Path(a.shots).mkdir(parents=True, exist_ok=True)
                        pg.wait_for_timeout(300)
                        pg.screenshot(path=f"{a.shots}/{cid}_{w}.png", full_page=True)
                    for x in found:
                        problems.setdefault(x, []).append(w)
                    pg.close()
                print(f"{cid}: {'ok' if not problems else str(len(problems)) + ' problem(s)'}")
                for x, ws in problems.items():
                    print(f"  [{','.join(map(str, ws))}px] {x}")
                total += len(problems)
            b.close()
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
        shutil.rmtree(ROOT / ".next" / "types" / "app" / "notes-layout-check-tmp", ignore_errors=True)
    sys.exit(1 if total else 0)


if __name__ == "__main__":
    main()
