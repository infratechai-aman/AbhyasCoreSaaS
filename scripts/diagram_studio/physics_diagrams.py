"""High-clarity Hydrogen-style Physics diagram generators (parametric & concept)."""

from __future__ import annotations
import math
from typing import List, Optional, Sequence, Tuple
from .svg_core import DiagramCanvas, AxesPlot
from .physics_lib import (
    draw_wire, draw_node, draw_resistor, draw_capacitor, draw_battery,
    draw_diode, draw_logic_gate, draw_pulley, draw_block, draw_spring_h, draw_lens,
)


def make_vt_graph(segments: Sequence[Tuple[float, float, float, float]], out_path: str, badge: str = "Velocity-Time Graph", highlight_area: bool = False) -> str:
    """segments: [(t1, v1, t2, v2), ...] piecewise linear v(t) graph."""
    t_max = max(max(s[0], s[2]) for s in segments)
    v_vals = [s[1] for s in segments] + [s[3] for s in segments] + [0.0]
    v_min, v_max = min(v_vals), max(v_vals)
    pad_v = max(2.0, (v_max - v_min) * 0.22)
    ymin = min(0.0, v_min - pad_v * 0.4)
    ymax = max(4.0, v_max + pad_v * 0.6)

    c = DiagramCanvas(720, 420, badge=badge)
    ax = AxesPlot(c, (40, 52, 640, 345), (0, t_max * 1.12), (ymin, ymax), xlabel="t (s)", ylabel="v (m/s)")

    pts: List[Tuple[float, float]] = [(segments[0][0], segments[0][1])]
    for s in segments:
        pts.append((s[2], s[3]))

    if highlight_area:
        # Shade between curve and v=0
        for s in segments:
            t1, v1, t2, v2 = s
            poly = [(t1, 0), (t1, v1), (t2, v2), (t2, 0)]
            col = "#22c55e" if (v1 + v2) >= 0 else "#ef4444"
            ax.plot_polyline(poly, color="none", width=0, close=True, fill=col, fill_opacity=0.22)

    ax.plot_polyline(pts, color="#2563eb", width=3.2)

    seen_t = set()
    seen_v = set()
    for t_val, v_val in pts:
        if t_val not in seen_t and t_val != 0:
            ax.xtick(t_val, f"{t_val:g}", dashed_v=True)
            seen_t.add(t_val)
        if v_val not in seen_v and v_val != 0:
            ax.ytick(v_val, f"{v_val:g}", dashed_h=True)
            seen_v.add(v_val)
        ax.dot(t_val, v_val, color="#dc2626", r=4.8)

    return c.save(out_path)


def make_at_graph(segments: Sequence[Tuple[float, float, float, float]], out_path: str, badge: str = "Acceleration-Time Graph") -> str:
    t_max = max(max(s[0], s[2]) for s in segments)
    a_vals = [s[1] for s in segments] + [s[3] for s in segments] + [0.0]
    a_min, a_max = min(a_vals), max(a_vals)
    pad = max(1.5, (a_max - a_min) * 0.25)

    c = DiagramCanvas(720, 420, badge=badge)
    ax = AxesPlot(c, (40, 52, 640, 345), (0, t_max * 1.12), (min(0.0, a_min - pad * 0.5), max(3.0, a_max + pad * 0.6)), xlabel="t (s)", ylabel="a (m/s^2)")
    pts = [(segments[0][0], segments[0][1])] + [(s[2], s[3]) for s in segments]
    for s in segments:
        t1, a1, t2, a2 = s
        col = "#3b82f6" if (a1 + a2) >= 0 else "#ef4444"
        ax.plot_polyline([(t1, 0), (t1, a1), (t2, a2), (t2, 0)], color="none", width=0, close=True, fill=col, fill_opacity=0.20)
    ax.plot_polyline(pts, color="#7c3aed", width=3.2)
    for t_val, a_val in pts:
        if t_val != 0:
            ax.xtick(t_val, f"{t_val:g}", dashed_v=True)
        if a_val != 0:
            ax.ytick(a_val, f"{a_val:g}", dashed_h=True)
        ax.dot(t_val, a_val, color="#7c3aed", r=4.5)
    return c.save(out_path)


def make_fx_graph(segments: Sequence[Tuple[float, float, float, float]], out_path: str, badge: str = "Force-Displacement Graph") -> str:
    x_max = max(max(s[0], s[2]) for s in segments)
    f_vals = [s[1] for s in segments] + [s[3] for s in segments] + [0.0]
    f_min, f_max = min(f_vals), max(f_vals)
    pad = max(3.0, (f_max - f_min) * 0.25)

    c = DiagramCanvas(720, 420, badge=badge)
    ax = AxesPlot(c, (40, 52, 640, 345), (0, x_max * 1.12), (min(0.0, f_min - pad * 0.45), max(5.0, f_max + pad * 0.55)), xlabel="x (m)", ylabel="F (N)")
    pts = [(segments[0][0], segments[0][1])] + [(s[2], s[3]) for s in segments]
    for s in segments:
        x1, f1, x2, f2 = s
        col = "#10b981" if (f1 + f2) >= 0 else "#ef4444"
        ax.plot_polyline([(x1, 0), (x1, f1), (x2, f2), (x2, 0)], color="none", width=0, close=True, fill=col, fill_opacity=0.22)
    ax.plot_polyline(pts, color="#059669", width=3.2)
    seen_x, seen_f = set(), set()
    for xv, fv in pts:
        if xv != 0 and xv not in seen_x:
            ax.xtick(xv, f"{xv:g}", dashed_v=True); seen_x.add(xv)
        if fv != 0 and fv not in seen_f:
            ax.ytick(fv, f"{fv:g}", dashed_h=True); seen_f.add(fv)
        ax.dot(xv, fv, color="#059669", r=4.5)
    return c.save(out_path)


