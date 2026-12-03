"""Additional specialized textbook SVG diagram renderers for complete JEE/NEET syllabus coverage."""

from __future__ import annotations
import math
from typing import Dict, Optional, Tuple
from .svg_core import DiagramCanvas, AxesPlot
from .physics_lib import draw_wire, draw_node, draw_resistor, draw_battery, draw_diode
from .stem_lib import draw_callout


def make_stress_strain_curve(out_path: str, badge: str = "Stress-Strain Curve for Ductile Metal") -> str:
    c = DiagramCanvas(720, 420, badge=badge)
    ax = AxesPlot(c, (48, 52, 624, 345), (0, 10), (0, 10), xlabel="Strain (ε)", ylabel="Stress (σ)")
    pts = [(0, 0), (2.0, 5.2), (2.5, 5.9), (3.1, 5.7), (5.8, 8.6), (7.9, 7.2)]
    ax.plot_polyline(pts, color="#2563eb", width=3.2)
    labels = [("Proportional Limit", 2.0, 5.2, -32, -16), ("Yield Point", 2.5, 5.9, 6, -16), ("UTS (Max Stress)", 5.8, 8.6, 0, -14), ("Fracture", 7.9, 7.2, 8, 16)]
    for lbl, x, y, dx, dy in labels:
        ax.dot(x, y, color="#dc2626", r=4.8, label=lbl, dx=dx, dy=dy)
    return c.save(out_path)


def make_bernoulli_venturi(v1: float = 2.0, v2: float = 4.0, out_path: str = "") -> str:
    c = DiagramCanvas(720, 410, badge="Bernoulli's Principle & Venturimeter Tube")
    # Converging-diverging pipe walls
    c.add('<path d="M 90 135 L 250 135 L 325 182 L 405 182 L 480 135 L 630 135" fill="none" stroke="#1e293b" stroke-width="3"/>')
    c.add('<path d="M 90 295 L 250 295 L 325 248 L 405 248 L 480 295 L 630 295" fill="none" stroke="#1e293b" stroke-width="3"/>')
    # Fill fluid inside
    c.add('<polygon points="90,136 250,136 325,183 405,183 480,136 630,136 630,294 480,294 405,247 325,247 250,294 90,294" fill="#dbeafe" fill-opacity="0.55"/>')
    # Vertical piezometer tubes showing P1 > P2 -> h difference
    c.add('<rect x="175" y="65" width="18" height="72" fill="#93c5fd" stroke="#1d4ed8" stroke-width="1.8"/>')
    c.add('<rect x="356" y="128" width="18" height="56" fill="#93c5fd" stroke="#1d4ed8" stroke-width="1.8"/>')
    c.arrow(135, 215, 225, 215, color="#2563eb", marker="arrowBlue", width=2.8)
    c.arrow(320, 215, 425, 215, color="#dc2626", marker="arrowRed", width=3.2)
    c.pill_badge(184, 248, f"A₁, v₁={v1:g} m/s", bg="#ffffff", border="#bfdbfe", fg="#1d4ed8", font_size=11.5, px=8, height=20)
    c.pill_badge(365, 275, f"A₂, v₂={v2:g} m/s", bg="#fef2f2", border="#fecaca", fg="#b91c1c", font_size=11.5, px=8, height=20)
    c.pill_badge(285, 92, "Δh (P₁ > P₂)", bg="#ffffff", border="#cbd5e1", fg="#334155", font_size=11.5, px=8, height=20)
    return c.save(out_path)


def make_hysteresis_loop(material: str, out_path: str) -> str:
    c = DiagramCanvas(720, 420, badge=f"Ferromagnetic Hysteresis Loop (B vs H) - {material}")
    ax = AxesPlot(c, (54, 52, 612, 345), (-6, 6), (-6, 6), xlabel="Magnetizing Field H", ylabel="Magnetic Flux B")
    # Smooth sigmoid hysteresis loop: soft has narrow coercive width, hard has wide
    w_off = 0.75 if "soft" in material.lower() else 2.2
    xs = [i * 5.2 / 40 for i in range(-40, 41)]
    upper = [(x, 4.6 * math.tanh(0.65 * (x + w_off))) for x in xs]
    lower = [(x, 4.6 * math.tanh(0.65 * (x - w_off))) for x in reversed(xs)]
    ax.plot_polyline(upper + lower, color="#2563eb", width=3.0, close=True, fill="#3b82f6", fill_opacity=0.14)
    c.pill_badge(ax.sx(-2.6), ax.sy(2.8), "Retentivity", bg="#ffffff", border="#bfdbfe", fg="#1d4ed8", font_size=11, px=7, height=19)
    c.pill_badge(ax.sx(-w_off), ax.sy(-0.8), "Coercivity", bg="#fef2f2", border="#fecaca", fg="#b91c1c", font_size=11, px=7, height=19)
    return c.save(out_path)


