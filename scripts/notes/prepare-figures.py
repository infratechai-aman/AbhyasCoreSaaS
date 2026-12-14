"""Make the small brief the diagram agent reads. Usage: prepare-figures.py <notes.json> <images.json> <workdir>"""
import json
import sys
from pathlib import Path

notes = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
images = {i["file"]: i for i in json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))}
work = Path(sys.argv[3])
figures, used = [], set()


def add(src, sec, caption, alt, kind):
    name = src.rsplit("/", 1)[-1]
    if name in used:
        return
    used.add(name)
    i = images.get(name, {})
    figures.append({"file": name, "section": sec["id"], "sectionTitle": sec["title"], "kind": kind,
                    "caption": caption, "alt": alt, "labels": i.get("labels", []), "draftPrompt": i.get("prompt", "")})


for s in notes["sections"]:
    if s.get("cover"):
        add(s["cover"]["src"], s, "", s["cover"].get("alt", ""), "cover")
    for b in s["blocks"]:
        if b["type"] == "image":
            add(b["src"], s, b.get("caption", ""), b.get("alt", ""), "diagram")
        for it in b.get("items", []) if b["type"] == "panels" else []:
            if it.get("image"):
                add(it["image"], s, it["title"], it["title"], "panel")
work.mkdir(parents=True, exist_ok=True)
(work / "figures-brief.json").write_text(json.dumps(
    {"chapter": notes["name"], "subject": notes["subject"], "cls": notes["cls"], "figures": figures},
    ensure_ascii=False, indent=1), encoding="utf-8")
print(f"{notes['chapterId']}: {len(figures)} figures used, {len(set(images) - used)} in images.json not used")