def make_option_curve(kind: str, out_path: str, xlabel: str = "t", ylabel: str = "v", title: str = "") -> str:
    """Compact 320x220 crisp graph for <option image='...'> graph-matching questions."""
    c = DiagramCanvas(320, 220, badge=title, grid=True)
    ax = AxesPlot(c, (16, 16 if not title else 42, 288, 188 if not title else 166), (0, 10), (-4 if "osc" in kind or "signed" in kind else 0, 10), xlabel=xlabel, ylabel=ylabel)
    if kind == "linear_inc":
        ax.plot_fn(lambda x: 0.85 * x, 0, 9.5, color="#2563eb", width=3.0)
    elif kind == "linear_dec":
        ax.plot_fn(lambda x: 8.5 - 0.8 * x, 0, 9.5, color="#2563eb", width=3.0)
    elif kind == "const_pos":
        ax.plot_fn(lambda x: 5.5, 0, 9.5, color="#2563eb", width=3.0)
    elif kind == "parabola_up":
        ax.plot_fn(lambda x: 0.095 * x * x, 0, 9.5, color="#2563eb", width=3.0)
    elif kind == "parabola_down":
        ax.plot_fn(lambda x: 8.5 - 0.09 * x * x, 0, 9.5, color="#2563eb", width=3.0)
    elif kind == "inv_sq_sphere":
        # Solid non-conducting sphere E(r) vs r/R: linear then 1/r^2
        ax.xtick(3.5, "R", dashed_v=True)
        ax.plot_fn(lambda x: 8.2 * (x / 3.5), 0, 3.5, color="#2563eb", width=3.0)
        ax.plot_fn(lambda x: 8.2 * (3.5 / x) ** 2, 3.5, 9.5, color="#2563eb", width=3.0)
    elif kind == "hollow_sphere":
        ax.xtick(3.5, "R", dashed_v=True)
        ax.plot_fn(lambda x: 0.15, 0, 3.5, color="#2563eb", width=3.0)
        ax.plot_fn(lambda x: 8.2 * (3.5 / x) ** 2, 3.5, 9.5, color="#2563eb", width=3.0)
    elif kind == "const_then_inv":
        ax.xtick(3.5, "R", dashed_v=True)
        ax.plot_fn(lambda x: 7.5, 0, 3.5, color="#2563eb", width=3.0)
        ax.plot_fn(lambda x: 7.5 * (3.5 / x), 3.5, 9.5, color="#2563eb", width=3.0)
    elif kind == "exp_decay":
        ax.plot_fn(lambda x: 8.5 * math.exp(-0.35 * x), 0, 9.5, color="#2563eb", width=3.0)
    elif kind == "sine_signed":
        ax.plot_fn(lambda x: 3.2 * math.sin(0.9 * x), 0, 9.5, color="#2563eb", width=3.0)
    elif kind == "step_pos_neg_signed":
        ax.plot_polyline([(0, 2.8), (4.5, 2.8), (4.5, -2.8), (9.0, -2.8)], color="#2563eb", width=3.0)
    elif kind == "piecewise_xt_v":
        ax.plot_polyline([(0, 6.0), (4.5, 6.0), (4.5, 0), (9.0, 0)], color="#2563eb", width=3.0)
    return c.save(out_path)


def make_projectile_diagram(u: float, theta_deg: int, out_path: str, badge: str = "Projectile Trajectory") -> str:
    c = DiagramCanvas(720, 420, badge=badge)
    ax = AxesPlot(c, (40, 52, 640, 345), (0, 12), (0, 7.5), xlabel="x (Horizontal)", ylabel="y (Height)")
    th = math.radians(theta_deg)
    # Normalized range = 10, peak = 4.5 * sin(th)/0.85
    peak_y = min(6.2, max(2.2, 5.8 * math.sin(th)))
    range_x = 10.0
    ax.plot_fn(lambda x: peak_y * (1 - ((x - 5.0) / 5.0) ** 2), 0, 10.0, color="#2563eb", width=3.0)
    ax.xtick(5.0, "R / 2", dashed_v=True)
    ax.xtick(10.0, "R")
    ax.ytick(peak_y, "H_max", dashed_h=True)
    # Initial velocity vector
    vx, vy = 2.6 * math.cos(th), 2.6 * math.sin(th)
    c.arrow(ax.sx(0), ax.sy(0), ax.sx(vx), ax.sy(vy), color="#dc2626", marker="arrowRed", width=2.8)
    c.pill_badge(ax.sx(vx) + 46, ax.sy(vy) - 10, f"u = {u:g} m/s", bg="#fef2f2", border="#fecaca", fg="#b91c1c", font_size=12, px=8, height=22)
    c.pill_badge(ax.sx(1.5), ax.sy(0.45), f"θ = {theta_deg}°", bg="#ffffff", border="#cbd5e1", fg="#1e293b", font_size=12, px=8, height=20)
    return c.save(out_path)


def make_atwood_pulley(m1: float, m2: float, out_path: str, show_fbd: bool = False) -> str:
    c = DiagramCanvas(680, 440, badge="Atwood Machine (Ideal Pulley & String)")
    cx, py = 340, 115
    draw_pulley(c, cx, py, r=32, ceiling_mount=True)
    # Rope left & right
    lx, rx = cx - 32, cx + 32
    y_m1 = 275 if m1 >= m2 else 235
    y_m2 = 235 if m1 >= m2 else 275
    draw_wire(c, [(lx, py), (lx, y_m1 - 28)], color="#475569", w=2.6)
    draw_wire(c, [(rx, py), (rx, y_m2 - 28)], color="#475569", w=2.6)
    draw_block(c, lx, y_m1, w=68, h=56, label=f"{m1:g} kg", fill="#dbeafe", stroke="#1d4ed8")
    draw_block(c, rx, y_m2, w=68, h=56, label=f"{m2:g} kg", fill="#fee2e2", stroke="#dc2626")
    if show_fbd:
        c.arrow(lx, y_m1 - 28, lx, y_m1 - 76, color="#16a34a", marker="arrowGreen", width=2.5)
        c.text(lx - 14, y_m1 - 56, "T", size=13, color="#15803d", weight="700", anchor="end")
        c.arrow(lx, y_m1 + 28, lx, y_m1 + 82, color="#dc2626", marker="arrowRed", width=2.5)
        c.text(lx - 14, y_m1 + 72, f"{m1:g}g", size=13, color="#b91c1c", weight="700", anchor="end")
        c.arrow(rx, y_m2 - 28, rx, y_m2 - 76, color="#16a34a", marker="arrowGreen", width=2.5)
        c.text(rx + 14, y_m2 - 56, "T", size=13, color="#15803d", weight="700")
        c.arrow(rx, y_m2 + 28, rx, y_m2 + 82, color="#dc2626", marker="arrowRed", width=2.5)
        c.text(rx + 14, y_m2 + 72, f"{m2:g}g", size=13, color="#b91c1c", weight="700")
    c.text(340, 410, "Light inextensible string • Frictionless pulley (g = 10 m/s²)", size=12, color="#64748b", anchor="middle")
    return c.save(out_path)


