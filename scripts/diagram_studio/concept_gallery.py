"""Specialized SVG textbook schematics across Optics, Waves, Modern Physics, VSEPR, Electrochem, & Biology."""

from __future__ import annotations
import math
from typing import Dict, Optional, Sequence, Tuple
from .svg_core import DiagramCanvas, AxesPlot
from .physics_lib import draw_wire, draw_node, draw_resistor, draw_battery, draw_diode
from .stem_lib import draw_callout


def make_photoelectric_graph(f0: float, out_path: str, metal_label: str = "Metal A", second_f0: Optional[float] = None) -> str:
    c = DiagramCanvas(720, 420, badge="Photoelectric Effect: K_max vs Frequency")
    ax = AxesPlot(c, (48, 52, 624, 345), (0, max(f0 * 2.2, 12)), (-5, 7), xlabel="Frequency ν (×10¹⁴ Hz)", ylabel="K_max (eV)")
    slope = 0.72
    ax.plot_fn(lambda v: max(0.0, slope * (v - f0)) if v >= f0 else None, f0, max(f0 * 2.1, 11.5), color="#2563eb", width=3.2)
    ax.plot_fn(lambda v: slope * (v - f0), 0, f0, color="#2563eb", width=1.8, dashed="5 4")
    ax.xtick(f0, f"ν₀ = {f0:g}", dashed_v=True)
    ax.dot(f0, 0, color="#dc2626", r=5)
    c.text(ax.sx(f0 * 1.65), ax.sy(slope * f0 * 0.65) - 12, metal_label, size=12, color="#1d4ed8", weight="700")
    if second_f0:
        ax.plot_fn(lambda v: slope * (v - second_f0), second_f0, max(f0 * 2.1, 11.5), color="#dc2626", width=2.8)
        ax.xtick(second_f0, f"ν₀' = {second_f0:g}", dashed_v=True)
        c.text(ax.sx(second_f0 * 1.4), ax.sy(slope * second_f0 * 0.4) + 16, "Metal B", size=12, color="#b91c1c", weight="700")
    return c.save(out_path)


