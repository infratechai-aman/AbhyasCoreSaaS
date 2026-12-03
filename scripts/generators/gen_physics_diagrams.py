"""Generates 400+ verified diagram-first Physics MCQs with bespoke SVG illustrations."""

from __future__ import annotations
import math
import os
import random
import sys
from collections import defaultdict
from typing import Dict, List

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, os.path.join(ROOT_DIR, "scripts"))

from diagram_studio.physics_diagrams import (
    make_vt_graph, make_at_graph, make_fx_graph, make_option_curve,
    make_projectile_diagram, make_atwood_pulley, make_table_pulley,
    make_incline_block, make_pv_cycle, make_wheatstone_circuit,
    make_ladder_or_combo_resistors, make_capacitor_network,
    make_logic_gate_circuit, make_lcr_phasor, make_optics_lens_setup,
    make_gauss_dipole_visual, make_dipole_probe, make_b_field_region,
)
from diagram_studio.concept_gallery import (
    make_carnot_cycle_diagram, make_rectifier_or_diode_circuit,
)
from diagram_studio.extra_diagrams import make_potentiometer_or_bridge
from generators.xml_writer import build_question_spec, upsert_chapter_questions

OUT_DIR = os.path.join(ROOT_DIR, "public", "question-images", "generated", "physics")
PREFIX = "gen_phy_"


def _frac_or_num(num: float, unit: str = "") -> str:
    if abs(num - round(num)) < 1e-6:
        val = str(int(round(num)))
    else:
        val = f"{num:.2f}".rstrip("0").rstrip(".")
    return f"{val} {unit}".strip()


def _unique_num_opts(correct: float, candidates: List[float], unit: str, positive_only: bool = True) -> List[str]:
    vals = [correct]
    for c in candidates:
        if positive_only and c < 0:
            continue
        if all(abs(c - v) > 1e-3 for v in vals):
            vals.append(c)
        if len(vals) == 4:
            break
    step = max(1.0, abs(correct) * 0.25)
    k = 1
    while len(vals) < 4:
        cand = round(correct + k * step, 2)
        if all(abs(cand - v) > 1e-3 for v in vals):
            vals.append(cand)
        k += 1
    return [_frac_or_num(v, unit) for v in vals]