def make_potentiometer_or_bridge(kind: str, l_cm: float, out_path: str) -> str:
    if kind == "meter_bridge":
        c = DiagramCanvas(720, 410, badge=f"Meter Bridge Balanced at l = {l_cm:g} cm")
        draw_wire(c, [(130, 120), (130, 260), (590, 260), (590, 120)], w=2.6)
        draw_resistor(c, 130, 120, 350, 120, label="R (Unknown)", label_offset=-24)
        draw_resistor(c, 370, 120, 590, 120, label="S (Known)", label_offset=-24)
        draw_wire(c, [(350, 120), (370, 120)], w=2.6)
        draw_node(c, 360, 120)
        # Uniform 100cm wire along bottom
        c.add('<line x1="130" y1="260" x2="590" y2="260" stroke="#dc2626" stroke-width="5"/>')
        c.text(130, 280, "0 cm", size=11, color="#475569", weight="700", anchor="middle")
        c.text(590, 280, "100 cm", size=11, color="#475569", weight="700", anchor="middle")
        jx = 130 + (l_cm / 100.0) * 460
        draw_wire(c, [(360, 120), (360, 185), (jx, 250)], color="#16a34a", w=2.2)
        c.add(f'<polygon points="{jx:.1f},259 {jx-5:.1f},248 {jx+5:.1f},248" fill="#16a34a"/>')
        c.add('<circle cx="360" cy="185" r="18" fill="#ffffff" stroke="#16a34a" stroke-width="2.2"/>')
        c.text(360, 190, "G", size=14, color="#15803d", weight="700", anchor="middle")
        c.pill_badge((130 + jx) / 2, 305, f"l = {l_cm:g} cm", bg="#f0fdf4", border="#86efac", fg="#15803d", font_size=12, px=8, height=22)
        c.pill_badge((jx + 590) / 2, 305, f"100 - l = {100 - l_cm:g} cm", bg="#fef2f2", border="#fecaca", fg="#b91c1c", font_size=12, px=8, height=22)
        return c.save(out_path)

    c = DiagramCanvas(720, 410, badge="Potentiometer Null-Deflection Principle")
    draw_wire(c, [(130, 110), (260, 110)], w=2.4)
    draw_battery(c, 260, 110, 380, 110, label="E₀ (Driver)", label_offset=-28)
    draw_resistor(c, 380, 110, 590, 110, label="R_h", label_offset=-24)
    draw_wire(c, [(130, 110), (130, 225)], w=2.4); draw_wire(c, [(590, 110), (590, 225)], w=2.4)
    c.add('<line x1="130" y1="225" x2="590" y2="225" stroke="#dc2626" stroke-width="5"/>')
    c.text(116, 229, "A", size=12, color="#334155", weight="700", anchor="end")
    c.text(604, 229, "B", size=12, color="#334155", weight="700")
    draw_wire(c, [(130, 225), (130, 330), (240, 330)], w=2.2)
    draw_battery(c, 240, 330, 350, 330, label="Cell E", label_offset=26)
    jx = 130 + (l_cm / 100.0) * 460
    draw_wire(c, [(350, 330), (430, 330), (jx, 235)], color="#16a34a", w=2.2)
    c.add(f'<polygon points="{jx:.1f},226 {jx-5:.1f},237 {jx+5:.1f},237" fill="#16a34a"/>')
    c.add('<circle cx="430" cy="330" r="18" fill="#ffffff" stroke="#16a34a" stroke-width="2.2"/>')
    c.text(430, 335, "G", size=14, color="#15803d", weight="700", anchor="middle")
    c.pill_badge((130 + jx) / 2, 260, "Null length l", bg="#eff6ff", border="#bfdbfe", fg="#1d4ed8", font_size=12, px=8, height=22)
    return c.save(out_path)