def make_carnot_cycle_diagram(th: float, tc: float, out_path: str) -> str:
    c = DiagramCanvas(720, 420, badge=f"Carnot Heat Engine Cycle (T_H={th:g}K, T_C={tc:g}K)")
    ax = AxesPlot(c, (48, 52, 624, 345), (0.5, 9.5), (0.5, 9.5), xlabel="Volume V", ylabel="Pressure P")
    # 4 points of Carnot cycle: A(2, 7.5) -> B(4.8, 4.0) isothermal T_H, B->C(7.2, 1.8) adiabatic, C->D(3.8, 3.2) iso T_C, D->A adiabatic
    # Exact curves: Isothermal P=k/V, Adiabatic P=c/V^1.4
    pts_ab = [(v, 15.0 / v) for v in [2.0 + i * 2.4 / 30 for i in range(31)]]
    pts_bc = [(v, 15.0 / 4.4 * ((4.4 / v) ** 1.5)) for v in [4.4 + i * 2.8 / 30 for i in range(31)]]
    p_c = pts_bc[-1][1]
    pts_cd = [(v, (p_c * 7.2) / v) for v in [7.2 - i * 3.8 / 30 for i in range(31)]]
    pts_da = [(v, (p_c * 7.2 / 3.4) * ((3.4 / v) ** 1.5)) for v in [3.4 - i * 1.4 / 30 for i in range(31)]]
    full = pts_ab + pts_bc + pts_cd + pts_da
    ax.plot_polyline(full, color="#2563eb", width=0, close=True, fill="#3b82f6", fill_opacity=0.14)
    ax.plot_polyline(pts_ab, color="#dc2626", width=3.0)
    ax.plot_polyline(pts_bc, color="#2563eb", width=3.0)
    ax.plot_polyline(pts_cd, color="#16a34a", width=3.0)
    ax.plot_polyline(pts_da, color="#2563eb", width=3.0)
    # 4 directional cycle arrows along edges A->B, B->C, C->D, D->A
    c.arrow(ax.sx(pts_ab[11][0]), ax.sy(pts_ab[11][1]), ax.sx(pts_ab[18][0]), ax.sy(pts_ab[18][1]), color="#dc2626", marker="arrowRed", width=2.4)
    c.arrow(ax.sx(pts_bc[11][0]), ax.sy(pts_bc[11][1]), ax.sx(pts_bc[18][0]), ax.sy(pts_bc[18][1]), color="#2563eb", marker="arrowBlue", width=2.4)
    c.arrow(ax.sx(pts_cd[11][0]), ax.sy(pts_cd[11][1]), ax.sx(pts_cd[18][0]), ax.sy(pts_cd[18][1]), color="#16a34a", marker="arrowGreen", width=2.4)
    c.arrow(ax.sx(pts_da[11][0]), ax.sy(pts_da[11][1]), ax.sx(pts_da[18][0]), ax.sy(pts_da[18][1]), color="#2563eb", marker="arrowBlue", width=2.4)
    for lbl, (vx, px), dx, dy in [("A", pts_ab[0], -14, -8), ("B", pts_ab[-1], 10, -8), ("C", pts_bc[-1], 10, 8), ("D", pts_cd[-1], -16, 12)]:
        ax.dot(vx, px, color="#0f172a", r=4.8, label=lbl, dx=dx, dy=dy)
    c.pill_badge(ax.sx(4.0), ax.sy(6.8), f"T_H = {th:g} K", bg="#fef2f2", border="#fecaca", fg="#b91c1c", font_size=11.5, px=8, height=20)
    c.pill_badge(ax.sx(5.4), ax.sy(1.15), f"T_C = {tc:g} K", bg="#f0fdf4", border="#86efac", fg="#15803d", font_size=11.5, px=8, height=20)
    return c.save(out_path)


def make_standing_wave_pipe(pipe_type: str, harmonic: int, out_path: str) -> str:
    """Draws closed or open organ pipe standing wave displacement envelopes."""
    c = DiagramCanvas(720, 390, badge=f"{pipe_type.title()} Organ Pipe (Harmonic n = {harmonic})")
    x0, x1, y_top, y_bot = 130, 590, 145, 275
    ym = (y_top + y_bot) / 2
    L = x1 - x0
    # Pipe walls
    c.add(f'<line x1="{x0}" y1="{y_top}" x2="{x1}" y2="{y_top}" stroke="#334155" stroke-width="3.5"/>')
    c.add(f'<line x1="{x0}" y1="{y_bot}" x2="{x1}" y2="{y_bot}" stroke="#334155" stroke-width="3.5"/>')
    if pipe_type == "closed":
        c.add(f'<line x1="{x0}" y1="{y_top}" x2="{x0}" y2="{y_bot}" stroke="#334155" stroke-width="4.5"/>')
        k = (2 * harmonic - 1) * math.pi / (2 * L)
        fn = lambda x: math.sin(k * (x - x0))
    else:
        k = harmonic * math.pi / L
        fn = lambda x: math.cos(k * (x - x0))

    amp = 46.0
    pts_top = [(x0 + i * L / 140, ym - amp * fn(x0 + i * L / 140)) for i in range(141)]
    pts_bot = [(x0 + i * L / 140, ym + amp * fn(x0 + i * L / 140)) for i in range(141)]
    d1 = "M " + " L ".join(f"{x:.1f} {y:.1f}" for x, y in pts_top)
    d2 = "M " + " L ".join(f"{x:.1f} {y:.1f}" for x, y in pts_bot)
    c.add(f'<path d="{d1}" fill="none" stroke="#2563eb" stroke-width="2.8"/>')
    c.add(f'<path d="{d2}" fill="none" stroke="#2563eb" stroke-width="2.4" stroke-dasharray="5 4"/>')
    c.add(f'<line x1="{x0}" y1="{ym}" x2="{x1}" y2="{ym}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4 4"/>')
    c.pill_badge(360, 325, "Length L", bg="#ffffff", border="#cbd5e1", fg="#334155", font_size=12, px=10, height=22)
    return c.save(out_path)


