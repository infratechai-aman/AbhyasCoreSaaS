"""High-clarity NCERT Biology textbook vector diagram generators (Anatomical Heart, Nephron, Sarcomere, Ovule, Pedigrees)."""

from __future__ import annotations
import math
from typing import Dict, List, Optional, Sequence, Tuple
from .svg_core import DiagramCanvas, AxesPlot
from .stem_lib import draw_callout, draw_pedigree_chart


def make_ecg_diagram(highlight: Optional[str], callouts: Optional[Dict[str, str]], out_path: str, badge: str = "Standard Electrocardiogram (ECG)") -> str:
    """Renders crisp P-QRS-T ECG trace with subtle ECG paper subdivisions."""
    c = DiagramCanvas(720, 410, badge=badge)
    ax = AxesPlot(c, (48, 55, 624, 325), (0, 10), (-1.5, 4.2), xlabel="Time (s)", ylabel="Amplitude (mV)", zero_axes=False)
    c.add(f'<line x1="{ax.px0}" y1="{ax.sy(0)}" x2="{ax.px1}" y2="{ax.sy(0)}" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 4"/>')

    pts: List[Tuple[float, float]] = []
    for i in range(281):
        x = i * 10.0 / 280.0
        p = 0.65 * math.exp(-((x - 2.0) / 0.34) ** 2)
        q = -0.55 * math.exp(-((x - 3.6) / 0.13) ** 2)
        r = 3.45 * math.exp(-((x - 4.05) / 0.15) ** 2)
        s = -0.85 * math.exp(-((x - 4.45) / 0.14) ** 2)
        t = 1.05 * math.exp(-((x - 6.8) / 0.48) ** 2)
        pts.append((x, p + q + r + s + t))
    ax.plot_polyline(pts, color="#dc2626", width=3.2)

    coords = {
        "P": (ax.sx(2.0), ax.sy(0.65)),
        "Q": (ax.sx(3.6), ax.sy(-0.55)),
        "R": (ax.sx(4.05), ax.sy(3.45)),
        "S": (ax.sx(4.45), ax.sy(-0.85)),
        "T": (ax.sx(6.8), ax.sy(1.05)),
    }
    if callouts:
        offsets = {"P": (-34, -44), "Q": (-38, 42), "R": (54, -6), "S": (42, 42), "T": (34, -46)}
        for key, lbl in callouts.items():
            tx, ty = coords[key]
            dx, dy = offsets[key]
            draw_callout(c, tx, ty, tx + dx, ty + dy, lbl, color="#1d4ed8")
    elif highlight:
        for k, (x, y) in coords.items():
            col = "#dc2626" if k == highlight else "#64748b"
            c.pill_badge(x, y + (24 if k in ("Q", "S") else -24), k if k != highlight else f"Target ({k})", bg="#fef2f2" if k == highlight else "#ffffff", border=col, fg=col, font_size=12, px=8, height=22)
    else:
        for k, (x, y) in coords.items():
            c.text(x, y + (22 if k in ("Q", "S") else -14), k, size=13, color="#0f172a", weight="700", anchor="middle")
    return c.save(out_path)