def make_table_pulley(m_top: float, m_hang: float, mu: float, out_path: str) -> str:
    c = DiagramCanvas(720, 420, badge="Block-Pulley System on Rough Table")
    # Table surface
    c.add('<rect x="110" y="185" width="380" height="22" rx="4" fill="#e2e8f0" stroke="#475569" stroke-width="2"/>')
    c.add('<rect x="140" y="207" width="18" height="170" fill="#cbd5e1" stroke="#64748b" stroke-width="1.5"/>')
    c.add('<rect x="440" y="207" width="18" height="170" fill="#cbd5e1" stroke="#64748b" stroke-width="1.5"/>')
    # Pulley at corner (495, 178)
    draw_pulley(c, 502, 178, r=18, ceiling_mount=False)
    c.add('<line x1="485" y1="192" x2="502" y2="178" stroke="#334155" stroke-width="4"/>')
    # Block on table
    draw_block(c, 250, 157, w=78, h=54, label=f"{m_top:g} kg", fill="#dbeafe", stroke="#1d4ed8")
    draw_wire(c, [(289, 160), (502, 160)], color="#334155", w=2.5)
    draw_wire(c, [(520, 178), (520, 275)], color="#334155", w=2.5)
    draw_block(c, 520, 302, w=66, h=54, label=f"{m_hang:g} kg", fill="#fee2e2", stroke="#dc2626")
    c.pill_badge(315, 228, f"μ = {mu:g}", bg="#fef3c7", border="#fcd34d", fg="#92400e", font_size=12.5, px=10, height=24)
    return c.save(out_path)


def make_incline_block(m: float, theta: int, mu: Optional[float], out_path: str) -> str:
    c = DiagramCanvas(720, 420, badge="Block on Inclined Plane")
    # Wedge triangle
    x1, y1 = 150, 350
    x2, y2 = 570, 350
    h = min(210, (x2 - x1) * math.tan(math.radians(theta)))
    x3, y3 = 570, 350 - h
    c.add(f'<polygon points="{x1},{y1} {x2},{y2} {x3},{y3:.1f}" fill="#f1f5f9" stroke="#334155" stroke-width="2.6" stroke-linejoin="round"/>')
    c.text(x1 + 65, y1 - 12, f"θ = {theta}°", size=13.5, color="#1d4ed8", weight="700")
    # Block centered along hypotenuse
    mx, my = (x1 + x3) / 2, (y1 + y3) / 2
    dx, dy = x3 - x1, y3 - y1
    ang = math.degrees(math.atan2(dy, dx))
    bw, bh = 72, 46
    nx, ny = math.sin(math.radians(abs(ang))), math.cos(math.radians(abs(ang)))
    bcx = mx - nx * (bh / 2)
    bcy = my - ny * (bh / 2)
    c.add(
        f'<g transform="translate({bcx:.1f}, {bcy:.1f}) rotate({ang:.2f})">'
        f'<rect x="{-bw/2}" y="{-bh/2}" width="{bw}" height="{bh}" rx="6" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2.4"/>'
        f'<text x="0" y="5" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">{m:g} kg</text>'
        f'</g>'
    )
    if mu is not None:
        c.pill_badge(480, 125, f"μ = {mu:g}" if mu > 0 else "Smooth (μ = 0)", bg="#fef3c7" if mu > 0 else "#f0fdf4", border="#fcd34d" if mu > 0 else "#86efac", fg="#92400e" if mu > 0 else "#166534", font_size=12.5, px=10, height=24)
    return c.save(out_path)


