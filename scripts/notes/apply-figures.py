"""Put finished figures into a chapter.
usage: apply-figures.py <notes.json> <figures.json> <positions.json> <downloads-dir> <prefix>
positions.json: {"<file>.webp": [[x, y, "label"], ...]}  x, y in % of the image. Only listed flow images are applied,
so an image goes in only after somebody looked at it and placed its labels. svg figures are always applied."""
import json, os, re, sys
from PIL import Image
notes, figs, pos, dl, prefix = sys.argv[1:6]
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
d = json.load(open(notes, encoding="utf-8"))
F = {x["file"]: x for x in json.load(open(figs, encoding="utf-8"))}
P = json.load(open(pos, encoding="utf-8")) if os.path.exists(pos) else {}
done, left = [], []

def crop(im, labels):
    """Cut empty margins so the drawing fills a phone screen, and move the labels with it. Never narrower than 4:3."""
    W, H = im.size; box = im.convert("L").point(lambda v: 255 if v < 225 else 0).getbbox() or (0, 0, W, H)
    xs = [x * W / 100 for x, _, _ in labels]; ys = [y * H / 100 for _, y, _ in labels]; m = W * .03
    l, t, r, b = min([box[0], *xs]) - m, min([box[1], *ys]) - m, max([box[2], *xs]) + m, max([box[3], *ys]) + m
    need = (b - t) * 4 / 3 - (r - l)
    if need > 0: l -= need / 2; r += need / 2
    l, t, r, b = max(0, int(l)), max(0, int(t)), min(W, int(r)), min(H, int(b))
    return im.crop((l, t, r, b)), [{"x": round((x - l) / (r - l) * 100, 1), "y": round((y - t) / (b - t) * 100, 1), "text": s} for x, y, (_, _, s) in zip(xs, ys, labels)]

def caption(b):
    # our own drawing, so the NCERT number is a pointer, not a title
    m = re.match(r"^NCERT (Figs?\.? [\d.]+(?:\s*\([a-z]\))?)\s*:\s*(.+)$", b["caption"], re.S)
    if m: b["caption"] = f"{m[2].rstrip().rstrip('.')} (see NCERT {m[1]})."

def save(src, n, labels):
    out = os.path.join(root, "public", *src.strip("/").split("/")); os.makedirs(os.path.dirname(out), exist_ok=True)
    im, lab = crop(Image.open(os.path.join(dl, prefix + n)).convert("RGB"), labels)
    im.thumbnail((1200, 1200)); im.save(out, quality=82, method=6); return lab

def walk(o):
    if isinstance(o, list): [walk(v) for v in o]
    elif isinstance(o, dict):
        if o.get("type") == "image":
            n = os.path.basename(o["src"]); f = F.get(n)
            if f and f["how"] == "svg":
                new = {"type": "svg", "svg": f["svg"], "alt": o["alt"], "caption": o["caption"]}
                o.clear(); o.update(new); caption(o); done.append(n)
            elif n in P:
                lab = save(o["src"], n, P[n])
                if lab: o["labels"] = lab
                caption(o); done.append(n)
            else: left.append(n)
        else:
            c = o.get("cover"); n = os.path.basename(c["src"]) if isinstance(c, dict) and c.get("src") else None
            if n in P: save(c["src"], n, []); done.append(n)
            elif n: left.append(n)
            [walk(v) for v in o.values()]
walk(d)
json.dump(d, open(notes, "w", encoding="utf-8", newline="\n"), ensure_ascii=False, indent=2)
print("applied", len(done), "| left", left)