def make_human_heart_diagram(callouts: Dict[str, str], out_path: str, badge: str = "Human Heart (Sectional View)") -> str:
    """True NCERT anatomical sectional heart: Aortic arch, Pulmonary bifurcation, Vena cavae, asymmetric LV wall, tilted apex & valves."""
    c = DiagramCanvas(720, 440, badge=badge)

    # Superior & Inferior Vena Cava (Right side of heart = viewer left)
    c.add('<path d="M 272 68 L 272 155 L 298 155 L 298 68 Z" fill="#93c5fd" stroke="#1d4ed8" stroke-width="2.2"/>')
    c.add('<path d="M 278 320 L 278 398 L 302 398 L 302 320 Z" fill="#93c5fd" stroke="#1d4ed8" stroke-width="2.2"/>')

    # Pulmonary veins entering Left Atrium (viewer right)
    c.add('<path d="M 465 150 L 525 140 L 525 156 L 465 166 Z" fill="#fca5a5" stroke="#dc2626" stroke-width="2"/>')
    c.add('<path d="M 465 178 L 525 172 L 525 188 L 465 194 Z" fill="#fca5a5" stroke="#dc2626" stroke-width="2"/>')

    # Outer Cardiac Wall (Pericardium/Myocardium) with realistic tilted left apex!
    outer_heart = (
        "M 255 152 C 218 175 215 268 258 328 "
        "C 305 375 415 415 478 378 "
        "C 510 356 502 252 478 168 "
        "C 456 125 405 118 360 124 "
        "C 315 118 275 130 255 152 Z"
    )
    c.add(f'<path d="{outer_heart}" fill="#fecaca" stroke="#991b1b" stroke-width="2.8"/>')

    # Right Atrium & Right Ventricle (viewer left, thin right ventricular wall)
    ra_path = "M 262 158 C 236 176 238 220 265 232 L 348 232 C 350 198 345 152 325 142 C 295 136 276 144 262 158 Z"
    rv_path = "M 268 242 C 254 275 274 328 328 352 C 344 358 354 354 356 335 L 352 242 Z"
    c.add(f'<path d="{ra_path}" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2.2"/>')
    c.add(f'<path d="{rv_path}" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="2.2"/>')

    # Left Atrium & Left Ventricle (viewer right, noticeably thicker muscular myocardium wall!)
    la_path = "M 372 146 C 398 136 446 144 466 168 C 474 188 468 224 446 232 L 372 232 Z"
    lv_path = "M 374 242 L 382 346 C 386 368 442 372 456 346 C 466 312 458 265 446 242 Z"
    c.add(f'<path d="{la_path}" fill="#fee2e2" stroke="#dc2626" stroke-width="2.2"/>')
    c.add(f'<path d="{lv_path}" fill="#fca5a5" stroke="#dc2626" stroke-width="2.4"/>')

    # Muscular Interventricular Septum
    c.add('<path d="M 352 228 L 358 358 L 380 356 L 372 228 Z" fill="#ef4444" fill-opacity="0.45" stroke="#991b1b" stroke-width="1.6"/>')

    # Pulmonary Trunk exiting RV -> bifurcating into Left & Right Pulmonary Arteries
    c.add('<path d="M 326 244 L 326 112 Q 326 92 350 92 L 442 92 L 442 110 L 348 110 L 348 244 Z" fill="#60a5fa" stroke="#1e40af" stroke-width="2"/>')
    c.add('<path d="M 326 94 L 245 94 L 245 112 L 326 112 Z" fill="#60a5fa" stroke="#1e40af" stroke-width="2"/>')

    # 3 systemic arch branches drawn underneath, then flush aortic arch over them
    for bx in (389, 405, 421):
        c.add(f'<rect x="{bx}" y="44" width="9" height="32" rx="2" fill="#ef4444" stroke="#991b1b" stroke-width="1.8"/>')
    aorta_arch = "M 376 238 L 376 112 C 376 58 430 48 446 96 L 446 155 L 424 155 L 424 102 C 418 74 396 80 396 112 L 396 238 Z"
    c.add(f'<path d="{aorta_arch}" fill="#ef4444" stroke="#991b1b" stroke-width="2"/>')

    # Tricuspid & Bicuspid AV Valve Cusps + Chordae Tendineae
    for vx, col in [(306, "#1d4ed8"), (410, "#dc2626")]:
        c.add(f'<path d="M {vx-24} 232 L {vx-6} 248 M {vx+24} 232 L {vx+6} 248" stroke="#fef08a" stroke-width="4.5" stroke-linecap="round"/>')
        c.add(f'<path d="M {vx-24} 232 L {vx-6} 248 M {vx+24} 232 L {vx+6} 248" stroke="#854d0e" stroke-width="1.8" stroke-linecap="round"/>')
        c.add(f'<line x1="{vx-6}" y1="248" x2="{vx-12}" y2="278" stroke="{col}" stroke-width="1.2" opacity="0.7"/>')
        c.add(f'<line x1="{vx+6}" y1="248" x2="{vx+12}" y2="278" stroke="{col}" stroke-width="1.2" opacity="0.7"/>')

    anchors = {
        "vena_cava": (285, 86, 130, 86),
        "RA": (290, 185, 130, 180),
        "tricuspid": (306, 240, 130, 240),
        "RV": (308, 298, 130, 305),
        "aorta": (412, 66, 585, 76),
        "LA": (425, 188, 595, 185),
        "bicuspid": (410, 240, 595, 245),
        "LV": (422, 302, 595, 315),
        "septum": (366, 300, 366, 405),
    }
    for part, lbl in callouts.items():
        if part in anchors:
            tx, ty, lx, ly = anchors[part]
            draw_callout(c, tx, ty, lx, ly, lbl, color="#1d4ed8" if part in ("RA", "RV", "vena_cava") else "#dc2626")
    return c.save(out_path)