def make_pv_cycle(shape: str, p1: float, p2: float, v1: float, v2: float, clockwise: bool, out_path: str, badge: str = "Thermodynamic Cyclic Process (P-V Diagram)") -> str:
    c = DiagramCanvas(720, 420, badge=badge)
    ax = AxesPlot(c, (44, 52, 632, 345), (0, max(v1, v2) * 1.35), (0, max(p1, p2) * 1.35), xlabel="V (L / m³)", ylabel="P (kPa / atm)")
    ax.xtick(v1, f"{v1:g}", dashed_v=True)
    ax.xtick(v2, f"{v2:g}", dashed_v=True)
    ax.ytick(p1, f"{p1:g}", dashed_h=True)
    ax.ytick(p2, f"{p2:g}", dashed_h=True)

    if shape == "rectangle":
        pts = [(v1, p1), (v2, p1), (v2, p2), (v1, p2)]
        ax.plot_polyline(pts, color="#2563eb", width=3.0, close=True, fill="#3b82f6", fill_opacity=0.18)
        labels = [("A", v1, p1, -14, 14), ("B", v2, p1, 10, 14), ("C", v2, p2, 10, -10), ("D", v1, p2, -14, -10)]
        if clockwise:
            labels = [("D", v1, p1, -14, 14), ("C", v2, p1, 10, 14), ("B", v2, p2, 10, -10), ("A", v1, p2, -14, -10)]
        for ch, vx, px, dx, dy in labels:
            ax.dot(vx, px, color="#dc2626", r=4.8, label=ch, dx=dx, dy=dy)
        # Direction arrows on top & bottom edges
        mid_v = (v1 + v2) / 2
        if clockwise:
            c.arrow(ax.sx(mid_v - 0.15 * (v2 - v1)), ax.sy(p2), ax.sx(mid_v + 0.15 * (v2 - v1)), ax.sy(p2), color="#dc2626", marker="arrowRed", width=2.4)
            c.arrow(ax.sx(mid_v + 0.15 * (v2 - v1)), ax.sy(p1), ax.sx(mid_v - 0.15 * (v2 - v1)), ax.sy(p1), color="#dc2626", marker="arrowRed", width=2.4)
        else:
            c.arrow(ax.sx(mid_v + 0.15 * (v2 - v1)), ax.sy(p2), ax.sx(mid_v - 0.15 * (v2 - v1)), ax.sy(p2), color="#dc2626", marker="arrowRed", width=2.4)
            c.arrow(ax.sx(mid_v - 0.15 * (v2 - v1)), ax.sy(p1), ax.sx(mid_v + 0.15 * (v2 - v1)), ax.sy(p1), color="#dc2626", marker="arrowRed", width=2.4)
    elif shape == "triangle":
        pts = [(v1, p1), (v2, p1), (v1, p2)]
        ax.plot_polyline(pts, color="#2563eb", width=3.0, close=True, fill="#3b82f6", fill_opacity=0.18)
        ax.dot(v1, p2, color="#dc2626", r=4.8, label="A", dx=-14, dy=-8)
        ax.dot(v2, p1, color="#dc2626", r=4.8, label="B", dx=10, dy=6)
        ax.dot(v1, p1, color="#dc2626", r=4.8, label="C", dx=-14, dy=12)
        mid_v, mid_p = (v1 + v2) / 2, (p1 + p2) / 2
        dv, dp = v2 - v1, p2 - p1
        if clockwise:
            # A->B (hypotenuse down-right), B->C (bottom left), C->A (left up)
            c.arrow(ax.sx(v1), ax.sy(p1 + dp * 0.42), ax.sx(v1), ax.sy(p1 + dp * 0.62), color="#dc2626", marker="arrowRed", width=2.4)
            c.arrow(ax.sx(mid_v + dv * 0.14), ax.sy(p1), ax.sx(mid_v - dv * 0.14), ax.sy(p1), color="#dc2626", marker="arrowRed", width=2.4)
            c.arrow(ax.sx(mid_v - dv * 0.12), ax.sy(mid_p + dp * 0.12), ax.sx(mid_v + dv * 0.12), ax.sy(mid_p - dp * 0.12), color="#dc2626", marker="arrowRed", width=2.4)
        else:
            # A->C (left down), C->B (bottom right), B->A (hypotenuse up-left)
            c.arrow(ax.sx(v1), ax.sy(p1 + dp * 0.62), ax.sx(v1), ax.sy(p1 + dp * 0.42), color="#dc2626", marker="arrowRed", width=2.4)
            c.arrow(ax.sx(mid_v - dv * 0.14), ax.sy(p1), ax.sx(mid_v + dv * 0.14), ax.sy(p1), color="#dc2626", marker="arrowRed", width=2.4)
            c.arrow(ax.sx(mid_v + dv * 0.12), ax.sy(mid_p - dp * 0.12), ax.sx(mid_v - dv * 0.12), ax.sy(mid_p + dp * 0.12), color="#dc2626", marker="arrowRed", width=2.4)
    else:
        vc, pc = (v1 + v2) / 2, (p1 + p2) / 2
        rv, rp = abs(v2 - v1) / 2, abs(p2 - p1) / 2
        svx = abs(ax.sx(vc + rv) - ax.sx(vc))
        spy = abs(ax.sy(pc + rp) - ax.sy(pc))
        c.add(f'<ellipse cx="{ax.sx(vc):.1f}" cy="{ax.sy(pc):.1f}" rx="{svx:.1f}" ry="{spy:.1f}" fill="#3b82f6" fill-opacity="0.18" stroke="#2563eb" stroke-width="3"/>')
        c.arrow(ax.sx(vc) - 18, ax.sy(pc + rp), ax.sx(vc) + 18 if clockwise else ax.sx(vc) - 24, ax.sy(pc + rp), color="#dc2626", marker="arrowRed", width=2.4)
        c.pill_badge(ax.sx(vc), ax.sy(pc), "Clockwise" if clockwise else "Anticlockwise", bg="#ffffff", border="#bfdbfe", fg="#1d4ed8", font_size=11.5, px=8, height=20)
    return c.save(out_path)


def make_wheatstone_circuit(r1: str, r2: str, r3: str, r4: str, r5: Optional[str], v_bat: Optional[str], out_path: str, badge: str = "Bridge Resistor Network") -> str:
    c = DiagramCanvas(720, 430, badge=badge)
    L, R, T, B = (180, 210), (540, 210), (360, 95), (360, 325)
    draw_wire(c, [(110, 210), L], w=2.5)
    draw_wire(c, [R, (610, 210)], w=2.5)
    draw_node(c, 110, 210, "A", dx=-16, dy=4)
    draw_node(c, 610, 210, "B", dx=16, dy=4)
    draw_resistor(c, L[0], L[1], T[0], T[1], label=r1, label_offset=-22)
    draw_resistor(c, T[0], T[1], R[0], R[1], label=r2, label_offset=-22)
    draw_resistor(c, L[0], L[1], B[0], B[1], label=r3, label_offset=22)
    draw_resistor(c, B[0], B[1], R[0], R[1], label=r4, label_offset=22)
    if r5:
        draw_resistor(c, T[0], T[1], B[0], B[1], label=r5, label_offset=38)
    draw_node(c, *L); draw_node(c, *R); draw_node(c, *T); draw_node(c, *B)
    if v_bat:
        draw_wire(c, [(110, 210), (110, 385), (270, 385)], w=2.3)
        draw_wire(c, [(610, 210), (610, 385), (450, 385)], w=2.3)
        draw_battery(c, 270, 385, 450, 385, label=v_bat, label_offset=24)
    return c.save(out_path)


