"""High-clarity Mathematics diagram generators (Venn sets, Conics, Calculus graphs, Area integrals, Argand, LPP)."""

from __future__ import annotations
import math
from typing import List, Optional, Sequence, Tuple
from .svg_core import DiagramCanvas, AxesPlot
from .stem_lib import draw_venn_2set, draw_venn_3set


def make_venn_diagram(n_sets: int, region_fn, out_path: str, badge: str = "Shaded Venn Diagram", compact: bool = False) -> str:
    w, h = (320, 220) if compact else (720, 410)
    c = DiagramCanvas(w, h, badge="" if compact else badge)
    if n_sets == 2:
        draw_venn_2set(c, w / 2, h / 2 + (0 if compact else 14), region_fn, w=275 if compact else 420, h=180 if compact else 260)
    else:
        draw_venn_3set(c, w / 2, h / 2 + (0 if compact else 12), region_fn, w=285 if compact else 440, h=195 if compact else 300)
    return c.save(out_path)


def make_conic_diagram(conic_type: str, a: float, b: float, out_path: str, center: Tuple[float, float] = (0.0, 0.0), badge: str = "") -> str:
    h0, k0 = center
    span = max(abs(a), abs(b), 4.0) * 1.55
    xlim = (h0 - span * 1.15, h0 + span * 1.15)
    ylim = (k0 - span, k0 + span)
    c = DiagramCanvas(720, 420, badge=badge or f"Conic Section: {conic_type.replace('_', ' ').title()}")
    ax = AxesPlot(c, (60, 52, 600, 345), xlim, ylim, xlabel="x", ylabel="y")

    if conic_type == "circle":
        r = abs(a)
        ax.plot_fn(lambda x: k0 + math.sqrt(max(0.0, r * r - (x - h0) ** 2)), h0 - r, h0 + r, samples=140, color="#2563eb", width=3.0)
        ax.plot_fn(lambda x: k0 - math.sqrt(max(0.0, r * r - (x - h0) ** 2)), h0 - r, h0 + r, samples=140, color="#2563eb", width=3.0)
        ax.dot(h0, k0, color="#dc2626", r=5, label=f"({h0:g}, {k0:g})", dx=8, dy=-10)
        c.arrow(ax.sx(h0), ax.sy(k0), ax.sx(h0 + r * 0.707), ax.sy(k0 + r * 0.707), color="#dc2626", marker="arrowRed", width=2.2)
        c.pill_badge(ax.sx(h0 + r * 0.36), ax.sy(k0 + r * 0.36) - 16, f"r = {r:g}", bg="#fef2f2", border="#fecaca", fg="#b91c1c", font_size=12, px=8, height=20)
    elif conic_type == "parabola_right":
        # (y - k0)^2 = 4 a (x - h0)
        xmax = xlim[1] * 0.92
        ax.plot_fn(lambda x: k0 + 2 * math.sqrt(max(0.0, a * (x - h0))), h0, xmax, samples=140, color="#2563eb", width=3.0)
        ax.plot_fn(lambda x: k0 - 2 * math.sqrt(max(0.0, a * (x - h0))), h0, xmax, samples=140, color="#2563eb", width=3.0)
        ax.dot(h0 + a, k0, color="#dc2626", r=5.2, label=f"Focus ({h0+a:g}, {k0:g})", dx=10, dy=-10)
        c.add(f'<line x1="{ax.sx(h0 - a):.1f}" y1="{ax.py0:.1f}" x2="{ax.sx(h0 - a):.1f}" y2="{ax.py1:.1f}" stroke="#16a34a" stroke-width="2" stroke-dasharray="5 4"/>')
        c.text(ax.sx(h0 - a) - 6, ax.py0 + 18, f"x = {h0 - a:g}", size=11.5, color="#15803d", weight="700", anchor="end")
    elif conic_type == "parabola_up":
        # (x - h0)^2 = 4 a (y - k0)
        ax.plot_fn(lambda x: k0 + ((x - h0) ** 2) / (4 * a), xlim[0] * 0.85, xlim[1] * 0.85, samples=140, color="#2563eb", width=3.0)
        ax.dot(h0, k0 + a, color="#dc2626", r=5.2, label=f"Focus ({h0:g}, {k0+a:g})", dx=10, dy=-6)
        c.add(f'<line x1="{ax.px0:.1f}" y1="{ax.sy(k0 - a):.1f}" x2="{ax.px1:.1f}" y2="{ax.sy(k0 - a):.1f}" stroke="#16a34a" stroke-width="2" stroke-dasharray="5 4"/>')
        c.text(ax.px1 - 6, ax.sy(k0 - a) - 8, f"y = {k0 - a:g}", size=11.5, color="#15803d", weight="700", anchor="end")
    elif conic_type == "ellipse":
        ax.plot_fn(lambda x: k0 + b * math.sqrt(max(0.0, 1 - ((x - h0) / a) ** 2)), h0 - a, h0 + a, samples=160, color="#2563eb", width=3.0)
        ax.plot_fn(lambda x: k0 - b * math.sqrt(max(0.0, 1 - ((x - h0) / a) ** 2)), h0 - a, h0 + a, samples=160, color="#2563eb", width=3.0)
        f_dist = math.sqrt(abs(a * a - b * b))
        if a >= b and f_dist > 0.2:
            # Place labels slightly inward toward the wider y-axis belly so they never touch the ellipse wall or ±a ticks
            ax.dot(h0 + f_dist, k0, color="#dc2626", r=5, label=f"F₁({f_dist:.2g}, 0)", dx=-6, dy=-12, anchor="end")
            ax.dot(h0 - f_dist, k0, color="#dc2626", r=5, label=f"F₂(-{f_dist:.2g}, 0)", dx=6, dy=-12, anchor="start")
        ax.xtick(h0 + a, f"{a:g}"); ax.xtick(h0 - a, f"{-a:g}")
        ax.ytick(k0 + b, f"{b:g}"); ax.ytick(k0 - b, f"{-b:g}")
    elif conic_type == "hyperbola":
        ax.plot_fn(lambda x: k0 + b * math.sqrt(max(0.0, ((x - h0) / a) ** 2 - 1)), h0 + a, xlim[1] * 0.95, samples=100, color="#2563eb", width=3.0)
        ax.plot_fn(lambda x: k0 - b * math.sqrt(max(0.0, ((x - h0) / a) ** 2 - 1)), h0 + a, xlim[1] * 0.95, samples=100, color="#2563eb", width=3.0)
        ax.plot_fn(lambda x: k0 + b * math.sqrt(max(0.0, ((x - h0) / a) ** 2 - 1)), xlim[0] * 0.95, h0 - a, samples=100, color="#2563eb", width=3.0)
        ax.plot_fn(lambda x: k0 - b * math.sqrt(max(0.0, ((x - h0) / a) ** 2 - 1)), xlim[0] * 0.95, h0 - a, samples=100, color="#2563eb", width=3.0)
        # Asymptotes
        ax.plot_fn(lambda x: k0 + (b / a) * (x - h0), xlim[0] * 0.9, xlim[1] * 0.9, color="#94a3b8", width=1.6, dashed="5 4")
        ax.plot_fn(lambda x: k0 - (b / a) * (x - h0), xlim[0] * 0.9, xlim[1] * 0.9, color="#94a3b8", width=1.6, dashed="5 4")
        ax.dot(h0 + a, k0, color="#dc2626", r=4.8, label=f"({a:g}, 0)", dx=6, dy=-12)
        ax.dot(h0 - a, k0, color="#dc2626", r=4.8, label=f"(-{a:g}, 0)", dx=-42, dy=-12)
    return c.save(out_path)


