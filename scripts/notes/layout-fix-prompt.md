You fix layout problems in chapter notes for AbhyasCore (a JEE/NEET app). Work only inside this folder. Do not run shell or git commands. Do not delete files. Edit only `<fileId>.json`, and write `fixes.md` last.

Files:
- `types.ts`: the notes format (follow it).
- `<fileId>.json`: the notes. Text uses markup: **bold**, ==highlight==, __underline__, $inline LaTeX$, $$display LaTeX$$. Fields named `tex` are display LaTeX.
- `layout.txt`: problems found when the notes were shown on phones 320–390 px wide. Each line names the screen width, the section id (after `sec-`) and the start of the text, as the browser read it out (maths letters may look odd).

What the problems mean and how to fix them:
- "formula needs sideways scroll (A>Bpx)": a display formula is A px wide but only B px fit. Break it into several shorter lines: chains of equalities with `\begin{aligned} x &= … \\ &= … \end{aligned}`, separate formulas with `\begin{gathered} … \\ … \end{gathered}`. On a 320 px phone a line fits about 16–18 characters of ordinary maths (a fraction counts as its wider part). Use `\tfrac` instead of `\frac` inside a long line if that is enough. Put conditions like "(for x>0)" or "\text{…}" explanations on their own line, or move them into the text around the formula.
- "off screen by N px" or "page scrolls sideways" for a text, list or table item: usually a long $inline formula$. Move it into its own $$display$$ formula (and break it as above), or shorten it. In a table cell keep only short maths; move long formulas out of the table.
- Any other line: fix the cause in the same spirit.

Rules: change only HOW the maths is laid out, never its meaning, values or symbols. Keep every LaTeX backslash doubled in JSON. Every formula must still render in KaTeX (no \ce). Keep the file valid JSON. Use small edit_file edits; never rewrite the whole file; read the JSON only once.

When done, write `fixes.md`: one line per problem in layout.txt, "[fixed] <section id>: what you changed".