def make_ladder_or_combo_resistors(layout: str, vals: Sequence[str], out_path: str, badge: str = "Resistor Network") -> str:
    c = DiagramCanvas(720, 400, badge=badge)
    if layout == "two_parallel_plus_series":
        # A -- R1 -- node1 ==[R2 top / R3 bot]== node2 -- B
        draw_node(c, 95, 200, "A", dx=-16, dy=4)
        draw_resistor(c, 95, 200, 270, 200, label=vals[0], label_offset=-22)
        draw_node(c, 270, 200); draw_node(c, 530, 200)
        draw_wire(c, [(270, 200), (270, 125)], w=2.3)
        draw_wire(c, [(270, 200), (270, 275)], w=2.3)
        draw_resistor(c, 270, 125, 530, 125, label=vals[1], label_offset=-22)
        draw_resistor(c, 270, 275, 530, 275, label=vals[2], label_offset=22)
        draw_wire(c, [(530, 125), (530, 200)], w=2.3)
        draw_wire(c, [(530, 275), (530, 200)], w=2.3)
        draw_wire(c, [(530, 200), (625, 200)], w=2.5)
        draw_node(c, 625, 200, "B", dx=16, dy=4)
    elif layout == "three_parallel_bridge":
        # Two parallel branches in series OR 3 resistors between A & B
        draw_node(c, 120, 200, "A", dx=-16, dy=4)
        draw_node(c, 600, 200, "B", dx=16, dy=4)
        draw_wire(c, [(120, 200), (200, 200)], w=2.4)
        draw_wire(c, [(520, 200), (600, 200)], w=2.4)
        draw_wire(c, [(200, 110), (200, 290)], w=2.4)
        draw_wire(c, [(520, 110), (520, 290)], w=2.4)
        draw_resistor(c, 200, 110, 520, 110, label=vals[0], label_offset=-20)
        draw_resistor(c, 200, 200, 520, 200, label=vals[1], label_offset=-20)
        draw_resistor(c, 200, 290, 520, 290, label=vals[2], label_offset=22)
        draw_node(c, 200, 200); draw_node(c, 520, 200)
    elif layout == "two_branch_series_parallel":
        # Top branch: vals[0] + vals[1] in series; Bottom branch: vals[2] + vals[3] in series
        draw_node(c, 100, 200, "A", dx=-16, dy=4)
        draw_node(c, 620, 200, "B", dx=16, dy=4)
        draw_wire(c, [(100, 200), (165, 200), (165, 130)], w=2.4)
        draw_wire(c, [(165, 200), (165, 270)], w=2.4)
        draw_resistor(c, 165, 130, 360, 130, label=vals[0], label_offset=-20)
        draw_resistor(c, 360, 130, 555, 130, label=vals[1], label_offset=-20)
        draw_resistor(c, 165, 270, 360, 270, label=vals[2], label_offset=22)
        draw_resistor(c, 360, 270, 555, 270, label=vals[3], label_offset=22)
        draw_wire(c, [(555, 130), (555, 270)], w=2.4)
        draw_wire(c, [(555, 200), (620, 200)], w=2.4)
        draw_node(c, 165, 200); draw_node(c, 555, 200)
    return c.save(out_path)


def make_capacitor_network(layout: str, vals: Sequence[str], v_bat: Optional[str], out_path: str, badge: str = "Capacitor Network") -> str:
    c = DiagramCanvas(720, 410, badge=badge)
    if layout == "two_parallel_plus_series":
        draw_node(c, 95, 195, "A", dx=-16, dy=4)
        draw_capacitor(c, 95, 195, 275, 195, label=vals[0], label_offset=-24)
        draw_node(c, 275, 195); draw_node(c, 535, 195)
        draw_wire(c, [(275, 195), (275, 120)], w=2.3)
        draw_wire(c, [(275, 195), (275, 270)], w=2.3)
        draw_capacitor(c, 275, 120, 535, 120, label=vals[1], label_offset=-24)
        draw_capacitor(c, 275, 270, 535, 270, label=vals[2], label_offset=24)
        draw_wire(c, [(535, 120), (535, 270)], w=2.3)
        draw_wire(c, [(535, 195), (625, 195)], w=2.5)
        draw_node(c, 625, 195, "B", dx=16, dy=4)
    elif layout == "wheatstone":
        L, R, T, B = (180, 195), (540, 195), (360, 85), (360, 305)
        draw_wire(c, [(105, 195), L]); draw_wire(c, [R, (615, 195)])
        draw_node(c, 105, 195, "A", dx=-16, dy=4); draw_node(c, 615, 195, "B", dx=16, dy=4)
        draw_capacitor(c, L[0], L[1], T[0], T[1], label=vals[0], label_offset=-22)
        draw_capacitor(c, T[0], T[1], R[0], R[1], label=vals[1], label_offset=-22)
        draw_capacitor(c, L[0], L[1], B[0], B[1], label=vals[2], label_offset=22)
        draw_capacitor(c, B[0], B[1], R[0], R[1], label=vals[3], label_offset=22)
        if len(vals) > 4 and vals[4]:
            draw_capacitor(c, T[0], T[1], B[0], B[1], label=vals[4], label_offset=38)
        draw_node(c, *L); draw_node(c, *R); draw_node(c, *T); draw_node(c, *B)
    elif layout == "series_with_battery":
        draw_wire(c, [(140, 140), (240, 140)], w=2.4)
        draw_capacitor(c, 240, 140, 410, 140, label=vals[0], label_offset=-24)
        draw_capacitor(c, 410, 140, 580, 140, label=vals[1], label_offset=-24)
        draw_wire(c, [(580, 140), (580, 310), (430, 310)], w=2.4)
        draw_wire(c, [(140, 140), (140, 310), (290, 310)], w=2.4)
        draw_battery(c, 290, 310, 430, 310, label=v_bat or "12 V", label_offset=24)
    return c.save(out_path)


def make_logic_gate_circuit(topology: str, g1: str, g2: str, g3: Optional[str], out_path: str, in_vals: Optional[Tuple[int, ...]] = None, badge: str = "Digital Logic Circuit") -> str:
    c = DiagramCanvas(720, 410, badge=badge)
    if topology == "single":
        lbls = (f"A={in_vals[0]}", f"B={in_vals[1]}") if in_vals else ("A", "B")
        draw_logic_gate(c, g1, 360, 210, inputs=lbls if g1 != "NOT" else (lbls[0],), out_label="Y", scale=1.35)
    elif topology == "two_stage_chain":
        # Gate 1 takes A,B -> feeds into Gate 2 with C
        lbls1 = (f"A={in_vals[0]}", f"B={in_vals[1]}") if in_vals and len(in_vals) >= 2 else ("A", "B")
        lbl_c = f"C={in_vals[2]}" if in_vals and len(in_vals) >= 3 else "C"
        _, _, o1 = draw_logic_gate(c, g1, 245, 165, inputs=lbls1, scale=1.05)
        p1_2, p2_2, _ = draw_logic_gate(c, g2, 485, 225, inputs=("", lbl_c), out_label="Y", scale=1.05)
        draw_wire(c, [o1, (p1_2[0] - 18, o1[1]), (p1_2[0] - 18, p1_2[1]), p1_2], color="#1e293b", w=2.3)
    elif topology == "two_branch_to_out":
        # Gate 1 (A,B) + Gate 2 (C,D or NOT B) -> Gate 3 -> Y
        lbl1 = (f"A={in_vals[0]}", f"B={in_vals[1]}") if in_vals else ("A", "B")
        lbl2 = (f"C={in_vals[2]}", f"D={in_vals[3]}") if in_vals and len(in_vals) >= 4 else ("C", "D")
        _, _, o1 = draw_logic_gate(c, g1, 220, 145, inputs=lbl1, scale=0.95)
        _, _, o2 = draw_logic_gate(c, g2, 220, 290, inputs=lbl2 if g2 != "NOT" else (lbl2[0],), scale=0.95)
        p1_3, p2_3, _ = draw_logic_gate(c, g3 or "OR", 500, 218, out_label="Y", scale=1.05)
        draw_wire(c, [o1, (p1_3[0] - 25, o1[1]), (p1_3[0] - 25, p1_3[1]), p1_3], color="#1e293b", w=2.3)
        draw_wire(c, [o2, (p2_3[0] - 25, o2[1]), (p2_3[0] - 25, p2_3[1]), p2_3], color="#1e293b", w=2.3)
    elif topology == "universal_invert":
        # Tie inputs together (NOT using NAND or NOR) or double-NAND
        draw_wire(c, [(125, 210), (195, 210)], w=2.3)
        c.text(118, 214, f"A={in_vals[0]}" if in_vals else "A", size=13, color="#0f172a", weight="700", anchor="end")
        p1, p2, o1 = draw_logic_gate(c, g1, 285, 210, out_label="" if g2 else "Y", scale=1.15)
        draw_wire(c, [(195, p1[1]), p1], w=2.3); draw_wire(c, [(195, p2[1]), p2], w=2.3); draw_wire(c, [(195, p1[1]), (195, p2[1])], w=2.3)
        draw_node(c, 195, 210)
        if g2:
            p2a, p2b, _ = draw_logic_gate(c, g2, 485, 210, out_label="Y", scale=1.15)
            draw_wire(c, [o1, (395, 210), (395, p2a[1]), p2a], w=2.3)
            draw_wire(c, [(395, 210), (395, p2b[1]), p2b], w=2.3)
            draw_node(c, 395, 210)
    return c.save(out_path)