def make_area_integral_diagram(fn_top, fn_bot, x_range: Tuple[float, float], xlim: Tuple[float, float], ylim: Tuple[float, float], labels: Tuple[str, str], out_path: str, badge: str = "Shaded Area Bounded by Curves") -> str:
    c = DiagramCanvas(720, 420, badge=badge)
    ax = AxesPlot(c, (54, 52, 612, 345), xlim, ylim, xlabel="x", ylabel="y")
    ax.shade_between(fn_top, fn_bot, x_range[0], x_range[1], samples=120, fill="#6366f1", opacity=0.28)
    ax.plot_fn(fn_top, xlim[0], xlim[1], samples=140, color="#2563eb", width=3.0)
    if labels[1] != "y = 0":
        ax.plot_fn(fn_bot, xlim[0], xlim[1], samples=140, color="#dc2626", width=2.8)
    ax.xtick(x_range[0], f"{x_range[0]:g}", dashed_v=True)
    ax.xtick(x_range[1], f"{x_range[1]:g}", dashed_v=True)
    c.legend_row([("#2563eb", labels[0]), ("#dc2626", labels[1])])
    return c.save(out_path)


def make_lpp_feasible_region(vertices: Sequence[Tuple[float, float]], out_path: str, badge: str = "Linear Programming Feasible Region") -> str:
    xs = [p[0] for p in vertices]
    ys = [p[1] for p in vertices]
    xmax = max(xs) * 1.35 + 1
    ymax = max(ys) * 1.35 + 1
    c = DiagramCanvas(720, 420, badge=badge)
    ax = AxesPlot(c, (54, 52, 612, 345), (-0.5, xmax), (-0.5, ymax), xlabel="x", ylabel="y")
    ax.plot_polyline(vertices, color="#2563eb", width=2.8, close=True, fill="#3b82f6", fill_opacity=0.22)
    for vx, vy in vertices:
        ax.dot(vx, vy, color="#dc2626", r=5, label=f"({vx:g}, {vy:g})", dx=8, dy=-8)
    return c.save(out_path)


