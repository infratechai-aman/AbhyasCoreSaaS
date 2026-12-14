You write ONE PART of complete chapter notes for AbhyasCore, a JEE/NEET preparation app. Other writers write the other parts in parallel; a script joins them; an independent reviewer checks the finished chapter. Work only inside this folder. Do not run shell or git commands. Do not delete files. Write only `part-<part>.json` (and `images-<part>.json` if you add images).

FILES (read each once)
- `part-<part>.md`: your brief: the chapter, the list of ALL sections (so you know what the other parts teach), and for YOUR sections exactly what each must cover plus the past-year questions (PYQs) it must prepare the student for.
- `types.ts`: the exact JSON format. Block types allowed: text, definition, formula, callout, list, table, svg, image, example, mnemonic, panels, compare. (Do NOT use "diagram".)
- `reference.json`: the first sections of a finished chapter (Current Electricity). Match its tone, markup, and the way blocks are mixed. Your sections must be at least as deep.

WHAT TO WRITE: `part-<part>.json`, one JSON object:
{
  "sections": [ the Section objects for YOUR sections only, in the brief's order, with exactly the ids and titles given; each with a one-line `summary` ],
  "formulaSheet": [ every formula / equation / standard result (Physics, Maths), key reaction/equation/value (Chemistry), or key number/ratio/equation (Biology) from YOUR sections; each item has `section` ],
  "flashcards": [ 4–10 cards for YOUR sections: front = a question a student must answer instantly, back = the short exact answer ]
}
- Teach everything in your sections' `covers`, completely, and make sure a student who learns your sections can solve every PYQ listed for them.
- LENGTH: the brief gives a size limit for your file. Meet it by cutting repetition, never facts: teach each point once, in its best form (do not repeat a table in prose, or a formula in a callout), at most one worked example per question type, no filler. Everything in `covers` must still be there.
- Do not teach what the brief gives to another part's section; at most refer to it in one line ("see <title>").
- Every svg `id` must start with its section id (ids must be unique across the whole chapter).
- If you add images: write `images-<part>.json` (a JSON array of image entries as described under FIGURES).

SAVING TOKENS (important: our quota is limited)
- Write `part-<part>.json` with ONE write_file call. Afterwards change it only with small edit_file edits; never rewrite the whole file, and do not read it back (the reviewer reads it).
- Read each input file once. Do not search the web unless you are truly unsure of a specific fact (at most 2 searches).
- Keep your thinking to the point; put the effort into the notes themselves.

HOW TO WRITE (the house rules)