def make_lcr_phasor(r_val: float, xl_val: float, xc_val: float, out_path: str, badge: str = "Series LCR Phasor & Impedance Diagram") -> str:
    c = DiagramCanvas(720, 420, badge=badge)
    ox, oy = 250, 235
    c.add(f'<line x1="180" y1="{oy}" x2="580" y2="{oy}" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="4 4"/>')
    c.add(f'<line x1="{ox}" y1="75" x2="{ox}" y2="375" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="4 4"/>')
    scale = 200.0 / max(r_val, abs(xl_val - xc_val), xl_val, xc_val, 10.0)
    rx = ox + r_val * scale
    ly = oy - xl_val * scale * 0.72
    cy_pt = oy + xc_val * scale * 0.72
    net_x = xl_val - xc_val
    ny = oy - net_x * scale * 0.72
    c.arrow(ox, oy, rx, oy, color="#2563eb", marker="arrowBlue", width=3.0)
    c.pill_badge((ox + rx) / 2, oy + 22, f"R = {r_val:g} Ω", bg="#eff6ff", border="#bfdbfe", fg="#1d4ed8", font_size=12, px=8, height=22)
    c.arrow(ox, oy, ox, ly, color="#16a34a", marker="arrowGreen", width=2.8)
    c.pill_badge(ox - 58, (oy + ly) / 2, f"X_L = {xl_val:g} Ω", bg="#f0fdf4", border="#bbf7d0", fg="#15803d", font_size=12, px=8, height=22)
    c.arrow(ox, oy, ox, cy_pt, color="#d97706", marker="arrowAmber", width=2.8)
    c.pill_badge(ox - 58, (oy + cy_pt) / 2, f"X_C = {xc_val:g} Ω", bg="#fffbeb", border="#fde68a", fg="#b45309", font_size=12, px=8, height=22)
    # Resultant Z vector
    c.add(f'<line x1="{rx:.1f}" y1="{oy:.1f}" x2="{rx:.1f}" y2="{ny:.1f}" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 4"/>')
    c.add(f'<line x1="{ox:.1f}" y1="{ny:.1f}" x2="{rx:.1f}" y2="{ny:.1f}" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 4"/>')
    c.arrow(ox, oy, rx, ny, color="#dc2626", marker="arrowRed", width=3.2)
    c.pill_badge((ox + rx) / 2 + 28, (oy + ny) / 2 - 14, "Z", bg="#fef2f2", border="#fecaca", fg="#b91c1c", font_size=13, px=10, height=22)
    return c.save(out_path)


def make_optics_lens_setup(f: float, u_mag: float, convex: bool, out_path: str, badge: str = "Thin Lens Image Formation") -> str:
    c = DiagramCanvas(720, 410, badge=badge)
    cy, lx = 225, 360
    c.add(f'<line x1="40" y1="{cy}" x2="680" y2="{cy}" stroke="#475569" stroke-width="1.8"/>')
    draw_lens(c, lx, cy, half_h=105, convex=convex, label=f"{'Convex' if convex else 'Concave'} Lens (|f| = {abs(f):g} cm)")
    # Object arrow on left
    scale = 95.0 / max(abs(f) * 1.4, u_mag * 0.6, 20.0)
    ox = max(85.0, lx - min(240.0, u_mag * scale))
    fx_l = lx - abs(f) * scale
    fx_r = lx + abs(f) * scale
    c.add(f'<circle cx="{fx_l:.1f}" cy="{cy}" r="3.8" fill="#0f172a"/><text x="{fx_l:.1f}" y="{cy+18}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#334155">F₁</text>')
    c.add(f'<circle cx="{fx_r:.1f}" cy="{cy}" r="3.8" fill="#0f172a"/><text x="{fx_r:.1f}" y="{cy+18}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#334155">F₂</text>')
    c.arrow(ox, cy, ox, cy - 68, color="#dc2626", marker="arrowRed", width=3.0)
    c.pill_badge(ox, cy - 86, "Object", bg="#fef2f2", border="#fecaca", fg="#b91c1c", font_size=11.5, px=8, height=20)
    c.add(f'<line x1="{ox:.1f}" y1="{cy + 42}" x2="{lx:.1f}" y2="{cy + 42}" stroke="#0284c7" stroke-width="1.6" stroke-dasharray="3 3"/>')
    c.pill_badge((ox + lx) / 2, cy + 42, f"u = -{u_mag:g} cm", bg="#ffffff", border="#bae6fd", fg="#0369a1", font_size=12, px=8, height=22)
    return c.save(out_path)