def make_nephron_diagram(callouts: Dict[str, str], out_path: str, badge: str = "Structure of a Nephron") -> str:
    """NCERT Nephron: Double-walled Bowman's capsule, wide afferent/narrow efferent, convoluted PCT/DCT, Hairpin Loop of Henle, branched Collecting Duct."""
    c = DiagramCanvas(720, 440, badge=badge)

    # Cortex / Medulla subtle divider line
    c.add('<line x1="70" y1="255" x2="650" y2="255" stroke="#cbd5e1" stroke-width="1.4" stroke-dasharray="6 4"/>')
    c.text(78, 245, "Cortex", size=11, color="#64748b", weight="700")
    c.text(78, 272, "Medulla", size=11, color="#64748b", weight="700")

    # Convoluted PCT -> Descending Loop -> Hairpin Bend -> Ascending Loop -> Convoluted DCT -> Collecting Duct
    tubule = (
        "M 192 178 C 218 196 226 138 250 154 C 272 170 264 218 288 198 "
        "C 312 178 320 218 325 255 L 325 362 C 325 392 372 392 372 362 "
        "L 372 248 C 378 198 394 148 418 164 C 440 180 442 138 468 156 "
        "C 492 174 504 195 538 175"
    )
    c.add(f'<path d="{tubule}" fill="none" stroke="#b45309" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>')
    c.add(f'<path d="{tubule}" fill="none" stroke="#fcd34d" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"/>')

    # Thin descending & hairpin bend contrast (inner thin segment look)
    thin_seg = "M 325 268 L 325 362 C 325 392 372 392 372 362 L 372 308"
    c.add(f'<path d="{thin_seg}" fill="none" stroke="#b45309" stroke-width="8" stroke-linecap="round"/>')
    c.add(f'<path d="{thin_seg}" fill="none" stroke="#fef3c7" stroke-width="4.5" stroke-linecap="round"/>')

    # Double-walled Bowman's Capsule wrapping around Glomerulus capillary tuft
    c.add('<path d="M 198 118 C 122 104 114 208 194 186" fill="#fef3c7" stroke="#b45309" stroke-width="10" stroke-linecap="round"/>')
    c.add('<path d="M 198 118 C 122 104 114 208 194 186" fill="none" stroke="#fde68a" stroke-width="5.5" stroke-linecap="round"/>')

    # Glomerulus coiled red capillary tuft + wider afferent / narrower efferent
    c.arrow(68, 128, 152, 144, color="#dc2626", marker="arrowRed", width=4.2)  # Wide Afferent
    c.arrow(195, 144, 244, 112, color="#dc2626", marker="arrowRed", width=2.3)  # Narrow Efferent
    c.add('<path d="M 155 144 C 155 128 188 128 182 146 C 176 164 152 152 164 166 C 178 176 202 158 192 144" fill="#fecaca" stroke="#dc2626" stroke-width="2.8" stroke-linecap="round"/>')

    # Collecting Duct with side branches
    c.add('<rect x="534" y="102" width="24" height="295" rx="9" fill="#fde68a" stroke="#b45309" stroke-width="2.4"/>')
    c.add('<line x1="534" y1="175" x2="546" y2="175" stroke="#fcd34d" stroke-width="10"/>')
    c.add('<line x1="558" y1="220" x2="584" y2="205" stroke="#b45309" stroke-width="7" stroke-linecap="round"/>')
    c.add('<line x1="558" y1="220" x2="584" y2="205" stroke="#fcd34d" stroke-width="4" stroke-linecap="round"/>')

    # Completely non-crossing radial callout anchors!
    anchors = {
        "afferent": (108, 134, 92, 84),
        "glomerulus": (176, 150, 215, 76),
        "bowman": (134, 174, 88, 224),
        "pct": (262, 172, 290, 96),
        "henle": (348, 382, 240, 386),
        "dct": (445, 158, 455, 86),
        "collecting_duct": (546, 315, 628, 315),
    }
    for part, lbl in callouts.items():
        if part in anchors:
            tx, ty, lx, ly = anchors[part]
            draw_callout(c, tx, ty, lx, ly, lbl, color="#dc2626")
    return c.save(out_path)


