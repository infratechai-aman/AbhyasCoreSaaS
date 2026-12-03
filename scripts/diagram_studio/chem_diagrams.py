"""High-clarity Chemistry diagram generators (Atomic orbitals, Kinetics, Energy profiles, CFT, Electrochem, Organic)."""

from __future__ import annotations
import math
from typing import Dict, Optional, Sequence, Tuple
from .svg_core import DiagramCanvas, AxesPlot
from .stem_lib import draw_polygon_ring, draw_acyclic_chain, draw_unit_cell


def make_radial_prob_plot(orbital: str, out_path: str, show_label: bool = True) -> str:
    """Plots true hydrogenic 4*pi*r^2*|R_nl(r)|^2 vs r/a0 matching Hydrogen Studio plots."""
    orb = orbital.lower()
    badge = f"Radial Probability Distribution ({orbital})" if show_label else "Radial Probability Distribution Graph"
    c = DiagramCanvas(720, 420, badge=badge)

    def R2(r: float) -> float:
        if orb == "1s":
            return 4 * (r ** 2) * math.exp(-2 * r)
        if orb == "2s":
            return (1 / 8.0) * (r ** 2) * ((2 - r) ** 2) * math.exp(-r)
        if orb == "2p":
            return (1 / 24.0) * (r ** 4) * math.exp(-r)
        if orb == "3s":
            p = 27 - 18 * r + 2 * r * r
            return (4 / (27 * 729.0)) * (r ** 2) * (p ** 2) * math.exp(-2 * r / 3.0)
        if orb == "3p":
            return (r ** 4) * ((6 - r) ** 2) * math.exp(-2 * r / 3.0) * 0.00055
        # 3d
        return (r ** 6) * math.exp(-2 * r / 3.0) * 0.000018

    rmax = 8.0 if orb in ("1s", "2p") else 14.0 if orb == "2s" else 22.0
    xs = [i * rmax / 180 for i in range(181)]
    ys = [R2(x) for x in xs]
    ymax = max(ys) * 1.22

    ax = AxesPlot(c, (42, 52, 636, 345), (0, rmax), (0, ymax), xlabel="r / a₀", ylabel="4πr²R²(r)")
    ax.plot_fn(R2, 0.0, rmax, samples=160, color="#2563eb", width=3.0)
    if show_label:
        nodes = {"1s": 0, "2p": 0, "2s": 1, "3p": 1, "3d": 0, "3s": 2}.get(orb, 0)
        c.pill_badge(560, 90, f"Radial nodes = {nodes}", bg="#eff6ff", border="#bfdbfe", fg="#1d4ed8", font_size=12, px=10, height=24)
    return c.save(out_path)


def make_bohr_transitions(n_hi: int, n_lo: int, out_path: str, badge: str = "Hydrogen Atom Energy Levels (Bohr Model)") -> str:
    c = DiagramCanvas(720, 420, badge=badge)
    E = {1: -13.6, 2: -3.4, 3: -1.51, 4: -0.85, 5: -0.54}
    # Map energy cleanly with visual spacing
    ys = {1: 365, 2: 235, 3: 155, 4: 112, 5: 82}
    for n in range(1, 6):
        y = ys[n]
        c.add(f'<line x1="120" y1="{y}" x2="540" y2="{y}" stroke="{"#2563eb" if n in (n_hi, n_lo) else "#64748b"}" stroke-width="{"2.8" if n in (n_hi, n_lo) else "1.8"}"/>')
        c.text(105, y + 4, f"n = {n}", size=12.5, color="#0f172a", weight="700", anchor="end")
        c.text(555, y + 4, f"{E[n]} eV", size=12, color="#475569", weight="600")
    # Draw transition arrow
    c.arrow(330, ys[n_hi], 330, ys[n_lo], color="#dc2626", marker="arrowRed", width=3.2)
    c.pill_badge(420, (ys[n_hi] + ys[n_lo]) / 2, f"n = {n_hi} → n = {n_lo}", bg="#fef2f2", border="#fecaca", fg="#b91c1c", font_size=12.5, px=10, height=24)
    return c.save(out_path)


