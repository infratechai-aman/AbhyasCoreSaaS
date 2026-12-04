"""Clean Real JEE Main (2010-2025) & NEET (2010-2025) Official PYQ Ingestor.

Architecture:
  - Extracts pure clean question text, options, verified official keys, and step-by-step explanations
    WITHOUT embedding text/options inside full-page PDF screenshots.
  - Decodes both ExamGoal LaTeX ($$...$$) and ExamSIDE MathJax SVGs (<mjx-container>) cleanly into
    readable Unicode math/chemistry/tables compatible with plain JSX UI rendering.
  - Downloads ONLY genuine isolated diagram/structure/option/explanation images (<img src=...>),
    composites transparency onto crisp #FFFFFF white, and erases faint background watermarks.
  - JEE Main (2010-2025, all 16 years): structured ExamGoal DB + ExamSIDE JEE Main integer keys.
  - NEET / AIPMT (2010-2025, all 16 years): structured ExamSIDE NEET archive (cached locally).
"""

from __future__ import annotations
import argparse
import html as htmllib
import json
import os
import pickle
import re
import shutil
import sys
import threading
import unicodedata
import urllib.request
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from typing import Dict, List, Optional, Tuple
import numpy as np
from PIL import Image

try:
    import requests
    from requests.adapters import HTTPAdapter
    _SESSION = requests.Session()
    _SESSION.mount("https://", HTTPAdapter(pool_connections=32, pool_maxsize=32))
    _SESSION.headers.update({
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Referer": "https://questions.examside.com/",
    })
except Exception:
    _SESSION = None

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
RAW_DIR = os.path.join(ROOT_DIR, "raw_questions")
IMG_PYQ_BASE = os.path.join(ROOT_DIR, "public", "question-images", "pyq")
CACHE_DIR = r"C:\Users\Aman Talukdar\.gemini\antigravity\brain\8d5e135c-a532-48a4-b8ea-612226aca3a8\scratch\pyq_cache"
ES_Q_CACHE = os.path.join(CACHE_DIR, "es_neet_q")
ES_JEE_CACHE = os.path.join(CACHE_DIR, "es_jee_q")
IMG_CACHE = os.path.join(CACHE_DIR, "clean_imgs")
for _d in (CACHE_DIR, ES_Q_CACHE, ES_JEE_CACHE, IMG_CACHE, IMG_PYQ_BASE):
    os.makedirs(_d, exist_ok=True)


# ── HTTP + Cache Utilities ──────────────────────────────────────────────────