def make_o2_dissociation_curve(show_bohr_shift: bool, out_path: str, badge: str = "Oxygen-Haemoglobin Dissociation Curve", show_shift_reason: bool = False) -> str:
    c = DiagramCanvas(720, 420, badge=badge)
    ax = AxesPlot(c, (50, 55, 622, 338), (0, 105), (0, 105), xlabel="pO₂ (mm Hg)", ylabel="% Saturation of Hb")
    ax.plot_fn(lambda p: 100.0 * (p ** 2.7) / (p ** 2.7 + 27.0 ** 2.7), 0, 100, color="#2563eb", width=3.2)
    if show_bohr_shift:
        ax.plot_fn(lambda p: 100.0 * (p ** 2.7) / (p ** 2.7 + 39.0 ** 2.7), 0, 100, color="#dc2626", width=2.8, dashed="6 4")
        c.arrow(ax.sx(32), ax.sy(60), ax.sx(44), ax.sy(60), color="#dc2626", marker="arrowRed", width=2.4)
        lbl = "Right shift (↑CO₂, ↑H⁺, ↑T)" if show_shift_reason else "Right-shifted Curve"
        c.pill_badge(ax.sx(62), ax.sy(54), lbl, bg="#fef2f2", border="#fecaca", fg="#b91c1c", font_size=11.5, px=9, height=22)
    else:
        ax.xtick(27, "P₅₀ (27)", dashed_v=True)
        ax.ytick(50, "50%", dashed_h=True)
        ax.dot(27, 50, color="#dc2626", r=4.8)
    return c.save(out_path)


def make_sarcomere_diagram(callouts: Dict[str, str], out_path: str, badge: str = "Ultrastructure of a Sarcomere") -> str:
    """NCERT Sarcomere with zig-zag Z-discs, myosin cross-bridge heads, actin strands, and crisp span brackets."""
    c = DiagramCanvas(720, 420, badge=badge)
    # Zig-zag Z-lines at x=125 and x=595
    for zx in (125, 595):
        pts = [(zx + (6 if k % 2 == 0 else -6), 125 + k * 20) for k in range(9)]
        d = "M " + " L ".join(f"{x:.1f} {y:.1f}" for x, y in pts)
        c.add(f'<path d="{d}" fill="none" stroke="#0f172a" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>')

    # M-line vertical center
    c.add('<line x1="360" y1="138" x2="360" y2="272" stroke="#64748b" stroke-width="2" stroke-dasharray="4 3"/>')
    # Thin Actin filaments (Z-disc inward to 312 & 408)
    for y in (142, 178, 232, 268):
        c.add(f'<line x1="126" y1="{y}" x2="312" y2="{y}" stroke="#2563eb" stroke-width="4" stroke-linecap="round"/>')
        c.add(f'<line x1="408" y1="{y}" x2="594" y2="{y}" stroke="#2563eb" stroke-width="4" stroke-linecap="round"/>')

    # Thick Myosin filaments (x=225..495) with cross-bridge heads
    for y in (160, 205, 250):
        c.add(f'<rect x="225" y="{y-4.5}" width="270" height="9" rx="4.5" fill="#dc2626"/>')
        for hx in (240, 265, 290, 430, 455, 480):
            c.add(f'<line x1="{hx}" y1="{y-4}" x2="{hx-4}" y2="{y-11}" stroke="#dc2626" stroke-width="2"/>')
            c.add(f'<line x1="{hx}" y1="{y+4}" x2="{hx-4}" y2="{y+11}" stroke="#dc2626" stroke-width="2"/>')

    def bracket(x1: float, x2: float, y: float, up: bool, col: str) -> float:
        t = -7 if up else 7
        c.add(f'<path d="M {x1} {y+t} L {x1} {y} L {x2} {y} L {x2} {y+t}" fill="none" stroke="{col}" stroke-width="2.2"/>')
        return (x1 + x2) / 2

    if "I_band" in callouts:
        bracket(126, 224, 304, up=True, col="#2563eb")
    if "A_band" in callouts:
        bracket(225, 495, 326, up=True, col="#dc2626")
    if "H_zone" in callouts:
        bracket(312, 408, 108, up=False, col="#16a34a")

    anchors = {
        "Z_line": (125, 130, 125, 76),
        "I_band": (175, 304, 175, 366),
        "A_band": (360, 326, 360, 376),
        "H_zone": (360, 108, 360, 62),
        "M_line": (360, 205, 515, 76),
    }
    for part, lbl in callouts.items():
        if part in anchors:
            tx, ty, lx, ly = anchors[part]
            draw_callout(c, tx, ty, lx, ly, lbl, color="#dc2626")
    return c.save(out_path)


