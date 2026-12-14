"""Build PYQ stats for chapter notes from the real question bank.

For every data/notes/<chapter>.json, reads the chapter's PYQs listed in
data/pyq-chapter-index.json from raw_questions/<paper>.xml and writes
data/notes/<chapter>.pyq.json: totals, per-year JEE/NEET counts and, for each
`pyqTopics` entry, how many questions match its keywords.

Usage:  python scripts/build_notes_pyq_stats.py
"""
import html
import json
import re
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NOTES = ROOT / "data" / "notes"
INDEX = json.loads((ROOT / "data" / "pyq-chapter-index.json").read_text(encoding="utf-8"))["chapters"]


def paper_year(pid: str) -> int:
    m = re.search(r"(19|20)\d{2}", pid)
    return int(m.group(0)) if m else 0


def question_texts(pid: str, ids: list[str]) -> list[str]:
    xml = (ROOT / "raw_questions" / f"{pid}.xml").read_text(encoding="utf-8")
    out = []
    for qid in ids:
        m = re.search(r'<question id="%s">(.*?)</question>' % re.escape(qid), xml, re.S)
        if not m:
            continue
        body = m.group(1)
        body = re.sub(r"<explanation>.*?</explanation>", " ", body, flags=re.S)
        body = re.sub(r"<[^>]+>", " ", body)
        out.append(html.unescape(body))
    return out


def build(chapter_file: Path) -> None:
    notes = json.loads(chapter_file.read_text(encoding="utf-8"))
    cid = notes["chapterId"]
    papers = INDEX.get(cid, {})
    by_year = defaultdict(lambda: {"jee": 0, "neet": 0})
    topics = [{"label": t["label"], "section": t["section"], "count": 0, "re": [re.compile(p, re.I) for p in t["match"]]} for t in notes["pyqTopics"]]
    jee = neet = 0
    for pid, ids in papers.items():
        exam = "neet" if pid.startswith(("neet", "aipmt")) else "jee"
        texts = question_texts(pid, ids)
        by_year[paper_year(pid)][exam] += len(texts)
        if exam == "jee":
            jee += len(texts)
        else:
            neet += len(texts)
        for t in texts:
            for tp in topics:
                if any(r.search(t) for r in tp["re"]):
                    tp["count"] += 1
    stats = {
        "chapterId": cid,
        "total": jee + neet,
        "jee": jee,
        "neet": neet,
        "byYear": [{"year": y, **c} for y, c in sorted(by_year.items()) if y],
        "topics": [{"label": t["label"], "section": t["section"], "count": t["count"]} for t in topics],
    }
    out = chapter_file.with_name(f"{cid}.pyq.json")
    out.write_text(json.dumps(stats, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{cid}: {stats['total']} PYQs (JEE {jee}, NEET {neet})")
    for t in sorted(stats["topics"], key=lambda t: -t["count"]):
        print(f"  {t['count']:4d}  {t['label']}")


if __name__ == "__main__":
    for f in sorted(NOTES.glob("*.json")):
        if not f.name.endswith(".pyq.json"):
            build(f)