def make_reaction_energy_profile(e_r: float, e_ts: float, e_p: float, out_path: str, catalyzed_ts: Optional[float] = None, badge: str = "Reaction Coordinate Energy Profile") -> str:
    c = DiagramCanvas(720, 420, badge=badge)
    ymax = max(e_r, e_ts, e_p) * 1.28
    ax = AxesPlot(c, (44, 52, 632, 345), (0, 10), (0, ymax), xlabel="Reaction Coordinate", ylabel="Potential Energy (kJ/mol)")

    def curve(x: float, peak: float) -> float:
        if x < 2.2:
            return e_r
        if x > 7.8:
            return e_p
        # Smooth bell interpolation centered at x=5
        if x <= 5.0:
            t = (x - 2.2) / 2.8
            s = 3 * t * t - 2 * t * t * t
            return e_r + (peak - e_r) * s
        t = (x - 5.0) / 2.8
        s = 3 * t * t - 2 * t * t * t
        return peak + (e_p - peak) * s

    ax.plot_fn(lambda x: curve(x, e_ts), 0.5, 9.5, samples=160, color="#2563eb", width=3.2)
    if catalyzed_ts is not None:
        ax.plot_fn(lambda x: curve(x, catalyzed_ts), 2.2, 7.8, samples=120, color="#16a34a", width=2.6, dashed="6 4")
        ax.ytick(catalyzed_ts, f"{catalyzed_ts:g}", dashed_h=True)
        c.pill_badge(ax.sx(7.8), ax.sy(catalyzed_ts) - 18, "With Catalyst", bg="#f0fdf4", border="#86efac", fg="#15803d", font_size=11, px=8, height=20)
    ax.ytick(e_r, f"{e_r:g}", dashed_h=True)
    ax.ytick(e_ts, f"{e_ts:g}", dashed_h=True)
    ax.ytick(e_p, f"{e_p:g}", dashed_h=True)
    c.text(ax.sx(1.2), ax.sy(e_r) - 10, "Reactants", size=12, color="#1e293b", weight="700", anchor="middle")
    c.text(ax.sx(8.8), ax.sy(e_p) - 10, "Products", size=12, color="#1e293b", weight="700", anchor="middle")
    return c.save(out_path)


def make_kinetics_plot(order: int, slope_label: str, intercept_label: str, ylabel: str, out_path: str, badge: str = "Chemical Kinetics Integrated Rate Plot") -> str:
    c = DiagramCanvas(720, 420, badge=badge)
    ax = AxesPlot(c, (44, 52, 632, 345), (0, 10), (0, 10), xlabel="Time (t)", ylabel=ylabel)
    if order in (0, 1):
        ax.plot_polyline([(0, 8.2), (8.2, 1.4)], color="#2563eb", width=3.2)
        ax.ytick(8.2, intercept_label)
        c.pill_badge(ax.sx(5.8), ax.sy(4.8), f"Slope = {slope_label}", bg="#eff6ff", border="#bfdbfe", fg="#1d4ed8", font_size=12, px=10, height=24)
    else:
        ax.plot_polyline([(0, 2.0), (8.2, 8.6)], color="#7c3aed", width=3.2)
        ax.ytick(2.0, intercept_label)
        c.pill_badge(ax.sx(4.8), ax.sy(6.8), f"Slope = {slope_label}", bg="#f5f3ff", border="#ddd6fe", fg="#6d28d9", font_size=12, px=10, height=24)
    return c.save(out_path)


def make_cft_splitting(geometry: str, d_count: int, high_spin: bool, out_path: str) -> str:
    """Draws exact Crystal Field d-orbital splitting diagram (octahedral or tetrahedral)."""
    c = DiagramCanvas(720, 430, badge=f"{geometry.title()} Crystal Field Splitting (d^{d_count})")
    # Free ion d orbitals at left
    c.text(130, 195, "Free metal ion", size=12, color="#475569", weight="700", anchor="middle")
    for i in range(5):
        bx = 70 + i * 26
        c.add(f'<line x1="{bx}" y1="225" x2="{bx+18}" y2="225" stroke="#334155" stroke-width="2.5"/>')
    c.add('<line x1="210" y1="225" x2="295" y2="225" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="5 4"/>')

    # Calculate electron occupancy
    if geometry == "octahedral":
        top_y, bot_y = 125, 315
        top_lbl, bot_lbl = "e_g (+0.6 Δ₀)", "t₂g (-0.4 Δ₀)"
        n_bot, n_top = 3, 2
        if high_spin:
            occ_bot = min(3, d_count) + max(0, d_count - 5)
            occ_top = max(0, min(2, d_count - 3)) + max(0, d_count - 8)
        else:
            occ_bot = min(6, d_count)
            occ_top = max(0, d_count - 6)
    else:
        top_y, bot_y = 140, 295
        top_lbl, bot_lbl = "t₂ (+0.4 Δ_t)", "e (-0.6 Δ_t)"
        n_bot, n_top = 2, 3
        occ_bot = min(2, d_count) + max(0, min(2, d_count - 5))
        occ_top = max(0, min(3, d_count - 2)) + max(0, d_count - 7)

    def draw_level(y: float, n_boxes: int, occ: int, label: str, col: str) -> None:
        start_x = 415 - (n_boxes * 42) / 2
        for i in range(n_boxes):
            bx = start_x + i * 42
            c.add(f'<line x1="{bx}" y1="{y}" x2="{bx+30}" y2="{y}" stroke="#0f172a" stroke-width="2.6"/>')
            has_up = occ > i
            has_dn = occ > (i + n_boxes)
            if has_up:
                c.arrow(bx + 9, y - 3, bx + 9, y - 28, color=col, marker="arrowBlue" if col == "#2563eb" else "arrowRed", width=2.2)
            if has_dn:
                c.arrow(bx + 21, y - 28, bx + 21, y - 3, color="#dc2626", marker="arrowRed", width=2.2)
        c.text(535, y - 4, label, size=12.5, color="#0f172a", weight="700")

    draw_level(top_y, n_top, occ_top, top_lbl, "#2563eb")
    draw_level(bot_y, n_bot, occ_bot, bot_lbl, "#2563eb")
    c.add(f'<line x1="295" y1="225" x2="345" y2="{top_y}" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="4 4"/>')
    c.add(f'<line x1="295" y1="225" x2="345" y2="{bot_y}" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="4 4"/>')
    return c.save(out_path)


