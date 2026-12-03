"""Context-aware Diagram Enricher for existing raw_questions/*.xml.

Inspects every real question across all XML files, generates tailored Hydrogen-style
SVG diagrams under public/question-images/enriched/<chapter>/, and attaches either
<image> (non-spoiling problem/setup visual) or <explanationImage> (conceptual/solution visual).
"""

from __future__ import annotations
import hashlib
import os
import re
import sys
import xml.etree.ElementTree as ET
from collections import Counter

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(ROOT_DIR, "scripts"))

from diagram_studio.physics_diagrams import (
    make_vt_graph, make_at_graph, make_fx_graph, make_projectile_diagram,
    make_atwood_pulley, make_table_pulley, make_incline_block, make_pv_cycle,
    make_wheatstone_circuit, make_ladder_or_combo_resistors, make_capacitor_network,
    make_logic_gate_circuit, make_lcr_phasor, make_optics_lens_setup,
    make_gauss_dipole_visual, make_dipole_probe, make_b_field_region, make_prism_diagram,
)
from diagram_studio.chem_diagrams import (
    make_radial_prob_plot, make_bohr_transitions, make_reaction_energy_profile,
    make_kinetics_plot, make_cft_splitting, make_organic_structure,
    make_unit_cell_diagram, make_ellingham_diagram,
)
from diagram_studio.math_diagrams import (
    make_venn_diagram, make_conic_diagram, make_area_integral_diagram,
    make_lpp_feasible_region, make_argand_diagram, make_trig_or_func_graph,
)
from diagram_studio.bio_diagrams import (
    make_ecg_diagram, make_human_heart_diagram, make_nephron_diagram,
    make_o2_dissociation_curve, make_sarcomere_diagram, make_ovule_or_embryo_sac,
    make_pbr322_diagram, make_population_pyramid, make_ecological_growth_curve,
)
from diagram_studio.concept_gallery import (
    make_photoelectric_graph, make_carnot_cycle_diagram, make_standing_wave_pipe,
    make_ydse_diagram, make_rectifier_or_diode_circuit, make_solenoid_or_loop_diagram,
    make_vsepr_geometry, make_galvanic_cell_diagram, make_biology_schematic,
    make_ecological_pyramid,
)
from diagram_studio.extra_diagrams import (
    make_stress_strain_curve, make_bernoulli_venturi, make_hysteresis_loop,
    make_potentiometer_or_bridge, make_nuclear_curve, make_raoult_curve,
    make_orbital_shape, make_menstrual_cycle_diagram, make_botany_diagram,
    make_ac_or_shm_wave, make_mirror_or_vector,
)

RAW_DIR = os.path.join(ROOT_DIR, "raw_questions")
IMG_BASE = os.path.join(ROOT_DIR, "public", "question-images", "enriched")

FILLER_PAT = re.compile(r"(additional practice question|sample question|initialization done|placeholder)", re.I)