def make_ovule_or_embryo_sac(kind: str, callouts: Dict[str, str], out_path: str) -> str:
    """NCERT Fig 2.7 Anatropous Ovule & 7-celled Embryo Sac with outer/inner integuments, micropyle pore, and filiform apparatus."""
    if kind == "ovule":
        c = DiagramCanvas(720, 440, badge="Anatropous Ovule (L.S.)")
        # Curved Funicle stalk rising from placenta base (bottom-left) along left edge to Hilum
        c.add('<path d="M 215 390 C 212 340 232 280 264 252 L 264 180 C 264 115 320 78 380 78" fill="none" stroke="#65a30d" stroke-width="18" stroke-linecap="round"/>')
        c.add('<path d="M 215 390 C 212 340 232 280 264 252 L 264 180 C 264 115 320 78 380 78" fill="none" stroke="#bef264" stroke-width="11" stroke-linecap="round"/>')

        # Outer Integument (horse-shoe around Chalaza leaving narrow Micropyle canal at bottom-left x~325, y~325)
        outer_int = "M 310 318 C 258 290 256 122 375 94 C 488 94 504 285 375 332 L 352 336"
        c.add(f'<path d="{outer_int}" fill="#fef3c7" stroke="#b45309" stroke-width="10" stroke-linecap="round"/>')
        c.add(f'<path d="{outer_int}" fill="none" stroke="#fde68a" stroke-width="5.5" stroke-linecap="round"/>')

        # Inner Integument enveloping Nucellus leaving Micropyle gap
        inner_int = "M 326 306 C 284 282 282 140 375 116 C 466 116 476 276 372 316 L 358 318"
        c.add(f'<path d="{inner_int}" fill="#fed7aa" stroke="#ea580c" stroke-width="7.5" stroke-linecap="round"/>')

        # Nucellus nutritive mass + internal Embryo Sac
        c.add('<ellipse cx="376" cy="215" rx="68" ry="86" fill="#fef08a" stroke="#ca8a04" stroke-width="2"/>')
        c.add('<ellipse cx="376" cy="222" rx="34" ry="56" fill="#dbeafe" stroke="#2563eb" stroke-width="2.2"/>')
        # Small Egg+Synergids & Antipodals cues inside sac
        for dx in (-10, 0, 10):
            c.add(f'<circle cx="{376+dx}" cy="178" r="3.5" fill="#1d4ed8"/>')
        c.add('<circle cx="376" cy="222" r="4.5" fill="#dc2626"/>')
        c.add('<circle cx="376" cy="260" r="5" fill="#16a34a"/>')

        anchors = {
            "funicle": (222, 345, 118, 355),
            "hilum": (262, 265, 118, 275),
            "micropyle": (338, 326, 200, 405),
            "integuments": (480, 210, 588, 210),
            "nucellus": (428, 175, 588, 145),
            "chalaza": (376, 94, 376, 54),
            "embryo_sac": (376, 222, 588, 290),
        }
    else:
        c = DiagramCanvas(720, 440, badge="Mature Embryo Sac (7-Celled, 8-Nucleate)")
        c.add('<ellipse cx="360" cy="225" rx="102" ry="152" fill="#eff6ff" stroke="#2563eb" stroke-width="2.8"/>')
        # Central Vacuole delicate hint
        c.add('<ellipse cx="360" cy="215" rx="64" ry="68" fill="#ffffff" fill-opacity="0.55" stroke="#bfdbfe" stroke-width="1.4" stroke-dasharray="4 3"/>')
        # 3 Antipodals at Chalazal end (top)
        for dx in (-38, 0, 38):
            c.add(f'<ellipse cx="{360+dx}" cy="108" rx="17" ry="19" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2"/><circle cx="{360+dx}" cy="108" r="4.2" fill="#1e3a8a"/>')
        # 2 Polar Nuclei in Central Cell
        c.add('<circle cx="348" cy="218" r="9.5" fill="#fca5a5" stroke="#dc2626" stroke-width="2"/>')
        c.add('<circle cx="372" cy="218" r="9.5" fill="#fca5a5" stroke="#dc2626" stroke-width="2"/>')
        # Egg cell & 2 Synergids with Filiform Apparatus thickenings at Micropylar end (bottom)
        c.add('<ellipse cx="360" cy="306" rx="19" ry="23" fill="#dcfce7" stroke="#16a34a" stroke-width="2.2"/><circle cx="360" cy="304" r="5" fill="#14532d"/>')
        for dx in (-35, 35):
            c.add(f'<ellipse cx="{360+dx}" cy="326" rx="16" ry="21" fill="#fef3c7" stroke="#d97706" stroke-width="2"/><circle cx="{360+dx}" cy="318" r="4.2" fill="#78350f"/>')
            # Filiform apparatus ridges at bottom of synergid
            for fx in (-6, 0, 6):
                c.add(f'<line x1="{360+dx+fx}" y1="346" x2="{360+dx+fx}" y2="336" stroke="#b45309" stroke-width="1.8"/>')
        anchors = {
            "antipodals": (360, 108, 565, 108),
            "polar_nuclei": (372, 218, 565, 218),
            "central_cell": (298, 195, 145, 195),
            "egg_cell": (360, 306, 565, 306),
            "synergids": (325, 326, 145, 326),
        }
    for part, lbl in callouts.items():
        if part in anchors:
            tx, ty, lx, ly = anchors[part]
            draw_callout(c, tx, ty, lx, ly, lbl, color="#dc2626")
    return c.save(out_path)