def make_gauss_dipole_visual(kind: str, out_path: str, badge: str = "") -> str:
    """High-precision Electrostatics visuals: dipole field, solid sphere, hollow shell, capacitor plates."""
    c = DiagramCanvas(760, 420, badge=badge or "Electrostatics Field & Equipotentials")
    if kind == "dipole":
        q1x, q2x, cy = 260, 500, 220
        c.add(f'<line x1="60" y1="{cy}" x2="700" y2="{cy}" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="5 4"/>')
        c.add(f'<line x1="380" y1="50" x2="380" y2="395" stroke="#10b981" stroke-width="1.6" stroke-dasharray="5 4"/>')
        c.text(392, 68, "Equatorial Line", size=11.5, color="#64748b", weight="600")
        c.text(688, cy - 8, "Axial Line", size=11.5, color="#64748b", weight="600", anchor="end")
        for r in (44, 72, 102):
            c.add(f'<circle cx="{q1x}" cy="{cy}" r="{r}" fill="none" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="4 4" opacity="0.65"/>')
            c.add(f'<circle cx="{q2x}" cy="{cy}" r="{r}" fill="none" stroke="#10b981" stroke-width="1.2" stroke-dasharray="4 4" opacity="0.65"/>')
        for dy in (42, 85, 130):
            c.add(f'<path d="M {q1x} {cy} Q 380 {cy - dy} {q2x} {cy}" fill="none" stroke="#2563eb" stroke-width="2.1"/>')
            c.add(f'<path d="M {q1x} {cy} Q 380 {cy + dy} {q2x} {cy}" fill="none" stroke="#2563eb" stroke-width="2.1"/>')
        c.arrow(q1x, cy, 70, cy, color="#2563eb", marker="arrowBlue", width=2.0)
        c.arrow(690, cy, q2x + 18, cy, color="#2563eb", marker="arrowBlue", width=2.0)
        c.add(f'<circle cx="{q1x}" cy="{cy}" r="16" fill="#dc2626" stroke="#ffffff" stroke-width="2.2"/><text x="{q1x}" y="{cy+5}" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">+q</text>')
        c.add(f'<circle cx="{q2x}" cy="{cy}" r="16" fill="#2563eb" stroke="#ffffff" stroke-width="2.2"/><text x="{q2x}" y="{cy+5}" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">-q</text>')
        c.legend_row([("#2563eb", "Electric Field E"), ("#10b981", "Equipotential (V = const)")])
    else:
        # Solid non-conducting or hollow spherical shell with E(r) curve
        is_solid = kind == "solid_sphere"
        cx, cy = 195, 228
        if is_solid:
            c.add(f'<circle cx="{cx}" cy="{cy}" r="110" fill="url(#redSphere)" stroke="#ef4444" stroke-width="2.5"/>')
        else:
            c.add(f'<circle cx="{cx}" cy="{cy}" r="110" fill="#ffffff" stroke="#ef4444" stroke-width="5"/>')
        c.add(f'<circle cx="{cx}" cy="{cy}" r="72" fill="{"#fed7aa" if is_solid else "none"}" fill-opacity="0.35" stroke="#d97706" stroke-width="2.2" stroke-dasharray="6 5"/>')
        if is_solid:
            for px, py in [(cx, cy), (cx-42, cy-42), (cx+42, cy-42), (cx-42, cy+42), (cx+42, cy+42)]:
                c.text(px, py + 5, "+", size=14, color="#dc2626", weight="700", anchor="middle")
        c.arrow(cx, cy, cx + 92, cy - 60, color="#dc2626", marker="arrowRed", width=2.0)
        c.pill_badge(cx + 46, cy - 30, "R", bg="#ffffff", border="#fecaca", fg="#b91c1c", font_size=12, px=6, height=20)
        ax = AxesPlot(c, (365, 58, 365, 325), (0, 2.8), (0, 1.25), xlabel="r / R", ylabel="E(r)")
        ax.xtick(1.0, "R", dashed_v=True)
        if is_solid:
            ax.plot_fn(lambda r: r, 0.0, 1.0, color="#2563eb", width=3.0)
        else:
            ax.plot_fn(lambda r: 0.02, 0.0, 1.0, color="#2563eb", width=3.0)
        ax.plot_fn(lambda r: 1.0 / (r * r), 1.0, 2.65, color="#2563eb", width=3.0)
    return c.save(out_path)


def make_dipole_probe(q_uc: float, r_m: float, mode: str, out_path: str) -> str:
    """Custom parametric Dipole axial/equatorial numerical diagram."""
    c = DiagramCanvas(720, 400, badge=f"Electric Dipole ({mode.title()} Field)")
    cx, cy = 320, 220
    q1x, q2x = cx - 75, cx + 75
    c.add(f'<line x1="70" y1="{cy}" x2="655" y2="{cy}" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="5 4"/>')
    c.add(f'<line x1="{cx}" y1="62" x2="{cx}" y2="355" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="5 4"/>')
    c.add(f'<line x1="{q1x}" y1="{cy}" x2="{q2x}" y2="{cy}" stroke="#334155" stroke-width="3"/>')
    c.add(f'<circle cx="{cx}" cy="{cy}" r="3.8" fill="#0f172a"/><text x="{cx-10}" y="{cy-9}" text-anchor="end" font-size="11.5" font-weight="700" fill="#334155">O</text>')
    c.add(f'<circle cx="{q1x}" cy="{cy}" r="18" fill="#2563eb" stroke="#fff" stroke-width="2"/><text x="{q1x}" y="{cy+5}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">-{q_uc:g}μC</text>')
    c.add(f'<circle cx="{q2x}" cy="{cy}" r="18" fill="#dc2626" stroke="#fff" stroke-width="2"/><text x="{q2x}" y="{cy+5}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">+{q_uc:g}μC</text>')
    c.pill_badge(cx, cy + 28, "2a = 2 cm", bg="#ffffff", border="#cbd5e1", fg="#334155", font_size=11.5, px=8, height=20)
    if mode == "axial":
        px = 575
        c.add(f'<circle cx="{px}" cy="{cy}" r="6" fill="#0f172a"/>')
        c.arrow(px, cy, px + 58, cy, color="#dc2626", marker="arrowRed", width=2.8)
        c.pill_badge(px, cy - 26, "P (E_axial)", bg="#fef2f2", border="#fecaca", fg="#b91c1c", font_size=12, px=8, height=22)
        # Dimension line from dipole center O to point P
        dy_dim = cy + 68
        c.add(f'<line x1="{cx}" y1="{cy+42}" x2="{cx}" y2="{dy_dim+6}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="3 3"/>')
        c.add(f'<line x1="{px}" y1="{cy+8}" x2="{px}" y2="{dy_dim+6}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="3 3"/>')
        c.add(f'<line x1="{cx}" y1="{dy_dim}" x2="{px}" y2="{dy_dim}" stroke="#0284c7" stroke-width="1.8" marker-start="url(#axisArrow)" marker-end="url(#axisArrow)"/>')
        c.pill_badge((cx + px) / 2, dy_dim, f"r = {r_m:g} m", bg="#f0f9ff", border="#bae6fd", fg="#0369a1", font_size=11.5, px=8, height=20)
    else:
        py = 95
        c.add(f'<circle cx="{cx}" cy="{py}" r="6" fill="#0f172a"/>')
        c.arrow(cx, py, cx - 68, py, color="#dc2626", marker="arrowRed", width=2.8)
        c.pill_badge(cx - 88, py - 22, "E_eq", bg="#fef2f2", border="#fecaca", fg="#b91c1c", font_size=12, px=8, height=20)
        c.text(cx + 12, py - 4, "P", size=12.5, color="#0f172a", weight="700")
        dx_dim = cx + 135
        c.add(f'<line x1="{cx+8}" y1="{py}" x2="{dx_dim+6}" y2="{py}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="3 3"/>')
        c.add(f'<line x1="{cx+100}" y1="{cy}" x2="{dx_dim+6}" y2="{cy}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="3 3"/>')
        c.add(f'<line x1="{dx_dim}" y1="{py}" x2="{dx_dim}" y2="{cy}" stroke="#0284c7" stroke-width="1.8" marker-start="url(#axisArrow)" marker-end="url(#axisArrow)"/>')
        c.pill_badge(dx_dim, (py + cy) / 2, f"r = {r_m:g} m", bg="#f0f9ff", border="#bae6fd", fg="#0369a1", font_size=11.5, px=8, height=20)
    return c.save(out_path)