def make_organic_structure(spec: str, out_path: str, badge: str = "Identify the Organic Compound") -> str:
    """Renders crisp IUPAC skeletal organic structures by spec code."""
    c = DiagramCanvas(720, 400, badge=badge)
    if spec == "phenol":
        draw_polygon_ring(c, 360, 210, n_sides=6, r=66, aromatic=True, substituents={0: "OH"})
    elif spec == "aniline":
        draw_polygon_ring(c, 360, 210, n_sides=6, r=66, aromatic=True, substituents={0: "NH₂"})
    elif spec == "benzaldehyde":
        draw_polygon_ring(c, 360, 210, n_sides=6, r=66, aromatic=True, substituents={0: "CHO"})
    elif spec == "benzoic_acid":
        draw_polygon_ring(c, 360, 210, n_sides=6, r=66, aromatic=True, substituents={0: "COOH"})
    elif spec == "toluene":
        draw_polygon_ring(c, 360, 210, n_sides=6, r=66, aromatic=True, substituents={0: "CH₃"})
    elif spec == "anisole":
        draw_polygon_ring(c, 360, 210, n_sides=6, r=66, aromatic=True, substituents={0: "OCH₃"})
    elif spec == "p_nitrophenol":
        draw_polygon_ring(c, 360, 215, n_sides=6, r=62, aromatic=True, substituents={0: "OH", 3: "NO₂"})
    elif spec == "salicylic_acid":
        draw_polygon_ring(c, 360, 215, n_sides=6, r=62, aromatic=True, substituents={0: "COOH", 1: "OH"})
    elif spec == "m_dinitrobenzene":
        draw_polygon_ring(c, 360, 215, n_sides=6, r=62, aromatic=True, substituents={0: "NO₂", 2: "NO₂"})
    elif spec == "1_3_5_trimethylbenzene":
        draw_polygon_ring(c, 360, 215, n_sides=6, r=62, aromatic=True, substituents={0: "CH₃", 2: "CH₃", 4: "CH₃"})
    elif spec == "cyclohexene":
        draw_polygon_ring(c, 360, 215, n_sides=6, r=66, double_bonds=[0])
    elif spec == "2_methylbutane":
        draw_acyclic_chain(c, 220, 220, 4, step_x=78, amp_y=28, attachments={1: ("down", "CH₃")})
    elif spec == "but_2_ene":
        draw_acyclic_chain(c, 220, 215, 4, step_x=80, amp_y=26, double_bonds=[1])
    elif spec == "but_1_yne":
        draw_acyclic_chain(c, 220, 215, 4, step_x=80, amp_y=26, triple_bonds=[0])
    elif spec == "pentan_3_one":
        draw_acyclic_chain(c, 195, 220, 5, step_x=74, amp_y=26, attachments={2: ("double_up", "O")})
    elif spec == "pentan_2_ol":
        draw_acyclic_chain(c, 195, 220, 5, step_x=74, amp_y=26, attachments={1: ("down", "OH")})
    elif spec == "3_chlorohexan_2_one":
        draw_acyclic_chain(c, 165, 220, 6, step_x=70, amp_y=25, attachments={1: ("double_down", "O"), 2: ("up", "Cl")})
    elif spec == "4_methylpent_2_ene":
        draw_acyclic_chain(c, 195, 220, 5, step_x=74, amp_y=26, double_bonds=[1], attachments={3: ("down", "CH₃")})
    elif spec == "2_bromo_3_methylpentane":
        draw_acyclic_chain(c, 195, 220, 5, step_x=74, amp_y=26, attachments={1: ("down", "Br"), 2: ("up", "CH₃")})
    elif spec == "hex_1_en_4_yne":
        draw_acyclic_chain(c, 165, 215, 6, step_x=70, amp_y=24, double_bonds=[0], triple_bonds=[3])
    return c.save(out_path)


