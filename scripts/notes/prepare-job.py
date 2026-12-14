"""Makes a self-contained work folder for one chapter, for the Antigravity notes agents.

Usage: python scripts/notes/prepare-job.py <chapterId> <workdir>

The folder gets:
  types.ts           the notes format
  reference.json     a finished chapter to match (Current Electricity)
  pyq_samples.txt    every real PYQ of this chapter in our bank, with answers
  chapter.json       name, subject, class, exams, PYQ counts
  existing.json      the chapter's current notes, if any (for a rewrite)
"""
import html
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def catalog():
    s = (ROOT / "lib" / "pyq-chapter-catalog.ts").read_text(encoding="utf-8")
    return {c["fileId"]: c for c in json.loads(s[s.index("= [") + 2 : s.rindex("]") + 1])}


def clean(t: str) -> str:
    t = re.sub(r"<img[^>]*>", "[figure]", t)
    t = re.sub(r"<[^>]+>", " ", t)
    return re.sub(r"[ \t]+", " ", html.unescape(t)).strip()


def pyqs(cid: str) -> list[str]:
    index = json.loads((ROOT / "data" / "pyq-chapter-index.json").read_text(encoding="utf-8"))["chapters"].get(cid, {})
    out = []
    for pid in sorted(index, reverse=True):
        xml = (ROOT / "raw_questions" / f"{pid}.xml").read_text(encoding="utf-8")
        exam = "NEET" if pid.startswith(("neet", "aipmt")) else "JEE"
        for qid in index[pid]:
            m = re.search(r'<question id="%s">(.*?)</question>' % re.escape(qid), xml, re.S)
            if not m:
                continue
            q = m.group(1)
            text = clean((re.search(r"<text>(.*?)</text>", q, re.S) or [None, ""])[1])
            # compact on purpose: the stem alone shows WHAT is asked; options and answers
            # cost tokens on every agent turn and add little for coverage
            text = re.sub(r"\s*\n\s*", " / ", text)
            if len(text) > 320:
                text = text[:320].rsplit(" ", 1)[0] + " …"
            out.append(f"[{qid}] {text}")
    return out


def main():
    cid, work = sys.argv[1], Path(sys.argv[2])
    meta = catalog()[cid]
    work.mkdir(parents=True, exist_ok=True)
    shutil.copy(ROOT / "lib" / "notes" / "types.ts", work / "types.ts")
    # a short sample of the finished chapter: enough to copy tone and markup, cheap to keep in context
    ref = json.loads((ROOT / "data" / "notes" / "current_electricity.json").read_text(encoding="utf-8"))
    ref["sections"] = ref["sections"][:3]
    for k in ("flashcards", "formulaSheet", "pyqTopics"):
        if isinstance(ref.get(k), list):
            ref[k] = ref[k][:4]
    (work / "reference.json").write_text(json.dumps(ref, ensure_ascii=False, indent=1), encoding="utf-8")
    if (ROOT / "data" / "notes" / f"{cid}.json").exists() and cid != "current_electricity":
        shutil.copy(ROOT / "data" / "notes" / f"{cid}.json", work / "existing.json")
    qs = pyqs(cid)
    (work / "pyq_samples.txt").write_text(
        f"# All {len(qs)} real PYQs of '{meta['name']}' in the AbhyasCore bank (JEE {meta['jee']}, NEET {meta['neet']}), newest first.\n"
        "# One per line: [question id] question text (options left out). Use them to see WHAT is asked.\n" + "\n".join(qs),
        encoding="utf-8",
    )
    exams = [e for e, n in (("JEE", meta["jee"]), ("NEET", meta["neet"])) if n > 0] or ["JEE", "NEET"]
    if meta["subject"] == "Biology":
        exams = ["NEET"]
    if meta["subject"] == "Mathematics":
        exams = ["JEE"]
    (work / "chapter.json").write_text(
        json.dumps({**meta, "exams": exams, "imageFolder": f"/notes/{cid}/"}, indent=2), encoding="utf-8"
    )
    print(f"{cid}: {len(qs)} PYQs -> {work}")


if __name__ == "__main__":
    main()