def make_nuclear_curve(kind: str, out_path: str) -> str:
    if kind == "decay":
        c = DiagramCanvas(720, 420, badge="Radioactive Decay Law: N = N₀ e^(-λt)")
        ax = AxesPlot(c, (48, 52, 624, 345), (0, 5), (0, 1.15), xlabel="Time (in half-lives T₁/₂)", ylabel="N / N₀")
        ax.plot_fn(lambda t: 0.5 ** t, 0, 4.8, color="#2563eb", width=3.2)
        for k, lbl in [(0, "N₀"), (1, "N₀/2"), (2, "N₀/4"), (3, "N₀/8")]:
            val = 0.5 ** k
            ax.xtick(k, f"{k}T" if k > 0 else "0", dashed_v=(k > 0))
            ax.ytick(val, lbl, dashed_h=True)
            ax.dot(k, val, color="#dc2626", r=4.8)
        return c.save(out_path)
    c = DiagramCanvas(720, 420, badge="Binding Energy per Nucleon vs Mass Number (A)")
    ax = AxesPlot(c, (48, 52, 624, 345), (0, 250), (0, 10), xlabel="Mass Number (A)", ylabel="BE / A (MeV)")
    pts = [(2, 1.1), (4, 7.1), (7, 5.6), (12, 7.7), (16, 8.0), (56, 8.8), (120, 8.5), (180, 7.9), (238, 7.6)]
    ax.plot_polyline(pts, color="#2563eb", width=3.0)
    ax.dot(4, 7.1, color="#dc2626", r=5, label="⁴He", dx=6, dy=-8)
    ax.dot(56, 8.8, color="#16a34a", r=5.5, label="⁵⁶Fe (Peak 8.8 MeV)", dx=8, dy=-12)
    ax.dot(238, 7.6, color="#d97706", r=5, label="²³⁸U", dx=-28, dy=-10)
    return c.save(out_path)


def make_raoult_curve(kind: str, out_path: str, show_spoiler: bool = False) -> str:
    if show_spoiler:
        title = "Ideal Solution (Raoult's Law)" if kind == "ideal" else f"{'Positive' if kind == 'pos' else 'Negative'} Deviation from Raoult's Law"
    else:
        title = "Vapour Pressure vs Mole Fraction (Binary Mixture)"
    c = DiagramCanvas(720, 420, badge=title)
    ax = AxesPlot(c, (52, 52, 616, 345), (0, 1.0), (0, 10), xlabel="Mole Fraction (x_B)", ylabel="Vapour Pressure (P)")
    p1_0, p2_0 = 4.2, 7.6
    # Ideal dashed lines
    ax.plot_polyline([(0, p1_0), (1, 0)], color="#94a3b8", width=1.8, dashed="5 4")
    ax.plot_polyline([(0, 0), (1, p2_0)], color="#94a3b8", width=1.8, dashed="5 4")
    ax.plot_polyline([(0, p1_0), (1, p2_0)], color="#94a3b8", width=2.0, dashed="5 4")
    bow = 0.0 if kind == "ideal" else (1.5 if kind == "pos" else -1.4)
    col = "#2563eb" if kind == "ideal" else ("#dc2626" if kind == "pos" else "#16a34a")
    ax.plot_fn(lambda x: p1_0 * (1 - x) + p2_0 * x + bow * 4 * x * (1 - x), 0, 1.0, color=col, width=3.2)
    ax.ytick(p1_0, "P₁°"); ax.xtick(1.0, "x_B = 1")
    c.text(ax.px1 + 6, ax.sy(p2_0), "P₂°", size=11.5, color="#334155", weight="700")
    return c.save(out_path)