def generate_physics() -> int:
    rng = random.Random(202601)
    by_chap: Dict[str, List[Dict]] = defaultdict(list)

    # Pre-render reusable option curve icons for graph-matching questions (kept clean under shared/ dir)
    opt_dir = os.path.join(OUT_DIR, "opt_curves")
    opt_curves_rel: Dict[str, str] = {}
    for key, xl, yl in [
        ("linear_inc", "t", "v"), ("linear_dec", "t", "v"), ("const_pos", "t", "v"), ("parabola_up", "t", "v"),
        ("piecewise_xt_v", "t", "v"), ("step_pos_neg_signed", "t", "v"), ("sine_signed", "t", "v"), ("parabola_down", "t", "v"),
        ("inv_sq_sphere", "r", "E(r)"), ("hollow_sphere", "r", "E(r)"), ("const_then_inv", "r", "E(r)"), ("exp_decay", "r", "E(r)"),
    ]:
        rel = f"/question-images/generated/physics/opt_curves/{key}.svg"
        make_option_curve(key, os.path.join(opt_dir, f"{key}.svg"), xlabel=xl, ylabel=yl)
        opt_curves_rel[key] = rel

    # ── 1. KINEMATICS (90 Qs: 40 v-t, 20 a-t, 15 x-t->v-t match, 15 projectile) ──
    for i in range(40):
        qid = f"{PREFIX}kin_vt_{i}"
        t1 = rng.choice([2, 3, 4, 5])
        t2 = t1 + rng.choice([2, 3, 4, 5])
        t3 = t2 + rng.choice([2, 3, 4])
        v1 = rng.choice([4, 6, 8, 10, 12, 16, 20])
        mode = i % 3
        if mode == 0:  # trapezoid 0->v1->v1->0
            segs = [(0, 0, t1, v1), (t1, v1, t2, v1), (t2, v1, t3, 0)]
            disp = 0.5 * v1 * t1 + v1 * (t2 - t1) + 0.5 * v1 * (t3 - t2)
            ask = "total displacement"
            exp_txt = f"Area under v-t graph = 1/2({t1})({v1}) + ({t2-t1})({v1}) + 1/2({t3-t2})({v1}) = {_frac_or_num(disp, 'm')}."
            opts_txt = _unique_num_opts(disp, [v1 * t3, disp * 0.5, disp + v1 * 2, abs(disp - 10)], "m")
        elif mode == 1:  # signed displacement with negative triangle
            v_neg = -rng.choice([4, 6, 8, 10])
            segs = [(0, 0, t1, v1), (t1, v1, t2, 0), (t2, 0, t3, v_neg)]
            ask_dist = (i % 2 == 0)
            a_pos = 0.5 * v1 * t2
            a_neg = 0.5 * abs(v_neg) * (t3 - t2)
            ans = (a_pos + a_neg) if ask_dist else (a_pos - a_neg)
            ask = "total distance travelled" if ask_dist else "net displacement"
            exp_txt = f"Positive area = {a_pos:g} m, Negative area magnitude = {a_neg:g} m -> {ask} = {_frac_or_num(ans, 'm')}."
            opts_txt = _unique_num_opts(ans, [a_pos - a_neg if ask_dist else a_pos + a_neg, a_pos, a_pos + 2 * a_neg], "m", positive_only=ask_dist)
        else:  # slope = acceleration in segment 1 or 3
            segs = [(0, 2, t1, v1 + 2), (t1, v1 + 2, t2, v1 + 2), (t2, v1 + 2, t3, 0)]
            ans = v1 / t1
            ask = f"acceleration during t = 0 to t = {t1} s"
            exp_txt = f"Slope of v-t graph = ({v1+2} - 2) / {t1} = {_frac_or_num(ans, 'm/s^2')}."
            opts_txt = _unique_num_opts(ans, [ans * 2, ans / 2, -ans, ans + 2], "m/s^2")
        rel = f"/question-images/generated/physics/kin_vt_{i}.svg"
        make_vt_graph(segs, os.path.join(OUT_DIR, f"kin_vt_{i}.svg"), highlight_area=(mode != 2))
        by_chap["kinematics"].append(build_question_spec(
            qid, "easy" if mode == 0 else "medium",
            f"From the velocity-time (v-t) graph shown in the diagram, find the {ask} from t = 0 to t = {t3 if mode != 2 else t1} s.",
            [(o, None) for o in opts_txt], 0, exp_txt, image=rel,
        ))

    for i in range(20):
        qid = f"{PREFIX}kin_at_{i}"
        t1 = rng.choice([2, 4, 5])
        t2 = t1 + rng.choice([2, 3, 4])
        a1 = rng.choice([2, 4, 6])
        a2 = rng.choice([0, -2, 2])
        v0 = rng.choice([0, 4, 5])
        segs = [(0, a1, t1, a1), (t1, a2, t2, a2)]
        dv = a1 * t1 + a2 * (t2 - t1)
        vf = v0 + dv
        rel = f"/question-images/generated/physics/kin_at_{i}.svg"
        make_at_graph(segs, os.path.join(OUT_DIR, f"kin_at_{i}.svg"))
        opts_txt = _unique_num_opts(vf, [dv if v0 else vf + 4, a1 * t2, vf * 0.5, vf + 6], "m/s")
        by_chap["kinematics"].append(build_question_spec(
            qid, "medium",
            f"A particle starts with initial velocity u = {v0} m/s and moves according to the acceleration-time (a-t) graph shown. Find its velocity at t = {t2} s.",
            [(o, None) for o in opts_txt], 0,
            f"Change in velocity Δv = Area under a-t graph = ({a1})({t1}) + ({a2})({t2-t1}) = {dv:g} m/s. Thus v = {v0} + {dv:g} = {_frac_or_num(vf, 'm/s')}.",
            image=rel,
        ))

    # Graph matching (x-t to v-t) with 4 diagram options!
    xt_configs = [
        ("linear increasing position x(t) = kt", [(0, 0, 4, 8), (4, 8, 8, 8)], "piecewise_xt_v", ["linear_inc", "parabola_up", "linear_dec"], "Slope of x-t is constant positive for t=0..4s, then zero (rest) for t=4..8s."),
        ("parabola x(t) = ct² (uniform acceleration from rest)", None, "linear_inc", ["const_pos", "parabola_up", "linear_dec"], "For x = ct², velocity v = dx/dt = 2ct increases linearly with time from zero."),
        ("uniformly decelerating x(t) = u t - ½ a t² up to peak", None, "linear_dec", ["linear_inc", "parabola_down", "const_pos"], "Slope dx/dt decreases linearly from positive initial velocity toward zero."),
    ]
    for i in range(15):
        qid = f"{PREFIX}kin_match_{i}"
        cfg = xt_configs[i % len(xt_configs)]
        rel = f"/question-images/generated/physics/kin_match_{i}.svg"
        from diagram_studio.svg_core import DiagramCanvas, AxesPlot
        c = DiagramCanvas(720, 420, badge="Position-Time (x-t) Graph")
        ax = AxesPlot(c, (48, 52, 624, 345), (0, 8), (0, 10), xlabel="t (s)", ylabel="x (m)")
        if i % 3 == 0:
            ax.plot_polyline([(0, 0), (4, 8), (8, 8)], color="#2563eb", width=3.2)
            ax.xtick(4, "4 s", dashed_v=True); ax.xtick(8, "8 s")
        elif i % 3 == 1:
            k = 0.14 + (i % 5) * 0.01
            ax.plot_fn(lambda t, k=k: k * t * t, 0, 8, color="#2563eb", width=3.2)
        else:
            ax.plot_fn(lambda t: 2.2 * t - 0.14 * t * t, 0, 7.8, color="#2563eb", width=3.2)
        c.save(os.path.join(OUT_DIR, f"kin_match_{i}.svg"))
        correct_k, wrong_ks = cfg[2], cfg[3]
        opts = [("", opt_curves_rel[correct_k])] + [("", opt_curves_rel[wk]) for wk in wrong_ks]
        by_chap["kinematics"].append(build_question_spec(
            qid, "hard",
            f"The position-time (x-t) graph of a moving particle is shown ({cfg[0]}). Which of the following velocity-time (v-t) graphs corresponds to it?",
            opts, 0, cfg[4], image=rel,
        ))

    for i in range(15):
        qid = f"{PREFIX}kin_proj_{i}"
        u = rng.choice([20, 30, 40, 50])
        th = rng.choice([30, 45, 60])
        ask_range = (i % 2 == 0)
        if ask_range:
            ans = (u * u * math.sin(math.radians(2 * th))) / 10.0
            ask = "horizontal range R"
            exp_txt = f"R = u² sin(2θ)/g = {u}² sin({2*th}°)/10 = {_frac_or_num(ans, 'm')}."
        else:
            ans = (u * u * (math.sin(math.radians(th)) ** 2)) / 20.0
            ask = "maximum height H_max"
            exp_txt = f"H_max = u² sin²θ/(2g) = {u}² sin²({th}°)/20 = {_frac_or_num(ans, 'm')}."
        rel = f"/question-images/generated/physics/kin_proj_{i}.svg"
        make_projectile_diagram(u, th, os.path.join(OUT_DIR, f"kin_proj_{i}.svg"))
        opts_txt = _unique_num_opts(ans, [ans * 2, ans * 0.5, ans + 15, ans * 1.5], "m")
        by_chap["kinematics"].append(build_question_spec(
            qid, "easy",
            f"A projectile is launched as shown in the trajectory diagram with u = {u} m/s and angle θ = {th}°. Taking g = 10 m/s², find the {ask}.",
            [(o, None) for o in opts_txt], 0, exp_txt, image=rel,
        ))

    # ── 2. LAWS OF MOTION (75 Qs: 25 Atwood, 25 Table Pulley, 25 Wedge) ──
    for i in range(25):
        qid = f"{PREFIX}nlm_atwood_{i}"
        m1 = rng.choice([3, 4, 5, 6, 7, 8])
        m2 = m1 - rng.choice([1, 2, 3])
        if m2 <= 0:
            m2 = 1
        ask_t = (i % 2 == 1)
        a_val = ((m1 - m2) / (m1 + m2)) * 10.0
        t_val = (2 * m1 * m2 / (m1 + m2)) * 10.0
        rel = f"/question-images/generated/physics/nlm_atwood_{i}.svg"
        rel_exp = f"/question-images/generated/physics/nlm_atwood_{i}_fbd.svg"
        make_atwood_pulley(m1, m2, os.path.join(OUT_DIR, f"nlm_atwood_{i}.svg"), show_fbd=False)
        make_atwood_pulley(m1, m2, os.path.join(OUT_DIR, f"nlm_atwood_{i}_fbd.svg"), show_fbd=True)
        if ask_t:
            ans = t_val
            opts_txt = _unique_num_opts(ans, [m1 * 10, (m1 + m2) * 5, t_val * 0.5, m2 * 10], "N")
            prompt = f"Two blocks of masses {m1} kg and {m2} kg hang over a light frictionless pulley as shown. Find the tension T in the string (g = 10 m/s²)."
            exp_txt = f"a = ({m1}-{m2})/({m1}+{m2}) × 10 = {a_val:.2f} m/s². T = 2 m1 m2 g / (m1 + m2) = {_frac_or_num(t_val, 'N')}."
        else:
            ans = a_val
            opts_txt = _unique_num_opts(ans, [10.0 * m1 / m2, 10.0 * (m1 + m2) / m1, a_val * 2, a_val * 0.5], "m/s^2")
            prompt = f"In the Atwood machine shown, calculate the magnitude of acceleration of each block (g = 10 m/s²)."
            exp_txt = f"Net force = ({m1} - {m2})g = {(m1-m2)*10} N. Total mass = {m1+m2} kg. a = {(m1-m2)*10}/{m1+m2} = {_frac_or_num(a_val, 'm/s^2')}."
        by_chap["laws_of_motion"].append(build_question_spec(
            qid, "medium", prompt, [(o, None) for o in opts_txt], 0, exp_txt, image=rel, explanation_image=rel_exp,
        ))

    for i in range(25):
        qid = f"{PREFIX}nlm_table_{i}"
        mt = rng.choice([4, 5, 6, 8, 10])
        mh = rng.choice([3, 4, 5, 6])
        mu = rng.choice([0.1, 0.2, 0.25, 0.3, 0.5])
        if mh * 10 <= mu * mt * 10:
            mu = 0.1
        a_val = (mh * 10.0 - mu * mt * 10.0) / (mt + mh)
        rel = f"/question-images/generated/physics/nlm_table_{i}.svg"
        make_table_pulley(mt, mh, mu, os.path.join(OUT_DIR, f"nlm_table_{i}.svg"))
        opts_txt = _unique_num_opts(a_val, [(mh * 10.0) / (mt + mh), (mh * 10.0) / mt, a_val * 1.5 + 1, 10.0 - a_val], "m/s^2")
        by_chap["laws_of_motion"].append(build_question_spec(
            qid, "hard",
            f"In the block-pulley arrangement shown on a rough horizontal table (μ = {mu}, g = 10 m/s²), find the acceleration of the system.",
            [(o, None) for o in opts_txt], 0,
            f"Driving weight = {mh}g = {mh*10} N. Limiting friction = μ({mt})g = {mu*mt*10:g} N. Acceleration a = ({mh*10} - {mu*mt*10:g}) / ({mt} + {mh}) = {_frac_or_num(a_val, 'm/s^2')}.",
            image=rel,
        ))

    for i in range(25):
        qid = f"{PREFIX}nlm_wedge_{i}"
        m = rng.choice([2, 4, 5, 8, 10])
        th = rng.choice([30, 37, 53, 60])
        sin_map = {30: 0.5, 37: 0.6, 53: 0.8, 60: 0.866}
        cos_map = {30: 0.866, 37: 0.8, 53: 0.6, 60: 0.5}
        mu = 0.0 if i % 2 == 0 else rng.choice([0.1, 0.2])
        a_val = max(0.0, 10.0 * (sin_map[th] - mu * cos_map[th]))
        rel = f"/question-images/generated/physics/nlm_wedge_{i}.svg"
        make_incline_block(m, th, mu, os.path.join(OUT_DIR, f"nlm_wedge_{i}.svg"))
        opts_txt = _unique_num_opts(a_val, [10.0 * sin_map[th] + 2, 10.0 * cos_map[th], a_val * 0.5, 10.0], "m/s^2")
        by_chap["laws_of_motion"].append(build_question_spec(
            qid, "easy" if mu == 0 else "medium",
            f"A {m} kg block rests on the inclined plane shown (θ = {th}°, μ = {mu}, g = 10 m/s²). When released, find its acceleration down the incline.",
            [(o, None) for o in opts_txt], 0,
            f"a = g(sinθ - μ cosθ) = 10({sin_map[th]} - {mu}×{cos_map[th]}) = {_frac_or_num(a_val, 'm/s^2')}.",
            image=rel,
        ))

    # ── 3. WORK ENERGY POWER (30 F-x graph Qs) ──
    for i in range(30):
        qid = f"{PREFIX}wep_fx_{i}"
        x1 = rng.choice([2, 3, 4])
        x2 = x1 + rng.choice([2, 4])
        x3 = x2 + rng.choice([2, 3, 4])
        f_p = rng.choice([10, 15, 20, 25, 30])
        f_n = -rng.choice([5, 10, 15]) if i % 2 == 1 else 0
        if f_n == 0:
            segs = [(0, f_p, x1, f_p), (x1, f_p, x2, 0)]
            w_val = f_p * x1 + 0.5 * f_p * (x2 - x1)
            xmax = x2
            exp_txt = f"Work = Area under F-x curve = ({f_p})({x1}) + 1/2({f_p})({x2-x1}) = {_frac_or_num(w_val, 'J')}."
        else:
            segs = [(0, 0, x1, f_p), (x1, f_p, x2, 0), (x2, 0, x3, f_n)]
            w_val = 0.5 * f_p * x2 + 0.5 * f_n * (x3 - x2)
            xmax = x3
            exp_txt = f"Net Work = Positive triangle 1/2({x2})({f_p}) + Negative triangle 1/2({x3-x2})({f_n}) = {_frac_or_num(w_val, 'J')}."
        rel = f"/question-images/generated/physics/wep_fx_{i}.svg"
        make_fx_graph(segs, os.path.join(OUT_DIR, f"wep_fx_{i}.svg"))
        opts_txt = _unique_num_opts(w_val, [w_val * 2, abs(w_val) + f_p * 2, w_val * 0.5, f_p * xmax], "J", positive_only=False)
        by_chap["work_energy_power"].append(build_question_spec(
            qid, "medium",
            f"The variation of force F with displacement x is shown in the diagram. Find the work done by the force from x = 0 to x = {xmax} m.",
            [(o, None) for o in opts_txt], 0, exp_txt, image=rel,
        ))

    # ── 4. THERMODYNAMICS (30 P-V Cycle + Carnot Qs) ──
    for i in range(30):
        qid = f"{PREFIX}thermo_pv_{i}"
        v1 = rng.choice([1, 2, 3])
        v2 = v1 + rng.choice([2, 4, 6])
        p1 = rng.choice([10, 20, 30])
        p2 = p1 + rng.choice([20, 30, 40])
        cw = (i % 2 == 0)
        rel = f"/question-images/generated/physics/thermo_pv_{i}.svg"
        if i % 3 == 0:
            make_pv_cycle("rectangle", p1, p2, v1, v2, cw, os.path.join(OUT_DIR, f"thermo_pv_{i}.svg"))
            w_val = (p2 - p1) * (v2 - v1) * (1 if cw else -1)
            exp_txt = f"Area of rectangle = ({p2}-{p1})×({v2}-{v1}) = {abs(w_val)} kJ; {'Clockwise -> +W' if cw else 'Anticlockwise -> -W'}."
        elif i % 3 == 1:
            make_pv_cycle("triangle", p1, p2, v1, v2, cw, os.path.join(OUT_DIR, f"thermo_pv_{i}.svg"))
            w_val = 0.5 * (p2 - p1) * (v2 - v1) * (1 if cw else -1)
            exp_txt = f"Area of triangle = 1/2({p2-p1})({v2-v1}) = {abs(w_val):g} kJ; sign matches cycle orientation."
        else:
            th = rng.choice([500, 600, 800, 900, 1000])
            tc = rng.choice([250, 300, 400])
            if tc >= th:
                tc = 300
            make_carnot_cycle_diagram(th, tc, os.path.join(OUT_DIR, f"thermo_pv_{i}.svg"))
            eta = (1.0 - tc / th) * 100.0
            opts_txt = _unique_num_opts(eta, [100.0 * tc / th, eta * 0.5, 100.0 - eta * 0.5, eta + 15], "%")
            by_chap["thermodynamics"].append(build_question_spec(
                qid, "easy",
                f"For the Carnot cycle operating between reservoirs at T_H = {th} K and T_C = {tc} K as shown, calculate the thermal efficiency η.",
                [(o, None) for o in opts_txt], 0,
                f"η = (1 - T_C/T_H) × 100% = (1 - {tc}/{th}) × 100% = {_frac_or_num(eta, '%')}.",
                image=rel,
            ))
            continue
        opts_txt = _unique_num_opts(w_val, [-w_val, abs(w_val) * 2, p2 * v2, w_val * 0.5], "kJ", positive_only=False)
        by_chap["thermodynamics"].append(build_question_spec(
            qid, "medium",
            f"An ideal gas undergoes the cyclic process shown in the P-V diagram (P in kPa, V in m³). Find the net work done by the gas in one complete cycle.",
            [(o, None) for o in opts_txt], 0, exp_txt, image=rel,
        ))

    # ── 5. ELECTROSTATICS & CAPACITORS (60 Qs: 20 Gauss/Sphere Graph Match, 15 Dipole, 25 Capacitor Networks) ──
    for i in range(20):
        qid = f"{PREFIX}elec_gauss_{i}"
        is_solid = (i % 2 == 0)
        rel = f"/question-images/generated/physics/elec_gauss_{i}.svg"
        # Draw ONLY the sphere/shell geometry (no answer graph!) -> student picks matching E(r) curve option!
        from diagram_studio.svg_core import DiagramCanvas
        c = DiagramCanvas(640, 380, badge=f"{'Solid Non-Conducting Sphere' if is_solid else 'Thin Charged Spherical Shell'}")
        cx, cy = 320, 200
        if is_solid:
            c.add(f'<circle cx="{cx}" cy="{cy}" r="115" fill="url(#redSphere)" stroke="#ef4444" stroke-width="2.5"/>')
            for px, py in [(cx, cy), (cx-48, cy-48), (cx+48, cy-48), (cx-48, cy+48), (cx+48, cy+48), (cx-72, cy), (cx+72, cy)]:
                c.text(px, py + 5, "+", size=15, color="#dc2626", weight="700", anchor="middle")
        else:
            c.add(f'<circle cx="{cx}" cy="{cy}" r="115" fill="#ffffff" stroke="#ef4444" stroke-width="5"/>')
            for deg in range(0, 360, 45):
                a = math.radians(deg)
                c.text(cx + 102 * math.cos(a), cy + 102 * math.sin(a) + 5, "+", size=14, color="#dc2626", weight="700", anchor="middle")
        c.arrow(cx, cy, cx + 96, cy - 62, color="#dc2626", marker="arrowRed", width=2.2)
        c.pill_badge(cx + 48, cy - 31, "Radius R, Charge +Q", bg="#ffffff", border="#fecaca", fg="#b91c1c", font_size=12, px=8, height=22)
        c.save(os.path.join(OUT_DIR, f"elec_gauss_{i}.svg"))

        correct_k = "inv_sq_sphere" if is_solid else "hollow_sphere"
        wrongs = ["hollow_sphere" if is_solid else "inv_sq_sphere", "const_then_inv", "exp_decay"]
        opts = [("", opt_curves_rel[correct_k])] + [("", opt_curves_rel[w]) for w in wrongs]
        exp_txt = "Inside uniformly charged sphere E ∝ r; outside E ∝ 1/r²." if is_solid else "Inside hollow charged shell q_enc = 0 so E = 0; outside E ∝ 1/r²."
        by_chap["electric_charges_and_fields"].append(build_question_spec(
            qid, "medium" if is_solid else "easy",
            f"The diagram shows a uniformly charged {'solid non-conducting sphere' if is_solid else 'thin spherical shell'} of radius R and total charge +Q. Which graph correctly represents the electric field E(r) as a function of distance r from the center?",
            opts, 0, exp_txt, image=rel,
        ))

    for i in range(15):
        qid = f"{PREFIX}elec_dipole_{i}"
        q_uc = rng.choice([2, 3, 4, 5, 6])
        r_m = rng.choice([1.0, 2.0])
        mode = "axial" if i % 2 == 0 else "equatorial"
        # p = q * 0.02 C*m, k = 9e9, k*q*0.02 = 1.8e8 * q_uc * 1e-6 = 180 * q_uc
        p_factor = 180.0 * q_uc
        e_val = (2.0 * p_factor / (r_m ** 3)) if mode == "axial" else (p_factor / (r_m ** 3))
        rel = f"/question-images/generated/physics/elec_dipole_{i}.svg"
        make_dipole_probe(q_uc, r_m, mode, os.path.join(OUT_DIR, f"elec_dipole_{i}.svg"))
        opts_txt = _unique_num_opts(e_val, [e_val * 0.5 if mode == "axial" else e_val * 2, e_val * 4, e_val / 3], "N/C")
        by_chap["electric_charges_and_fields"].append(build_question_spec(
            qid, "hard",
            f"An electric dipole consists of ±{q_uc} μC charges separated by 2 cm as shown. Calculate the electric field magnitude at point P on the {mode} line at r = {r_m:g} m (using short dipole approximation, k = 9×10⁹).",
            [(o, None) for o in opts_txt], 0,
            f"p = q(2a) = {q_uc}×10⁻⁶ × 0.02 = {0.02*q_uc:g}×10⁻⁶ C·m. E_{mode} = {'2kp/r³' if mode == 'axial' else 'kp/r³'} = {_frac_or_num(e_val, 'N/C')}.",
            image=rel,
        ))

    for i in range(25):
        qid = f"{PREFIX}cap_net_{i}"
        rel = f"/question-images/generated/physics/cap_net_{i}.svg"
        if i % 3 == 0:
            # Balanced Wheatstone capacitor bridge: c1/c2 == c3/c4 -> top series + bot series in parallel!
            k_scale = rng.choice([1, 2, 3, 4])
            c1, c2 = 2 * k_scale, 4 * k_scale
            c3, c4 = 3 * k_scale, 6 * k_scale
            c5 = 10 * k_scale
            make_capacitor_network("wheatstone", [f"{c1} μF", f"{c2} μF", f"{c3} μF", f"{c4} μF", f"{c5} μF"], None, os.path.join(OUT_DIR, f"cap_net_{i}.svg"), badge="Capacitor Bridge Network")
            c_top = (c1 * c2) / (c1 + c2)
            c_bot = (c3 * c4) / (c3 + c4)
            ceq = c_top + c_bot
            exp_txt = f"Since {c1}/{c2} = {c3}/{c4}, the bridge is balanced (no charge across {c5} μF). Top series = {c_top:g} μF, Bottom series = {c_bot:g} μF. Equivalent C_AB = {_frac_or_num(ceq, 'μF')}."
        elif i % 3 == 1:
            c1 = rng.choice([4, 6, 8, 12])
            c2 = rng.choice([2, 3, 4, 6])
            c3 = rng.choice([2, 3, 4, 6])
            make_capacitor_network("two_parallel_plus_series", [f"{c1} μF", f"{c2} μF", f"{c3} μF"], None, os.path.join(OUT_DIR, f"cap_net_{i}.svg"))
            cp = c2 + c3
            ceq = (c1 * cp) / (c1 + cp)
            exp_txt = f"Parallel branch C_p = {c2} + {c3} = {cp} μF. Now in series with {c1} μF: C_AB = ({c1}×{cp})/({c1}+{cp}) = {_frac_or_num(ceq, 'μF')}."
        else:
            c1 = rng.choice([3, 4, 6])
            c2 = rng.choice([6, 12, 3])
            v_b = rng.choice([12, 24, 36])
            make_capacitor_network("series_with_battery", [f"{c1} μF", f"{c2} μF"], f"{v_b} V", os.path.join(OUT_DIR, f"cap_net_{i}.svg"), badge="Series Capacitors Charged by Battery")
            ceq = (c1 * c2) / (c1 + c2)
            energy_uj = 0.5 * ceq * v_b * v_b
            opts_txt = _unique_num_opts(energy_uj, [energy_uj * 2, energy_uj * 0.5, 0.5 * (c1 + c2) * v_b * v_b, ceq * v_b], "μJ")
            by_chap["electrostatic_potential_and_capacitance"].append(build_question_spec(
                qid, "medium",
                f"In the series capacitor circuit connected to a {v_b} V battery as shown, find the total electrostatic energy stored in the system.",
                [(o, None) for o in opts_txt], 0,
                f"C_eq = ({c1}×{c2})/({c1}+{c2}) = {ceq:g} μF. Total Energy U = 1/2 C_eq V² = {_frac_or_num(energy_uj, 'μJ')}.",
                image=rel,
            ))
            continue
        opts_txt = _unique_num_opts(ceq, [ceq * 2, c1 + c2, ceq + 5, ceq * 0.5], "μF")
        by_chap["electrostatic_potential_and_capacitance"].append(build_question_spec(
            qid, "hard" if i % 3 == 0 else "medium",
            "Find the equivalent capacitance C_AB between points A and B in the capacitor network shown.",
            [(o, None) for o in opts_txt], 0, exp_txt, image=rel,
        ))

    # ── 6. CURRENT ELECTRICITY (55 Qs: 35 Resistor Networks, 20 Meter Bridge) ──
    for i in range(35):
        qid = f"{PREFIX}cur_net_{i}"
        rel = f"/question-images/generated/physics/cur_net_{i}.svg"
        if i % 3 == 0:  # Balanced Wheatstone
            m = rng.choice([1, 2, 3])
            r1, r2, r3, r4 = 2 * m, 4 * m, 3 * m, 6 * m
            r5 = 10 * m
            make_wheatstone_circuit(f"{r1} Ω", f"{r2} Ω", f"{r3} Ω", f"{r4} Ω", f"{r5} Ω", None, os.path.join(OUT_DIR, f"cur_net_{i}.svg"), badge="Wheatstone Resistor Network")
            rt, rb = r1 + r2, r3 + r4
            req = (rt * rb) / (rt + rb)
            exp_txt = f"Balanced bridge ({r1}/{r2} = {r3}/{r4}), ignore central {r5} Ω resistor. Top = {rt} Ω, Bottom = {rb} Ω -> R_AB = {_frac_or_num(req, 'Ω')}."
        elif i % 3 == 1:  # R1 in series with R2||R3
            r1 = rng.choice([2, 3, 4, 5])
            r2 = rng.choice([4, 6, 12])
            r3 = rng.choice([4, 6, 12])
            make_ladder_or_combo_resistors("two_parallel_plus_series", [f"{r1} Ω", f"{r2} Ω", f"{r3} Ω"], os.path.join(OUT_DIR, f"cur_net_{i}.svg"))
            req = r1 + (r2 * r3) / (r2 + r3)
            exp_txt = f"Parallel: ({r2}×{r3})/({r2}+{r3}) = {(r2*r3)/(r2+r3):g} Ω. Add {r1} Ω in series -> R_AB = {_frac_or_num(req, 'Ω')}."
        else:  # 2 branches of 2 series resistors in parallel
            r1, r2 = rng.choice([2, 4, 6]), rng.choice([4, 6, 8])
            r3, r4 = rng.choice([3, 6, 9]), rng.choice([3, 6, 9])
            make_ladder_or_combo_resistors("two_branch_series_parallel", [f"{r1} Ω", f"{r2} Ω", f"{r3} Ω", f"{r4} Ω"], os.path.join(OUT_DIR, f"cur_net_{i}.svg"))
            b1, b2 = r1 + r2, r3 + r4
            req = (b1 * b2) / (b1 + b2)
            exp_txt = f"Top branch = {b1} Ω, Bottom branch = {b2} Ω in parallel -> R_AB = ({b1}×{b2})/({b1}+{b2}) = {_frac_or_num(req, 'Ω')}."
        opts_txt = _unique_num_opts(req, [req * 2, req * 0.5, req + 4, req + 8], "Ω")
        by_chap["current_electricity"].append(build_question_spec(
            qid, "medium",
            "Find the equivalent resistance R_AB between terminals A and B in the circuit shown.",
            [(o, None) for o in opts_txt], 0, exp_txt, image=rel,
        ))

    for i in range(20):
        qid = f"{PREFIX}cur_mb_{i}"
        l_cm = rng.choice([20, 25, 40, 50, 60, 75, 80])
        s_val = rng.choice([6, 9, 12, 15, 18, 24])
        r_val = s_val * l_cm / (100.0 - l_cm)
        rel = f"/question-images/generated/physics/cur_mb_{i}.svg"
        make_potentiometer_or_bridge("meter_bridge", l_cm, os.path.join(OUT_DIR, f"cur_mb_{i}.svg"))
        opts_txt = _unique_num_opts(r_val, [s_val * (100 - l_cm) / l_cm, r_val * 2, s_val, r_val * 0.5], "Ω")
        by_chap["current_electricity"].append(build_question_spec(
            qid, "medium",
            f"In the meter bridge shown, the galvanometer gives zero deflection at balancing length l = {l_cm} cm when known resistor S = {s_val} Ω. Find unknown resistance R.",
            [(o, None) for o in opts_txt], 0,
            f"At balance, R / S = l / (100 - l) = {l_cm} / {100-l_cm}. Hence R = {s_val} × {l_cm}/{100-l_cm} = {_frac_or_num(r_val, 'Ω')}.",
            image=rel,
        ))

    # ── 7. MAGNETISM & AC (40 Qs: 15 B-field Lorentz, 25 LCR Phasor) ──
    for i in range(15):
        qid = f"{PREFIX}mag_b_{i}"
        part = ["proton", "alpha", "electron"][i % 3]
        bdir = "in" if (i // 3) % 2 == 0 else "out"
        up_curve = (part != "electron" and bdir == "in") or (part == "electron" and bdir == "out")
        correct_dir = "Upward (+y)" if up_curve else "Downward (-y)"
        wrongs = ["Downward (-y)" if up_curve else "Upward (+y)", "Out of page (+z)", "Undeflected (+x)"]
        rel = f"/question-images/generated/physics/mag_b_{i}.svg"
        make_b_field_region(part, "right", bdir, os.path.join(OUT_DIR, f"mag_b_{i}.svg"))
        by_chap["moving_charges_and_magnetism"].append(build_question_spec(
            qid, "medium",
            f"A {part} enters horizontally (+x) into a uniform magnetic field B directed {'into the page (⊗)' if bdir == 'in' else 'out of the page (⊙)'} as shown. What is the initial direction of magnetic force q(v × B)?",
            [(correct_dir, None)] + [(w, None) for w in wrongs], 0,
            f"Using right-hand rule for v×B and accounting for sign of charge on {part}, initial magnetic deflection is {correct_dir}.",
            image=rel,
        ))

    for i in range(25):
        qid = f"{PREFIX}ac_lcr_{i}"
        triples = [(30, 80, 40), (60, 120, 40), (40, 70, 40), (80, 100, 40), (50, 170, 50)]
        r_v, xl_v, xc_v = triples[i % len(triples)]
        # Make distinct multipliers cleanly
        scale = 1 if i < 10 else 2
        r_v, xl_v, xc_v = r_v * scale, xl_v * scale, xc_v * scale
        z_val = math.hypot(r_v, xl_v - xc_v)
        ask_pf = (i % 2 == 1)
        rel = f"/question-images/generated/physics/ac_lcr_{i}.svg"
        make_lcr_phasor(r_v, xl_v, xc_v, os.path.join(OUT_DIR, f"ac_lcr_{i}.svg"))
        if ask_pf:
            pf = r_v / z_val
            opts_txt = _unique_num_opts(pf, [abs(xl_v - xc_v) / z_val, r_v / (xl_v + xc_v), 0.5, 1.0], "")
            by_chap["alternating_current"].append(build_question_spec(
                qid, "medium",
                f"For the series LCR phasor diagram shown (R = {r_v} Ω, X_L = {xl_v} Ω, X_C = {xc_v} Ω), calculate the power factor cos φ of the circuit.",
                [(o, None) for o in opts_txt], 0,
                f"Net reactance |X_L - X_C| = {abs(xl_v-xc_v)} Ω, Z = √({r_v}² + {abs(xl_v-xc_v)}²) = {z_val:g} Ω. cos φ = R/Z = {_frac_or_num(pf)}.",
                image=rel,
            ))
        else:
            opts_txt = _unique_num_opts(z_val, [r_v + xl_v + xc_v, r_v + abs(xl_v - xc_v), abs(xl_v - xc_v), z_val * 2], "Ω")
            by_chap["alternating_current"].append(build_question_spec(
                qid, "easy",
                f"From the series LCR impedance diagram shown (R = {r_v} Ω, X_L = {xl_v} Ω, X_C = {xc_v} Ω), find the total impedance Z.",
                [(o, None) for o in opts_txt], 0,
                f"Z = √(R² + (X_L - X_C)²) = √({r_v}² + {abs(xl_v-xc_v)}²) = {_frac_or_num(z_val, 'Ω')}.",
                image=rel,
            ))

    # ── 8. OPTICS & SEMICONDUCTORS (75 Qs: 20 Lens, 35 Logic Gates, 20 Diode Circuits) ──
    for i in range(20):
        qid = f"{PREFIX}opt_lens_{i}"
        convex = (i % 2 == 0)
        f_mag = rng.choice([10, 15, 20, 30])
        u_mag = rng.choice([30, 40, 60])
        if convex and u_mag == f_mag:
            u_mag = 2 * f_mag + 10
        f_signed = f_mag if convex else -f_mag
        v_val = 1.0 / (1.0 / f_signed + (-1.0 / u_mag))
        rel = f"/question-images/generated/physics/opt_lens_{i}.svg"
        make_optics_lens_setup(f_mag, u_mag, convex, os.path.join(OUT_DIR, f"opt_lens_{i}.svg"))
        denom_w = (1.0 / f_signed + 1.0 / u_mag)
        w_dist = (1.0 / denom_w) if abs(denom_w) > 1e-6 else (-v_val * 0.5)
        opts_txt = _unique_num_opts(v_val, [-v_val, w_dist, v_val * 2, float(f_signed)], "cm", positive_only=False)
        by_chap["ray_optics_and_optical_instruments"].append(build_question_spec(
            qid, "medium",
            f"An object is placed at distance u = -{u_mag} cm in front of a {'convex' if convex else 'concave'} lens of focal length f = {f_signed:+d} cm as shown. Find the image position v using thin lens formula.",
            [(o, None) for o in opts_txt], 0,
            f"1/v = 1/f + 1/u = 1/({f_signed}) - 1/{u_mag} -> v = {_frac_or_num(v_val, 'cm')}.",
            image=rel,
        ))

    def eval_gate(g: str, a: int, b: int = 0) -> int:
        if g == "NOT": return 1 - a
        if g == "AND": return a & b
        if g == "OR": return a | b
        if g == "NAND": return 1 - (a & b)
        if g == "NOR": return 1 - (a | b)
        return a ^ b

    for i in range(35):
        qid = f"{PREFIX}semi_gate_{i}"
        rel = f"/question-images/generated/physics/semi_gate_{i}.svg"
        if i % 3 == 0:
            g1 = rng.choice(["AND", "OR", "NAND", "NOR", "XOR"])
            g2 = rng.choice(["NAND", "NOR", "OR", "AND"])
            a, b, c_in = (i >> 2) & 1, (i >> 1) & 1, i & 1
            y1 = eval_gate(g1, a, b)
            y_out = eval_gate(g2, y1, c_in)
            make_logic_gate_circuit("two_stage_chain", g1, g2, None, os.path.join(OUT_DIR, f"semi_gate_{i}.svg"), in_vals=(a, b, c_in))
            exp_txt = f"Stage 1 ({g1} with A={a}, B={b}) gives {y1}. Stage 2 ({g2} with {y1}, C={c_in}) outputs Y = {y_out}."
            opts = [(str(y_out), None), (str(1 - y_out), None), ("Undefined / High-Z", None), ("Oscillating", None)]
            prompt = f"In the two-stage digital logic circuit shown with inputs A={a}, B={b}, C={c_in}, determine the output Y."
        elif i % 3 == 1:
            g1 = rng.choice(["NAND", "NOR", "AND", "OR"])
            g2 = rng.choice(["NAND", "NOR", "XOR", "AND"])
            g3 = rng.choice(["OR", "AND", "NAND", "NOR"])
            a, b, c_in, d_in = (i >> 3) & 1, (i >> 2) & 1, (i >> 1) & 1, i & 1
            y1, y2 = eval_gate(g1, a, b), eval_gate(g2, c_in, d_in)
            y_out = eval_gate(g3, y1, y2)
            make_logic_gate_circuit("two_branch_to_out", g1, g2, g3, os.path.join(OUT_DIR, f"semi_gate_{i}.svg"), in_vals=(a, b, c_in, d_in))
            exp_txt = f"Top gate {g1}({a},{b})={y1}; Bottom gate {g2}({c_in},{d_in})={y2}; Final {g3}({y1},{y2}) -> Y = {y_out}."
            opts = [(str(y_out), None), (str(1 - y_out), None), ("Depends on clock", None), ("Floating", None)]
            prompt = f"Calculate the final logic output Y for the 3-gate circuit shown with A={a}, B={b}, C={c_in}, D={d_in}."
        else:
            # Universal NAND/NOR combination
            g_u = "NAND" if i % 2 == 0 else "NOR"
            single_inv = (i % 6 == 2)
            a = i & 1
            y_out = (1 - a) if single_inv else a
            make_logic_gate_circuit("universal_invert", g_u, None if single_inv else g_u, None, os.path.join(OUT_DIR, f"semi_gate_{i}.svg"), in_vals=(a,))
            exp_txt = f"A {g_u} gate with tied inputs acts as a NOT inverter. {'One stage gives ~A = ' + str(y_out) if single_inv else 'Two inverters in series restore A = ' + str(y_out)}."
            opts = [(str(y_out), None), (str(1 - y_out), None), ("Always 1", None), ("Always 0", None)]
            prompt = f"In the tied-input {g_u} gate circuit shown, when input A = {a}, find the output Y."
        by_chap["semiconductor_electronics"].append(build_question_spec(
            qid, "medium", prompt, opts, 0, exp_txt, image=rel,
        ))

    for i in range(20):
        qid = f"{PREFIX}semi_diode_{i}"
        v_bat = rng.choice([5.7, 6.7, 8.7, 10.7, 12.7]) if i % 2 == 0 else rng.choice([5.0, 8.0, 10.0, 12.0])
        v_knee = 0.7 if i % 2 == 0 else 0.0
        r_val = rng.choice([100, 200, 400, 500, 1000])
        i_ma = ((v_bat - v_knee) / r_val) * 1000.0
        rel = f"/question-images/generated/physics/semi_diode_{i}.svg"
        make_rectifier_or_diode_circuit("diode", v_bat, r_val, os.path.join(OUT_DIR, f"semi_diode_{i}.svg"), v_knee=v_knee)
        opts_txt = _unique_num_opts(i_ma, [(v_bat / r_val) * 1000.0 if v_knee else i_ma * 2, i_ma * 0.5, i_ma + 5], "mA")
        by_chap["semiconductor_electronics"].append(build_question_spec(
            qid, "easy" if v_knee == 0 else "medium",
            f"In the forward-biased Silicon diode circuit shown (V_knee = {v_knee:g} V, R = {r_val} Ω, Battery = {v_bat:g} V), find the current flowing through the resistor.",
            [(o, None) for o in opts_txt], 0,
            f"I = (V - V_knee) / R = ({v_bat:g} - {v_knee:g}) / {r_val} = {_frac_or_num(i_ma, 'mA')}.",
            image=rel,
        ))

    total = 0
    for chap, sp_list in by_chap.items():
        n = upsert_chapter_questions(chap, sp_list, PREFIX)
        print(f"  Physics {chap}.xml -> +{n} diagram Qs")
        total += n
    print(f"PHYSICS_GENERATED_TOTAL={total}")
    return total


if __name__ == "__main__":
    generate_physics()
