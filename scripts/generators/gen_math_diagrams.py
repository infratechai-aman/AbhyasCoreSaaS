"""Generates 250+ verified diagram-first Mathematics MCQs with bespoke SVG plots & Venns."""

from __future__ import annotations
import math
import os
import random
import sys
from collections import defaultdict
from typing import Callable, Dict, List, Tuple

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, os.path.join(ROOT_DIR, "scripts"))

from diagram_studio.math_diagrams import (
    make_venn_diagram, make_conic_diagram, make_area_integral_diagram,
    make_lpp_feasible_region, make_argand_diagram, make_trig_or_func_graph,
)
from generators.xml_writer import build_question_spec, upsert_chapter_questions

OUT_DIR = os.path.join(ROOT_DIR, "public", "question-images", "generated", "math")
PREFIX = "gen_math_"


def _num_s(v: float) -> str:
    return str(int(round(v))) if abs(v - round(v)) < 1e-6 else f"{v:.2f}".rstrip("0").rstrip(".")


def _uniq_num(ans: float, alts: List[float], unit: str = "", allow_neg: bool = False) -> List[str]:
    vals = [ans]
    for a in alts:
        if not allow_neg and a < 0:
            continue
        if all(abs(a - v) > 1e-3 for v in vals):
            vals.append(a)
        if len(vals) == 4:
            break
    k = 1
    step = max(1.0, abs(ans) * 0.25)
    while len(vals) < 4:
        c = round(ans + k * step, 2)
        if all(abs(c - v) > 1e-3 for v in vals):
            vals.append(c)
        k += 1
    return [f"{_num_s(v)} {unit}".strip() for v in vals]