def make_pbr322_diagram(callouts: Dict[str, str], out_path: str, badge: str = "Cloning Vector pBR322") -> str:
    c = DiagramCanvas(720, 430, badge=badge)
    cx, cy, r = 360, 225, 120
    c.add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="#cbd5e1" stroke-width="14"/>')
    c.add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="#334155" stroke-width="2"/>')

    def polar(deg: float, rad: float) -> Tuple[float, float]:
        a = math.radians(deg)
        return (cx + rad * math.cos(a), cy + rad * math.sin(a))

    def arc(a1: float, a2: float, col: str) -> None:
        p1, p2 = polar(a1, r), polar(a2, r)
        large = 1 if (a2 - a1) > 180 else 0
        c.add(f'<path d="M {p1[0]:.1f} {p1[1]:.1f} A {r} {r} 0 {large} 1 {p2[0]:.1f} {p2[1]:.1f}" fill="none" stroke="{col}" stroke-width="14"/>')

    arc(195, 275, "#3b82f6")   # ampR
    arc(320, 415, "#16a34a")   # tetR
    arc(95, 130, "#f59e0b")    # ori
    arc(145, 175, "#8b5cf6")   # rop

    # Radial restriction site ticks
    for deg in (225, 295, 345, 35):
        p1, p2 = polar(deg, r - 11), polar(deg, r + 11)
        c.add(f'<line x1="{p1[0]:.1f}" y1="{p1[1]:.1f}" x2="{p2[0]:.1f}" y2="{p2[1]:.1f}" stroke="#0f172a" stroke-width="2.4"/>')

    anchors = {
        "ampR": (*polar(245, r), 135, 135),
        "tetR": (*polar(10, r), 585, 200),
        "ori": (*polar(112, r), 240, 380),
        "rop": (*polar(160, r), 130, 275),
        "BamHI": (*polar(345, r), 585, 120),
        "SalI": (*polar(35, r), 585, 305),
        "PstI": (*polar(225, r), 155, 85),
        "EcoRI": (*polar(295, r), 460, 72),
    }
    c.text(cx, cy + 5, "pBR322", size=16, color="#0f172a", weight="700", anchor="middle")
    for part, lbl in callouts.items():
        if part in anchors:
            tx, ty, lx, ly = anchors[part]
            draw_callout(c, tx, ty, lx, ly, lbl, color="#dc2626")
    return c.save(out_path)