def make_b_field_region(particle: str, entry_dir: str, b_dir: str, out_path: str, badge: str = "Charged Particle in Magnetic Field") -> str:
    c = DiagramCanvas(720, 420, badge=badge)
    c.add('<rect x="250" y="75" width="380" height="290" rx="12" fill="#eff6ff" stroke="#3b82f6" stroke-width="2" stroke-dasharray="6 4"/>')
    sym = "⊗" if b_dir == "in" else "⊙"
    for gx in range(290, 610, 64):
        for gy in range(115, 345, 58):
            c.text(gx, gy, sym, size=20, color="#3b82f6", weight="600", anchor="middle")
    # Place field indicator pill cleanly ABOVE the box border so it never overlaps symbols
    c.pill_badge(440, 56, f"Uniform B ({'Into Page ⊗' if b_dir == 'in' else 'Out of Page ⊙'})", bg="#ffffff", border="#93c5fd", fg="#1d4ed8", font_size=11.5, px=10, height=22)
    # Particle entering horizontally from left
    c.arrow(85, 220, 245, 220, color="#dc2626", marker="arrowRed", width=3.0)
    c.add('<circle cx="105" cy="220" r="14" fill="#dc2626" stroke="#fff" stroke-width="2"/>')
    c.text(105, 225, "+" if particle in ("proton", "alpha", "+q") else "-", size=15, color="#fff", weight="700", anchor="middle")
    c.pill_badge(155, 190, f"{particle}, v", bg="#fef2f2", border="#fecaca", fg="#b91c1c", font_size=12, px=8, height=22)
    # Curved dashed trajectory inside B
    if (particle != "electron" and b_dir == "in") or (particle == "electron" and b_dir == "out"):
        c.add('<path d="M 250 220 A 110 110 0 0 0 360 110" fill="none" stroke="#dc2626" stroke-width="2.6" stroke-dasharray="6 4"/>')
    else:
        c.add('<path d="M 250 220 A 110 110 0 0 1 360 330" fill="none" stroke="#dc2626" stroke-width="2.6" stroke-dasharray="6 4"/>')
    return c.save(out_path)


def make_prism_diagram(a_deg: int, out_path: str, show_dispersion: bool = False, badge: str = "Refraction Through Glass Prism") -> str:
    c = DiagramCanvas(720, 420, badge=badge)
    A, B, C = (360, 95), (210, 345), (510, 345)
    c.add(f'<polygon points="{A[0]},{A[1]} {B[0]},{B[1]} {C[0]},{C[1]}" fill="#e0f2fe" fill-opacity="0.55" stroke="#0284c7" stroke-width="2.6" stroke-linejoin="round"/>')
    c.text(360, 145, f"A = {a_deg}°", size=13, color="#0369a1", weight="700", anchor="middle")
    if show_dispersion:
        c.arrow(95, 270, 272, 220, color="#475569", marker="arrowSlate", width=2.8)
        c.text(155, 228, "White Light", size=12, color="#334155", weight="700")
        c.add('<line x1="272" y1="220" x2="432" y2="215" stroke="#ef4444" stroke-width="2.4"/>')
        c.add('<line x1="272" y1="220" x2="452" y2="248" stroke="#7c3aed" stroke-width="2.4"/>')
        c.arrow(432, 215, 610, 255, color="#ef4444", marker="arrowRed", width=2.5)
        c.arrow(452, 248, 610, 325, color="#7c3aed", marker="arrowPurple", width=2.5)
        c.text(622, 258, "Red (Min δ)", size=12, color="#dc2626", weight="700")
        c.text(622, 328, "Violet (Max δ)", size=12, color="#6d28d9", weight="700")
    else:
        c.arrow(105, 275, 275, 225, color="#dc2626", marker="arrowRed", width=2.6)
        c.add('<line x1="275" y1="225" x2="445" y2="225" stroke="#dc2626" stroke-width="2.6"/>')
        c.arrow(445, 225, 615, 275, color="#dc2626", marker="arrowRed", width=2.6)
        c.add('<line x1="275" y1="225" x2="465" y2="170" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="5 4"/>')
        c.add('<line x1="365" y1="199" x2="445" y2="225" stroke="none"/>')
        c.pill_badge(485, 198, "δ (Deviation)", bg="#ffffff", border="#cbd5e1", fg="#1e293b", font_size=11.5, px=8, height=20)
    return c.save(out_path)
