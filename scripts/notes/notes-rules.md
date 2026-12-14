HOW EACH SECTION IS WRITTEN
- Start from the idea, build up: definition → explanation → formula/law (with derivation where coaching notes derive it) → conditions and special cases → graphs/figures → worked example(s) → common mistakes/exam tricks.
- Facts, values, definitions, signs, conventions and units must match NCERT exactly. NCERT is the source of truth; where coaching material goes further, it must still be correct and standard.
- Never copy or closely paraphrase any publisher's sentences, examples, tables, figures or mnemonics. Use them for nothing but the order of topics. Worked examples use your own numbers and set-ups.
- Short, plain sentences. Indian-English spelling. No filler, no motivational talk.
- Use `**bold**` for key terms, `==highlight==` for the single most important phrase of a paragraph (at most one per paragraph), `__underline__` rarely.
- Callouts: `important` (must-know), `mistake` (a real common error), `trick` (a genuine shortcut), `remember` (memory aid), `syllabus` (scope notes, e.g. "removed from NCERT in 2023; still check your syllabus"), `pyq` (how this is asked). Be careful: never state syllabus facts more confidently than you can be sure of.
- Worked examples: at least one per numerical idea, more for the most-asked ideas (look at the PYQ counts in your brief). Show every step. Recheck every number twice.
- Biology: be NCERT line by line. Every named example (organism, plant, hormone, enzyme, disease, scientist, year), every table, every number, every exception NCERT mentions. NEET asks exact NCERT lines, so do not drop any fact, however small.
- Chemistry: every reaction with conditions, catalysts and products; named reactions; orders and trends with their exceptions; structures in words or tables; colours, shapes, hybridisation, magnetic nature where relevant.
- Maths: every definition, theorem, formula and standard result; every method/problem type with a fully worked example; special cases and conditions (domains, ranges, existence).

BLOCKS (see types.ts)
- `mnemonic`: for any list a student must memorise in order. Make up a fresh, catchy mnemonic of your own (never a famous published one). `key` is short (max ~40 characters).
- `panels`: 2–6 numbered cards, each with an `icon` from the PanelIcon list in types.ts, when a topic splits into parallel types/cases.
- `compare`: two things students confuse.
- `table`: at most 4 columns (phones are narrow); split wider tables.
- Mostly short paragraphs, definitions and formulas; the special blocks are seasoning, not the meal.

FIGURES
A. Physics, Chemistry, Maths: draw every figure you can as an `svg` block, in code:
   { "type": "svg", "svg": "<svg viewBox=\"0 0 480 260\" xmlns=\"http://www.w3.org/2000/svg\">…</svg>", "caption": "…", "alt": "…" }
   Rules (an automatic checker enforces them):
   - One complete <svg>…</svg>; viewBox only (no width/height attributes); width 360–520 units.
   - No <script>, <image>, <foreignObject>, event handlers or links. Self-close empty elements (`<line … />`).
   - Every `id` (markers, gradients) unique across the WHOLE chapter: prefix it with the section id, e.g. `id="proj-arrow"`.
   - Text: font-size 14–18 (never below 13); write subscripts with Unicode (v₀, x₁) or <tspan baseline-shift="sub" font-size="12">. Keep every label at least 6 units away from other labels and lines, and fully inside the viewBox (leave 12 units margin; text-anchor="middle" labels need room on both sides).
   - Colours: ink #0f172a, grey #64748b, indigo #4f46e5, violet #7c3aed, pink #db2777, emerald #059669, amber #d97706, sky #0284c7. Lines stroke-width 2 (axes 1.5). fill="none" on curves.
   - Physics conventions: arrows for vectors with arrowhead markers, axes labelled with quantity, origin O. Graph shapes must be mathematically right (plot them from the equation: compute the points).
   - Chemistry: structures drawn with lines/letters only if simple; otherwise describe in a table.
   - Before you finish, re-read every svg: check each coordinate, that nothing overlaps, and that it shows what the caption says.
B. Biology (and anything in other subjects that needs a realistic illustration, such as an apparatus photo-like view, a cell, an organism, a landscape): use an `image` block:
   { "type": "image", "src": "/notes/<fileId>/<short-name>.webp", "alt": "…", "caption": "…" }
   and add an entry for it in `images.json` (a JSON array):
   { "file": "<short-name>.webp", "section": "<section id>", "prompt": "<detailed Google Flow prompt>", "labels": ["part to label", "…"], "kind": "diagram|cover|panel" }
   The prompt describes exactly what must be drawn, accurately (structure, parts, their positions and proportions, colours), in the style of a clean, accurate textbook/biology-poster illustration on a plain light background, and MUST say: "no text, no letters, no labels, no numbers anywhere in the image". Labels are added later by code; list them in `labels`. Prefer diagrams NCERT has. Biology chapters typically need 10–25 images; also give every Biology section a `cover` (kind "cover") only if a picture truly helps.
   Panels may use `image` too ("/notes/<fileId>/<name>.webp", kind "panel").

LAYOUT RULES (phones are 360px wide)
- Inline `$…$` math must stay short (under ~30 characters of rendered maths). Put any longer equation or calculation in display maths `$$…$$` on its own, or in a formula block.
- Display formulas: if two formulas sit side by side with \qquad, put them on separate lines instead (\\ inside \begin{gathered}…\end{gathered}).
- Phones are narrow: one display-formula line should hold at most about 18 characters of maths (a fraction counts as its wider part). Break longer chains with \begin{aligned} x &= … \\ &= … \end{aligned}. Inline $…$ maths must be short (about 12 characters); anything longer goes into its own $$…$$ formula. Keep long formulas out of table cells.
- In JSON, every LaTeX backslash is written twice (\\frac). KaTeX must be able to render every formula: only standard LaTeX maths (\frac, \dfrac, \sqrt, \vec, \hat, \text{}, \mathrm{}, \circ, \ce is NOT available, so write chemical equations with \text{} and \rightarrow, e.g. $\text{CH}_4 + 2\text{O}_2 \rightarrow \text{CO}_2 + 2\text{H}_2\text{O}$).
- `$` must always be paired; `**`, `==`, `__` must always be paired within one string.