def make_ydse_diagram(out_path: str, badge: str = "Young's Double Slit Interference (YDSE)") -> str:
    c = DiagramCanvas(720, 420, badge=badge)
    # Slits screen at x=210, viewing screen at x=560
    c.add('<line x1="210" y1="80" x2="210" y2="178" stroke="#1e293b" stroke-width="5"/>')
    c.add('<line x1="210" y1="194" x2="210" y2="256" stroke="#1e293b" stroke-width="5"/>')
    c.add('<line x1="210" y1="272" x2="210" y2="370" stroke="#1e293b" stroke-width="5"/>')
    c.add('<line x1="560" y1="75" x2="560" y2="375" stroke="#0f172a" stroke-width="4.5"/>')
    s1, s2, P, O = (210, 186), (210, 264), (560, 145), (560, 225)
    c.add(f'<line x1="{s1[0]}" y1="{s1[1]}" x2="{P[0]}" y2="{P[1]}" stroke="#dc2626" stroke-width="2.4"/>')
    c.add(f'<line x1="{s2[0]}" y1="{s2[1]}" x2="{P[0]}" y2="{P[1]}" stroke="#dc2626" stroke-width="2.4"/>')
    c.add(f'<line x1="120" y1="225" x2="560" y2="225" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="5 4"/>')
    c.text(224, 202, "S₁", size=12.5, color="#1d4ed8", weight="700")
    c.text(224, 282, "S₂", size=12.5, color="#1d4ed8", weight="700")
    # Slit separation dimension bracket d
    c.add('<line x1="170" y1="186" x2="206" y2="186" stroke="#64748b" stroke-width="1.2" stroke-dasharray="3 2"/>')
    c.add('<line x1="170" y1="264" x2="206" y2="264" stroke="#64748b" stroke-width="1.2" stroke-dasharray="3 2"/>')
    c.add('<line x1="176" y1="186" x2="176" y2="264" stroke="#1d4ed8" stroke-width="1.8" marker-start="url(#arrowBlue)" marker-end="url(#arrowBlue)"/>')
    c.pill_badge(152, 225, "d", bg="#eff6ff", border="#bfdbfe", fg="#1d4ed8", font_size=12, px=8, height=20)
    # Screen separation dimension arrow D >> d
    c.add('<line x1="210" y1="345" x2="560" y2="345" stroke="#475569" stroke-width="1.8" marker-start="url(#axisArrow)" marker-end="url(#axisArrow)"/>')
    c.pill_badge(385, 345, "Distance D >> d", bg="#ffffff", border="#cbd5e1", fg="#334155", font_size=12, px=10, height=22)
    c.add(f'<circle cx="{P[0]}" cy="{P[1]}" r="5.5" fill="#dc2626"/>')
    c.text(576, 149, "P (Fringe y)", size=12.5, color="#b91c1c", weight="700")
    c.text(576, 229, "O (Central Max)", size=12.5, color="#334155", weight="700")
    return c.save(out_path)


