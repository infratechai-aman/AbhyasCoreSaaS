"""Split a chapter plan into part briefs for the part writers.

Usage: python scripts/notes/make-parts.py <workdir>

Reads <workdir>/plan.json (written by the outline agent), chapter.json and pyq_samples.txt.
Writes, for each part N:
  part-N.md          the brief: chapter, all section titles, this part's sections with their
                     `covers` and the text of their PYQs (only those, to keep the context small)
  prompt-part-N.md   the full prompt for that part's writer (part-prompt.md + notes-rules.md)
Prints the part numbers, one per line.
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
BUDGET_KB = 130  # whole chapter; output is the biggest token cost, and longer notes were mostly repetition


def main():
    sys.stdout.reconfigure(newline="\n")  # the bash driver reads the part numbers; \r would break file names
    work = Path(sys.argv[1])
    plan = json.loads((work / "plan.json").read_text(encoding="utf-8"))
    chapter = json.loads((work / "chapter.json").read_text(encoding="utf-8"))
    fid = chapter.get("fileId") or plan["chapterId"]
    pyq = {}
    for line in (work / "pyq_samples.txt").read_text(encoding="utf-8").splitlines():
        m = re.match(r"\[([^\]]+)\] (.*)", line)
        if m:
            pyq[m.group(1)] = m.group(2)

    parts = plan["parts"]
    if not (work / "outline.md").exists():  # the reviewer's copy of the coverage list
        (work / "outline.md").write_text("\n".join(
            f"## {s['id']}: {s['title']}\n" + "\n".join(f"- {c}" for c in s.get("covers", []))
            for p in parts for s in p["sections"]) + "\n", encoding="utf-8")
    allsec = [(p["part"], s["id"], s["title"]) for p in parts for s in p["sections"]]
    head = (HERE / "part-prompt.md").read_text(encoding="utf-8")
    rules = (HERE / "notes-rules.md").read_text(encoding="utf-8")

    for p in parts:
        n = p["part"]
        lines = [
            f"# Brief for part {n} of {len(parts)}",
            f"Chapter: {plan['name']} ({plan['subject']}, class {plan['cls']}; exams: {', '.join(plan['exams'])}). fileId: {fid}",
            f"Source: {plan.get('source', '')}",
            f"Size limit for part-{n}.json: about {BUDGET_KB // len(parts)} KB.",
            "",
            "## All sections of the chapter (part: id: title)",
        ]
        lines += [f"- part {pn}: {sid}: {t}{'   <- YOURS' if pn == n else ''}" for pn, sid, t in allsec]
        lines.append("")
        lines.append("## Your sections")
        for s in p["sections"]:
            lines += ["", f"### {s['id']}: {s['title']}", "Must cover:"]
            lines += [f"- {c}" for c in s.get("covers", [])]
            qs = [q for q in s.get("pyqs", []) if q in pyq]
            if qs:
                lines.append(f"PYQs this section must prepare for ({len(qs)}):")
                lines += [f"- [{q}] {pyq[q]}" for q in qs]
        (work / f"part-{n}.md").write_text("\n".join(lines) + "\n", encoding="utf-8")

        prompt = (head + "\n" + rules).replace("<part>", str(n)).replace("<fileId>", fid)
        prompt = prompt.replace("`images.json`", f"`images-{n}.json`")
        (work / f"prompt-part-{n}.md").write_text(prompt, encoding="utf-8")
        print(n)


if __name__ == "__main__":
    main()