def make_orbital_shape(orb: str, out_path: str) -> str:
    c = DiagramCanvas(680, 400, badge=f"Atomic Orbital Shape: {orb}")
    cx, cy = 340, 215
    c.add(f'<line x1="150" y1="{cy}" x2="530" y2="{cy}" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 4"/>')
    c.add(f'<line x1="{cx}" y1="65" x2="{cx}" y2="365" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 4"/>')
    o = orb.lower()
    if "s" == o or o.endswith("s"):
        c.add(f'<circle cx="{cx}" cy="{cy}" r="95" fill="url(#blueSphere)" stroke="#2563eb" stroke-width="2.6"/>')
    elif "dz2" in o:
        c.add(f'<ellipse cx="{cx}" cy="{cy-72}" rx="34" ry="70" fill="#dbeafe" stroke="#2563eb" stroke-width="2.4"/>')
        c.add(f'<ellipse cx="{cx}" cy="{cy+72}" rx="34" ry="70" fill="#dbeafe" stroke="#2563eb" stroke-width="2.4"/>')
        c.add(f'<ellipse cx="{cx}" cy="{cy}" rx="68" ry="20" fill="#fecaca" fill-opacity="0.7" stroke="#dc2626" stroke-width="2"/>')
    elif "dx2" in o:
        c.add(f'<ellipse cx="{cx}" cy="{cy-75}" rx="28" ry="70" fill="#dbeafe" stroke="#2563eb" stroke-width="2.2"/>')
        c.add(f'<ellipse cx="{cx}" cy="{cy+75}" rx="28" ry="70" fill="#dbeafe" stroke="#2563eb" stroke-width="2.2"/>')
        c.add(f'<ellipse cx="{cx-75}" cy="{cy}" rx="70" ry="28" fill="#fecaca" stroke="#dc2626" stroke-width="2.2"/>')
        c.add(f'<ellipse cx="{cx+75}" cy="{cy}" rx="70" ry="28" fill="#fecaca" stroke="#dc2626" stroke-width="2.2"/>')
    else:  # p dumbbell
        c.add(f'<ellipse cx="{cx-68}" cy="{cy}" rx="66" ry="34" fill="#dbeafe" stroke="#2563eb" stroke-width="2.4"/>')
        c.add(f'<ellipse cx="{cx+68}" cy="{cy}" rx="66" ry="34" fill="#fecaca" stroke="#dc2626" stroke-width="2.4"/>')
        c.text(cx - 68, cy + 5, "+", size=16, color="#1d4ed8", weight="700", anchor="middle")
        c.text(cx + 68, cy + 5, "-", size=18, color="#b91c1c", weight="700", anchor="middle")
        c.pill_badge(cx, 85, "Nodal Plane", bg="#ffffff", border="#cbd5e1", fg="#334155", font_size=11.5, px=8, height=20)
    return c.save(out_path)


def make_menstrual_cycle_diagram(highlight: Optional[str], out_path: str, show_spoiler: bool = False) -> str:
    c = DiagramCanvas(720, 430, badge="Human Menstrual Cycle: Ovarian & Pituitary Hormones")
    ax = AxesPlot(c, (48, 56, 624, 325), (1, 28), (0, 10), xlabel="Cycle Day", ylabel="Hormone Level")
    ax.xtick(1, "1"); ax.xtick(14, "14 (Ovulation)" if show_spoiler else "14", dashed_v=True); ax.xtick(28, "28")
    ax.plot_fn(lambda d: 1.5 + 7.2 * math.exp(-((d - 14.0) / 1.1) ** 2), 1, 28, color="#dc2626", width=3.0)
    ax.plot_fn(lambda d: 1.8 + 4.8 * math.exp(-((d - 12.8) / 2.2) ** 2) + 2.8 * math.exp(-((d - 21.5) / 3.2) ** 2), 1, 28, color="#2563eb", width=2.8)
    ax.plot_fn(lambda d: 0.7 + 5.8 * math.exp(-((d - 21.5) / 3.8) ** 2), 1, 28, color="#16a34a", width=2.8, dashed="6 3")
    if show_spoiler:
        c.legend_row([("#dc2626", "LH (Surge Day 14)"), ("#2563eb", "Estrogen"), ("#16a34a", "Progesterone (Luteal)")])
    else:
        c.legend_row([("#dc2626", "Hormone X (Pituitary surge)"), ("#2563eb", "Hormone Y (Ovarian)"), ("#16a34a", "Hormone Z (Luteal peak)")])
    return c.save(out_path)