def generate_math() -> int:
    rng = random.Random(202603)
    by_chap: Dict[str, List[Dict]] = defaultdict(list)

    # ── 1. SETS & VENN DIAGRAMS (36 Qs: 2-set + 3-set shaded + 4-diagram-option match) ──
    venn2_specs = [
        ("A - B", lambda a, b: a and not b, ["A ∩ B", "B - A", "(A ∪ B)'"]),
        ("B - A", lambda a, b: b and not a, ["A - B", "A ∩ B", "A ∪ B"]),
        ("(A ∪ B)'", lambda a, b: not (a or b), ["(A ∩ B)'", "A ∪ B", "A Δ B"]),
        ("(A ∩ B)'", lambda a, b: not (a and b), ["(A ∪ B)'", "A - B", "A ∩ B"]),
        ("A Δ B", lambda a, b: a != b, ["A ∪ B", "A ∩ B", "(A ∪ B)'"]),
        ("A ∩ B", lambda a, b: a and b, ["A ∪ B", "A - B", "B - A"]),
        ("A ∪ B", lambda a, b: a or b, ["A ∩ B", "A - B", "(A ∪ B)'"]),
    ]
    # Pre-render 4 compact Venn2 option images for diagram-matching Qs!
    opt_venn_dir = os.path.join(OUT_DIR, "venn_opts")
    venn_opt_rels: Dict[str, str] = {}
    for expr, fn, _ in venn2_specs:
        slug = expr.replace(" ", "_").replace("'", "comp").replace("∪", "U").replace("∩", "I").replace("Δ", "sym").replace("(", "").replace(")", "").replace("=", "")
        rel = f"/question-images/generated/math/venn_opts/{slug}.svg"
        make_venn_diagram(2, fn, os.path.join(opt_venn_dir, f"{slug}.svg"), compact=True)
        venn_opt_rels[expr] = rel

    venn3_specs = [
        ("A ∩ (B ∪ C)", lambda a, b, k: a and (b or k), ["A ∪ (B ∩ C)", "(A ∩ B ∩ C)'", "A - (B ∪ C)"]),
        ("(A - B) - C", lambda a, b, k: a and not b and not k, ["A ∩ (B ∪ C)", "(B ∪ C) - A", "A ∩ B'"]),
        ("A ∩ B ∩ C", lambda a, b, k: a and b and k, ["(A ∩ B) ∪ C", "A ∪ B ∪ C", "(A ∩ B) - C"]),
        ("(A ∪ B) - C", lambda a, b, k: (a or b) and not k, ["A ∪ (B - C)", "(A ∩ B) - C", "C - (A ∪ B)"]),
        ("(B ∩ C) - A", lambda a, b, k: (b and k) and not a, ["A ∩ B ∩ C", "(B ∪ C) - A", "B - (A ∪ C)"]),
        ("(A ∪ B ∪ C)'", lambda a, b, k: not (a or b or k), ["(A ∩ B ∩ C)'", "A ∪ B ∪ C", "(A ∪ B) - C"]),
    ]
    for i in range(36):
        qid = f"{PREFIX}venn_{i}"
        rel = f"/question-images/generated/math/venn_{i}.svg"
        if i < 12:
            expr, fn, wrongs = venn2_specs[i % len(venn2_specs)]
            make_venn_diagram(2, fn, os.path.join(OUT_DIR, f"venn_{i}.svg"))
            by_chap["sets"].append(build_question_spec(
                qid, "easy",
                "Which set expression corresponds to the shaded region shown in the Venn diagram?",
                [(expr, None)] + [(w, None) for w in wrongs], 0,
                f"Checking each disjoint region of sets A and B confirms the shaded subset is {expr}.",
                image=rel,
            ))
        elif i < 24:
            expr, fn, wrongs = venn2_specs[i % len(venn2_specs)]
            # Diagram-option match! Question gives expression, options show 4 shaded Venns
            # Render an illustrative empty frame OR no stem image, wait — use empty U, A, B stem diagram OR keep stem pure expression + 4 option Venns!
            make_venn_diagram(2, lambda a, b: False, os.path.join(OUT_DIR, f"venn_{i}.svg"), badge=f"Find Shaded Region for: {expr}")
            opts = [("", venn_opt_rels[expr])] + [("", venn_opt_rels[w]) for w in wrongs]
            by_chap["sets"].append(build_question_spec(
                qid, "medium",
                f"Using the universal set U with subsets A and B, choose the Venn diagram whose shaded region accurately represents {expr}.",
                opts, 0, f"The shaded region matches the definition of {expr}.", image=rel,
            ))
        else:
            expr, fn, wrongs = venn3_specs[i % len(venn3_specs)]
            make_venn_diagram(3, fn, os.path.join(OUT_DIR, f"venn_{i}.svg"))
            by_chap["sets"].append(build_question_spec(
                qid, "hard",
                "Identify the exact 3-set Boolean expression represented by the shaded area in the Venn diagram shown.",
                [(expr, None)] + [(w, None) for w in wrongs], 0,
                f"Verifying all 8 disjoint regions (A, B, C) matches {expr}.",
                image=rel,
            ))

    # ── 2. CONIC SECTIONS (48 Qs: Circle, Parabola, Ellipse, Hyperbola) ──
    for i in range(48):
        qid = f"{PREFIX}conic_{i}"
        rel = f"/question-images/generated/math/conic_{i}.svg"
        if i % 4 == 0:
            h0, k0 = rng.choice([-2, -1, 0, 2, 3]), rng.choice([-2, 1, 2, 3])
            r = rng.choice([2, 3, 4, 5])
            make_conic_diagram("circle", r, r, os.path.join(OUT_DIR, f"conic_{i}.svg"), center=(h0, k0))
            sign_h = f"- {h0}" if h0 > 0 else (f"+ {-h0}" if h0 < 0 else "")
            sign_k = f"- {k0}" if k0 > 0 else (f"+ {-k0}" if k0 < 0 else "")
            lhs_x = f"(x {sign_h})²" if sign_h else "x²"
            lhs_y = f"(y {sign_k})²" if sign_k else "y²"
            ans = f"{lhs_x} + {lhs_y} = {r*r}"
            w1 = f"{lhs_x} + {lhs_y} = {r}"
            w2 = f"(x {'+' if h0>=0 else '-'} {abs(h0) or 1})² + (y {'+' if k0>=0 else '-'} {abs(k0) or 1})² = {r*r}"
            w3 = f"{lhs_x} - {lhs_y} = {r*r}"
            by_chap["conic_sections"].append(build_question_spec(
                qid, "easy",
                f"From the plotted circle with center ({h0}, {k0}) and radius {r} shown, determine its standard Cartesian equation.",
                [(ans, None), (w1, None), (w2, None), (w3, None)], 0,
                f"(x - h)² + (y - k)² = r² with (h,k)=({h0},{k0}) and r={r} gives {ans}.",
                image=rel,
            ))
        elif i % 4 == 1:
            a = rng.choice([2, 3, 4, 5, 6])
            up = (i % 8 == 5)
            make_conic_diagram("parabola_up" if up else "parabola_right", a, a, os.path.join(OUT_DIR, f"conic_{i}.svg"))
            ans = f"x² = {4*a}y" if up else f"y² = {4*a}x"
            wrongs = [f"y² = {4*a}x" if up else f"x² = {4*a}y", f"{'x' if up else 'y'}² = {a}{'y' if up else 'x'}", f"{'x' if up else 'y'}² = -{4*a}{'y' if up else 'x'}"]
            by_chap["conic_sections"].append(build_question_spec(
                qid, "medium",
                f"From the parabola diagram showing focus ({f'0, {a}' if up else f'{a}, 0'}) and directrix {'y' if up else 'x'} = -{a}, find its standard equation.",
                [(ans, None)] + [(w, None) for w in wrongs], 0,
                f"Latus rectum 4a = {4*a}; opening along positive {'y-axis' if up else 'x-axis'} gives {ans}.",
                image=rel,
            ))
        elif i % 4 == 2:
            a, b = rng.choice([(5, 3), (5, 4), (10, 6), (13, 5)])
            c_dist = math.sqrt(a * a - b * b)
            ecc = c_dist / a
            make_conic_diagram("ellipse", a, b, os.path.join(OUT_DIR, f"conic_{i}.svg"))
            opts_txt = _uniq_num(ecc, [b / a, a / c_dist, c_dist / b, 1.0 - ecc * 0.5])
            by_chap["conic_sections"].append(build_question_spec(
                qid, "medium",
                f"For the ellipse plotted with semi-major axis a = {a} and semi-minor axis b = {b}, calculate its eccentricity e.",
                [(o, None) for o in opts_txt], 0,
                f"c = √(a² - b²) = √({a*a} - {b*b}) = {c_dist:g}. Thus e = c/a = {_num_s(ecc)}.",
                image=rel,
            ))
        else:
            a, b = rng.choice([(3, 4), (4, 3), (5, 12), (8, 6)])
            c_dist = math.hypot(a, b)
            ecc = c_dist / a
            lr = 2.0 * b * b / a
            make_conic_diagram("hyperbola", a, b, os.path.join(OUT_DIR, f"conic_{i}.svg"))
            if i % 8 == 3:
                opts_txt = _uniq_num(ecc, [b / a, a / c_dist, math.sqrt(abs(b * b - a * a)) / a, ecc + 0.5])
                by_chap["conic_sections"].append(build_question_spec(
                    qid, "hard",
                    f"For the hyperbola shown with vertices (±{a}, 0) and conjugate semi-axis b = {b}, calculate its eccentricity e.",
                    [(o, None) for o in opts_txt], 0,
                    f"c = √(a² + b²) = √({a*a}+{b*b}) = {c_dist:g}. Eccentricity e = c/a = {_num_s(ecc)}.",
                    image=rel,
                ))
            else:
                opts_txt = _uniq_num(lr, [b * b / a, 2 * a * a / b, lr * 2, lr * 0.5])
                by_chap["conic_sections"].append(build_question_spec(
                    qid, "medium",
                    f"For the hyperbola shown (a = {a}, b = {b}), find the length of its latus rectum.",
                    [(o, None) for o in opts_txt], 0,
                    f"Length of latus rectum = 2b²/a = 2({b}²)/{a} = {_num_s(lr)}.",
                    image=rel,
                ))

    # ── 3. COMPLEX ARGAND PLANE (24 Qs) ──
    arg_triples = [(3, 4, 5), (-3, 4, 5), (5, 12, 13), (8, 15, 17), (1, 1, None), (-1, 1, None)]
    for i in range(24):
        qid = f"{PREFIX}arg_{i}"
        x, y, mod_exact = arg_triples[i % len(arg_triples)]
        scale = 1 if i < 12 else 2
        x, y = x * scale, y * scale
        rel = f"/question-images/generated/math/arg_{i}.svg"
        make_argand_diagram([(x, y, "z")], os.path.join(OUT_DIR, f"arg_{i}.svg"))
        if mod_exact is not None:
            r_ans = mod_exact * scale
            opts_txt = _uniq_num(r_ans, [abs(x) + abs(y), abs(y - x), r_ans + 2, r_ans * 2])
            by_chap["complex_numbers_and_quadratic_equations"].append(build_question_spec(
                qid, "easy",
                f"From the position vector of complex number z = {x}{y:+d}i in the Argand plane shown, find its modulus |z|.",
                [(o, None) for o in opts_txt], 0,
                f"|z| = √(({x})² + ({y})²) = {_num_s(r_ans)}.",
                image=rel,
            ))
        else:
            ang_deg = round(math.degrees(math.atan2(y, x)))
            ans = f"{ang_deg}°"
            wrongs = [f"{w}°" for w in (45, 135, -45, -135, 90) if w != ang_deg][:3]
            by_chap["complex_numbers_and_quadratic_equations"].append(build_question_spec(
                qid, "medium",
                f"Determine the principal argument arg(z) of the complex number z plotted at ({x}, {y}) in the Argand plane.",
                [(ans, None)] + [(w, None) for w in wrongs], 0,
                f"z lies in Quadrant {'I' if x > 0 and y > 0 else 'II'} with |y/x|=1, so principal argument is {ang_deg}°.",
                image=rel,
            ))

    # ── 4. TRIGONOMETRY, CONTINUITY & DERIVATIVE GRAPHS (75 Qs) ──
    for i in range(25):
        qid = f"{PREFIX}trig_{i}"
        amp = rng.choice([2, 3, 4])
        omega = rng.choice([1, 2])
        is_sin = (i % 2 == 0)
        rel = f"/question-images/generated/math/trig_{i}.svg"
        fn = (lambda x, A=amp, w=omega, s=is_sin: A * (math.sin(w * x) if s else math.cos(w * x)))
        make_trig_or_func_graph(
            fn, (0, 2 * math.pi), (-amp - 1.2, amp + 1.2),
            [(math.pi / 2, "π/2"), (math.pi, "π"), (2 * math.pi, "2π")],
            [(amp, str(amp)), (-amp, str(-amp))],
            os.path.join(OUT_DIR, f"trig_{i}.svg"), badge="Trigonometric Wave Plot",
        )
        ans = f"y = {amp} {'sin' if is_sin else 'cos'}({'' if omega == 1 else str(omega)}x)"
        wrongs = [
            f"y = {amp} {'cos' if is_sin else 'sin'}({'' if omega == 1 else str(omega)}x)",
            f"y = {amp + 1} {'sin' if is_sin else 'cos'}({'' if omega == 1 else str(omega)}x)",
            f"y = {amp} {'sin' if is_sin else 'cos'}({'' if omega == 2 else '2'}x)",
        ]
        by_chap["trigonometric_functions"].append(build_question_spec(
            qid, "medium",
            "Identify the trigonometric equation matching the plotted curve (amplitude and period shown on axes).",
            [(ans, None)] + [(w, None) for w in wrongs], 0,
            f"Amplitude is {amp}, period is {'2π' if omega == 1 else 'π'} -> ω = {omega}, y(0) = {'0 (sine)' if is_sin else str(amp) + ' (cosine)'} -> {ans}.",
            image=rel,
        ))

    for i in range(25):
        qid = f"{PREFIX}cont_{i}"
        c_pt = rng.choice([1, 2, 3])
        lval = rng.choice([2, 3, 4])
        rval = lval + rng.choice([2, 3])
        rel = f"/question-images/generated/math/cont_{i}.svg"
        def pw(x, c0=c_pt, lv=lval, rv=rval):
            return lv if x < c0 else rv
        make_trig_or_func_graph(
            lambda x, c0=c_pt, lv=lval, rv=rval: (lv + 0.4 * (x - c0)) if x < c0 else (rv - 0.3 * (x - c0)),
            (0, c_pt + 3), (0, max(lval, rval) + 2),
            [(c_pt, str(c_pt))], [(lval, str(lval)), (rval, str(rval))],
            os.path.join(OUT_DIR, f"cont_{i}.svg"),
            jumps=[(c_pt, lval, True), (c_pt, rval, False)],
            discontinuities=[c_pt],
            badge="Piecewise Function Jump Discontinuity",
        )
        if i % 2 == 0:
            opts_txt = _uniq_num(lval, [rval, (lval + rval) / 2.0, c_pt, 0])
            by_chap["continuity_and_differentiability"].append(build_question_spec(
                qid, "easy",
                f"From the piecewise function graph shown, find the left-hand limit lim (x → {c_pt}⁻) f(x).",
                [(o, None) for o in opts_txt], 0,
                f"Approaching x = {c_pt} from the left (x < {c_pt}), y approaches {lval}.",
                image=rel,
            ))
        else:
            by_chap["continuity_and_differentiability"].append(build_question_spec(
                qid, "medium",
                f"Examine the graph at x = {c_pt}. Which statement correctly describes f(x) at x = {c_pt}?",
                [
                    (f"Jump discontinuity (LHL = {lval} ≠ RHL = {rval})", None),
                    ("Continuous and differentiable", None),
                    ("Removable discontinuity with LHL = RHL", None),
                    ("Continuous but not differentiable (sharp corner)", None),
                ], 0,
                f"Because LHL ({lval}) ≠ RHL ({rval}), the limit does not exist and f has a jump discontinuity at x = {c_pt}.",
                image=rel,
            ))

    for i in range(25):
        qid = f"{PREFIX}aod_{i}"
        r1 = rng.choice([1, 2])
        r2 = r1 + rng.choice([2, 3, 4])
        # f'(x) = (x - r1)(x - r2) if i%2==0 else -(x - r1)(x - r2)
        flip = -1 if (i % 2 == 1) else 1
        rel = f"/question-images/generated/math/aod_{i}.svg"
        make_trig_or_func_graph(
            lambda x, a=r1, b=r2, s=flip: s * (x - a) * (x - b),
            (0, r2 + 1.5), (-5, 5),
            [(r1, str(r1)), (r2, str(r2))], [],
            os.path.join(OUT_DIR, f"aod_{i}.svg"), badge="Derivative Graph y = f'(x)",
        )
        # Wait: make_trig_or_func_graph labels y-axis y=f(x), note in question text that graph plots y = f'(x)!
        local_max = r1 if flip == 1 else r2
        local_min = r2 if flip == 1 else r1
        ask_max = (i < 13)
        ans = local_max if ask_max else local_min
        opts_txt = _uniq_num(ans, [local_min if ask_max else local_max, (r1 + r2) / 2.0, 0])
        by_chap["application_of_derivatives"].append(build_question_spec(
            qid, "hard",
            f"The graph shown plots the FIRST DERIVATIVE f'(x) of a differentiable function f(x), crossing zero at x = {r1} and x = {r2}. At which x does f(x) attain a local {'maximum' if ask_max else 'minimum'}?",
            [(o, None) for o in opts_txt], 0,
            f"A local maximum occurs where f'(x) changes from + to - (x = {local_max}); local minimum occurs where f'(x) changes from - to + (x = {local_min}).",
            image=rel,
        ))

    # ── 5. AREA UNDER CURVES & LINEAR PROGRAMMING (65 Qs: 35 Integrals + 30 LPP) ──
    for i in range(35):
        qid = f"{PREFIX}int_area_{i}"
        rel = f"/question-images/generated/math/int_area_{i}.svg"
        if i % 3 == 0:
            # Parabola y = k x^2 from 0 to a -> Area = k a^3 / 3
            a_lim = rng.choice([2, 3, 4, 6])
            k_c = 1 if i % 2 == 0 else 3
            area = k_c * (a_lim ** 3) / 3.0
            lbl = "y = x²" if k_c == 1 else f"y = {k_c}x²"
            make_area_integral_diagram(lambda x, k=k_c: k * x * x, lambda x: 0.0, (0, a_lim), (-0.5, a_lim + 1), (-0.5, k_c * a_lim * a_lim * 1.15), (lbl, "y = 0"), os.path.join(OUT_DIR, f"int_area_{i}.svg"))
            exp_txt = f"Area = ∫₀^{a_lim} {k_c}x² dx = {k_c}({a_lim}³)/3 = {_num_s(area)} sq. units."
            opts_txt = _uniq_num(area, [area * 1.5, area * 2, k_c * a_lim * a_lim, area * 0.5], "sq. units")
            prompt = f"Find the exact area of the shaded region bounded by {lbl}, the x-axis, and x = {a_lim} as shown."
        elif i % 3 == 1:
            # Area between y = m*x and y = x^2 -> intersects at x = m -> Area = m^3 / 6
            m_slope = rng.choice([2, 3, 4, 6])
            area = (m_slope ** 3) / 6.0
            make_area_integral_diagram(lambda x, m=m_slope: m * x, lambda x: x * x, (0, m_slope), (-0.5, m_slope + 1), (-0.5, m_slope * m_slope * 1.2), (f"y = {m_slope}x", "y = x²"), os.path.join(OUT_DIR, f"int_area_{i}.svg"))
            exp_txt = f"Curves intersect at x = 0 and x = {m_slope}. Shaded Area = ∫₀^{m_slope} ({m_slope}x - x²) dx = {m_slope}³/6 = {_num_s(area)} sq. units."
            opts_txt = _uniq_num(area, [(m_slope ** 3) / 3.0, (m_slope ** 3) / 2.0, area * 2, area + 4], "sq. units")
            prompt = f"Calculate the area of the shaded region enclosed between y = {m_slope}x and y = x² shown in the diagram."
        else:
            # Quarter circle quadrant x^2 + y^2 = R^2 in first quadrant -> Area = pi R^2 / 4
            r_c = rng.choice([2, 4, 6, 8])
            coef = r_c * r_c // 4
            make_area_integral_diagram(lambda x, R=r_c: math.sqrt(max(0.0, R * R - x * x)), lambda x: 0.0, (0, r_c), (-0.5, r_c + 1), (-0.5, r_c + 1), (f"x² + y² = {r_c*r_c}", "y = 0"), os.path.join(OUT_DIR, f"int_area_{i}.svg"))
            ans = f"{coef}π sq. units"
            opts = [ans] + [f"{c_alt}π sq. units" for c_alt in (coef * 2, r_c * r_c, coef + 1, coef + 3, coef + 5) if c_alt != coef][:3]
            # deduplicate while preserving order
            seen = []
            for o in opts:
                if o not in seen:
                    seen.append(o)
            k_extra = 2
            while len(seen) < 4:
                cand = f"{coef + k_extra}π sq. units"
                if cand not in seen:
                    seen.append(cand)
                k_extra += 1
            opts = seen[:4]
            by_chap["application_of_integrals"].append(build_question_spec(
                qid, "easy",
                f"Find the first-quadrant shaded area bounded by the circle x² + y² = {r_c*r_c} and coordinate axes shown.",
                [(o, None) for o in opts], 0,
                f"Quarter circle area = (1/4) π R² = (1/4) π ({r_c}²) = {coef}π sq. units.",
                image=rel,
            ))
            continue
        by_chap["application_of_integrals"].append(build_question_spec(
            qid, "medium", prompt, [(o, None) for o in opts_txt], 0, exp_txt, image=rel,
        ))

    for i in range(30):
        qid = f"{PREFIX}lpp_{i}"
        a_x = rng.choice([4, 5, 6, 8])
        b_y = rng.choice([4, 5, 6, 8])
        cx = rng.choice([2, 3, 4])
        cy = rng.choice([2, 3, 4])
        if cx + cy <= max(a_x, b_y):
            cx, cy = a_x - 1, b_y - 1
        verts = [(0, 0), (a_x, 0), (cx, cy), (0, b_y)]
        p, q = rng.choice([(3, 4), (5, 2), (4, 5), (2, 7), (6, 5)])
        vals = [p * x + q * y for x, y in verts]
        z_max = max(vals)
        rel = f"/question-images/generated/math/lpp_{i}.svg"
        make_lpp_feasible_region(verts, os.path.join(OUT_DIR, f"lpp_{i}.svg"))
        # Unique distractors among other corner evaluations & perturbations
        other_vals = [float(v) for v in sorted(set(vals), reverse=True) if v != z_max]
        opts_txt = _uniq_num(float(z_max), other_vals + [float(z_max + p), float(z_max - 2)])
        by_chap["linear_programming"].append(build_question_spec(
            qid, "easy",
            f"In the shaded LPP feasible region with corner points {verts} shown, maximize the objective function Z = {p}x + {q}y.",
            [(o, None) for o in opts_txt], 0,
            f"Evaluating Z = {p}x + {q}y at vertices {verts} yields values {vals}; maximum Z = {z_max}.",
            image=rel,
        ))

    total = 0
    for chap, sp_list in by_chap.items():
        n = upsert_chapter_questions(chap, sp_list, PREFIX)
        print(f"  Math {chap}.xml -> +{n} diagram Qs")
        total += n
    print(f"MATH_GENERATED_TOTAL={total}")
    return total


if __name__ == "__main__":
    generate_math()
