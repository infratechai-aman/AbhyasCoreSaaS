"""Join the part files of a chapter into one notes file.

Usage: python scripts/notes/merge-parts.py <workdir>

Reads plan.json and part-N.json (and images-N.json) in <workdir>; writes <fileId>.json and
images.json. Fails (exit 1, with the reason) if a part is missing or not valid JSON, or a planned
section is missing or duplicated. Sections come out in plan order, whatever order a part used.
"""
import json
import sys
from pathlib import Path


def load(p: Path):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except FileNotFoundError:
        sys.exit(f"missing {p.name}")
    except json.JSONDecodeError as e:
        sys.exit(f"{p.name} is not valid JSON: {e}")


def main():
    work = Path(sys.argv[1])
    plan = load(work / "plan.json")
    chapter = load(work / "chapter.json")
    fid = chapter.get("fileId") or plan["chapterId"]

    sections, formulas, cards, images, problems = [], [], [], [], []
    for p in plan["parts"]:
        n = p["part"]
        part = load(work / f"part-{n}.json")
        got = {s.get("id"): s for s in part.get("sections", [])}
        for s in p["sections"]:
            if s["id"] not in got:
                problems.append(f"part {n}: section '{s['id']}' missing")
            else:
                sections.append(got.pop(s["id"]))
        for extra in got:
            problems.append(f"part {n}: section '{extra}' is not in the plan")
        formulas += part.get("formulaSheet", [])
        cards += part.get("flashcards", [])
        img = work / f"images-{n}.json"
        if img.exists():
            images += load(img)

    ids = [s["id"] for s in sections]
    dup = {i for i in ids if ids.count(i) > 1}
    if dup:
        problems.append(f"duplicate section ids: {sorted(dup)}")
    if problems:
        sys.exit("\n".join(problems))

    notes = {
        "chapterId": fid,
        "name": plan["name"],
        "subject": plan["subject"],
        "cls": plan["cls"],
        "exams": plan["exams"],
        "source": plan.get("source", ""),
        "intro": plan.get("intro", ""),
        "readMinutes": plan.get("readMinutes", 60),
        "sections": sections,
        "formulaSheet": formulas,
        "flashcards": cards,
        "pyqTopics": plan.get("pyqTopics", []),
    }
    (work / f"{fid}.json").write_text(json.dumps(notes, ensure_ascii=False, indent=1), encoding="utf-8")
    if images:
        (work / "images.json").write_text(json.dumps(images, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{fid}: {len(sections)} sections, {len(formulas)} formulas, {len(cards)} flashcards, {len(images)} images")


if __name__ == "__main__":
    main()