def make_botany_diagram(kind: str, callouts: Dict[str, str], out_path: str, show_spoiler: bool = False) -> str:
    if kind in ("placentation_axile", "placentation_marginal", "placentation_parietal", "placentation_free_central"):
        name = kind.replace("placentation_", "").replace("_", " ").title()
        badge = f"Ovary T.S. — {name} Placentation" if show_spoiler else "Ovary Transverse Section (T.S.)"
        c = DiagramCanvas(680, 410, badge=badge)
        cx, cy, r = 340, 218, 118
        # Outer ovary wall ring
        c.add(f'<circle cx="{cx}" cy="{cy}" r="{r+10}" fill="#bbf7d0" stroke="#15803d" stroke-width="3"/>')
        c.add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#f0fdf4" stroke="#16a34a" stroke-width="2"/>')
        if kind == "placentation_axile":
            c.add(f'<circle cx="{cx}" cy="{cy}" r="14" fill="#86efac" stroke="#15803d" stroke-width="2"/>')
            for ang in (90, 210, 330):
                a = math.radians(ang)
                c.add(f'<line x1="{cx}" y1="{cy}" x2="{cx+r*math.cos(a):.1f}" y2="{cy+r*math.sin(a):.1f}" stroke="#15803d" stroke-width="2.6"/>')
            for ang in (30, 150, 270):
                a = math.radians(ang)
                c.add(f'<line x1="{cx+12*math.cos(a):.1f}" y1="{cy+12*math.sin(a):.1f}" x2="{cx+32*math.cos(a):.1f}" y2="{cy+32*math.sin(a):.1f}" stroke="#b45309" stroke-width="2.4"/>')
                c.add(f'<ellipse cx="{cx+38*math.cos(a):.1f}" cy="{cy+38*math.sin(a):.1f}" rx="15" ry="12" fill="#f59e0b" stroke="#92400e" stroke-width="2"/>')
        elif kind == "placentation_parietal":
            for ang in (0, 120, 240):
                a = math.radians(ang)
                c.add(f'<circle cx="{cx+r*math.cos(a):.1f}" cy="{cy+r*math.sin(a):.1f}" r="16" fill="#86efac" stroke="#15803d" stroke-width="1.8"/>')
                c.add(f'<circle cx="{cx+86*math.cos(a):.1f}" cy="{cy+86*math.sin(a):.1f}" r="14" fill="#f59e0b" stroke="#92400e" stroke-width="2"/>')
        elif kind == "placentation_free_central":
            c.add(f'<circle cx="{cx}" cy="{cy}" r="22" fill="#86efac" stroke="#15803d" stroke-width="2.2"/>')
            for ang in range(0, 360, 60):
                a = math.radians(ang)
                c.add(f'<line x1="{cx+20*math.cos(a):.1f}" y1="{cy+20*math.sin(a):.1f}" x2="{cx+36*math.cos(a):.1f}" y2="{cy+36*math.sin(a):.1f}" stroke="#b45309" stroke-width="2"/>')
                c.add(f'<circle cx="{cx+42*math.cos(a):.1f}" cy="{cy+42*math.sin(a):.1f}" r="11" fill="#f59e0b" stroke="#92400e" stroke-width="1.8"/>')
        else:  # marginal
            c.add(f'<path d="M {cx-r} {cy} C {cx-r+28} {cy-18} {cx-r+28} {cy+18} {cx-r} {cy}" fill="#86efac" stroke="#15803d" stroke-width="2"/>')
            c.add(f'<circle cx="{cx-r+34}" cy="{cy}" r="16" fill="#f59e0b" stroke="#92400e" stroke-width="2"/>')
        return c.save(out_path)

    # Vascular bundle: real xylem vessel rings + sieve tube polygons + cambium strip!
    if "vascular" in kind:
        sub = kind.replace("vascular_", "").replace("_", " ").title()
        c = DiagramCanvas(680, 410, badge=f"Plant Vascular Bundle ({sub})" if show_spoiler else "Plant Vascular Bundle (T.S.)")
        cx, cy = 340, 215
        if kind == "vascular_radial":
            for i in range(4):
                a1 = math.radians(i * 90)
                a2 = math.radians(i * 90 + 45)
                # Metaxylem inner, protoxylem outer (exarch root!)
                c.add(f'<circle cx="{cx+45*math.cos(a1):.1f}" cy="{cy+45*math.sin(a1):.1f}" r="16" fill="#fecaca" stroke="#dc2626" stroke-width="2.6"/>')
                c.add(f'<circle cx="{cx+76*math.cos(a1):.1f}" cy="{cy+76*math.sin(a1):.1f}" r="10" fill="#fecaca" stroke="#dc2626" stroke-width="2.2"/>')
                c.add(f'<circle cx="{cx+62*math.cos(a2):.1f}" cy="{cy+62*math.sin(a2):.1f}" r="18" fill="#dbeafe" stroke="#2563eb" stroke-width="2.2"/>')
            anchors = {"xylem": (cx + 55, cy, 555, 215), "phloem": (cx + 44, cy + 44, 555, 285)}
        else:
            c.add(f'<ellipse cx="{cx}" cy="{cy}" rx="88" ry="130" fill="#f8fafc" stroke="#475569" stroke-width="2.5"/>')
            # Top Phloem sieve cells cluster
            c.add(f'<path d="M {cx-64} {cy-18} A 65 86 0 0 1 {cx+64} {cy-18} Z" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2.2"/>')
            for px, py in [(cx-28, cy-42), (cx, cy-58), (cx+28, cy-42), (cx-14, cy-32), (cx+16, cy-32)]:
                c.add(f'<circle cx="{px}" cy="{py}" r="10" fill="#bfdbfe" stroke="#2563eb" stroke-width="1.5"/>')
            # Optional brick-shaped Cambium strip
            if "open" in kind:
                for bx in range(cx - 60, cx + 60, 24):
                    c.add(f'<rect x="{bx}" y="{cy-8}" width="22" height="16" fill="#fde047" stroke="#ca8a04" stroke-width="1.6"/>')
            # Bottom Xylem vessels (large Metaxylem upper, small Protoxylem lower - endarch stem!)
            for vx, vy, vr in [(cx-28, cy+34, 15), (cx+28, cy+34, 15), (cx, cy+52, 13), (cx-14, cy+80, 9), (cx+14, cy+80, 9)]:
                c.add(f'<circle cx="{vx}" cy="{vy}" r="{vr}" fill="#fecaca" stroke="#dc2626" stroke-width="2.8"/>')
                c.add(f'<circle cx="{vx}" cy="{vy}" r="{vr*0.45:.1f}" fill="#ffffff"/>')
            anchors = {"phloem": (cx, cy - 58, 540, 145), "cambium": (cx + 48, cy, 540, 215), "xylem": (cx + 28, cy + 34, 540, 285)}
        for part, lbl in callouts.items():
            if part in anchors:
                tx, ty, lx, ly = anchors[part]
                draw_callout(c, tx, ty, lx, ly, lbl, color="#dc2626")
        return c.save(out_path)

    # Cell division mitosis stages with real X-chromosomes / V-chromatids!
    c = DiagramCanvas(680, 410, badge=f"Cell Division — {kind.replace('_', ' ').title()}" if show_spoiler else "Mitotic Cell Division Stage")
    cx, cy = 340, 215
    c.add(f'<ellipse cx="{cx}" cy="{cy}" rx="175" ry="128" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2.8"/>')
    for px in (cx - 155, cx + 155):
        c.add(f'<circle cx="{px}" cy="{cy}" r="8" fill="#f59e0b" stroke="#92400e" stroke-width="1.8"/>')
    if "metaphase" in kind:
        for dy in (-60, -20, 20, 60):
            c.add(f'<line x1="{cx-155}" y1="{cy}" x2="{cx}" y2="{cy+dy}" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4 3"/>')
            c.add(f'<line x1="{cx+155}" y1="{cy}" x2="{cx}" y2="{cy+dy}" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4 3"/>')
            # Real X-shaped chromosome
            c.add(f'<path d="M {cx-9} {cy+dy-14} L {cx+9} {cy+dy+14} M {cx+9} {cy+dy-14} L {cx-9} {cy+dy+14}" stroke="#dc2626" stroke-width="4.5" stroke-linecap="round"/>')
            c.add(f'<circle cx="{cx}" cy="{cy+dy}" r="4.5" fill="#fde047" stroke="#0f172a" stroke-width="1.4"/>')
        if show_spoiler:
            c.pill_badge(cx, 370, "Chromosomes aligned at Equatorial Plate", bg="#ffffff", border="#bfdbfe", fg="#1d4ed8", font_size=12, px=10, height=22)
    else:
        for dy in (-48, 0, 48):
            c.add(f'<line x1="{cx-155}" y1="{cy}" x2="{cx-78}" y2="{cy+dy}" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4 3"/>')
            c.add(f'<line x1="{cx+155}" y1="{cy}" x2="{cx+78}" y2="{cy+dy}" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4 3"/>')
            c.add(f'<path d="M {cx-56} {cy+dy-12} L {cx-78} {cy+dy} L {cx-56} {cy+dy+12}" fill="none" stroke="#dc2626" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>')
            c.add(f'<circle cx="{cx-78}" cy="{cy+dy}" r="4" fill="#fde047" stroke="#0f172a" stroke-width="1.2"/>')
            c.add(f'<path d="M {cx+56} {cy+dy-12} L {cx+78} {cy+dy} L {cx+56} {cy+dy+12}" fill="none" stroke="#dc2626" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>')
            c.add(f'<circle cx="{cx+78}" cy="{cy+dy}" r="4" fill="#fde047" stroke="#0f172a" stroke-width="1.2"/>')
        if show_spoiler:
            c.pill_badge(cx, 370, "Sister chromatids separating to opposite poles", bg="#ffffff", border="#fecaca", fg="#b91c1c", font_size=12, px=10, height=22)
    return c.save(out_path)