PHY_FILES = {
    "units_and_measurements", "kinematics", "laws_of_motion", "work_energy_power",
    "system_of_particles", "gravitation", "mechanical_properties_of_solids",
    "mechanical_properties_of_fluids", "thermal_properties_of_matter", "thermodynamics",
    "kinetic_theory", "oscillations", "waves", "electric_charges_and_fields",
    "electrostatic_potential_and_capacitance", "current_electricity",
    "moving_charges_and_magnetism", "magnetism_and_matter", "electromagnetic_induction",
    "alternating_current", "electromagnetic_waves", "ray_optics_and_optical_instruments",
    "wave_optics", "dual_nature_of_radiation", "atoms", "nuclei", "semiconductor_electronics",
}
CHEM_FILES = {
    "some_basic_concepts_of_chemistry", "structure_of_atom", "classification_of_elements",
    "chemical_bonding", "states_of_matter", "chemical_thermodynamics", "equilibrium",
    "redox_reactions", "hydrogen", "s_block_elements", "p_block_elements_11",
    "some_basic_principles_of_organic_chemistry", "hydrocarbons", "environmental_chemistry",
    "the_solid_state", "solutions", "electrochemistry", "chemical_kinetics",
    "surface_chemistry", "isolation_of_elements", "p_block_elements_12",
    "d_and_f_block_elements", "coordination_compounds", "haloalkanes_and_haloarenes",
    "alcohols_phenols_ethers", "aldehydes_ketones_and_carboxylic_acids", "amines",
    "biomolecules_chemistry", "polymers", "chemistry_everyday_life",
}
MATH_FILES = {
    "sets", "relations_and_functions", "trigonometric_functions",
    "principle_of_mathematical_induction", "complex_numbers_and_quadratic_equations",
    "linear_inequalities", "permutations_and_combinations", "binomial_theorem",
    "sequences_and_series", "straight_lines", "conic_sections",
    "introduction_to_3d_geometry", "limits_and_derivatives", "mathematical_reasoning",
    "statistics", "probability", "relations_and_functions_12",
    "inverse_trigonometric_functions", "matrices", "determinants",
    "continuity_and_differentiability", "application_of_derivatives", "integrals",
    "application_of_integrals", "differential_equations", "vector_algebra",
    "three_dimensional_geometry_12", "linear_programming", "probability_12",
}


def infer_subject(stem: str, q_el: ET.Element) -> str:
    if stem in PHY_FILES:
        return "Physics"
    if stem in CHEM_FILES:
        return "Chemistry"
    if stem in MATH_FILES:
        return "Mathematics"
    subj_el = q_el.find("subject")
    if subj_el is not None and subj_el.text:
        return subj_el.text.strip()
    return "Biology"


def _nums(text: str) -> list[float]:
    return [float(m) for m in re.findall(r"(?<![A-Za-z_])(-?\d+(?:\.\d+)?)", text)]


def is_answer_spoiling_recall(text: str, opts: list[str]) -> bool:
    """True when question asks direction/shape/increase-decrease/word present in diagram."""
    tl = text.lower()
    joined_opts = " | ".join(opts).lower()
    recall_markers = [
        "positive", "negative", "zero", "increases", "decreases", "horizontal",
        "upward", "downward", "towards", "away from", "clockwise", "anticlockwise",
        "violet", "red", "ellipse", "parabola", "hyperbola", "circle", "rectangle",
        "apoplast", "symplast", "concave", "convex", "upright", "inverted",
        "< 1", "> 1", "greater", "less", "40.6", "81.2", "2f", "outside both",
        "left", "right", "radial", "axial", "equatorial", "outward", "inward",
    ]
    if "____" in text or "which " in tl or "shape" in tl or "slope" in tl or "direction" in tl:
        if any(m in joined_opts for m in recall_markers):
            return True
    return False