def make_argand_diagram(points: Sequence[Tuple[float, float, str]], out_path: str, badge: str = "Complex Number in Argand Plane") -> str:
    rmax = max(max(abs(x), abs(y)) for x, y, _ in points) * 1.45 + 1
    c = DiagramCanvas(720, 420, badge=badge)
    ax = AxesPlot(c, (80, 52, 560, 345), (-rmax, rmax), (-rmax, rmax), xlabel="Re(z)", ylabel="Im(z)")
    for x, y, lbl in points:
        c.arrow(ax.sx(0), ax.sy(0), ax.sx(x), ax.sy(y), color="#2563eb", marker="arrowBlue", width=2.8)
        ax.dot(x, y, color="#dc2626", r=5.2, label=f"{lbl} ({x:g}, {y:g})", dx=8, dy=-8)
    return c.save(out_path)


def make_trig_or_func_graph(fn, xlim: Tuple[float, float], ylim: Tuple[float, float], xticks: Sequence[Tuple[float, str]], yticks: Sequence[Tuple[float, str]], out_path: str, jumps: Sequence[Tuple[float, float, bool]] = (), discontinuities: Sequence[float] = (), badge: str = "Function Graph") -> str:
    c = DiagramCanvas(720, 420, badge=badge)
    ax = AxesPlot(c, (48, 52, 624, 345), xlim, ylim, xlabel="x", ylabel="y = f(x)")
    ax.plot_fn(fn, xlim[0], xlim[1], samples=220, color="#2563eb", width=3.0, discontinuities=discontinuities)
    for xv, lbl in xticks:
        ax.xtick(xv, lbl, dashed_v=True)
    for yv, lbl in yticks:
        ax.ytick(yv, lbl, dashed_h=True)
    for jx, jy, hollow in jumps:
        ax.dot(jx, jy, color="#2563eb", r=5.2, hollow=hollow)
    return c.save(out_path)