def make_rectifier_or_diode_circuit(kind: str, v_dc: float, r1: float, out_path: str, v_knee: float = 0.0) -> str:
    if kind == "half_wave":
        c = DiagramCanvas(720, 400, badge="Half-Wave Rectifier Waveform & Output")
        ax = AxesPlot(c, (48, 52, 624, 325), (0, 4 * math.pi), (-1.4, 1.4), xlabel="ωt", ylabel="V_out")
        ax.plot_fn(lambda t: math.sin(t), 0, 4 * math.pi, color="#cbd5e1", width=2.0, dashed="5 4")
        ax.plot_fn(lambda t: max(0.0, math.sin(t)), 0, 4 * math.pi, color="#2563eb", width=3.2)
        c.legend_row([("#cbd5e1", "Input AC (f)"), ("#2563eb", "Output Pulsating DC (f)")])
        return c.save(out_path)
    if kind == "full_wave":
        c = DiagramCanvas(720, 400, badge="Full-Wave Rectifier Output Waveform")
        ax = AxesPlot(c, (48, 52, 624, 325), (0, 4 * math.pi), (-1.4, 1.4), xlabel="ωt", ylabel="V_out")
        ax.plot_fn(lambda t: math.sin(t), 0, 4 * math.pi, color="#cbd5e1", width=2.0, dashed="5 4")
        ax.plot_fn(lambda t: abs(math.sin(t)), 0, 4 * math.pi, color="#16a34a", width=3.2)
        c.legend_row([("#cbd5e1", "Input AC (f)"), ("#16a34a", "Full-Wave Output (2f)")])
        return c.save(out_path)
    # Forward-biased / reverse-biased simple diode-resistor DC circuit
    c = DiagramCanvas(720, 410, badge=f"Diode-Resistor Circuit (V_knee = {v_knee:g} V)")
    draw_wire(c, [(160, 140), (245, 140)], w=2.5)
    draw_diode(c, 245, 140, 385, 140, label=f"D ({'Ideal' if v_knee == 0 else f'{v_knee:g}V'})")
    draw_resistor(c, 385, 140, 560, 140, label=f"{r1:g} Ω", label_offset=-22)
    draw_wire(c, [(560, 140), (560, 300), (420, 300)], w=2.5)
    draw_wire(c, [(160, 140), (160, 300), (300, 300)], w=2.5)
    draw_battery(c, 300, 300, 420, 300, label=f"{v_dc:g} V", label_offset=24)
    return c.save(out_path)


def make_solenoid_or_loop_diagram(kind: str, out_path: str, badge: str = "") -> str:
    if kind == "loop":
        c = DiagramCanvas(720, 410, badge=badge or "Magnetic Field Along Axis of Circular Loop")
        c.add('<ellipse cx="260" cy="215" rx="34" ry="110" fill="none" stroke="#2563eb" stroke-width="4"/>')
        c.add('<line x1="110" y1="215" x2="610" y2="215" stroke="#475569" stroke-width="1.6" stroke-dasharray="5 4"/>')
        c.arrow(260, 215, 260, 105, color="#dc2626", marker="arrowRed", width=2.2)
        c.text(242, 160, "R", size=13, color="#b91c1c", weight="700")
        c.add('<circle cx="480" cy="215" r="5" fill="#0f172a"/>')
        c.arrow(480, 215, 555, 215, color="#16a34a", marker="arrowGreen", width=2.8)
        c.pill_badge(520, 188, "B_axial", bg="#f0fdf4", border="#86efac", fg="#15803d", font_size=12, px=8, height=22)
        c.pill_badge(370, 240, "x", bg="#ffffff", border="#cbd5e1", fg="#334155", font_size=12, px=8, height=20)
        return c.save(out_path)
    c = DiagramCanvas(720, 390, badge=badge or "Long Current-Carrying Solenoid")
    c.add('<rect x="160" y="145" width="400" height="120" rx="12" fill="#eff6ff" stroke="#93c5fd" stroke-width="1.8"/>')
    for i in range(9):
        cx = 190 + i * 42
        c.add(f'<ellipse cx="{cx}" cy="205" rx="14" ry="62" fill="none" stroke="#1d4ed8" stroke-width="2.8"/>')
    c.arrow(120, 205, 610, 205, color="#dc2626", marker="arrowRed", width=3.0)
    c.pill_badge(520, 178, "B = μ₀ n I", bg="#fef2f2", border="#fecaca", fg="#b91c1c", font_size=12, px=10, height=22)
    return c.save(out_path)


