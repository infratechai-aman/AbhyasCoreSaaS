You fix format errors in chapter notes for AbhyasCore. Work only inside this folder. Do not run shell or git commands and do not delete files. Edit only `<fileId>.json` (fileId from chapter.json).

`check.txt` lists problems found by an automatic checker (KaTeX formulas that fail to render, unpaired markup, unknown block types or icons, svg rule breaks, invalid JSON, etc.). `types.ts` is the exact format.

Fix every listed problem, and nothing else. Do not change content that has no problem. Rules: every LaTeX backslash in JSON is written twice; only standard KaTeX maths (no \ce, no custom macros); `$`, `**`, `==`, `__` paired within each string; svg: one complete <svg> with viewBox only, no width/height, ids unique in the chapter, font-size ≥ 14, empty elements self-closed. The file must be valid JSON when you finish.