def make_unit_cell_diagram(kind: str, out_path: str, badge: str = "") -> str:
    c = DiagramCanvas(680, 410, badge=badge or f"{kind.upper()} Cubic Unit Cell")
    draw_unit_cell(c, 340, 220, kind=kind, size=145)
    return c.save(out_path)


def make_ellingham_diagram(out_path: str, show_slopes: bool = False, badge: str = "Ellingham Diagram (ΔG° vs T)") -> str:
    c = DiagramCanvas(720, 420, badge=badge)
    ax = AxesPlot(c, (62, 58, 505, 328), (0, 2000), (-1150, 0), xlabel="Temperature T (K)", ylabel="ΔG° (kJ/mol O₂)", zero_axes=False)
    # Draw frame axes manually since y is negative (-1150 to 0)
    c.add(f'<line x1="{ax.px0}" y1="{ax.py0}" x2="{ax.px0}" y2="{ax.py1}" stroke="#475569" stroke-width="2"/>')
    c.add(f'<line x1="{ax.px0}" y1="{ax.py1}" x2="{ax.px1}" y2="{ax.py1}" stroke="#475569" stroke-width="2" marker-end="url(#axisArrow)"/>')
    c.add(f'<line x1="{ax.px0}" y1="{ax.py0}" x2="{ax.px1}" y2="{ax.py0}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4 4"/>')
    c.text(ax.px0, ax.py0 - 12, "ΔG° (kJ/mol O₂)", size=11.5, color="#1e293b", weight="700", anchor="start")
    c.text(ax.px1, ax.py1 + 26, "Temperature T (K)", size=11.5, color="#1e293b", weight="700", anchor="end")
    for xv, lbl in [(500, "500"), (1000, "1000"), (1500, "1500")]:
        c.add(f'<line x1="{ax.sx(xv):.1f}" y1="{ax.py1-4:.1f}" x2="{ax.sx(xv):.1f}" y2="{ax.py1+4:.1f}" stroke="#475569" stroke-width="1.4"/>')
        c.text(ax.sx(xv), ax.py1 + 16, lbl, size=10.5, color="#334155", weight="700", anchor="middle")
    for yv in (0, -400, -800, -1100):
        c.text(ax.px0 - 8, ax.sy(yv) + 4, str(yv), size=10.5, color="#334155", weight="700", anchor="end")
    # 2Mg + O2 -> 2MgO (steep upward, kink at 1363K Mg boiling)
    ax.plot_polyline([(300, -1060), (1363, -840), (1900, -610)], color="#dc2626", width=2.8)
    # 2Fe + O2 -> 2FeO (upward)
    ax.plot_polyline([(300, -490), (1850, -285)], color="#2563eb", width=2.8)
    # C + O2 -> CO2 (horizontal)
    ax.plot_polyline([(300, -394), (1900, -396)], color="#16a34a", width=2.8)
    # 2C + O2 -> 2CO (downward)
    ax.plot_polyline([(300, -270), (1900, -560)], color="#7c3aed", width=2.8)
    # Right-margin labels well-separated (plus red on lower uncrowded branch)
    c.text(ax.sx(440), ax.sy(-905), "2Mg + O₂ → 2MgO", size=11.5, color="#b91c1c", weight="700")
    c.text(ax.px1 + 12, ax.sy(-285) + 4, "2Fe + O₂ → 2FeO", size=11.5, color="#1d4ed8", weight="700")
    c.text(ax.px1 + 12, ax.sy(-396) + 4, "C + O₂ → CO₂", size=11.5, color="#15803d", weight="700")
    c.text(ax.px1 + 12, ax.sy(-560) + 4, "2C + O₂ → 2CO", size=11.5, color="#6d28d9", weight="700")
    c.text(ax.px1 + 12, ax.sy(-618) + 4, "2MgO (above 1650K)", size=10.5, color="#b91c1c", weight="600")
    return c.save(out_path)