def make_ac_or_shm_wave(mode: str, out_path: str) -> str:
    titles = {
        "ac_res": "Purely Resistive AC Circuit (V and I in Phase)",
        "ac_ind": "Purely Inductive AC Circuit (I lags V by π/2)",
        "ac_cap": "Purely Capacitive AC Circuit (I leads V by π/2)",
        "shm": "SHM Curves: x(t), v(t), and a(t)",
        "pendulum": "Simple Pendulum Restoring Force (F = -mg sin θ)",
    }
    c = DiagramCanvas(720, 410, badge=titles.get(mode, "Wave / AC Phase Relationship"))
    if mode == "pendulum":
        cx, top_y, L = 360, 75, 225
        th = math.radians(26)
        bx, by = cx + L * math.sin(th), top_y + L * math.cos(th)
        c.add(f'<line x1="{cx-70}" y1="{top_y}" x2="{cx+70}" y2="{top_y}" stroke="#334155" stroke-width="4" stroke-linecap="round"/>')
        c.add(f'<line x1="{cx}" y1="{top_y}" x2="{cx}" y2="{top_y+L+35}" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="5 4"/>')
        c.add(f'<line x1="{cx}" y1="{top_y}" x2="{bx:.1f}" y2="{by:.1f}" stroke="#1e293b" stroke-width="2.6"/>')
        c.add(f'<circle cx="{bx:.1f}" cy="{by:.1f}" r="22" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2.6"/>')
        c.text(bx, by + 5, "m", size=13, color="#1e3a8a", weight="700", anchor="middle")
        c.arrow(bx, by + 22, bx, by + 95, color="#dc2626", marker="arrowRed", width=2.6)
        c.text(bx + 12, by + 88, "mg", size=12.5, color="#b91c1c", weight="700")
        c.arrow(bx, by, bx - 52, by + 22, color="#16a34a", marker="arrowGreen", width=2.6)
        c.text(bx - 62, by + 18, "mg sin θ", size=12, color="#15803d", weight="700", anchor="end")
        c.text(cx + 18, top_y + 72, "θ", size=13, color="#1d4ed8", weight="700")
        return c.save(out_path)

    ax = AxesPlot(c, (48, 52, 624, 325), (0, 2 * math.pi), (-1.35, 1.35), xlabel="ωt", ylabel="Amplitude")
    ax.xtick(math.pi, "π"); ax.xtick(2 * math.pi, "2π")
    ax.plot_fn(math.sin, 0, 2 * math.pi, color="#2563eb", width=3.0)
    if mode == "ac_res":
        ax.plot_fn(lambda t: 0.72 * math.sin(t), 0, 2 * math.pi, color="#dc2626", width=2.8, dashed="6 3")
        c.legend_row([("#2563eb", "Voltage V"), ("#dc2626", "Current I (Phase = 0°)")])
    elif mode == "ac_ind":
        ax.plot_fn(lambda t: -0.78 * math.cos(t), 0, 2 * math.pi, color="#dc2626", width=2.8)
        c.legend_row([("#2563eb", "Voltage V = V₀ sin ωt"), ("#dc2626", "Current I (lags by π/2)")])
    elif mode == "ac_cap":
        ax.plot_fn(lambda t: 0.78 * math.cos(t), 0, 2 * math.pi, color="#16a34a", width=2.8)
        c.legend_row([("#2563eb", "Voltage V = V₀ sin ωt"), ("#16a34a", "Current I (leads by π/2)")])
    else:
        ax.plot_fn(lambda t: 0.8 * math.cos(t), 0, 2 * math.pi, color="#16a34a", width=2.6, dashed="6 3")
        ax.plot_fn(lambda t: -0.8 * math.sin(t), 0, 2 * math.pi, color="#dc2626", width=2.6)
        c.legend_row([("#2563eb", "x(t)"), ("#16a34a", "v(t)"), ("#dc2626", "a(t)")])
    return c.save(out_path)