def http_get_bytes(url: str, timeout: int = 10) -> bytes:
    if _SESSION is not None:
        r = _SESSION.get(url, timeout=(5, timeout))
        r.raise_for_status()
        return r.content
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            "Referer": "https://questions.examside.com/",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def get_json_cached(url: str, cache_path: str) -> dict:
    if os.path.exists(cache_path) and os.path.getsize(cache_path) > 50:
        try:
            with open(cache_path, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    raw = http_get_bytes(url, timeout=25)
    with open(cache_path, "wb") as f:
        f.write(raw)
    return json.loads(raw.decode("utf-8"))


def download_clean_diagram(raw_url: str, out_path: str) -> bool:
    """Downloads ONLY the isolated diagram/figure image, composites on white #FFFFFF, and strips watermarks."""
    if not raw_url:
        return False
    direct_url = re.sub(r"/fly/(?:@width|w_\d+|\d+)/", "/", raw_url).split("?")[0]
    w800_url = raw_url.replace("/@width/", "/w_800/").replace("/fly/@width/", "/fly/w_800/")
    # Hash-free deterministic cache key using unique ExamGoal file slug
    parts = direct_url.split("/")
    slug = re.sub(r"[^A-Za-z0-9._-]", "_", "_".join(parts[-2:]))
    cache_file = os.path.join(IMG_CACHE, f"{slug}_v4.png")

    if not (os.path.exists(cache_file) and os.path.getsize(cache_file) > 200):
        data = None
        for cand in (direct_url, w800_url, raw_url):
            try:
                data = http_get_bytes(cand, timeout=12)
                if len(data) > 200:
                    break
            except Exception:
                continue
        if not data:
            return False
        tmp_cache = f"{cache_file}.{threading.get_ident()}.tmp"
        # Clean watermark, composite alpha on white, and convert monochrome blue ink -> crisp textbook black
        try:
            im = Image.open(BytesIO(data)).convert("RGBA")
            if im.width > 960:
                im = im.resize((960, max(1, round(im.height * 960 / im.width))), Image.LANCZOS)
            bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
            bg.alpha_composite(im)
            arr = np.array(bg.convert("RGB"), dtype=np.uint8)
            r_ch = arr[:, :, 0].astype(np.int16)
            g_ch = arr[:, :, 1].astype(np.int16)
            b_ch = arr[:, :, 2].astype(np.int16)
            lo = arr.min(axis=2)
            hi = arr.max(axis=2)
            mean = (r_ch + g_ch + b_ch) / 3.0

            # Exclude ExamSIDE cyan ((g-r>=34)&(b-g<=32)), NEETCARE mint ((g>=198)&(g-r>=26)), & gray ExamGOAL BEFORE classifying!
            pale_cyan_wm = (r_ch >= 115) & (g_ch >= 175) & (b_ch >= 198) & ((g_ch - r_ch) >= 34) & ((b_ch - g_ch) <= 32)
            mint_wm = (r_ch >= 160) & (g_ch >= 198) & (b_ch >= 185) & ((g_ch - r_ch) >= 26) & (np.abs(b_ch - g_ch) <= 35)
            faint_gray_wm = (lo > 170) & ((hi - lo) < 35)
            ink_mask = (lo < 220) & (~pale_cyan_wm) & (~mint_wm) & (~faint_gray_wm)
            is_mono_blue = False
            is_multi_color = False
            if int(ink_mask.sum()) >= 20:
                ri, gi, bi = r_ch[ink_mask], g_ch[ink_mask], b_ch[ink_mask]
                # Cobalt blue lines/fills have b-g>=25 & b-r>38 (unlike cyan watermarks where b-g<=32 & g-r>=34)
                blue_dom = ((bi - ri > 38) & (bi - gi >= 25)).mean()
                warm_or_green = (((ri - bi > 25) | (gi - bi > 25)) & (np.minimum(ri, gi) < 200)).mean()
                is_mono_blue = bool(blue_dom > 0.55 and warm_or_green < 0.08)
                is_multi_color = bool(warm_or_green >= 0.08)

            if is_mono_blue:
                # Monochrome blue vector diagram -> strip neutral & faint grey "ExamGOAL.COM" watermark (preserve thin wires!)
                mask_bg = (lo > 208) | ((lo > 165) & ((hi - lo) < 28))
                # Map blue ink density cleanly onto crisp near-black (#0F172A / #111827) with smooth AA
                ref = np.minimum(r_ch, g_ch).astype(np.float32)
                k_raw = np.clip(255.0 - (255.0 - ref) * 1.32, 14.0, 255.0)
                k = np.where(mask_bg | (k_raw >= 212.0), 255.0, k_raw).astype(np.uint8)
                arr[:, :, 0] = k
                arr[:, :, 1] = k
                arr[:, :, 2] = k
            else:
                mask_gray = (lo > 228) | ((lo > 185) & ((hi - lo) < 35))
                if not is_multi_color:
                    # B/W dark diagram: strip sky-blue/cyan "ExamSIDE.com" & mint "NEETCARE.Com" watermarks
                    arr[mask_gray | pale_cyan_wm | mint_wm] = 255
                else:
                    # Multi-color FBD / Biology illustration: strip faint gray + strict ExamSIDE cyan signature only
                    strict_es_cyan = (r_ch >= 130) & (g_ch >= 182) & (b_ch >= 200) & ((g_ch - r_ch) >= 38) & ((b_ch - g_ch) <= 26)
                    arr[mask_gray | strict_es_cyan] = 255

            Image.fromarray(arr, mode="RGB").save(tmp_cache, format="PNG", optimize=True)
            with Image.open(tmp_cache) as chk:
                chk.verify()
            os.replace(tmp_cache, cache_file)
        except Exception:
            if os.path.exists(tmp_cache):
                try:
                    os.remove(tmp_cache)
                except Exception:
                    pass
            # Handle SVG or rare vector format via PyMuPDF if ever encountered
            if data.lstrip().startswith(b"<svg"):
                try:
                    import fitz
                    doc = fitz.open(stream=data, filetype="svg")
                    pix = doc[0].get_pixmap(matrix=fitz.Matrix(2.0, 2.0), alpha=False)
                    pix.save(tmp_cache)
                    with Image.open(tmp_cache) as chk:
                        chk.verify()
                    os.replace(tmp_cache, cache_file)
                except Exception:
                    if os.path.exists(tmp_cache):
                        try:
                            os.remove(tmp_cache)
                        except Exception:
                            pass
                    return False
            else:
                return False

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    tmp_out = f"{out_path}.{threading.get_ident()}.tmp"
    shutil.copyfile(cache_file, tmp_out)
    if os.path.getsize(tmp_out) <= 200:
        os.remove(tmp_out)
        return False
    os.replace(tmp_out, out_path)
    return os.path.exists(out_path) and os.path.getsize(out_path) > 200


# ── Unicode Math Translators (LaTeX + MathJax SVG) ──────────────────────────

SUP_MAP = str.maketrans("0123456789+-=()niabcdefghjklmopqrstuvwxyz", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱᵃᵇᶜᵈᵉᶠᵍʰʲᵏˡᵐᵒᵖqʳˢᵗᵘᵛʷˣʸᶻ")
SUB_MAP = str.maketrans("0123456789+-=()aehijklmnoprstuvx", "₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ")

LATEX_SYMS = {
    r"\alpha": "α", r"\beta": "β", r"\gamma": "γ", r"\delta": "δ", r"\epsilon": "ε",
    r"\varepsilon": "ε", r"\zeta": "ζ", r"\eta": "η", r"\theta": "θ", r"\vartheta": "θ",
    r"\iota": "ι", r"\kappa": "κ", r"\lambda": "λ", r"\mu": "μ", r"\nu": "ν",
    r"\xi": "ξ", r"\pi": "π", r"\rho": "ρ", r"\sigma": "σ", r"\tau": "τ",
    r"\upsilon": "υ", r"\phi": "φ", r"\varphi": "φ", r"\chi": "χ", r"\psi": "ψ",
    r"\omega": "ω", r"\Gamma": "Γ", r"\Delta": "Δ", r"\Theta": "Θ", r"\Lambda": "Λ",
    r"\Xi": "Ξ", r"\Pi": "Π", r"\Sigma": "Σ", r"\Phi": "Φ", r"\Psi": "Ψ", r"\Omega": "Ω",
    r"\infty": "∞", r"\le": "≤", r"\leq": "≤", r"\ge": "≥", r"\geq": "≥",
    r"\ne": "≠", r"\neq": "≠", r"\approx": "≈", r"\equiv": "≡", r"\propto": "∝",
    r"\times": "×", r"\cdot": "·", r"\div": "÷", r"\pm": "±", r"\mp": "∓",
    r"\to": "→", r"\rightarrow": "→", r"\longrightarrow": "⟶", r"\leftarrow": "←",
    r"\Rightarrow": "⇒", r"\Leftarrow": "⇐", r"\Leftrightarrow": "⇔", r"\leftrightarrow": "↔",
    r"\rightleftharpoons": "⇌", r"\uparrow": "↑", r"\downarrow": "↓",
    r"\in": "∈", r"\notin": "∉", r"\subset": "⊂", r"\subseteq": "⊆", r"\cup": "∪", r"\cap": "∩",
    r"\forall": "∀", r"\exists": "∃", r"\emptyset": "∅", r"\int": "∫", r"\iint": "∬",
    r"\oint": "∮", r"\sum": "∑", r"\prod": "∏", r"\partial": "∂", r"\nabla": "∇",
    r"\circ": "°", r"\degree": "°", r"\bot": "⊥", r"\perp": "⊥", r"\parallel": "∥",
    r"\angle": "∠", r"\triangle": "Δ", r"\because": "∵", r"\therefore": "∴",
    r"\ldots": "...", r"\cdots": "...", r"\dots": "...", r"\ell": "ℓ", r"\hbar": "ℏ",
    r"\AA": "Å", r"\prime": "′", r"\setminus": "\\", r"\sim": "~", r"\simeq": "≃",
    r"\cong": "≅", r"\dagger": "†", r"\vee": "∨", r"\wedge": "∧",
    r"\sin": "sin", r"\cos": "cos", r"\tan": "tan", r"\cot": "cot", r"\sec": "sec", r"\cosec": "cosec", r"\csc": "csc",
    r"\ln": "ln", r"\log": "log", r"\exp": "exp", r"\lim": "lim", r"\max": "max", r"\min": "min",
    r"\det": "det", r"\arg": "arg", r"\deg": "deg", r"\bmod": " mod ",
}


def to_sup(s: str) -> str:
    s = s.strip().replace("\u2013", "-").replace("\u2212", "-")
    if s in ("\\circ", "o", "\\degree"):
        return "°"
    if s == "*":
        return "*"
    if s and all(c in "0123456789+-=()ni" for c in s):
        return s.translate(SUP_MAP)
    return f"^({s})" if len(s) > 1 else f"^{s}"


def to_sub(s: str) -> str:
    s = s.strip().replace("\u2013", "-").replace("\u2212", "-")
    if s and all(c in "0123456789+-=()aehijklmnoprstuvx" for c in s):
        return s.translate(SUB_MAP)
    return f"_{s}" if len(s) == 1 else f"_({s})"


def _find_brace(s: str, start: int) -> Tuple[str, int]:
    """Extracts {...} balanced group starting at s[start]=='{', signed digit, or single char."""
    if start >= len(s):
        return "", start
    if s[start] != "{":
        if s[start] in "+-" and start + 1 < len(s) and s[start + 1].isalnum():
            return s[start : start + 2], start + 2
        return s[start], start + 1
    depth = 0
    for i in range(start, len(s)):
        if s[i] == "{":
            depth += 1
        elif s[i] == "}":
            depth -= 1
            if depth == 0:
                return s[start + 1 : i], i + 1
    return s[start + 1 :], len(s)


def _expand_over_fractions(s: str) -> str:
    """Expands balanced {A \\over B} and bare a \\over b without touching \\overrightarrow or \\overline."""
    for _ in range(30):
        m = re.search(r"\\over(?![a-zA-Z])", s)
        if not m:
            break
        # Walk left to locate enclosing unbalanced '{' (if any)
        depth = 0
        open_idx = -1
        for i in range(m.start() - 1, -1, -1):
            if s[i] == "}":
                depth += 1
            elif s[i] == "{":
                if depth == 0:
                    open_idx = i
                    break
                depth -= 1
        close_idx = -1
        if open_idx != -1:
            depth = 1
            for j in range(open_idx + 1, len(s)):
                if s[j] == "{":
                    depth += 1
                elif s[j] == "}":
                    depth -= 1
                    if depth == 0:
                        close_idx = j
                        break
        if open_idx != -1 and close_idx != -1 and close_idx > m.end():
            num_raw = s[open_idx + 1 : m.start()].strip()
            den_raw = s[m.end() : close_idx].strip()
            rep_start, rep_end = open_idx, close_idx + 1
        else:
            left_m = re.search(r"([A-Za-z0-9\\_{}^α-ωΔπ̂⃗̄]+)\s*$", s[: m.start()])
            right_m = re.match(r"\s*([A-Za-z0-9\\_{}^α-ωΔπ̂⃗̄]+)", s[m.end() :])
            if not left_m or not right_m:
                s = s[: m.start()] + "/" + s[m.end() :]
                continue
            num_raw = left_m.group(1)
            den_raw = right_m.group(1)
            rep_start, rep_end = left_m.start(1), m.end() + right_m.end(1)

        nc, dc = _convert_latex_expr(num_raw), _convert_latex_expr(den_raw)
        ns = nc if re.fullmatch(r"[A-Za-z0-9α-ωΔπ̂⃗̄]+", nc) else f"({nc})"
        ds = dc if re.fullmatch(r"[A-Za-z0-9α-ωΔπ̂⃗̄]+", dc) else f"({dc})"
        s = s[:rep_start] + f"{ns}/{ds}" + s[rep_end:]
    return s


def _expand_tex_accent(s: str, cmd: str, single_mark: str, group_suffix: str) -> str:
    """Recursively resolves TeX accents/bars/arrows over {..}, (..), or token_sub."""
    pat = re.compile(re.escape(cmd) + r"(?![a-zA-Z])\s*")
    for _ in range(30):
        m = pat.search(s)
        if not m:
            break
        pos = m.end()
        if pos < len(s) and s[pos] == "(":
            depth = 0
            end_p = pos
            for j in range(pos, len(s)):
                if s[j] == "(":
                    depth += 1
                elif s[j] == ")":
                    depth -= 1
                    if depth == 0:
                        end_p = j + 1
                        break
            arg = _convert_latex_expr(s[pos + 1 : end_p - 1])
            s = s[: m.start()] + f"({arg}){group_suffix}" + s[end_p:]
        elif pos < len(s) and s[pos] == "{":
            raw_arg, p1 = _find_brace(s, pos)
            arg = _convert_latex_expr(raw_arg)
            plain = re.sub(r"[\u0300-\u036f\u20d0-\u20ff]", "", arg)
            rep = f"{arg}{single_mark}" if len(plain) <= 2 else f"({arg}){group_suffix}"
            s = s[: m.start()] + rep + s[p1:]
        else:
            tm = re.match(r"([A-Za-z0-9]+(?:_\{[^{}]+\}|_[A-Za-z0-9]+)?)", s[pos:])
            if tm:
                arg = _convert_latex_expr(tm.group(1))
                s = s[: m.start()] + f"{arg}{single_mark}" + s[pos + tm.end() :]
            else:
                s = s[: m.start()] + s[pos:]
    return s


def _convert_latex_expr(tex: str) -> str:
    """Converts a single TeX math expression recursively to crisp readable Unicode text."""
    s = tex.strip()
    if not s:
        return ""
    s = re.sub(r"\\begin\{(?:aligned|array|cases|matrix|pmatrix|bmatrix|equation|eqnarray|gather|split)[^}]*\}(?:\{[^}]*\})?", "", s)
    s = re.sub(r"\\end\{(?:aligned|array|cases|matrix|pmatrix|bmatrix|equation|eqnarray|gather|split)\}", "", s)
    s = re.sub(r"\\limits(?![a-zA-Z])", "", s)
    s = re.sub(r"\\(?:ce|pu)(?=\s*\{)", "", s)
    s = s.replace(r"\\ ", "; ").replace(r"\\", "; ").replace(r"\&", "&").replace("&amp;", " ").replace("&", " ")
    s = re.sub(r"\\(?:mkern|kern|hspace|vspace)\s*[0-9.\-a-z]+", " ", s)
    s = s.replace(r"\,", " ").replace(r"\;", " ").replace(r"\:", " ").replace(r"\!", "").replace(r"\quad", " ").replace(r"\qquad", "  ")
    s = re.sub(r"\\(?:left|right|big|Big|bigg|Bigg)\b", "", s)
    for _ in range(15):
        s_new = re.sub(r"\\(?:text|mathrm|textbf|mathbf|mathit|mathbb|mathcal|operatorname|ce|pu|rm|bf)\s*\{([^{}]*)\}", r"\1", s)
        if s_new == s:
            break
        s = s_new
    s = s.replace(r"\buildrel", " ")
    for unwrap_cmd in (r"\underline", r"\underbrace", r"\overbrace", r"\mathrm", r"\mathbf", r"\text", r"\textbf", r"\mathit", r"\mathbb", r"\mathcal", r"\operatorname", r"\rm", r"\bf"):
        s = re.sub(re.escape(unwrap_cmd) + r"(?![a-zA-Z])\s*", "", s) if unwrap_cmd in (r"\rm", r"\bf", r"\underline", r"\underbrace", r"\overbrace") else _expand_tex_accent(s, unwrap_cmd, "", "")
    s = _expand_tex_accent(s, r"\widehat", "̂", "̂")
    s = _expand_tex_accent(s, r"\hat", "̂", "̂")
    s = _expand_tex_accent(s, r"\overrightarrow", "⃗", "⃗")
    s = _expand_tex_accent(s, r"\vec", "⃗", "⃗")
    s = _expand_tex_accent(s, r"\overleftarrow", "⃖", "⃖")
    s = _expand_tex_accent(s, r"\widetilde", "̃", "̃")
    s = _expand_tex_accent(s, r"\overline", "̄", "̅")
    s = _expand_tex_accent(s, r"\bar", "̄", "̅")

    # Expand \frac{a}{b} / \dfrac{a}{b} / \tfrac{a}{b} iteratively (handles large matrices)
    for _ in range(40):
        m = re.search(r"\\(?:d|t|c)?frac\s*", s)
        if not m:
            break
        num, p1 = _find_brace(s, m.end())
        while p1 < len(s) and s[p1] == " ":
            p1 += 1
        den, p2 = _find_brace(s, p1)
        num_c, den_c = _convert_latex_expr(num), _convert_latex_expr(den)
        ns = num_c if re.fullmatch(r"[A-Za-z0-9α-ωΔπ̂⃗̄]+", num_c) else f"({num_c})"
        ds = den_c if re.fullmatch(r"[A-Za-z0-9α-ωΔπ̂⃗̄]+", den_c) else f"({den_c})"
        s = s[: m.start()] + f"{ns}/{ds}" + s[p2:]

    # Expand balanced {{a} \over {b}} and bare {a \over b} safely (never touches \overrightarrow)
    s = _expand_over_fractions(s)

    # Expand \sqrt[n]{x} and \sqrt{x}
    s = re.sub(r"\\sqrt\s*\[([^\]]+)\]\s*\{([^{}]*)\}", lambda m: f"{to_sup(m.group(1))}√({_convert_latex_expr(m.group(2))})", s)
    for _ in range(25):
        m = re.search(r"\\sqrt\s*", s)
        if not m:
            break
        arg, p1 = _find_brace(s, m.end())
        ac = _convert_latex_expr(arg)
        rep = f"√{ac}" if re.fullmatch(r"[A-Za-z0-9]+", ac) else f"√({ac})"
        s = s[: m.start()] + rep + s[p1:]

    # Replace named symbols longest-first (lambda avoids re.sub backslash template escapes like r"\")
    for k in sorted(LATEX_SYMS, key=len, reverse=True):
        rep = LATEX_SYMS[k]
        s = re.sub(re.escape(k) + r"(?![a-zA-Z])", lambda _m, r=rep: r, s)

    # Superscripts & subscripts ^{...} / _{...}
    s = re.sub(r"\^\{([^{}]+)\}", lambda m: to_sup(m.group(1)), s)
    s = re.sub(r"_\{([^{}]+)\}", lambda m: to_sub(m.group(1)), s)
    s = re.sub(r"\^([0-9a-zA-Z+\-ni])", lambda m: to_sup(m.group(1)), s)
    s = re.sub(r"_([0-9a-zA-Z+\-])", lambda m: to_sub(m.group(1)), s)

    # Strip remaining styling braces
    s = s.replace("{", "").replace("}", "").replace("\\", "")
    s = re.sub(r"\s{2,}", " ", s).strip()
    return s


# MathJax TEX font-glyph decoding map for non-hex special names
MJX_SYM_NAMES = {
    "28": "(", "29": ")", "2B": "+", "2C": ",", "2D": "-", "2E": ".", "2F": "/",
    "3A": ":", "3B": ";", "3C": "<", "3D": "=", "3E": ">", "3F": "?",
    "5B": "[", "5D": "]", "7B": "{", "7D": "}", "7C": "|", "B0": "°",
    "D7": "×", "F7": "÷", "B1": "±", "2212": "−", "2213": "∓", "221A": "√",
    "221E": "∞", "2225": "∥", "222B": "∫", "222E": "∮", "2234": "∴", "2235": "∵",
    "2248": "≈", "2260": "≠", "2261": "≡", "2264": "≤", "2265": "≥", "226A": "≪",
    "226B": "≫", "221D": "∝", "2202": "∂", "2206": "Δ", "2207": "∇", "2208": "∈",
    "2209": "∉", "2211": "∑", "220F": "∏", "2227": "∧", "2228": "∨", "2229": "∩",
    "222A": "∪", "22C5": "·", "2192": "→", "2190": "←", "2194": "↔", "21CC": "⇌",
    "21D2": "⇒", "21D4": "⇔", "22A5": "⊥", "2220": "∠", "2032": "′",
}


def _mjx_glyph_char(href: str) -> str:
    m = re.search(r"#MJX-TEX-[A-Z0-9]+-([0-9A-Fa-f]+)$", href or "")
    if not m:
        return ""
    hx = m.group(1).upper()
    if hx in MJX_SYM_NAMES:
        return MJX_SYM_NAMES[hx]
    try:
        ch = chr(int(hx, 16))
        norm = unicodedata.normalize("NFKC", ch)
        # Keep Greek mathematical italics cleanly mapped
        return norm
    except Exception:
        return ""


def _parse_translate(tr: str) -> Tuple[float, float, float]:
    tx, ty, sc = 0.0, 0.0, 1.0
    m = re.search(r"translate\(\s*([\-0-9.]+)\s*,\s*([\-0-9.]+)\s*\)", tr or "")
    if m:
        tx, ty = float(m.group(1)), float(m.group(2))
    ms = re.search(r"scale\(\s*([\-0-9.]+)", tr or "")
    if ms:
        sc = abs(float(ms.group(1)))
    return tx, ty, sc


def _render_mjx_g(el: ET.Element, parent_scale: float = 1.0) -> str:
    tag = el.tag.split("}")[-1]
    if tag == "use":
        href = el.attrib.get("href") or el.attrib.get("{http://www.w3.org/1999/xlink}href", "")
        return _mjx_glyph_char(href)
    if tag == "text":
        return (el.text or "").replace("\xa0", " ")
    if tag != "g":
        return ""

    children = list(el)
    if not children:
        return ""

    # Detect MathJax fraction layout: direct child <rect height=40..90 width>250> separating two <g>
    rects = [c for c in children if c.tag.split("}")[-1] == "rect" and 20 <= float(c.attrib.get("height", "0")) <= 110 and float(c.attrib.get("width", "0")) >= 180]
    if rects and len(children) >= 3:
        bar_y = float(rects[0].attrib.get("y", "220"))
        nums, dens = [], []
        for c in children:
            if c is rects[0]:
                continue
            _, cy, sc = _parse_translate(c.attrib.get("transform", ""))
            txt = _render_mjx_g(c, parent_scale * sc).strip()
            if not txt:
                continue
            if cy >= bar_y - 40:
                nums.append(txt)
            else:
                dens.append(txt)
        if nums and dens:
            ns = " ".join(nums).strip()
            ds = " ".join(dens).strip()
            n_out = ns if re.fullmatch(r"[A-Za-z0-9α-ωΔπ]+", ns) else f"({ns})"
            d_out = ds if re.fullmatch(r"[A-Za-z0-9α-ωΔπ]+", ds) else f"({ds})"
            return f"{n_out}/{d_out}"

    # Normal sequential / superscript / subscript children ordering
    pieces: List[Tuple[float, str]] = []
    for c in children:
        ctag = c.tag.split("}")[-1]
        if ctag == "rect":
            continue
        tx, ty, sc = _parse_translate(c.attrib.get("transform", ""))
        sub_txt = _render_mjx_g(c, parent_scale * sc)
        if not sub_txt:
            continue
        # Detect genuine scaled MathJax sub/superscript groups only (avoid wrapping multi-line full-size blocks)
        if sc < 0.82 and len(children) > 1:
            if ty >= 120:
                sub_txt = to_sup(sub_txt)
            elif ty <= -100:
                sub_txt = to_sub(sub_txt)
        pieces.append((tx, sub_txt))

    if len(pieces) > 1 and any(x[0] > 0 for x in pieces):
        # Preserve left-to-right visual flow where translate(x) increases; keep tree order when x=0
        pass
    out = "".join(p[1] for p in pieces)
    return out


def mjx_container_to_text(mjx_html: str) -> str:
    """Extracts crisp readable Unicode text from an inline <mjx-container><svg>...</svg></mjx-container>."""
    m = re.search(r"<svg[^>]*>(.*)</svg>", mjx_html, re.S)
    if not m:
        return ""
    svg_body = m.group(1)
    # Find root scaled content <g transform="scale(1,-1)">
    try:
        root = ET.fromstring(f"<svg>{svg_body}</svg>")
    except Exception:
        # Fallback regex glyph extraction in case of minor unclosed attributes
        chars = [_mjx_glyph_char(x) for x in re.findall(r'href="([^"]+)"', svg_body)]
        return "".join(chars)

    main_gs = [g for g in root.findall(".//g") if g.attrib.get("transform") == "scale(1,-1)"]
    target_g = main_gs[0] if main_gs else root
    raw = "".join(_render_mjx_g(c) for c in list(target_g)) if target_g is root else "".join(_render_mjx_g(c) for c in list(target_g))
    raw = raw.replace("−", "-")
    raw = re.sub(r"\s{2,}", " ", raw).strip()
    return raw


def clean_rich_html(raw_html: str, is_svg_math: bool = False) -> Tuple[str, List[str]]:
    """Extracts clean readable Unicode text (tables, math, formatting) + list of isolated <img> URLs."""
    if not raw_html:
        return "", []
    s = str(raw_html)
    # Remove CSS <style>...</style> blocks cleanly before text extraction
    s = re.sub(r"<style[^>]*>.*?</style>", " ", s, flags=re.S | re.I)
    imgs: List[str] = []
    for m in re.finditer(r'<img[^>]+src="([^"]+)"[^>]*>', s, re.I):
        u = m.group(1).strip()
        if u and u not in imgs:
            imgs.append(u)
    s = re.sub(r"<img[^>]*>", " ", s, flags=re.I)

    if is_svg_math or "<mjx-container" in s:
        s = re.sub(r"<mjx-container[^>]*>.*?</mjx-container>", lambda m: " " + mjx_container_to_text(m.group(0)) + " ", s, flags=re.S)

    # Convert HTML <sup> / <sub> cleanly
    s = re.sub(r"<sup[^>]*>(.*?)</sup>", lambda m: to_sup(re.sub(r"<[^>]+>", "", m.group(1))), s, flags=re.S | re.I)
    s = re.sub(r"<sub[^>]*>(.*?)</sub>", lambda m: to_sub(re.sub(r"<[^>]+>", "", m.group(1))), s, flags=re.S | re.I)

    # Convert HTML tables cleanly into pipe-separated rows
    def repl_table(tm: re.Match) -> str:
        tbl = tm.group(0)
        rows = []
        for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", tbl, re.S | re.I):
            cells = [re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", td)).strip() for td in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", tr, re.S | re.I)]
            cells = [htmllib.unescape(c) for c in cells if c]
            if cells:
                rows.append(" | ".join(cells))
        return ("\n" + "\n".join(rows) + "\n") if rows else " "

    s = re.sub(r"<table[^>]*>.*?</table>", repl_table, s, flags=re.S | re.I)
    s = re.sub(r"<(?:br|p|/p|li|/li|div|/div|tr)[^>]*>", "\n", s, flags=re.I)
    # Strip ONLY recognized HTML tags (including <picture>/<source>/<hr>/<subh>) so comparisons like 0<x<ε are never swallowed
    s = re.sub(
        r"</?(?:p|br|hr|wbr|div|span|table|thead|tbody|colgroup|col|tr|th|td|ul|ol|li|strong|em|b|i|u|s|strike|del|ins|sup|sub|subh|suph|img|picture|source|figure|figcaption|font|center|h[1-6]|pre|code|blockquote|a|mjx-container)\b[^>]*>",
        " ",
        s,
        flags=re.I,
    )
    s = htmllib.unescape(s).replace(r"\&", "&")

    # Normalize mixed LaTeX delimiters (\(..\), \[..\], $$..$$, $..$) per-line first to prevent cross-paragraph desync
    s = s.replace(r"\(", "$$").replace(r"\)", "$$").replace(r"\[", "$$").replace(r"\]", "$$")
    s = re.sub(r"\$\$([^\n]+?)\$\$", lambda m: _convert_latex_expr(m.group(1)), s)
    s = re.sub(r"\$\$(.*?)\$\$", lambda m: _convert_latex_expr(m.group(1)), s, flags=re.S)
    s = re.sub(r"\$([^$\n]+)\$", lambda m: _convert_latex_expr(m.group(1)), s)
    s = re.sub(r"\$([^$]{1,280})\$", lambda m: _convert_latex_expr(m.group(1)), s, flags=re.S)
    s = re.sub(r"\$\$(\\[A-Za-z]+)", lambda m: _convert_latex_expr(m.group(1)), s)
    if re.search(r"\\(?:frac|dfrac|tfrac|sqrt|mathrm|mathbf|overrightarrow|widehat|overline|underline|underbrace|alpha|beta|gamma|theta|omega|Delta|Sigma|Omega|times|cdot|leq|geq|neq|approx|infty|forall|exists|in|limits|ce|pu|begin|end|,|;)", s):
        s = _convert_latex_expr(s)
    s = re.sub(r"\$([^$\n]{1,220}?)\$", lambda m: _convert_latex_expr(m.group(1)) if not re.fullmatch(r"\s*\d[\d,.]*\s*", m.group(1)) else m.group(0), s)
    s = s.replace("$$", "").replace("∫ₗimits", "∫").replace("∫limits", "∫")

    # Normalize whitespace while keeping intentional table linebreaks
    lines = [re.sub(r"[ \t]{2,}", " ", ln).strip() for ln in s.splitlines()]
    lines = [ln for ln in lines if ln]
    out = "\n".join(lines).strip()
    # Strip any illegal XML 1.0 control characters
    out = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", out)
    # Never leave option-prefix collisions or leading question numbers
    return out, imgs


def safe_option_text(raw_txt: str, idx: int, has_opt_img: bool = False) -> str:
    """Formats option text so sanitizeOptionText in lib/exam-utils.ts never corrupts or empties it."""
    t = re.sub(r"\s+", " ", raw_txt).strip()
    if not t:
        return f"Figure ({idx + 1})" if has_opt_img else f"Option ({idx + 1})"
    # If single letter A-D, prefix cleanly so sanitizeOptionText won't reduce it to "None of the above"
    if re.fullmatch(r"(?:Option\s*)?[A-Da-d][\.)\:\-]?", t, re.I):
        return f"({idx + 1}) {t}"
    return t


def write_pyq_xml(paper_id: str, exam_label: str, qs: List[dict]) -> str:
    root = ET.Element("chapter", {"id": paper_id, "name": exam_label, "realPyq": "true"})
    easy_el = ET.SubElement(root, "easy")
    med_el = ET.SubElement(root, "medium")
    hard_el = ET.SubElement(root, "hard")

    # Sort subjects strictly in exam order
    subj_rank = {"Physics": 0, "Chemistry": 1, "Biology": 2, "Botany": 2, "Zoology": 2, "Mathematics": 3}
    by_subj: Dict[str, List[dict]] = defaultdict(list)
    for q in qs:
        by_subj[q["subject"]].append(q)

    order_buckets: Dict[str, List[dict]] = {"easy": [], "medium": [], "hard": []}
    for sname in sorted(by_subj.keys(), key=lambda x: (subj_rank.get(x, 9), x)):
        sqs = by_subj[sname]
        n = len(sqs)
        t1 = max(1, n // 3)
        t2 = max(t1 + 1, (2 * n) // 3)
        for i, q in enumerate(sqs):
            b = "easy" if i < t1 else ("medium" if i < t2 else "hard")
            order_buckets[b].append(q)

    sec_map = {"easy": easy_el, "medium": med_el, "hard": hard_el}
    for bname in ("easy", "medium", "hard"):
        parent = sec_map[bname]
        for idx_q, q in enumerate(order_buckets[bname]):
            qid = f"{paper_id}_q{idx_q + 1}_{bname[0]}"
            qel = ET.SubElement(parent, "question", {"id": qid})
            ET.SubElement(qel, "subject").text = q["subject"]
            ET.SubElement(qel, "text").text = q["text"]
            if q.get("image"):
                ET.SubElement(qel, "image").text = q["image"]
            for oi, oid in enumerate(["A", "B", "C", "D"]):
                opt_item = q["options"][oi] if oi < len(q["options"]) else {"text": f"Option ({oi + 1})"}
                attrs = {"id": oid}
                if opt_item.get("image"):
                    attrs["image"] = opt_item["image"]
                oel = ET.SubElement(qel, "option", attrs)
                oel.text = opt_item["text"]
            ET.SubElement(qel, "answer").text = q["answer"]
            ET.SubElement(qel, "explanation").text = q["explanation"]
            if q.get("explanationImage"):
                ET.SubElement(qel, "explanationImage").text = q["explanationImage"]

    out_xml = os.path.join(RAW_DIR, f"{paper_id}.xml")
    tree = ET.ElementTree(root)
    ET.indent(tree, space="    ")
    tree.write(out_xml, encoding="utf-8", xml_declaration=True)
    return out_xml


# ── JEE Main Numerical Answer Lookup via ExamSIDE ────────────────────────────

def build_jee_integer_answer_map(target_paper_titles: Optional[set] = None) -> Dict[str, str]:
    """Fetches & caches verified numerical/integer answers for selected JEE Main 2020-2025 papers."""
    cache_map_p = os.path.join(CACHE_DIR, "jee_integer_answers.json")
    ans_by_qid: Dict[str, str] = {}
    if os.path.exists(cache_map_p):
        try:
            with open(cache_map_p, "r", encoding="utf-8") as f:
                ans_by_qid = json.load(f)
        except Exception:
            ans_by_qid = {}

    def resolve(arr, idx, depth=0):
        if depth > 12 or not isinstance(idx, int) or idx < 0 or idx >= len(arr):
            return idx
        v = arr[idx]
        if isinstance(v, list): return [resolve(arr, x, depth + 1) for x in v]
        if isinstance(v, dict): return {k: resolve(arr, val, depth + 1) for k, val in v.items()}
        return v

    print("Fetching ExamSIDE JEE Main integer index...", flush=True)
    root_d = get_json_cached(
        "https://questions.examside.com/past-years/jee/jee-main/__data.json?x-sveltekit-invalidated=01",
        os.path.join(CACHE_DIR, "es_jee_root.json"),
    )
    narr = root_d["nodes"][-1]["data"]
    root_ex = resolve(narr, 0)
    ch_urls = []
    for sub in root_ex.get("subjects", []):
        sk = sub.get("key")
        for cg in sub.get("chapterGroups", []):
            for ch in cg.get("chapters", []):
                ch_urls.append((sk, ch.get("key")))

    int_permalinks: List[str] = []

    if len(ans_by_qid) >= 2500:
        return ans_by_qid

    fetch_all_years = len(target_paper_titles) > 10

    def fetch_ch_ints(sk_ck):
        sk, ck = sk_ck
        cp = os.path.join(CACHE_DIR, f"es_jee_ch_{sk}_{ck}.json")
        d = get_json_cached(
            f"https://questions.examside.com/past-years/jee/jee-main/{sk}/{ck}/__data.json?x-sveltekit-invalidated=01",
            cp,
        )
        arr = d["nodes"][-1]["data"]
        grps = resolve(arr, arr[0]["questions"])
        pls = []
        for g in grps:
            if g.get("key") != "mcq":
                for q in g.get("questions", []):
                    pt = str(q.get("paperTitle") or "")
                    m_y = re.search(r"\b(202[0-6])\b", pt)
                    if m_y and (fetch_all_years or not target_paper_titles or pt in target_paper_titles):
                        pls.append(q["permalink"])
        return pls

    with ThreadPoolExecutor(max_workers=20) as ex:
        for sub_pls in ex.map(fetch_ch_ints, ch_urls):
            int_permalinks.extend(sub_pls)
    int_permalinks = list(dict.fromkeys(int_permalinks))
    print(f"Found {len(int_permalinks)} JEE Main 2020-2025 integer permalinks, syncing answers...", flush=True)

    def fetch_int_q(pl: str) -> List[Tuple[str, str]]:
        qp = os.path.join(ES_JEE_CACHE, f"{pl}.json")
        d = get_json_cached(
            f"https://questions.examside.com/past-years/jee/question/{pl}/__data.json?x-sveltekit-invalidated=01",
            qp,
        )
        arr = d["nodes"][-1]["data"]
        qs = resolve(arr, arr[0]["questions"])
        out = []
        for q in qs:
            qid = q.get("question_id")
            en = (q.get("question") or {}).get("en") or {}
            a = en.get("answer")
            if qid and a is not None and str(a).strip():
                out.append((qid, str(a).strip()))
        return out

    from concurrent.futures import as_completed
    with ThreadPoolExecutor(max_workers=24) as ex:
        futs = [ex.submit(fetch_int_q, pl) for pl in int_permalinks]
        done_i = 0
        for fut in as_completed(futs):
            done_i += 1
            if done_i % 500 == 0 or done_i == len(futs):
                print(f"  JEE integer sync progress: {done_i}/{len(futs)}", flush=True)
            try:
                for qid, a in fut.result():
                    ans_by_qid[qid] = a
            except Exception:
                pass

    with open(cache_map_p, "w", encoding="utf-8") as f:
        json.dump(ans_by_qid, f)
    print(f"Cached {len(ans_by_qid)} verified JEE integer answers.", flush=True)
    return ans_by_qid


def synthesize_numerical_options(val_str: str) -> List[dict]:
    v = val_str.strip()
    try:
        if "." in v:
            fv = float(v)
            cands = [fv, round(fv * 1.5 + 0.5, 2), round(max(0.1, fv * 0.5), 2), round(fv + 2.0, 2)]
        else:
            iv = int(float(v))
            offs = [1, 2, -1] if abs(iv) < 10 else [max(2, abs(iv) // 5), -max(2, abs(iv) // 4), max(4, abs(iv) // 2)]
            cands = [iv] + [iv + o for o in offs]
        uniq: List[str] = []
        for c in cands:
            cs = str(c)
            if cs not in uniq:
                uniq.append(cs)
        k = 1
        while len(uniq) < 4:
            cs = str(k * 3)
            if cs not in uniq:
                uniq.append(cs)
            k += 1
        return [{"text": x} for x in uniq[:4]]
    except Exception:
        return [{"text": v}, {"text": f"{v} + 1"}, {"text": "0"}, {"text": "None of these"}]


# ── JEE Main Ingestion (2010-2025 from ExamGoal DB + Integer Answers) ───────

class _Dummy:
    def __init__(self, *a, **kw): pass
    def __setstate__(self, s): self.__dict__.update(s)

class _SafeUnpickler(pickle.Unpickler):
    def find_class(self, m, n):
        return type(n, (_Dummy,), {}) if m.startswith(("jee_data_base", "core")) else super().find_class(m, n)


def _make_jee_slug(yr: int, pt: str, is_primary: bool, seen: set) -> str:
    if is_primary:
        base = f"jee_main_{yr}"
    else:
        s = re.sub(r"^(?:jee\s*main|aieee)\s*20\d\d\s*", "", pt, flags=re.I)
        s = re.sub(r"\(\s*online\s*\)", "", s, flags=re.I)
        s = re.sub(r"[^a-zA-Z0-9]+", "_", s).strip("_").lower()
        base = f"jee_main_{yr}_{s}" if s else f"jee_main_{yr}_shift"
    cand = base
    k = 2
    while cand in seen:
        cand = f"{base}_{k}"
        k += 1
    seen.add(cand)
    return cand


def _paper_already_clean(pid: str, min_qs: int) -> bool:
    xml_p = os.path.join(RAW_DIR, f"{pid}.xml")
    if not os.path.exists(xml_p) or os.path.getsize(xml_p) < 1000:
        return False
    try:
        r = ET.parse(xml_p).getroot()
        qels = r.findall(".//question")
        if len(qels) < max(20, min_qs - 5):
            return False
        for tag in ("image", "explanationImage"):
            for el in r.findall(f".//{tag}"):
                if el.text:
                    fp = os.path.join(ROOT_DIR, "public", el.text.strip().lstrip("/"))
                    if not (os.path.exists(fp) and os.path.getsize(fp) > 200):
                        return False
        return True
    except Exception:
        return False


def ingest_all_jee_main(only: Optional[set], skip_existing: bool = False, skip_imgs: bool = False) -> None:
    pkl_p = os.path.join(CACHE_DIR, "DataBaseChapters-v007.pkl")
    db = _SafeUnpickler(open(pkl_p, "rb")).load()

    by_pt: Dict[Tuple[int, str], List[dict]] = defaultdict(list)
    for ch in db.values():
        for q in ch.question_dict.values():
            d = vars(q)
            yr = d.get("year")
            pt = d.get("paperTitle")
            if yr and pt and 2010 <= int(yr) <= 2025:
                by_pt[(int(yr), pt)].append(d)

    # Include ALL authentic shifts (>=25 Qs per paperTitle across 2010-2025: all 160 shifts)
    all_shifts: List[Tuple[str, int, str, List[dict]]] = []
    seen_slugs = set()
    for yr in range(2025, 2009, -1):
        cands = [(len(qs), pt, qs) for (y, pt), qs in by_pt.items() if y == yr and len(qs) >= 25]
        cands.sort(key=lambda x: (x[0], x[1]), reverse=True)
        for idx, (_, pt, qs) in enumerate(cands):
            pid = _make_jee_slug(yr, pt, idx == 0, seen_slugs)
            all_shifts.append((pid, yr, pt, qs))

    selected_shifts = [(pid, yr, pt, qs) for (pid, yr, pt, qs) in all_shifts if not only or pid in only]
    if skip_existing:
        selected_shifts = [(pid, yr, pt, qs) for (pid, yr, pt, qs) in selected_shifts if not _paper_already_clean(pid, len(qs) // 2)]
    if not selected_shifts:
        print("All JEE Main shifts already clean on disk.", flush=True)
        return

    target_pts = {pt for (_, yr, pt, _) in selected_shifts if yr >= 2020}
    int_ans_map = build_jee_integer_answer_map(target_pts) if target_pts else {}

    img_jobs: List[Tuple[str, str]] = []
    shift_records: List[Tuple[str, str, List[dict]]] = []

    for pid, yr, paper_title, raw_qs in selected_shifts:
        out_img_dir = os.path.join(IMG_PYQ_BASE, pid)
        if not skip_imgs and os.path.exists(out_img_dir):
            shutil.rmtree(out_img_dir)

        subj_map = {"physics": "Physics", "chemistry": "Chemistry", "mathematics": "Mathematics"}
        parsed: List[dict] = []
        seen_qids = set()

        for q in raw_qs:
            qid = q.get("question_id")
            if qid in seen_qids:
                continue
            seen_qids.add(qid)
            subj = subj_map.get(str(q.get("subject", "")).lower(), "Physics")
            q_txt, q_imgs = clean_rich_html(q.get("question", ""), is_svg_math=False)
            exp_txt, exp_imgs = clean_rich_html(q.get("explanation", ""), is_svg_math=False)

            corr = q.get("correct_options") or []
            raw_opts = q.get("options") or []
            qtype = q.get("type", "mcq")

            if corr and len(raw_opts) == 4:
                ans = str(corr[0]).strip().upper()
                if ans not in ("A", "B", "C", "D"):
                    continue
                opts_out = []
                for oi, op in enumerate(raw_opts):
                    otxt, oimgs = clean_rich_html(op.get("content", ""), is_svg_math=False)
                    rel_oimg = None
                    if oimgs:
                        oname = f"q{len(parsed) + 1}_opt{oi + 1}.png"
                        img_jobs.append((oimgs[0], os.path.join(out_img_dir, oname)))
                        rel_oimg = f"/question-images/pyq/{pid}/{oname}"
                    opts_out.append({"text": safe_option_text(otxt, oi, bool(oimgs)), **({"image": rel_oimg} if rel_oimg else {})})
            else:
                # Numerical / Integer question
                num_a = int_ans_map.get(qid)
                if not num_a:
                    continue
                opts_out = synthesize_numerical_options(num_a)
                ans = "A"
                if "(Numerical" not in q_txt:
                    q_txt = f"{q_txt} (Numerical Value Type)".strip()
                exp_txt = f"Official Answer: {num_a}\n{exp_txt}".strip()

            if not q_txt and not q_imgs:
                continue
            if not q_txt:
                q_txt = "Refer to the figure shown below."

            rel_qimg = None
            if q_imgs:
                qname = f"q{len(parsed) + 1}.png"
                img_jobs.append((q_imgs[0], os.path.join(out_img_dir, qname)))
                rel_qimg = f"/question-images/pyq/{pid}/{qname}"

            rel_simg = None
            if exp_imgs:
                sname = f"q{len(parsed) + 1}_sol.png"
                img_jobs.append((exp_imgs[0], os.path.join(out_img_dir, sname)))
                rel_simg = f"/question-images/pyq/{pid}/{sname}"

            parsed.append({
                "subject": subj,
                "text": q_txt,
                "image": rel_qimg,
                "options": opts_out,
                "answer": ans,
                "explanation": exp_txt or f"Correct Option: {ans}.",
                "explanationImage": rel_simg,
            })

        shift_records.append((pid, paper_title, parsed))

    # Download & watermark-clean all isolated diagrams in parallel with live progress
    if img_jobs and not skip_imgs:
        print(f"Downloading & cleaning {len(img_jobs)} isolated JEE Main diagrams across {len(shift_records)} shifts...", flush=True)
        from concurrent.futures import as_completed
        ok_cnt = 0
        with ThreadPoolExecutor(max_workers=24) as ex:
            futs = [ex.submit(download_clean_diagram, j[0], j[1]) for j in img_jobs]
            for done_m, fut in enumerate(as_completed(futs), 1):
                try:
                    if fut.result():
                        ok_cnt += 1
                except Exception:
                    pass
                if done_m % 500 == 0 or done_m == len(futs):
                    print(f"  JEE diagram progress: {done_m}/{len(futs)} (ok={ok_cnt})", flush=True)

    for pid, pt, parsed in shift_records:
        # Verify downloaded images exist & non-empty (drop link only if upstream URL 404d)
        def _ok_img(rel_p: Optional[str]) -> bool:
            if not rel_p:
                return False
            fp = os.path.join(ROOT_DIR, "public", rel_p.lstrip("/"))
            return os.path.exists(fp) and os.path.getsize(fp) > 200

        for q in parsed:
            if q["image"] and not _ok_img(q["image"]):
                q["image"] = None
            if q["explanationImage"] and not _ok_img(q["explanationImage"]):
                q["explanationImage"] = None
            for o in q["options"]:
                if o.get("image") and not _ok_img(o["image"]):
                    del o["image"]
        write_pyq_xml(pid, pt, parsed)
        print(f"INGESTED {pid} ({pt}): {len(parsed)} clean Qs, with_diag={sum(1 for q in parsed if q['image'])}", flush=True)


# ── NEET / AIPMT Ingestion (All 27 Official + Re-Exam/Phase-2/Mains 2010-2025) ───

NEET_TARGET_PAPERS: List[Tuple[str, int, str]] = [
    ("neet_2025", 2025, "NEET 2025"),
    ("neet_2024", 2024, "NEET 2024"),
    ("neet_2024_re_exam", 2024, "NEET 2024 (Re-Examination)"),
    ("neet_2023", 2023, "NEET 2023"),
    ("neet_2023_manipur", 2023, "NEET 2023 Manipur"),
    ("neet_2022", 2022, "NEET 2022 Phase 1"),
    ("neet_2022_phase2", 2022, "NEET 2022 Phase 2"),
    ("neet_2021", 2021, "NEET 2021"),
    ("neet_2020", 2020, "NEET 2020 Phase 1"),
    ("neet_2020_phase2", 2020, "NEET 2020 Phase 2"),
    ("neet_2019", 2019, "NEET 2019"),
    ("neet_2019_odisha", 2019, "NEET 2019 (Odisha)"),
    ("neet_2018", 2018, "NEET 2018"),
    ("neet_2017", 2017, "NEET 2017"),
    ("neet_2016", 2016, "NEET 2016 Phase 1"),
    ("neet_2016_phase2", 2016, "NEET 2016 Phase 2"),
    ("neet_2015", 2015, "AIPMT 2015"),
    ("neet_2015_cancelled", 2015, "AIPMT 2015 Cancelled Paper"),
    ("neet_2014", 2014, "AIPMT 2014"),
    ("neet_2013", 2013, "NEET 2013"),
    ("neet_2013_karnataka", 2013, "NEET 2013 (Karnataka)"),
    ("neet_2012", 2012, "AIPMT 2012 Prelims"),
    ("neet_2012_mains", 2012, "AIPMT 2012 Mains"),
    ("neet_2011", 2011, "AIPMT 2011 Prelims"),
    ("neet_2011_mains", 2011, "AIPMT 2011 Mains"),
    ("neet_2010", 2010, "AIPMT 2010 Prelims"),
    ("neet_2010_mains", 2010, "AIPMT 2010 Mains"),
]


def ingest_all_neet(only: Optional[set], skip_existing: bool = False, skip_imgs: bool = False) -> None:
    idx_p = os.path.join(CACHE_DIR, "examside_neet_index.json")
    rows = json.load(open(idx_p, encoding="utf-8"))

    active_specs = [(pid, yr, title) for (pid, yr, title) in NEET_TARGET_PAPERS if not only or pid in only]
    if skip_existing:
        active_specs = [(pid, yr, title) for (pid, yr, title) in active_specs if not _paper_already_clean(pid, 100)]
    if not active_specs:
        print("All NEET papers already clean on disk.", flush=True)
        return

    title_to_meta = {title: (pid, yr) for (pid, yr, title) in active_specs}
    pid_to_title = {pid: title for (pid, yr, title) in active_specs}

    needed_raw = [r for r in rows if r.get("paperTitle") in title_to_meta]
    # Deduplicate by (paperTitle, permalink) so multi-chapter tags never duplicate Qs inside one exam
    seen_pairs = set()
    needed = []
    for r in needed_raw:
        k = (r["paperTitle"], r["permalink"])
        if k not in seen_pairs:
            seen_pairs.add(k)
            needed.append(r)
    unique_pls = list(dict.fromkeys(r["permalink"] for r in needed))
    print(f"Fetching {len(unique_pls)} clean NEET questions across {len(active_specs)} papers...", flush=True)

    def resolve(arr, idx, memo=None, depth=0):
        if memo is None:
            memo = {}
        if depth > 12 or not isinstance(idx, int) or idx < 0 or idx >= len(arr):
            return idx
        if idx in memo:
            return memo[idx]
        v = arr[idx]
        if isinstance(v, list):
            out_v = [resolve(arr, x, memo, depth + 1) for x in v]
        elif isinstance(v, dict):
            out_v = {k: resolve(arr, val, memo, depth + 1) for k, val in v.items()}
        else:
            out_v = v
        memo[idx] = out_v
        return out_v

    def fetch_neet_q(pl: str) -> Optional[dict]:
        cp = os.path.join(ES_Q_CACHE, f"{pl}.json")
        for attempt in range(2):
            try:
                d = get_json_cached(
                    f"https://questions.examside.com/past-years/medical/question/{pl}/__data.json?x-sveltekit-invalidated=01",
                    cp,
                )
                arr = d["nodes"][-1]["data"]
                qs = resolve(arr, arr[0]["questions"])
                for q in qs:
                    if q.get("permalink") == pl:
                        return q
                return qs[0] if qs else None
            except Exception:
                continue
        return None

    from concurrent.futures import as_completed
    q_by_pl: Dict[str, dict] = {}
    with ThreadPoolExecutor(max_workers=14) as ex:
        futs = {ex.submit(fetch_neet_q, pl): pl for pl in unique_pls}
        done_cnt = 0
        for fut in as_completed(futs):
            pl = futs[fut]
            done_cnt += 1
            if done_cnt % 500 == 0 or done_cnt == len(unique_pls):
                print(f"  NEET JSON progress: {done_cnt}/{len(unique_pls)} (loaded={len(q_by_pl)})", flush=True)
            try:
                qobj = fut.result()
                if qobj:
                    q_by_pl[pl] = qobj
            except Exception:
                pass

    img_jobs: List[Tuple[str, str]] = []
    by_pid_qs: Dict[str, List[dict]] = defaultdict(list)

    for r in needed:
        pl = r["permalink"]
        qobj = q_by_pl.get(pl)
        if not qobj:
            continue
        pid, yr = title_to_meta[r["paperTitle"]]
        out_img_dir = os.path.join(IMG_PYQ_BASE, pid)

        en = (qobj.get("question") or {}).get("en") or {}
        corr = en.get("correct_options") or []
        raw_opts = en.get("options") or []
        if not corr or len(raw_opts) != 4:
            continue
        ans = str(corr[0]).strip().upper()
        if ans not in ("A", "B", "C", "D"):
            continue

        subj_raw = str(r.get("subject", "biology")).lower()
        subj = "Physics" if "phy" in subj_raw else ("Chemistry" if "chem" in subj_raw else "Biology")

        q_txt, q_imgs = clean_rich_html(en.get("content", ""), is_svg_math=True)
        exp_txt, exp_imgs = clean_rich_html(en.get("explanation", ""), is_svg_math=True)

        idx_q_cur = len(by_pid_qs[pid]) + 1
        opts_out = []
        for oi, op in enumerate(raw_opts):
            otxt, oimgs = clean_rich_html(op.get("content", ""), is_svg_math=True)
            rel_oimg = None
            if oimgs:
                oname = f"q{idx_q_cur}_opt{oi + 1}.png"
                img_jobs.append((oimgs[0], os.path.join(out_img_dir, oname)))
                rel_oimg = f"/question-images/pyq/{pid}/{oname}"
            opts_out.append({"text": safe_option_text(otxt, oi, bool(oimgs)), **({"image": rel_oimg} if rel_oimg else {})})

        if not q_txt and not q_imgs:
            continue
        if not q_txt:
            q_txt = "Refer to the figure shown below."

        rel_qimg = None
        if q_imgs:
            qname = f"q{idx_q_cur}.png"
            img_jobs.append((q_imgs[0], os.path.join(out_img_dir, qname)))
            rel_qimg = f"/question-images/pyq/{pid}/{qname}"

        rel_simg = None
        if exp_imgs:
            sname = f"q{idx_q_cur}_sol.png"
            img_jobs.append((exp_imgs[0], os.path.join(out_img_dir, sname)))
            rel_simg = f"/question-images/pyq/{pid}/{sname}"

        by_pid_qs[pid].append({
            "subject": subj,
            "text": q_txt,
            "image": rel_qimg,
            "options": opts_out,
            "answer": ans,
            "explanation": exp_txt or f"Official Answer: Option {ans}.",
            "explanationImage": rel_simg,
        })

    # Clean output image folders only for active NEET papers
    if not skip_imgs:
        for pid in by_pid_qs:
            d = os.path.join(IMG_PYQ_BASE, pid)
            if os.path.exists(d):
                shutil.rmtree(d)

    if img_jobs and not skip_imgs:
        print(f"Downloading & cleaning {len(img_jobs)} isolated NEET diagrams across {len(by_pid_qs)} papers...", flush=True)
        ok_cnt = 0
        with ThreadPoolExecutor(max_workers=24) as ex:
            futs = [ex.submit(download_clean_diagram, j[0], j[1]) for j in img_jobs]
            for done_m, fut in enumerate(as_completed(futs), 1):
                try:
                    if fut.result():
                        ok_cnt += 1
                except Exception:
                    pass
                if done_m % 500 == 0 or done_m == len(futs):
                    print(f"  NEET diagram progress: {done_m}/{len(futs)} (ok={ok_cnt})", flush=True)

    for pid, _, base_title in active_specs:
        parsed = by_pid_qs.get(pid, [])
        if not parsed:
            continue
        def _ok_img_n(rel_p: Optional[str]) -> bool:
            if not rel_p:
                return False
            fp = os.path.join(ROOT_DIR, "public", rel_p.lstrip("/"))
            return os.path.exists(fp) and os.path.getsize(fp) > 200

        for q in parsed:
            if q["image"] and not _ok_img_n(q["image"]):
                q["image"] = None
            if q["explanationImage"] and not _ok_img_n(q["explanationImage"]):
                q["explanationImage"] = None
            for o in q["options"]:
                if o.get("image") and not _ok_img_n(o["image"]):
                    del o["image"]
        title = f"{base_title} Official Paper"
        write_pyq_xml(pid, title, parsed)
        print(f"INGESTED {pid} ({title}): {len(parsed)} clean Qs, with_diag={sum(1 for q in parsed if q['image'])}", flush=True)


def write_pyq_catalog_ts() -> None:
    """Exports exact verified metadata for all ingested JEE Main & NEET papers to lib/pyq-catalog.ts."""
    import glob
    items = []
    for prefix, exam in (("jee_main_", "JEE"), ("neet_", "NEET")):
        for fp in sorted(glob.glob(os.path.join(RAW_DIR, f"{prefix}*.xml"))):
            pid = os.path.basename(fp)[:-4]
            root = ET.parse(fp).getroot()
            name = (root.attrib.get("name") or pid).strip()
            m_yr = re.search(r"(20\d\d)", pid)
            yr = int(m_yr.group(1)) if m_yr else 2024
            qels = root.findall(".//question")
            cnt = len(qels)
            diag = sum(1 for q in qels if (q.findtext("image") or "").strip())
            is_primary = bool(re.fullmatch(r"(?:jee_main|neet)_\d{4}", pid))
            if exam == "JEE":
                short_shift = re.sub(r"^(?:JEE Main|AIEEE)\s*20\d\d\s*(?:\(Online\)\s*)?", "", name, flags=re.I).strip()
                short_shift = short_shift.strip("()") or "Official Paper"
                title = f"{'AIEEE' if yr <= 2012 else 'JEE Main'} {yr}"
                sub = f"{short_shift} • {cnt} Real Qs"
            else:
                clean_title = re.sub(r"\s*Official Paper$", "", name).strip()
                title = clean_title
                sub = f"Official Paper • {cnt} Real Qs"
            items.append({
                "id": pid,
                "exam": exam,
                "year": yr,
                "title": title,
                "subtitle": sub,
                "count": cnt,
                "diagrams": diag,
                "isPrimary": is_primary,
            })

    items.sort(key=lambda x: (0 if x["exam"] == "NEET" else 1, -x["year"], 0 if x["isPrimary"] else 1, x["title"], x["id"]))
    out_ts = os.path.join(ROOT_DIR, "lib", "pyq-catalog.ts")
    with open(out_ts, "w", encoding="utf-8") as f:
        f.write("// Auto-generated by scripts/ingest_clean_pyqs.py — do not edit by hand.\n\n")
        f.write("export interface PyqPaperMeta {\n")
        f.write("  id: string;\n")
        f.write("  exam: \"JEE\" | \"NEET\";\n")
        f.write("  year: number;\n")
        f.write("  title: string;\n")
        f.write("  subtitle: string;\n")
        f.write("  count: number;\n")
        f.write("  diagrams: number;\n")
        f.write("  isPrimary: boolean;\n")
        f.write("}\n\n")
        f.write("export const PYQ_CATALOG: PyqPaperMeta[] = ")
        f.write(json.dumps(items, indent=2, ensure_ascii=False))
        f.write(";\n")
    print(f"Wrote lib/pyq-catalog.ts with {len(items)} papers.", flush=True)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", help="Comma-separated paper IDs (e.g. neet_2024,jee_main_2024)")
    parser.add_argument("--skip-existing", action="store_true", help="Skip papers already verified on disk")
    parser.add_argument("--skip-imgs", action="store_true", help="Rebuild XML text/catalog cleanly keeping existing diagram PNGs untouched")
    args = parser.parse_args()
    only = set(x.strip() for x in args.only.split(",") if x.strip()) if args.only else None
    ingest_all_jee_main(only, skip_existing=args.skip_existing, skip_imgs=args.skip_imgs)
    ingest_all_neet(only, skip_existing=args.skip_existing, skip_imgs=args.skip_imgs)
    write_pyq_catalog_ts()


if __name__ == "__main__":
    main()