def choose_and_render(stem: str, subj: str, text: str, opts: list[str], exp: str, out_path: str):
    """Returns (rendered_ok: bool, as_explanation_only: bool)."""
    tl = (text + " " + exp).lower()
    t_only = text.lower()
    spoil = is_answer_spoiling_recall(text, opts)
    nums = _nums(text)

    # ── 1. CONICS & MATH ──
    if subj == "Mathematics" or any(k in t_only for k in ("venn", "parabola", "ellipse", "hyperbola", "argand")):
        if "venn" in t_only:
            if "a u b)'" in t_only or "(a ∪ b)'" in t_only or "complement" in t_only:
                make_venn_diagram(2, lambda a, b: not (a or b), out_path, badge="Venn Diagram: (A ∪ B)'")
                return True, True  # always explanationImage so "outside both circles" isn't spoiled
            if "intersection" in t_only or "∩" in text:
                make_venn_diagram(2, lambda a, b: a and b, out_path, badge="Venn Diagram: A ∩ B")
                return True, True
            make_venn_diagram(2, lambda a, b: a or b, out_path, badge="Venn Diagram Representation")
            return True, spoil
        if "circle" in t_only and ("center" in t_only or "centre" in t_only or "radius" in t_only or "tangent" in t_only):
            # Extract center/radius if clear
            m_c = re.search(r"\((\-?\d+)\s*,\s*(\-?\d+)\).*?radius\s*(\d+)", t_only)
            h0, k0, r = (float(m_c.group(1)), float(m_c.group(2)), float(m_c.group(3))) if m_c else (1.0, 1.0, 2.0)
            r = max(1.0, min(8.0, r))
            make_conic_diagram("circle", r, r, out_path, center=(h0, k0))
            return True, spoil
        if "parabola" in t_only:
            a = 3.0
            m_f = re.search(r"\((\d+)\s*,\s*0\)", t_only)
            m_eq = re.search(r"y\^?2\s*=\s*(\d+)\s*x", t_only)
            if m_f:
                a = max(1.0, float(m_f.group(1)))
            elif m_eq:
                a = max(1.0, float(m_eq.group(1)) / 4.0)
            make_conic_diagram("parabola_right", a, a, out_path)
            return True, spoil
        if "ellipse" in t_only:
            make_conic_diagram("ellipse", 5.0, 3.0, out_path)
            return True, spoil
        if "hyperbola" in t_only:
            make_conic_diagram("hyperbola", 3.0, 4.0, out_path)
            return True, spoil
        if "argand" in t_only or ("modulus" in t_only and "argument" in t_only):
            a_pt = nums[0] if len(nums) >= 2 else 3.0
            b_pt = nums[1] if len(nums) >= 2 else 4.0
            if abs(a_pt) > 10 or abs(b_pt) > 10 or (a_pt == 0 and b_pt == 0):
                a_pt, b_pt = 3.0, 4.0
            make_argand_diagram([(a_pt, b_pt, "z")], out_path)
            return True, spoil
        if ("area" in t_only and ("curve" in t_only or "parabola" in t_only or "bounded" in t_only)) and subj == "Mathematics":
            make_area_integral_diagram(lambda x: x * x, lambda x: 0.0, (0, 2), (-0.5, 3), (-0.5, 5), ("y = x²", "y = 0"), out_path)
            return True, True
        if "feasible" in t_only or "corner point" in t_only or "half-plane" in t_only:
            make_lpp_feasible_region([(0, 0), (4, 0), (3, 2), (0, 4)], out_path)
            return True, True
        if subj == "Mathematics" and ("triangle" in t_only or "parallelogram" in t_only or "resultant" in t_only or ("vector" in t_only and "addition" in t_only)):
            make_mirror_or_vector("vector", out_path)
            return True, True
        if subj == "Mathematics" and any(k in t_only for k in ("sin(", "cos(", "tan(", "amplitude", "period of")):
            import math
            make_trig_or_func_graph(math.sin, (-math.pi, 2 * math.pi), (-1.4, 1.4), [(0, "0"), (math.pi, "π"), (2 * math.pi, "2π")], [(1, "1"), (-1, "-1")], out_path, badge="Trigonometric Function Curve")
            return True, True

    # ── 2. CHEMISTRY ──
    if subj == "Chemistry" or "ellingham" in t_only:
        if "ellingham" in t_only:
            make_ellingham_diagram(out_path)
            return True, True  # slopes/positions on Ellingham are best in explanationImage
        if any(k in t_only for k in ("fcc", "face-centered", "face centered", "ccp")):
            make_unit_cell_diagram("FCC", out_path)
            return True, spoil
        if any(k in t_only for k in ("bcc", "body-centered", "body centered")):
            make_unit_cell_diagram("BCC", out_path)
            return True, spoil
        if "simple cubic" in t_only or "primitive cubic" in t_only:
            make_unit_cell_diagram("SC", out_path)
            return True, spoil
        if "orbital" in t_only and any(o in t_only for o in ("1s", "2s", "2p", "3s", "3p", "3d", "dz2", "dx2")):
            if "radial" in t_only or "node" in t_only:
                orb = next((o for o in ("3s", "3p", "3d", "2s", "2p", "1s") if o in t_only), "2s")
                make_radial_prob_plot(orb, out_path, show_label=False)
                return True, spoil
            if "dz2" in t_only:
                make_orbital_shape("dz2", out_path); return True, True
            if "dx2" in t_only:
                make_orbital_shape("dx2", out_path); return True, True
            if "dumbbell" in tl or "p orbital" in t_only or "2p" in t_only:
                make_orbital_shape("2p", out_path); return True, True
        if any(k in t_only for k in ("vsepr", "hybridization", "tetrahedral", "octahedral", "trigonal planar", "trigonal bipyramidal")):
            if "octahedral" in tl or "sp3d2" in tl:
                make_vsepr_geometry("octahedral", out_path); return True, True
            if "bipyramidal" in tl or "sp3d" in tl:
                make_vsepr_geometry("trigonal_bipyramidal", out_path); return True, True
            if "tetrahedral" in tl or "sp3" in tl:
                make_vsepr_geometry("tetrahedral", out_path); return True, True
            if "trigonal planar" in tl or "sp2" in tl:
                make_vsepr_geometry("trigonal_planar", out_path); return True, True
            if "linear" in tl:
                make_vsepr_geometry("linear", out_path); return True, True
        if any(k in t_only for k in ("crystal field", "t2g", "cfse", "octahedral splitting")):
            d_cnt = next((int(n) for n in nums if 1 <= n <= 9), 6)
            make_cft_splitting("tetrahedral" if "tetrahedral" in t_only else "octahedral", d_cnt, True, out_path)
            return True, True
        if any(k in t_only for k in ("activation energy", "arrhenius", "exothermic", "endothermic")) and "kinetics" in stem + t_only:
            er, ets, ep = (40.0, 100.0, 20.0) if "exothermic" in tl else (25.0, 105.0, 60.0)
            make_reaction_energy_profile(er, ets, ep, out_path, catalyzed_ts=ets - 25 if "catalyst" in t_only else None)
            return True, True
        if "first order" in t_only and any(w in t_only for w in ("plot", "graph", "ln", "half-life")):
            make_kinetics_plot(1, "-k", "ln[R]₀", "ln[R]", out_path)
            return True, True
        if "zero order" in t_only and any(w in t_only for w in ("plot", "graph", "straight", "rate")):
            make_kinetics_plot(0, "-k", "[R]₀", "[R]", out_path)
            return True, True
        if any(k in t_only for k in ("daniell cell", "salt bridge", "galvanic cell")):
            make_galvanic_cell_diagram("Zn", "Cu", -0.76, +0.34, out_path)
            return True, True
        if "raoult" in t_only or "azeotrope" in t_only or "deviation" in t_only and stem == "solutions":
            kind = "pos" if "positive" in tl else ("neg" if "negative" in tl else "ideal")
            make_raoult_curve(kind, out_path, show_spoiler=True)
            return True, True
        if stem in ("alcohols_phenols_ethers", "aldehydes_ketones_and_carboxylic_acids", "amines", "hydrocarbons", "some_basic_principles_of_organic_chemistry"):
            for key_org in ("phenol", "aniline", "benzaldehyde", "benzoic acid", "toluene", "anisole", "cyclohexene"):
                if key_org in t_only and ("formula" in t_only or "structure" in t_only or "iupac" in t_only or "hybrid" in t_only):
                    make_organic_structure(key_org.replace(" ", "_"), out_path, badge=f"Structure: {key_org.title()}")
                    return True, True

    # ── 3. PHYSICS ──
    if subj == "Physics" or any(k in t_only for k in ("carnot", "wheatstone", "potentiometer", "meter bridge", "logic gate", "nand", "nor", "xor", "zener", "rectifier", "photoelectric", "lissajous", "phasor")):
        if "carnot" in t_only or ("efficiency" in t_only and "heat engine" in t_only):
            # Extract Kelvin temps if present
            ks = [float(x) for x in re.findall(r"(\d+(?:\.\d+)?)\s*k\b", t_only)]
            th, tc = (max(ks), min(ks)) if len(ks) >= 2 and max(ks) > min(ks) else (600.0, 300.0)
            make_carnot_cycle_diagram(th, tc, out_path)
            return True, spoil
        if "cyclic process" in t_only and "circle" in t_only:
            make_pv_cycle("circle", 10, 30, 2, 6, True, out_path)
            return True, spoil
        if "p-v" in t_only or "pv diagram" in t_only or "indicator diagram" in t_only or ("isothermal" in t_only and "slope" in t_only) or ("adiabatic" in t_only and "slope" in t_only):
            make_pv_cycle("rectangle", 20, 50, 2, 6, True, out_path)
            return True, True
        if "wheatstone" in t_only:
            make_wheatstone_circuit("R₁", "R₂", "R₃", "R₄", "G", "V", out_path, badge="Wheatstone Bridge Principle")
            return True, True
        if "meter bridge" in t_only:
            l_val = next((n for n in nums if 10 <= n <= 90), 40.0)
            make_potentiometer_or_bridge("meter_bridge", l_val, out_path)
            return True, spoil
        if "potentiometer" in t_only:
            make_potentiometer_or_bridge("potentiometer", 55.0, out_path)
            return True, True
        if "lcr" in t_only or "phasor" in t_only or ("impedance" in t_only and stem == "alternating_current"):
            make_lcr_phasor(30, 80, 40, out_path)
            return True, True
        if "purely inductive" in t_only:
            make_ac_or_shm_wave("ac_ind", out_path); return True, True
        if "purely capacitive" in t_only:
            make_ac_or_shm_wave("ac_cap", out_path); return True, True
        if "purely resistive" in t_only:
            make_ac_or_shm_wave("ac_res", out_path); return True, True
        if ("capacitor" in t_only or "capacitance" in t_only) and ("series" in t_only or "parallel" in t_only or "equivalent" in t_only):
            make_capacitor_network("two_parallel_plus_series", ["C₁", "C₂", "C₃"], None, out_path)
            return True, True
        if ("resistor" in t_only or "resistance" in t_only) and ("series" in t_only or "parallel" in t_only or "equivalent" in t_only):
            make_ladder_or_combo_resistors("two_parallel_plus_series", ["R₁", "R₂", "R₃"], out_path)
            return True, True
        if "concave mirror" in t_only:
            make_mirror_or_vector("concave_mirror", out_path); return True, True
        if "convex mirror" in t_only:
            make_mirror_or_vector("convex_mirror", out_path); return True, True
        if "pendulum" in t_only and ("time period" in tl or "restoring" in tl or "oscillat" in tl):
            make_ac_or_shm_wave("pendulum", out_path); return True, True
        if ("shm" in t_only or "simple harmonic" in t_only) and ("phase" in tl or "velocity" in t_only or "acceleration" in t_only):
            make_ac_or_shm_wave("shm", out_path); return True, True
        if any(g in t_only for g in ("nand gate", "nor gate", "xor gate", "and gate", "or gate", "not gate", "logic gate")):
            gate = next((g for g in ("NAND", "NOR", "XOR", "AND", "OR", "NOT") if g.lower() in t_only), "NAND")
            make_logic_gate_circuit("single", gate, "", None, out_path, badge=f"{gate} Logic Gate Schematic")
            return True, True
        if "half-wave" in t_only or "half wave" in t_only:
            make_rectifier_or_diode_circuit("half_wave", 5, 10, out_path)
            return True, True
        if "full-wave" in t_only or "full wave" in t_only:
            make_rectifier_or_diode_circuit("full_wave", 5, 10, out_path)
            return True, True
        if "zener" in t_only or "p-n junction" in t_only or "depletion layer" in t_only:
            make_rectifier_or_diode_circuit("diode", 10, 100, out_path, v_knee=0.7)
            return True, True
        if "solenoid" in t_only:
            make_solenoid_or_loop_diagram("solenoid", out_path)
            return True, True
        if "circular loop" in t_only or "circular coil" in t_only or "biot-savart" in t_only:
            make_solenoid_or_loop_diagram("loop", out_path)
            return True, True
        if "hysteresis" in t_only:
            make_hysteresis_loop("Soft Iron" if "soft" in tl else "Ferromagnet", out_path)
            return True, True
        if "lorentz" in t_only or ("charged particle" in t_only and "magnetic field" in t_only):
            make_b_field_region("proton", "right", "in", out_path)
            return True, True
        if "electric dipole" in t_only or ("dipole" in t_only and subj == "Physics"):
            make_gauss_dipole_visual("dipole", out_path)
            return True, True
        if "solid sphere" in t_only or "non-conducting sphere" in t_only:
            make_gauss_dipole_visual("solid_sphere", out_path, badge="Solid Non-Conducting Sphere E(r)")
            return True, True
        if "hollow sphere" in t_only or "spherical shell" in t_only:
            make_gauss_dipole_visual("hollow_shell", out_path, badge="Spherical Shell Gauss's Law E(r)")
            return True, True
        if "prism" in t_only:
            a_deg = next((int(n) for n in nums if 30 <= n <= 90), 60)
            make_prism_diagram(a_deg, out_path, show_dispersion=("dispersion" in tl or "violet" in tl or "spectrum" in tl))
            return True, True
        if ("convex lens" in t_only or "concave lens" in t_only) and ("focal" in t_only or "image" in t_only):
            f_v = next((n for n in nums if 5 <= n <= 50), 20.0)
            make_optics_lens_setup(f_v, f_v * 1.5, "concave" not in t_only, out_path)
            return True, True
        if "young" in t_only or "double slit" in t_only or "fringe width" in t_only:
            make_ydse_diagram(out_path)
            return True, True
        if "organ pipe" in t_only:
            make_standing_wave_pipe("closed" if "closed" in t_only else "open", 1, out_path)
            return True, True
        if "photoelectric" in t_only or "stopping potential" in t_only or "threshold frequency" in t_only:
            make_photoelectric_graph(5.0, out_path)
            return True, True
        if "binding energy" in t_only and stem == "nuclei":
            make_nuclear_curve("be", out_path)
            return True, True
        if ("half-life" in t_only or "radioactive decay" in t_only) and stem == "nuclei":
            make_nuclear_curve("decay", out_path)
            return True, True
        if "bohr" in t_only and ("transition" in t_only or "series" in t_only or "balmer" in t_only or "lyman" in t_only):
            make_bohr_transitions(3, 2 if "balmer" in t_only else 1, out_path)
            return True, True
        if "bernoulli" in t_only or "venturimeter" in t_only:
            make_bernoulli_venturi(2.0, 4.0, out_path)
            return True, True
        if "stress" in t_only and "strain" in t_only or "yield point" in t_only:
            make_stress_strain_curve(out_path)
            return True, True
        if "projectile" in t_only and ("range" in t_only or "angle" in t_only or "height" in t_only):
            th = next((int(n) for n in nums if 15 <= n <= 75), 45)
            make_projectile_diagram(20.0, th, out_path)
            return True, True
        if "pulley" in t_only or "atwood" in t_only:
            make_atwood_pulley(6.0, 4.0, out_path, show_fbd=True)
            return True, True
        if "inclined plane" in t_only or "wedge" in t_only:
            th = next((int(n) for n in nums if 15 <= n <= 60), 30)
            make_incline_block(5.0, th, 0.2 if "friction" in tl else 0.0, out_path)
            return True, True

    # ── 4. BIOLOGY ──
    if subj == "Biology" or any(k in t_only for k in ("nephron", "sarcomere", "pbr322", "age pyramid", "embryo sac", "anatropous", "menstrual", "electrocardiogram", "ecg")):
        if "ecg" in t_only or "electrocardiogram" in t_only or "p-wave" in t_only or "qrs" in t_only:
            hi = "P" if "p-wave" in t_only or "p wave" in t_only else ("R" if "qrs" in t_only else ("T" if "t-wave" in t_only or "t wave" in t_only else None))
            make_ecg_diagram(hi, None, out_path)
            return True, True
        if any(k in t_only for k in ("tricuspid", "bicuspid", "mitral", "ventricle", "atria", "septum", "sa node")) and ("heart" in tl or stem == "body_fluids_and_circulation"):
            make_human_heart_diagram({"RA": "RA", "RV": "RV", "LA": "LA", "LV": "LV", "tricuspid": "Tricuspid", "bicuspid": "Bicuspid"}, out_path)
            return True, True
        if any(k in t_only for k in ("nephron", "bowman", "glomerulus", "henle", "pct", "dct")) and ("kidney" in tl or "urine" in tl or stem == "excretory_products_and_their_elimination"):
            make_nephron_diagram({"bowman": "Bowman's Capsule", "glomerulus": "Glomerulus", "pct": "PCT", "henle": "Loop of Henle", "dct": "DCT", "collecting_duct": "Collecting Duct"}, out_path)
            return True, True
        if "dissociation curve" in t_only or ("sigmoid" in t_only and "haemoglobin" in tl):
            make_o2_dissociation_curve("bohr" in tl or "shift" in t_only, out_path)
            return True, True
        if "sarcomere" in t_only or ("z-line" in t_only or "h-zone" in t_only or "a-band" in t_only):
            make_sarcomere_diagram({"Z_line": "Z-line", "I_band": "I-band", "A_band": "A-band", "H_zone": "H-zone"}, out_path)
            return True, True
        if "synapse" in t_only or "neurotransmitter" in t_only or "synaptic cleft" in t_only:
            make_biology_schematic("synapse", {"vesicles": "Synaptic Vesicles", "cleft": "Synaptic Cleft", "receptors": "Receptors"}, out_path)
            return True, True
        if "stomata" in t_only or "guard cell" in t_only:
            make_biology_schematic("stomata", {"guard_cell": "Guard Cell", "pore": "Stomatal Pore", "chloroplast": "Chloroplast"}, out_path)
            return True, True
        if "embryo sac" in t_only or "synergid" in t_only or "antipodal" in t_only or "filiform" in t_only:
            make_ovule_or_embryo_sac("embryo_sac", {"antipodals": "Antipodals", "polar_nuclei": "Polar Nuclei", "egg_cell": "Egg Cell", "synergids": "Synergids"}, out_path)
            return True, True
        if "ovule" in t_only or "micropyle" in t_only or "funicle" in t_only or "chalaza" in t_only:
            make_ovule_or_embryo_sac("ovule", {"funicle": "Funicle", "hilum": "Hilum", "micropyle": "Micropyle", "chalaza": "Chalaza", "integuments": "Integuments"}, out_path)
            return True, True
        if "placentation" in t_only or ("marginal" in t_only and "ovary" in tl) or ("axile" in t_only and "ovary" in tl):
            pk = next((k for k in ("axile", "marginal", "parietal", "free_central") if k.replace("_", " ") in tl), "axile")
            make_botany_diagram(f"placentation_{pk}", {}, out_path)
            return True, True
        if "vascular bundle" in t_only or ("cambium" in t_only and "xylem" in tl):
            vk = "vascular_radial" if "radial" in tl else ("vascular_conjoint_open" if "open" in tl else "vascular_conjoint_closed")
            make_botany_diagram(vk, {"phloem": "Phloem", "xylem": "Xylem"}, out_path)
            return True, True
        if "metaphase" in t_only and stem == "cell_cycle_and_cell_division":
            make_botany_diagram("metaphase", {}, out_path); return True, True
        if "anaphase" in t_only and stem == "cell_cycle_and_cell_division":
            make_botany_diagram("anaphase", {}, out_path); return True, True
        if "menstrual" in t_only or ("lh surge" in tl):
            make_menstrual_cycle_diagram(None, out_path, show_spoiler=True); return True, True
        if "pbr322" in t_only or "cloning vector" in t_only or "selectable marker" in t_only or ("ecori" in t_only and "bamhi" in tl):
            make_pbr322_diagram({"ampR": "amp^R", "tetR": "tet^R", "ori": "ori", "BamHI": "BamHI", "EcoRI": "EcoRI"}, out_path)
            return True, True
        if "replication fork" in t_only or "okazaki" in t_only:
            make_biology_schematic("replication_fork", {"leading": "Leading (Continuous)", "lagging": "Lagging (Okazaki)", "fork": "Fork"}, out_path)
            return True, True
        if "electrophoresis" in t_only or "agarose gel" in t_only:
            make_biology_schematic("gel", {"wells": "Wells", "largest": "Largest (Near -)", "smallest": "Smallest (Near +)"}, out_path)
            return True, True
        if "age pyramid" in t_only or "age pyramids" in t_only:
            pk = "declining" if "urn" in tl else ("stable" if "bell" in tl else "expanding")
            make_population_pyramid(pk, out_path)
            return True, True
        if "ecological pyramid" in t_only or "pyramid of biomass" in t_only or "pyramid of number" in t_only:
            ek = "inverted" if "inverted" in tl or "aquatic" in tl else ("spindle" if "spindle" in tl or "tree" in tl else "upright")
            make_ecological_pyramid(ek, out_path)
            return True, True
        if ("logistic growth" in t_only or "exponential growth" in t_only or "sigmoid" in t_only) and subj == "Biology":
            make_ecological_growth_curve("logistic" if "logistic" in t_only or "sigmoid" in t_only else "exponential", out_path)
            return True, True

    return False, False