def make_vsepr_geometry(shape: str, out_path: str) -> str:
    c = DiagramCanvas(680, 410, badge=f"VSEPR Geometry: {shape.replace('_', ' ').title()}")
    cx, cy = 340, 215
    def atom(x: float, y: float, r: float, fill: str, lbl: str) -> None:
        c.add(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{fill}" stroke="#0f172a" stroke-width="2"/>')
        c.text(x, y + 4.5, lbl, size=12, color="#ffffff", weight="700", anchor="middle")

    pts: Sequence[Tuple[float, float, str]] = []
    if shape == "linear":
        pts = [(cx - 125, cy, "X"), (cx + 125, cy, "X")]
        c.pill_badge(cx, cy - 42, "Bond angle = 180° (sp)", bg="#eff6ff", border="#bfdbfe", fg="#1d4ed8", font_size=12, px=10, height=22)
    elif shape == "trigonal_planar":
        pts = [(cx, cy - 110, "X"), (cx - 95, cy + 55, "X"), (cx + 95, cy + 55, "X")]
        c.pill_badge(cx, cy + 125, "120° (sp²)", bg="#eff6ff", border="#bfdbfe", fg="#1d4ed8", font_size=12, px=10, height=22)
    elif shape == "tetrahedral":
        pts = [(cx, cy - 115, "X"), (cx - 105, cy + 62, "X"), (cx + 110, cy + 45, "X"), (cx + 32, cy + 100, "X")]
        c.pill_badge(cx, cy + 145, "109.5° (sp³)", bg="#eff6ff", border="#bfdbfe", fg="#1d4ed8", font_size=12, px=10, height=22)
    elif shape == "trigonal_bipyramidal":
        pts = [(cx, cy - 120, "X"), (cx, cy + 120, "X"), (cx - 115, cy, "X"), (cx + 85, cy - 38, "X"), (cx + 85, cy + 38, "X")]
        c.add(f'<polygon points="{cx-115},{cy} {cx+85},{cy-38} {cx+85},{cy+38}" fill="#e2e8f0" fill-opacity="0.35" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="4 3"/>')
        c.pill_badge(cx + 150, cy + 130, "90°, 120° (sp³d)", bg="#eff6ff", border="#bfdbfe", fg="#1d4ed8", font_size=11.5, px=9, height=21)
    else:  # octahedral
        pts = [(cx, cy - 115, "X"), (cx, cy + 115, "X"), (cx - 115, cy, "X"), (cx + 115, cy, "X"), (cx - 65, cy - 52, "X"), (cx + 65, cy + 52, "X")]
        c.add(f'<polygon points="{cx-115},{cy} {cx-65},{cy-52} {cx+115},{cy} {cx+65},{cy+52}" fill="#e2e8f0" fill-opacity="0.35" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="4 3"/>')
        c.pill_badge(cx + 150, cy + 130, "90° (sp³d²)", bg="#eff6ff", border="#bfdbfe", fg="#1d4ed8", font_size=11.5, px=9, height=21)

    for px, py, _ in pts:
        c.add(f'<line x1="{cx}" y1="{cy}" x2="{px:.1f}" y2="{py:.1f}" stroke="#334155" stroke-width="3.2"/>')
    for px, py, lbl in pts:
        atom(px, py, 18, "#2563eb", lbl)
    atom(cx, cy, 24, "#dc2626", "A")
    return c.save(out_path)


def make_galvanic_cell_diagram(anode: str, cathode: str, e_anode: float, e_cathode: float, out_path: str) -> str:
    c = DiagramCanvas(720, 420, badge=f"Galvanic Cell ({anode} | {anode}²⁺ || {cathode}²⁺ | {cathode})")
    # Two beakers
    for bx, sol_col, elec_lbl, ion_lbl, e_val in [
        (135, "#eff6ff", anode, f"{anode}²⁺", e_anode),
        (435, "#f0fdf4", cathode, f"{cathode}²⁺", e_cathode),
    ]:
        c.add(f'<rect x="{bx}" y="175" width="150" height="175" rx="10" fill="{sol_col}" stroke="#475569" stroke-width="2.4"/>')
        c.add(f'<rect x="{bx+58}" y="120" width="26" height="170" rx="4" fill="#64748b" stroke="#0f172a" stroke-width="2"/>')
        c.text(bx + 71, 212, elec_lbl, size=12.5, color="#ffffff", weight="700", anchor="middle")
        c.text(bx + 75, 326, ion_lbl, size=12, color="#334155", weight="700", anchor="middle")
        c.text(bx + 75, 375, f"E° = {e_val:+.2f} V", size=12, color="#1d4ed8", weight="700", anchor="middle")
    # Salt bridge inverted U
    c.add('<path d="M 245 250 L 245 148 Q 245 130 265 130 L 455 130 Q 475 130 475 148 L 475 250" fill="none" stroke="#f59e0b" stroke-width="16" stroke-linecap="round"/>')
    c.text(360, 120, "Salt Bridge (KCl)", size=11.5, color="#b45309", weight="700", anchor="middle")
    # External wire + voltmeter
    draw_wire(c, [(206, 120), (206, 72), (332, 72)], w=2.5)
    draw_wire(c, [(388, 72), (506, 72), (506, 120)], w=2.5)
    c.add('<circle cx="360" cy="72" r="26" fill="#ffffff" stroke="#0f172a" stroke-width="2.4"/>')
    c.text(360, 77, "V", size=15, color="#0f172a", weight="700", anchor="middle")
    c.arrow(235, 62, 295, 62, color="#dc2626", marker="arrowRed", width=2.4)
    c.text(265, 52, "e⁻ flow", size=11.5, color="#dc2626", weight="700", anchor="middle")
    return c.save(out_path)


def make_biology_schematic(kind: str, callouts: Dict[str, str], out_path: str) -> str:
    """Clean NCERT biology schematics for synapse, stomata, replication fork, gel electrophoresis."""
    if kind == "synapse":
        c = DiagramCanvas(720, 425, badge="Transmission Across Chemical Synapse")
        # Axon terminal bulb (Presynaptic knob) with mitochondria inside
        c.add('<path d="M 268 58 L 268 136 C 214 166 206 236 268 250 L 452 250 C 514 236 506 166 452 136 L 452 58" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2.6"/>')
        # Mitochondrion inside terminal
        c.add('<ellipse cx="360" cy="105" rx="34" ry="16" fill="#fed7aa" stroke="#ea580c" stroke-width="2"/>')
        c.add('<path d="M 332 105 Q 340 96 348 105 Q 356 114 364 105 Q 372 96 380 105" fill="none" stroke="#c2410c" stroke-width="1.6"/>')
        # Synaptic vesicles containing neurotransmitter dots
        for vx, vy in [(296, 175), (360, 162), (424, 176), (324, 212), (392, 214)]:
            c.add(f'<circle cx="{vx}" cy="{vy}" r="18" fill="#fef08a" stroke="#ca8a04" stroke-width="2"/>')
            for dx, dy in [(-5, -3), (5, -2), (0, 5)]:
                c.add(f'<circle cx="{vx+dx}" cy="{vy+dy}" r="2.6" fill="#dc2626"/>')
        # Released neurotransmitter molecules in cleft
        for nx, ny in [(306, 266), (344, 272), (380, 264), (416, 270)]:
            c.add(f'<circle cx="{nx}" cy="{ny}" r="3.2" fill="#dc2626"/>')
        # Post-synaptic dendrite membrane + Y-shaped receptors
        c.add('<rect x="190" y="298" width="340" height="78" rx="16" fill="#dcfce7" stroke="#16a34a" stroke-width="2.6"/>')
        for rx in (270, 345, 420):
            c.add(f'<path d="M {rx} 298 L {rx} 285 M {rx-9} 276 L {rx} 285 L {rx+9} 276" fill="none" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/>')
        anchors = {
            "vesicles": (296, 175, 128, 175),
            "cleft": (360, 272, 588, 268),
            "receptors": (422, 282, 588, 326),
            "pre_membrane": (474, 215, 588, 210),
        }
    elif kind == "stomata":
        c = DiagramCanvas(720, 415, badge="Stomatal Apparatus (Guard Cells & Pore)")
        # Polygonal epidermal / subsidiary cells surrounding central guard cells
        poly_cells = [
            "M 235 120 L 320 95 L 352 124 C 292 145 292 275 352 296 L 310 325 L 225 280 Z",
            "M 485 120 L 400 95 L 368 124 C 428 145 428 275 368 296 L 410 325 L 495 280 Z",
            "M 155 155 L 235 120 L 225 280 L 155 245 Z",
            "M 565 155 L 485 120 L 495 280 L 565 245 Z",
        ]
        for pc in poly_cells:
            c.add(f'<path d="{pc}" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2" stroke-linejoin="round"/>')
        # Kidney-shaped Guard Cells with thick concave inner walls!
        c.add('<path d="M 352 126 C 282 140 282 280 352 294 C 334 248 334 172 352 126 Z" fill="#bbf7d0" stroke="#15803d" stroke-width="2.6"/>')
        c.add('<path d="M 368 126 C 438 140 438 280 368 294 C 386 248 386 172 368 126 Z" fill="#bbf7d0" stroke="#15803d" stroke-width="2.6"/>')
        c.add('<path d="M 352 126 C 334 172 334 248 352 294" fill="none" stroke="#14532d" stroke-width="4.5" stroke-linecap="round"/>')
        c.add('<path d="M 368 126 C 386 172 386 248 368 294" fill="none" stroke="#14532d" stroke-width="4.5" stroke-linecap="round"/>')
        c.add('<ellipse cx="360" cy="210" rx="10" ry="44" fill="#ffffff" stroke="#166534" stroke-width="1.6"/>')
        # Chloroplasts + nuclei inside guard cells
        for cx0, cy0 in [(324, 170), (318, 244), (396, 170), (402, 244)]:
            c.add(f'<circle cx="{cx0}" cy="{cy0}" r="6.5" fill="#15803d"/>')
        c.add('<ellipse cx="316" cy="208" rx="8" ry="11" fill="#86efac" stroke="#166534" stroke-width="1.5"/>')
        c.add('<ellipse cx="404" cy="208" rx="8" ry="11" fill="#86efac" stroke="#166534" stroke-width="1.5"/>')
        anchors = {
            "guard_cell": (316, 208, 128, 210),
            "pore": (360, 210, 595, 215),
            "chloroplast": (396, 170, 595, 145),
            "epidermal": (212, 165, 128, 130),
        }
    elif kind == "replication_fork":
        c = DiagramCanvas(720, 415, badge="DNA Replication Fork (5' → 3' Synthesis)")
        # Unwound duplex + fork arms
        c.add('<path d="M 110 185 L 330 185 L 555 102" fill="none" stroke="#1d4ed8" stroke-width="4.5" stroke-linecap="round"/>')
        c.add('<path d="M 110 235 L 330 235 L 555 318" fill="none" stroke="#1d4ed8" stroke-width="4.5" stroke-linecap="round"/>')
        # Base-pair rungs on unwound duplex left of fork
        for rx in range(130, 315, 26):
            c.add(f'<line x1="{rx}" y1="185" x2="{rx}" y2="235" stroke="#93c5fd" stroke-width="2.5"/>')
        # Polarities on ALL 4 ends of parental templates (5'->3' antiparallel!)
        c.text(92, 190, "5'", size=13, color="#1d4ed8", weight="700", anchor="end")
        c.text(566, 105, "3'", size=13, color="#1d4ed8", weight="700")
        c.text(92, 240, "3'", size=13, color="#1d4ed8", weight="700", anchor="end")
        c.text(566, 324, "5'", size=13, color="#1d4ed8", weight="700")
        # Leading daughter 5' -> 3' into fork
        c.arrow(535, 128, 355, 194, color="#dc2626", marker="arrowRed", width=3.2)
        # Lagging Okazaki fragments 5' -> 3' away from fork
        c.arrow(355, 232, 412, 252, color="#16a34a", marker="arrowGreen", width=3.0)
        c.arrow(430, 258, 488, 278, color="#16a34a", marker="arrowGreen", width=3.0)
        c.arrow(506, 284, 554, 300, color="#16a34a", marker="arrowGreen", width=3.0)
        anchors = {
            "leading": (440, 162, 430, 75),
            "lagging": (455, 266, 460, 360),
            "fork": (325, 210, 235, 110),
        }
    else:  # gel electrophoresis
        c = DiagramCanvas(720, 410, badge="Agarose Gel Electrophoresis")
        c.add('<rect x="130" y="75" width="460" height="295" rx="12" fill="#f8fafc" stroke="#334155" stroke-width="2.5"/>')
        c.text(105, 115, "(-)", size=16, color="#dc2626", weight="700", anchor="end")
        c.text(105, 350, "(+)", size=16, color="#1d4ed8", weight="700", anchor="end")
        for lx, bands in [(210, [115, 160, 215, 290, 335]), (320, [120, 225]), (430, [160, 320]), (520, [295])]:
            c.add(f'<rect x="{lx-24}" y="90" width="48" height="14" rx="3" fill="#cbd5e1" stroke="#64748b"/>')
            for by in bands:
                c.add(f'<rect x="{lx-20}" y="{by}" width="40" height="7" rx="3" fill="#ea580c"/>')
        anchors = {
            "wells": (320, 96, 320, 52),
            "largest": (210, 118, 82, 145),
            "smallest": (210, 338, 82, 315),
        }
    for part, lbl in callouts.items():
        if part in anchors:
            tx, ty, lx, ly = anchors[part]
            draw_callout(c, tx, ty, lx, ly, lbl, color="#dc2626")
    return c.save(out_path)


def make_ecological_pyramid(kind: str, out_path: str, badge: str = "", show_examples: bool = False) -> str:
    c = DiagramCanvas(720, 410, badge=badge or "Ecological Pyramid (Trophic Levels)")
    if kind == "upright":
        tiers = [(380, "Producers (PP)" if not show_examples else "Grass / PP", "#16a34a"), (280, "Primary Consumers (PC)", "#22c55e"), (180, "Secondary Consumers (SC)", "#f59e0b"), (100, "Tertiary Consumers (TC)", "#ef4444")]
    elif kind == "inverted":
        tiers = [(110, "Producers (PP)" if not show_examples else "Phytoplankton (PP)", "#0284c7"), (320, "Primary Consumers (PC)" if not show_examples else "Zooplankton (PC)", "#3b82f6"), (380, "Secondary Consumers (SC)", "#8b5cf6")]
    else:
        tiers = [(95, "Producers (PP)" if not show_examples else "Single Tree (PP)", "#15803d"), (360, "Primary Consumers (PC)" if not show_examples else "Birds / Insects (PC)", "#f59e0b"), (170, "Secondary Consumers (SC)" if not show_examples else "Hyperparasites (SC)", "#ef4444")]
    y_bot = 345
    h_box = 56
    for idx, (w, lbl, col) in enumerate(tiers):
        y = y_bot - idx * (h_box + 8) - h_box
        c.add(f'<rect x="{300 - w/2:.1f}" y="{y}" width="{w}" height="{h_box}" rx="8" fill="{col}" fill-opacity="0.82" stroke="#ffffff" stroke-width="2"/>')
        c.text(525, y + 32, lbl, size=12, color="#334155", weight="700")
    return c.save(out_path)
