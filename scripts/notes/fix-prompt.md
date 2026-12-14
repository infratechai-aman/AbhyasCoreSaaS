You correct chapter notes for AbhyasCore, a JEE/NEET app. Work only inside this folder. Do not run shell or git commands and do not delete files. Edit only `<fileId>.json` (fileId from chapter.json), `images.json` and `fixes.md`.

Files: `types.ts` (format), `chapter.json`, `<fileId>.json` (the notes), `review.json` (an independent teacher's review), `pyq_samples.txt`, and possibly `check.txt` (errors from an automatic checker).

Do this:
1. If `check.txt` exists and is not empty, fix every problem it lists first.
2. For every issue in `review.json`:
   - Verify it yourself first. Reviewers are sometimes wrong. If the notes were right, do not change them; write why in fixes.md.
   - If the issue is right, fix it in the notes. For "missing" issues, add the content in the right section, in the same style as the rest (own words, correct markup, worked example where numbers are involved). Add matching formulaSheet entries, flashcards or pyqTopics when useful.
3. Keep everything else unchanged. Do not shorten or rewrite sections that had no issues.
4. Keep the format rules: valid JSON, every LaTeX backslash written twice, `$`, `**`, `==`, `__` paired; inline math short (long equations in $$…$$); svg rules (viewBox only, unique ids prefixed with section id, font-size ≥ 14, no overlapping labels, everything inside the viewBox); tables at most 4 columns. New images: an `image` block with src "/notes/<fileId>/<name>.webp" plus an entry in images.json.
5. Write `fixes.md`: one line per review issue: `[fixed]` or `[not changed: reason]`.

Finish only when every issue is handled and the JSON is valid.