def enrich_all(refresh: bool = False) -> None:
    files = sorted(f for f in os.listdir(RAW_DIR) if f.endswith(".xml") and f != "template.xml")
    stats = Counter()
    by_subj = Counter()

    for fn in files:
        stem = fn[:-4]
        fpath = os.path.join(RAW_DIR, fn)
        try:
            tree = ET.parse(fpath)
        except Exception as e:
            print(f"SKIP_PARSE_ERR {fn}: {e}")
            continue
        root = tree.getroot()
        modified = False
        q_idx = 0

        for q in root.findall(".//question"):
            q_idx += 1
            t_el = q.find("text")
            txt = "".join(t_el.itertext()).strip() if t_el is not None else ""
            if not txt or FILLER_PAT.search(txt):
                continue

            existing_img = q.find("image")
            existing_exp = q.find("explanationImage")
            opts = ["".join(o.itertext()).strip() for o in q.findall("option")]
            exp_el = q.find("explanation")
            exp = "".join(exp_el.itertext()).strip() if exp_el is not None else ""
            subj = infer_subject(stem, q)

            if existing_img is not None or existing_exp is not None:
                if not refresh:
                    continue
                for ex_el, ex_tag in ((existing_img, "image"), (existing_exp, "explanationImage")):
                    if ex_el is not None and ex_el.text and "/question-images/enriched/" in ex_el.text:
                        rel_existing = ex_el.text.strip().lstrip("/")
                        abs_out = os.path.join(ROOT_DIR, "public", rel_existing.replace("/", os.sep))
                        ok, _ = choose_and_render(stem, subj, txt, opts, exp, abs_out)
                        if ok:
                            stats["refreshed"] += 1
                            by_subj[subj] += 1
                continue

            rel_url = f"/question-images/enriched/{stem}/{stem}_q{q_idx}.svg"
            abs_out = os.path.join(IMG_BASE, stem, f"{stem}_q{q_idx}.svg")
            ok, as_exp = choose_and_render(stem, subj, txt, opts, exp, abs_out)
            if ok:
                tag_name = "explanationImage" if as_exp else "image"
                el = ET.SubElement(q, tag_name)
                el.text = rel_url
                modified = True
                stats[tag_name] += 1
                by_subj[subj] += 1

        if modified:
            ET.indent(tree, space="    ")
            tree.write(fpath, encoding="utf-8", xml_declaration=True)
            stats["files_modified"] += 1

    print(f"ENRICHMENT_DONE files_modified={stats['files_modified']} image={stats['image']} explanationImage={stats['explanationImage']} refreshed={stats['refreshed']} total={stats['image'] + stats['explanationImage'] + stats['refreshed']}")
    print("BY_SUBJECT:", dict(by_subj))


if __name__ == "__main__":
    import sys
    enrich_all(refresh="--refresh" in sys.argv)