def make_population_pyramid(kind: str, out_path: str, badge: str = "Human Population Age Pyramid", show_status: bool = False) -> str:
    c = DiagramCanvas(720, 410, badge=badge)
    if kind == "expanding":
        widths = [360, 235, 110]
    elif kind == "stable":
        widths = [250, 240, 135]
    else:
        widths = [155, 260, 160]
    colors = ["#2563eb", "#10b981", "#f59e0b"]
    labels = ["Pre-reproductive", "Reproductive", "Post-reproductive"]
    y_bot = 330
    for idx, (w, col, lbl) in enumerate(zip(widths, colors, labels)):
        y = y_bot - idx * 78 - 64
        c.add(f'<rect x="{300 - w/2:.1f}" y="{y}" width="{w:.1f}" height="64" rx="8" fill="{col}" fill-opacity="0.82" stroke="#ffffff" stroke-width="2"/>')
        c.text(540, y + 36, lbl, size=12.5, color="#334155", weight="700")
    c.text(300, 372, "Age Distribution Structure", size=12, color="#64748b", anchor="middle")
    return c.save(out_path)


def make_ecological_growth_curve(curve_type: str, out_path: str, badge: str = "Population Growth Curve") -> str:
    c = DiagramCanvas(720, 420, badge=badge)
    ax = AxesPlot(c, (54, 55, 612, 335), (0, 10), (0, 115), xlabel="Time (t)", ylabel="Population Density (N)")
    K = 90.0
    if curve_type == "logistic":
        ax.ytick(K, "K", dashed_h=True)
        ax.plot_fn(lambda t: K / (1 + 18 * math.exp(-0.85 * t)), 0, 10, color="#2563eb", width=3.2)
    elif curve_type == "exponential":
        ax.plot_fn(lambda t: 5.0 * math.exp(0.30 * t), 0, 10, color="#dc2626", width=3.2)
    else:
        ax.ytick(K, "K", dashed_h=True)
        ax.plot_fn(lambda t: K / (1 + 18 * math.exp(-0.85 * t)), 0, 10, color="#2563eb", width=3.0)
        ax.plot_fn(lambda t: 5.0 * math.exp(0.32 * t), 0, 9.6, color="#dc2626", width=2.8, dashed="6 4")
        c.legend_row([("#dc2626", "Exponential (J-shaped)"), ("#2563eb", "Logistic (Sigmoid)")])
    return c.save(out_path)


def make_pedigree_diagram(gen1, gen2, out_path: str, badge: str = "Pedigree Analysis Chart") -> str:
    c = DiagramCanvas(720, 420, badge=badge)
    draw_pedigree_chart(c, 360, 88, gen1, gen2)
    c.legend_row([("#1e293b", "Shaded = Affected"), ("#cbd5e1", "Open = Unaffected"), ("#64748b", "Square = Male, Circle = Female")])
    return c.save(out_path)
