"""Physics circuit, logic gate, optics, mechanics, electrostatics, and thermo SVG primitives."""

from __future__ import annotations
import math
from typing import List, Optional, Sequence, Tuple
from .svg_core import DiagramCanvas, esc


def _along_perp(x1: float, y1: float, x2: float, y2: float):
    dx, dy = x2 - x1, y2 - y1
    L = math.hypot(dx, dy) or 1.0
    ux, uy = dx / L, dy / L
    px, py = -uy, ux
    return L, ux, uy, px, py


def draw_wire(c: DiagramCanvas, pts: Sequence[Tuple[float, float]], color: str = "#1e293b", w: float = 2.4) -> None:
    d = "M " + " L ".join(f"{x:.1f} {y:.1f}" for x, y in pts)
    c.add(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>')


def draw_node(c: DiagramCanvas, x: float, y: float, label: str = "", dx: float = 0, dy: float = -12, r: float = 4.2, color: str = "#0f172a") -> None:
    c.add(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{color}"/>')
    if label:
        c.text(x + dx, y + dy, label, size=12.5, color="#0f172a", weight="700", anchor="middle")


def draw_resistor(
    c: DiagramCanvas,
    x1: float,
    y1: float,
    x2: float,
    y2: float,
    label: str = "",
    label_offset: float = -18,
    color: str = "#1e293b",
) -> None:
    L, ux, uy, px, py = _along_perp(x1, y1, x2, y2)
    zig_len = min(46.0, L * 0.62)
    lead = (L - zig_len) / 2.0
    sx, sy = x1 + ux * lead, y1 + uy * lead
    ex, ey = x2 - ux * lead, y2 - uy * lead
    c.add(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{sx:.1f}" y2="{sy:.1f}" stroke="{color}" stroke-width="2.4"/>')
    c.add(f'<line x1="{ex:.1f}" y1="{ey:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{color}" stroke-width="2.4"/>')
    pts = [(sx, sy)]
    n_peaks = 6
    for i in range(n_peaks):
        t = (i + 0.5) / n_peaks
        amp = 8.5 if i % 2 == 0 else -8.5
        qx = sx + ux * zig_len * t + px * amp
        qy = sy + uy * zig_len * t + py * amp
        pts.append((qx, qy))
    pts.append((ex, ey))
    d = "M " + " L ".join(f"{x:.1f} {y:.1f}" for x, y in pts)
    c.add(f'<path d="{d}" fill="none" stroke="#dc2626" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>')
    if label:
        mx, my = (x1 + x2) / 2 + px * label_offset, (y1 + y2) / 2 + py * label_offset
        c.pill_badge(mx, my, label, bg="#ffffff", border="#fecaca", fg="#991b1b", font_size=11.5, px=7, height=20)


def draw_capacitor(
    c: DiagramCanvas,
    x1: float,
    y1: float,
    x2: float,
    y2: float,
    label: str = "",
    label_offset: float = -22,
    color: str = "#1e293b",
) -> None:
    L, ux, uy, px, py = _along_perp(x1, y1, x2, y2)
    gap = 9.0
    lead = (L - gap) / 2.0
    ax, ay = x1 + ux * lead, y1 + uy * lead
    bx, by = x2 - ux * lead, y2 - uy * lead
    c.add(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{ax:.1f}" y2="{ay:.1f}" stroke="{color}" stroke-width="2.4"/>')
    c.add(f'<line x1="{bx:.1f}" y1="{by:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{color}" stroke-width="2.4"/>')
    ph = 15.0
    c.add(f'<line x1="{ax - px * ph:.1f}" y1="{ay - py * ph:.1f}" x2="{ax + px * ph:.1f}" y2="{ay + py * ph:.1f}" stroke="#2563eb" stroke-width="3.2" stroke-linecap="round"/>')
    c.add(f'<line x1="{bx - px * ph:.1f}" y1="{by - py * ph:.1f}" x2="{bx + px * ph:.1f}" y2="{by + py * ph:.1f}" stroke="#2563eb" stroke-width="3.2" stroke-linecap="round"/>')
    if label:
        mx, my = (x1 + x2) / 2 + px * label_offset, (y1 + y2) / 2 + py * label_offset
        c.pill_badge(mx, my, label, bg="#ffffff", border="#bfdbfe", fg="#1d4ed8", font_size=11.5, px=7, height=20)


def draw_battery(
    c: DiagramCanvas,
    x1: float,
    y1: float,
    x2: float,
    y2: float,
    label: str = "",
    label_offset: float = -22,
    color: str = "#1e293b",
) -> None:
    """Positive long plate near (x1,y1), negative short thick plate near (x2,y2)."""
    L, ux, uy, px, py = _along_perp(x1, y1, x2, y2)
    gap = 10.0
    lead = (L - gap) / 2.0
    ax, ay = x1 + ux * lead, y1 + uy * lead
    bx, by = x2 - ux * lead, y2 - uy * lead
    c.add(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{ax:.1f}" y2="{ay:.1f}" stroke="{color}" stroke-width="2.4"/>')
    c.add(f'<line x1="{bx:.1f}" y1="{by:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{color}" stroke-width="2.4"/>')
    c.add(f'<line x1="{ax - px * 16:.1f}" y1="{ay - py * 16:.1f}" x2="{ax + px * 16:.1f}" y2="{ay + py * 16:.1f}" stroke="#0f172a" stroke-width="2.6" stroke-linecap="round"/>')
    c.add(f'<line x1="{bx - px * 9:.1f}" y1="{by - py * 9:.1f}" x2="{bx + px * 9:.1f}" y2="{by + py * 9:.1f}" stroke="#0f172a" stroke-width="4.2" stroke-linecap="round"/>')
    c.text(ax - ux * 10 - px * 14, ay - uy * 10 - py * 14 + 4, "+", size=12, color="#dc2626", weight="700", anchor="middle")
    if label:
        mx, my = (x1 + x2) / 2 + px * label_offset, (y1 + y2) / 2 + py * label_offset
        c.pill_badge(mx, my, label, bg="#fefce8", border="#fde047", fg="#854d0e", font_size=11.5, px=7, height=20)


def draw_diode(
    c: DiagramCanvas,
    x1: float,
    y1: float,
    x2: float,
    y2: float,
    label: str = "",
    zener: bool = False,
    ideal_color: str = "#7c3aed",
) -> None:
    L, ux, uy, px, py = _along_perp(x1, y1, x2, y2)
    tri_h = 20.0
    lead = (L - tri_h) / 2.0
    ax, ay = x1 + ux * lead, y1 + uy * lead
    bx, by = x2 - ux * lead, y2 - uy * lead
    c.add(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{ax:.1f}" y2="{ay:.1f}" stroke="#1e293b" stroke-width="2.4"/>')
    c.add(f'<line x1="{bx:.1f}" y1="{by:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="#1e293b" stroke-width="2.4"/>')
    p1 = (ax + px * 11, ay + py * 11)
    p2 = (ax - px * 11, ay - py * 11)
    c.add(f'<polygon points="{p1[0]:.1f},{p1[1]:.1f} {p2[0]:.1f},{p2[1]:.1f} {bx:.1f},{by:.1f}" fill="#ede9fe" stroke="{ideal_color}" stroke-width="2.4" stroke-linejoin="round"/>')
    c.add(f'<line x1="{bx - px * 12:.1f}" y1="{by - py * 12:.1f}" x2="{bx + px * 12:.1f}" y2="{by + py * 12:.1f}" stroke="{ideal_color}" stroke-width="3" stroke-linecap="round"/>')
    if zener:
        c.add(f'<line x1="{bx - px * 12:.1f}" y1="{by - py * 12:.1f}" x2="{bx - px * 15 - ux * 5:.1f}" y2="{by - py * 15 - uy * 5:.1f}" stroke="{ideal_color}" stroke-width="2.5"/>')
        c.add(f'<line x1="{bx + px * 12:.1f}" y1="{by + py * 12:.1f}" x2="{bx + px * 15 + ux * 5:.1f}" y2="{by + py * 15 + uy * 5:.1f}" stroke="{ideal_color}" stroke-width="2.5"/>')
    if label:
        mx, my = (x1 + x2) / 2 - px * 22, (y1 + y2) / 2 - py * 22
        c.pill_badge(mx, my, label, bg="#ffffff", border="#ddd6fe", fg="#5b21b6", font_size=11, px=6, height=19)


def draw_logic_gate(
    c: DiagramCanvas,
    gate_type: str,
    cx: float,
    cy: float,
    inputs: Sequence[str] = (),
    out_label: str = "",
    scale: float = 1.0,
) -> Tuple[Tuple[float, float], Tuple[float, float], Tuple[float, float]]:
    """Draws IEEE standard AND, OR, NOT, NAND, NOR, XOR, XNOR centered at (cx, cy).
    Returns ((in1_x, in1_y), (in2_x, in2_y), (out_x, out_y))."""
    g = gate_type.upper()
    w = 64 * scale
    h = 48 * scale
    x0, y0 = cx - w / 2, cy - h / 2
    bubble = g in ("NOT", "NAND", "NOR", "XNOR")
    in_x = x0 - 24 * scale
    out_x = cx + w / 2 + (10 * scale if bubble else 0) + 24 * scale

    if g == "NOT":
        p_in = (x0, cy)
        c.add(f'<line x1="{in_x:.1f}" y1="{cy:.1f}" x2="{x0:.1f}" y2="{cy:.1f}" stroke="#1e293b" stroke-width="2.3"/>')
        c.add(f'<polygon points="{x0:.1f},{y0:.1f} {x0:.1f},{y0 + h:.1f} {x0 + w:.1f},{cy:.1f}" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2.5" stroke-linejoin="round"/>')
        if inputs:
            c.text(in_x - 6, cy + 4, inputs[0], size=12.5, color="#0f172a", weight="700", anchor="end")
        p1 = p2 = (in_x, cy)
    else:
        y1, y2 = cy - h * 0.27, cy + h * 0.27
        c.add(f'<line x1="{in_x:.1f}" y1="{y1:.1f}" x2="{x0 + (6*scale if g in ("OR","NOR","XOR","XNOR") else 0):.1f}" y2="{y1:.1f}" stroke="#1e293b" stroke-width="2.3"/>')
        c.add(f'<line x1="{in_x:.1f}" y1="{y2:.1f}" x2="{x0 + (6*scale if g in ("OR","NOR","XOR","XNOR") else 0):.1f}" y2="{y2:.1f}" stroke="#1e293b" stroke-width="2.3"/>')
        if len(inputs) >= 1:
            c.text(in_x - 6, y1 + 4, inputs[0], size=12.5, color="#0f172a", weight="700", anchor="end")
        if len(inputs) >= 2:
            c.text(in_x - 6, y2 + 4, inputs[1], size=12.5, color="#0f172a", weight="700", anchor="end")
        p1, p2 = (in_x, y1), (in_x, y2)

        if g in ("AND", "NAND"):
            mid_x = x0 + w * 0.45
            d = (
                f"M {x0:.1f} {y0:.1f} L {mid_x:.1f} {y0:.1f} "
                f"A {w * 0.55:.1f} {h / 2:.1f} 0 0 1 {mid_x:.1f} {y0 + h:.1f} "
                f"L {x0:.1f} {y0 + h:.1f} Z"
            )
            c.add(f'<path d="{d}" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2.5" stroke-linejoin="round"/>')
        elif g in ("OR", "NOR", "XOR", "XNOR"):
            d = (
                f"M {x0:.1f} {y0:.1f} Q {x0 + w * 0.55:.1f} {y0:.1f} {x0 + w:.1f} {cy:.1f} "
                f"Q {x0 + w * 0.55:.1f} {y0 + h:.1f} {x0:.1f} {y0 + h:.1f} "
                f"Q {x0 + w * 0.22:.1f} {cy:.1f} {x0:.1f} {y0:.1f} Z"
            )
            c.add(f'<path d="{d}" fill="#f0fdf4" stroke="#15803d" stroke-width="2.5" stroke-linejoin="round"/>')
            if g in ("XOR", "XNOR"):
                xd = f"M {x0 - 8 * scale:.1f} {y0:.1f} Q {x0 + w * 0.12:.1f} {cy:.1f} {x0 - 8 * scale:.1f} {y0 + h:.1f}"
                c.add(f'<path d="{xd}" fill="none" stroke="#15803d" stroke-width="2.4" stroke-linecap="round"/>')

    tip_x = x0 + w
    if bubble:
        bx = tip_x + 5.5 * scale
        c.add(f'<circle cx="{bx:.1f}" cy="{cy:.1f}" r="{5 * scale:.1f}" fill="#ffffff" stroke="#dc2626" stroke-width="2.3"/>')
        line_start = bx + 5 * scale
    else:
        line_start = tip_x
    c.add(f'<line x1="{line_start:.1f}" y1="{cy:.1f}" x2="{out_x:.1f}" y2="{cy:.1f}" stroke="#1e293b" stroke-width="2.3"/>')
    if out_label:
        c.text(out_x + 6, cy + 4, out_label, size=12.5, color="#dc2626", weight="700", anchor="start")
    c.text(cx - (4 * scale if g == "NOT" else 0), cy + 4, g, size=10.5 * scale, color="#334155", weight="700", anchor="middle")
    return (p1, p2, (out_x, cy))


def draw_pulley(c: DiagramCanvas, cx: float, cy: float, r: float = 24, ceiling_mount: bool = True) -> None:
    if ceiling_mount:
        c.add(f'<line x1="{cx - 40:.1f}" y1="{cy - r - 28:.1f}" x2="{cx + 40:.1f}" y2="{cy - r - 28:.1f}" stroke="#334155" stroke-width="4" stroke-linecap="round"/>')
        for k in range(-36, 38, 12):
            c.add(f'<line x1="{cx + k:.1f}" y1="{cy - r - 28:.1f}" x2="{cx + k - 6:.1f}" y2="{cy - r - 36:.1f}" stroke="#64748b" stroke-width="1.5"/>')
        c.add(f'<line x1="{cx:.1f}" y1="{cy - r - 28:.1f}" x2="{cx:.1f}" y2="{cy:.1f}" stroke="#475569" stroke-width="4"/>')
    c.add(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r}" fill="#e2e8f0" stroke="#334155" stroke-width="2.6"/>')
    c.add(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="4.5" fill="#0f172a"/>')


def draw_block(
    c: DiagramCanvas,
    cx: float,
    cy: float,
    w: float = 64,
    h: float = 48,
    label: str = "",
    fill: str = "#dbeafe",
    stroke: str = "#1d4ed8",
) -> None:
    c.add(
        f'<rect x="{cx - w / 2:.1f}" y="{cy - h / 2:.1f}" width="{w:.1f}" height="{h:.1f}" '
        f'rx="6" fill="{fill}" stroke="{stroke}" stroke-width="2.4"/>'
    )
    if label:
        c.text(cx, cy + 5, label, size=13, color="#0f172a", weight="700", anchor="middle")


def draw_spring_h(c: DiagramCanvas, x1: float, y: float, x2: float, coils: int = 7, amp: float = 9.0, color: str = "#475569") -> None:
    lead = 14.0
    sx, ex = x1 + lead, x2 - lead
    c.add(f'<line x1="{x1:.1f}" y1="{y:.1f}" x2="{sx:.1f}" y2="{y:.1f}" stroke="{color}" stroke-width="2.2"/>')
    c.add(f'<line x1="{ex:.1f}" y1="{y:.1f}" x2="{x2:.1f}" y2="{y:.1f}" stroke="{color}" stroke-width="2.2"/>')
    pts = [(sx, y)]
    for i in range(coils):
        px = sx + (ex - sx) * (i + 0.5) / coils
        py = y + (amp if i % 2 == 0 else -amp)
        pts.append((px, py))
    pts.append((ex, y))
    d = "M " + " L ".join(f"{x:.1f} {y0:.1f}" for x, y0 in pts)
    c.add(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="2.2" stroke-linejoin="round"/>')


def draw_lens(c: DiagramCanvas, cx: float, cy: float, half_h: float = 95, convex: bool = True, label: str = "") -> None:
    if convex:
        d = f"M {cx:.1f} {cy - half_h:.1f} Q {cx + 28:.1f} {cy:.1f} {cx:.1f} {cy + half_h:.1f} Q {cx - 28:.1f} {cy:.1f} {cx:.1f} {cy - half_h:.1f} Z"
    else:
        d = f"M {cx - 14:.1f} {cy - half_h:.1f} L {cx + 14:.1f} {cy - half_h:.1f} Q {cx + 4:.1f} {cy:.1f} {cx + 14:.1f} {cy + half_h:.1f} L {cx - 14:.1f} {cy + half_h:.1f} Q {cx - 4:.1f} {cy:.1f} {cx - 14:.1f} {cy - half_h:.1f} Z"
    c.add(f'<path d="{d}" fill="#bae6fd" fill-opacity="0.45" stroke="#0284c7" stroke-width="2.4"/>')
    c.add(f'<line x1="{cx:.1f}" y1="{cy - half_h - 6:.1f}" x2="{cx:.1f}" y2="{cy + half_h + 6:.1f}" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4 4"/>')
    if label:
        c.pill_badge(cx, cy + half_h + 22, label, bg="#ffffff", border="#bae6fd", fg="#0369a1", font_size=11.5, px=8, height=20)