def make_mirror_or_vector(mode: str, out_path: str) -> str:
    if "mirror" in mode:
        concave = "concave" in mode
        c = DiagramCanvas(720, 410, badge=f"{'Concave' if concave else 'Convex'} Mirror Ray Diagram")
        cy, px = 225, 490
        c.add(f'<line x1="60" y1="{cy}" x2="660" y2="{cy}" stroke="#475569" stroke-width="1.8"/>')
        if concave:
            c.add(f'<path d="M {px-22} {cy-105} Q {px+24} {cy} {px-22} {cy+105}" fill="none" stroke="#0284c7" stroke-width="4.5"/>')
            c.add(f'<circle cx="{px-105}" cy="{cy}" r="4" fill="#0f172a"/><text x="{px-105}" y="{cy+18}" text-anchor="middle" font-size="12" font-weight="700">F</text>')
            c.add(f'<circle cx="{px-210}" cy="{cy}" r="4" fill="#0f172a"/><text x="{px-210}" y="{cy+18}" text-anchor="middle" font-size="12" font-weight="700">C</text>')
            c.arrow(210, cy, 210, cy - 68, color="#dc2626", marker="arrowRed", width=3.0)
            c.arrow(210, cy - 68, px - 5, cy - 68, color="#2563eb", marker="arrowBlue", width=2.0)
            c.arrow(px - 5, cy - 68, 310, cy + 50, color="#2563eb", marker="arrowBlue", width=2.0)
        else:
            c.add(f'<path d="M {px+22} {cy-105} Q {px-24} {cy} {px+22} {cy+105}" fill="none" stroke="#0284c7" stroke-width="4.5"/>')
            c.add(f'<circle cx="{px+95}" cy="{cy}" r="4" fill="#0f172a"/><text x="{px+95}" y="{cy+18}" text-anchor="middle" font-size="12" font-weight="700">F</text>')
            c.arrow(220, cy, 220, cy - 68, color="#dc2626", marker="arrowRed", width=3.0)
            c.arrow(220, cy - 68, px - 14, cy - 68, color="#2563eb", marker="arrowBlue", width=2.0)
            c.arrow(px - 14, cy - 68, 340, cy - 155, color="#2563eb", marker="arrowBlue", width=2.0)
            c.add(f'<line x1="{px-14}" y1="{cy-68}" x2="{px+95}" y2="{cy}" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="4 4"/>')
        return c.save(out_path)
    # Vector triangle/parallelogram addition A + B = R
    c = DiagramCanvas(720, 410, badge="Vector Addition (Parallelogram / Triangle Law)")
    ox, oy = 185, 295
    c.arrow(ox, oy, ox + 260, oy, color="#2563eb", marker="arrowBlue", width=3.2)
    c.arrow(ox, oy, ox + 110, oy - 165, color="#16a34a", marker="arrowGreen", width=3.2)
    c.add(f'<line x1="{ox+260}" y1="{oy}" x2="{ox+370}" y2="{oy-165}" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="5 4"/>')
    c.add(f'<line x1="{ox+110}" y1="{oy-165}" x2="{ox+370}" y2="{oy-165}" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="5 4"/>')
    c.arrow(ox, oy, ox + 370, oy - 165, color="#dc2626", marker="arrowRed", width=3.5)
    c.text(ox + 130, oy + 24, "Vector A", size=13, color="#1d4ed8", weight="700", anchor="middle")
    c.text(ox + 42, oy - 85, "Vector B", size=13, color="#15803d", weight="700", anchor="end")
    c.pill_badge(ox + 220, oy - 102, "Resultant R = A + B", bg="#fef2f2", border="#fecaca", fg="#b91c1c", font_size=12, px=8, height=22)
    return c.save(out_path)

