# Chapter notes: how to make one

The reference chapter is `data/notes/current_electricity.json`. Every new chapter
follows its format (`lib/notes/types.ts`), its tone and its depth.

## 1. Pipeline per chapter

Each chapter runs through separate Antigravity agents (fresh conversation each), in a work
folder made by `python scripts/notes/prepare-job.py <chapterId> <dir>` (format, reference
chapter, every PYQ of the chapter with answers, chapter metadata).

| Step | Who | Prompt | Output |
|---|---|---|---|
| 1a. Plan | Outline agent | `scripts/notes/outline-prompt.md` | `outline.md` (every NCERT section, syllabus point, PYQ concept, coaching-level extra, figure) and `plan.json` (sections split into 3–6 parts, what each section must cover, which PYQs it serves, pyqTopics) |
| 1b. Write, part by part | One small agent per part | `make-parts.py` builds `part-N.md` + `prompt-part-N.md` from `part-prompt.md` + `notes-rules.md` | `part-N.json`, `images-N.json`; `merge-parts.py` joins them into `<id>.json` + `images.json`. Small contexts cut tokens by more than half compared with one writer for the whole chapter (`write-prompt.md` is the old one-agent writer, kept as a fallback) |
| 2. Format check | Script | `node scripts/notes/check-notes.js <file> --pending-images` | `check.txt`; if not clean, `format-fix-prompt.md` (up to 3 tries) |
| 3. Review + fix | Independent reviewer agent (a second, fresh agent) | `scripts/notes/review-prompt.md` | `review.json` (correctness of every fact, formula, example, svg + completeness against NCERT, every PYQ, coaching standard), then the fixes applied to `<id>.json`, and `fixes.md` |
| 4. Separate fixer (fallback only) | Fixer agent | `scripts/notes/fix-prompt.md` | runs only if the reviewer did not write `fixes.md` |
| 5. Format check again | Script | as step 2 | |
| 6. Images | Claude, via Google Flow in Chrome (Nano Banana 3) | `images.json` prompts | `public/notes/<id>/*.webp`, labels placed by code |
| 7. Publish | Claude | | copy to `data/notes/`, `python scripts/build_notes_pyq_stats.py`, `node scripts/notes/build-registry.js`, then the layout check below and a visual look at every figure |

**Layout check (must pass before a chapter ships):** with the dev server running,
`python scripts/notes/check-layout.py [chapterId]` opens the chapter at 320, 360, 390, 768 and
1366 px on every tab and fails on anything off screen, clipped text, formulas needing sideways
scroll, KaTeX errors, failed images, console errors, and svg labels that overlap or stick out.

## 2. Writing rules (put these in every writing prompt)

- Facts, formulas and definitions must match **NCERT**. NCERT is the source of truth.
- Other publishers' notes may be used **only for the order of topics**. Never copy or closely
  paraphrase their sentences, examples, tables or diagrams.
- Worked examples use **our own numbers**, not NCERT's or any book's.
- Plain, short sentences. One idea per sentence. Indian-English spelling (metre, colour).
- Every section has: 1–3 definitions or formula blocks, at least one callout
  (`important`, `mistake`, `trick`, `remember`, `syllabus` or `pyq`), and, where numbers
  are involved, one worked example.
- Use `==highlight==` for the single most important phrase in a paragraph, `**bold**` for
  key terms, `__underline__` rarely. Never highlight whole sentences.
- `pyqTopics`: 8–15 topics, each with keyword regexes that match how questions are worded.
  Run the stats script and check the unmatched questions before finishing.
- Formula sheet: every formula a student must know by heart, in section order.
- Flashcards: 12–20, short questions with one-line answers.

## 3. Review prompt (independent agent)

Use the prompt in `scripts/notes/review-prompt.md` unchanged. It writes `out.json` with
`where`, `quote`, `problem`, `fix` and `severity` for each issue. Apply every `error`;
look at every `misleading`; `minor` is optional.

## 4. Diagrams

**Code (SVG)** for anything exact: circuits, ray diagrams, graphs, vectors, apparatus
outlines, reaction schemes. Reuse the primitives in `components/notes/diagrams.tsx`
(`Resistor`, `Cell`, `Galvo`, `Axes`, `LineArrow`, `Label`).

**Google Flow** for illustrations where a drawing helps more than a schematic
(biology structures, 3D views, apparatus).

How the figures of a chapter are made (first used on 73 figures in 4 Biology chapters):

1. `prepare-figures.py` collects every missing picture into `figures-brief.json`.
2. An Antigravity agent with `diagram-prompt.md` decides `svg` or `flow` for each one, and
   writes the SVG code or the Flow prompt plus the list of parts to name (`figures.json`).
   It never generates images itself.
3. The Flow prompts are run one by one in Google Flow. The tab must stay awake: Chrome slows
   timers in a background tab and one image then takes minutes instead of 30 seconds.
4. Look at every picture next to its prompt before using it. Wrong science means a new prompt,
   not a label that hides it. A saved file can also be an older picture from the library.
5. Write `positions.json` (number position in % and a short name for each part) and run
   `apply-figures.py`. It cuts empty margins, moves the numbers with the crop, and turns
   "NCERT Fig. x:" captions into "(see NCERT Fig. x)", because the drawing is ours.
6. `check-notes.js` and `check-layout.py`, then look at the figures at 360 px width.

Exact geometry goes to code even when Flow can draw it nicely: its DNA helix had equal grooves.

Rules:

1. No reference image is needed normally; the written description was enough. Never upload
   a publisher's figure. If a picture fails twice, use a freely licensed reference only.
2. **No text in the image.** Image models misspell labels and misplace arrows.
   Code draws numbered markers on top (`labels` in the `image` block, positions in %)
   and lists the names below, so they stay readable on a 320 px phone.
3. Save as `public/notes/<chapterId>/<name>.webp`, 1600 px wide.

Prompt template for Flow:

```
Clean educational illustration of <SUBJECT>, for a premium study-notes app.
Show: <WHAT MUST BE VISIBLE, IN ORDER, e.g. "a copper wire cut open lengthwise,
fixed positive ions in a regular lattice, a few free electrons between them">.
Style: flat vector illustration, soft shading, white background, generous empty
space around the subject, thin dark outlines. Colours: indigo #4f46e5,
violet #7c3aed, cyan #22d3ee, slate #334155, with one warm accent amber #f59e0b.
Absolutely no text, letters, numbers, labels or arrows anywhere in the image.
Composition: subject centred, landscape 16:9, nothing touching the edges.
```

Generate 1 and retry if it is wrong; for a hard figure generate 4 and pick the most accurate one, not the
prettiest. Check it against NCERT before use.

## 5. Look and feel (notebook style)

Notes look like a hand-made study notebook: grid paper, marker swipes behind headings,
washi tape, handwritten side notes (Kalam) and rounded bold headings (Baloo 2), loaded
only on the notes pages. Building blocks beyond text and formulas:

- `mnemonic`: big marker-highlighted memory trick with its expansion in handwriting.
- `panels`: numbered infographic cards; each takes an `image` (from Flow) or an `icon`.
- Section `color` (pink, mint, yellow, sky, lilac, peach) sets the marker colour;
  if omitted, colours cycle. Section `cover` shows a Flow illustration under the title.

Per-chapter Flow prompts live in `docs/notes-flow/<chapterId>.md`.

## 6. Inline markup reference

`**bold**` · `==highlight==` · `__underline__` · `$inline math$` · `$$display math$$`.
Markup is not parsed inside math. In JSON, every backslash in LaTeX is written twice.
