"""Generates 260+ verified diagram-first Chemistry MCQs with bespoke SVG diagrams."""

from __future__ import annotations
import math
import os
import random
import sys
from collections import defaultdict
from typing import Dict, List

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, os.path.join(ROOT_DIR, "scripts"))

from diagram_studio.chem_diagrams import (
    make_radial_prob_plot, make_bohr_transitions, make_reaction_energy_profile,
    make_kinetics_plot, make_cft_splitting, make_organic_structure,
    make_unit_cell_diagram,
)
from diagram_studio.concept_gallery import make_vsepr_geometry, make_galvanic_cell_diagram
from diagram_studio.extra_diagrams import make_raoult_curve
from generators.xml_writer import build_question_spec, upsert_chapter_questions

OUT_DIR = os.path.join(ROOT_DIR, "public", "question-images", "generated", "chemistry")
PREFIX = "gen_chem_"


def _num_str(v: float, unit: str = "") -> str:
    s = str(int(round(v))) if abs(v - round(v)) < 1e-6 else f"{v:.2f}".rstrip("0").rstrip(".")
    return f"{s} {unit}".strip()


def _uniq_opts(ans: float, alts: List[float], unit: str = "", allow_neg: bool = True) -> List[str]:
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
    return [_num_str(v, unit) for v in vals]


def generate_chemistry() -> int:
    rng = random.Random(202602)
    by_chap: Dict[str, List[Dict]] = defaultdict(list)

    # ── 1. STRUCTURE OF ATOM (44 Qs: 24 Radial Probability + 20 Bohr Transitions) ──
    orbitals = [
        ("1s", 0, ["2s", "2p", "3s"]),
        ("2s", 1, ["1s", "2p", "3s"]),
        ("2p", 0, ["2s", "3p", "3s"]),
        ("3s", 2, ["2s", "3p", "3d"]),
        ("3p", 1, ["3s", "3d", "2p"]),
        ("3d", 0, ["3s", "3p", "2s"]),
    ]
    for i in range(24):
        qid = f"{PREFIX}atom_rad_{i}"
        orb, nodes, wrong_orbs = orbitals[i % len(orbitals)]
        rel = f"/question-images/generated/chemistry/atom_rad_{i}.svg"
        make_radial_prob_plot(orb, os.path.join(OUT_DIR, f"atom_rad_{i}.svg"), show_label=False)
        if i % 2 == 0:
            by_chap["structure_of_atom"].append(build_question_spec(
                qid, "medium",
                "Based on the number of maxima and radial nodes in the radial probability distribution 4πr²R²(r) plot shown, determine the number of radial nodes (n - l - 1) for this orbital.",
                [(str(nodes), None)] + [(str(x), None) for x in [k for k in (0, 1, 2, 3) if k != nodes][:3]], 0,
                f"Radial nodes equal the number of points where 4πr²R²(r) touches zero between peaks (for {orb}, nodes = {nodes}).",
                image=rel,
            ))
        else:
            # Identify orbital type among candidates with distinct node/peak signatures
            # Note: 1s vs 2p both have 0 nodes, distinguish 2s (1 small + 1 tall peak) vs 3s (2 small + 1 tall peak) vs 1s (narrow near a0)
            pool = [("2s", 1, ["1s", "3s", "3p"]), ("3s", 2, ["2s", "2p", "3d"]), ("1s", 0, ["2s", "3s", "3p"]), ("3p", 1, ["1s", "3s", "3d"])]
            orb_id, n_cnt, w_list = pool[(i // 2) % len(pool)]
            make_radial_prob_plot(orb_id, os.path.join(OUT_DIR, f"atom_rad_{i}.svg"), show_label=False)
            by_chap["structure_of_atom"].append(build_question_spec(
                qid, "hard",
                f"The radial probability distribution graph shown has {n_cnt} radial node(s). Which hydrogenic orbital best matches this plot?",
                [(orb_id, None)] + [(w, None) for w in w_list], 0,
                f"Counting radial nodes (zeros between peaks) and peak radius matches the {orb_id} orbital (n - l - 1 = {n_cnt}).",
                image=rel,
            ))

    transitions = [(3, 1, "Lyman"), (4, 1, "Lyman"), (2, 1, "Lyman"), (3, 2, "Balmer"), (4, 2, "Balmer"), (5, 2, "Balmer"), (4, 3, "Paschen"), (5, 3, "Paschen")]
    for i in range(20):
        qid = f"{PREFIX}atom_bohr_{i}"
        nh, nl, series = transitions[i % len(transitions)]
        de = 13.6 * (1.0 / (nl * nl) - 1.0 / (nh * nh))
        rel = f"/question-images/generated/chemistry/atom_bohr_{i}.svg"
        make_bohr_transitions(nh, nl, os.path.join(OUT_DIR, f"atom_bohr_{i}.svg"))
        if i % 2 == 0:
            opts_txt = _uniq_opts(de, [13.6 / (nl * nl), 13.6 / (nh * nh), de * 0.5, de + 1.8], "eV")
            by_chap["structure_of_atom"].append(build_question_spec(
                qid, "medium",
                f"Calculate the energy of the emitted photon (in eV) for the electronic transition n = {nh} → n = {nl} highlighted in the Bohr energy level diagram.",
                [(o, None) for o in opts_txt], 0,
                f"ΔE = 13.6 (1/{nl}² - 1/{nh}²) = {_num_str(de, 'eV')}.",
                image=rel,
            ))
        else:
            all_ser = ["Lyman", "Balmer", "Paschen", "Brackett"]
            wrongs = [s for s in all_ser if s != series]
            by_chap["structure_of_atom"].append(build_question_spec(
                qid, "easy",
                f"The downward electronic transition n = {nh} → n = {nl} shown in the hydrogen energy diagram belongs to which spectral series?",
                [(series, None)] + [(w, None) for w in wrongs], 0,
                f"Transitions ending at n = {nl} produce lines of the {series} series.",
                image=rel,
            ))

    # ── 2. THE SOLID STATE (24 Qs: SC / BCC / FCC geometry calculations) ──
    lattices = ["SC", "BCC", "FCC"]
    for i in range(24):
        qid = f"{PREFIX}solid_{i}"
        kind = lattices[i % 3]
        a_pm = rng.choice([200, 300, 400, 500])
        rel = f"/question-images/generated/chemistry/solid_{i}.svg"
        make_unit_cell_diagram(kind, os.path.join(OUT_DIR, f"solid_{i}.svg"))
        if kind == "SC":
            r_val = a_pm / 2.0
            z, cn, pe = 1, 6, 52.4
            exp_txt = f"In Simple Cubic, edge a = 2r, so r = {a_pm}/2 = {r_val:g} pm (Z={z}, CN={cn})."
        elif kind == "BCC":
            r_val = math.sqrt(3) * a_pm / 4.0
            z, cn, pe = 2, 8, 68.0
            exp_txt = f"In BCC, √3 a = 4r, so r = √3×{a_pm}/4 = {r_val:.2f} pm (Z={z}, CN={cn})."
        else:
            r_val = a_pm / (2.0 * math.sqrt(2))
            z, cn, pe = 4, 12, 74.0
            exp_txt = f"In FCC, √2 a = 4r, so r = {a_pm}/(2√2) = {r_val:.2f} pm (Z={z}, CN={cn})."

        if i < 12:
            opts_txt = _uniq_opts(r_val, [a_pm / 2.0 + 15, a_pm * 0.25, a_pm / 1.414, r_val * 1.5], "pm")
            by_chap["the_solid_state"].append(build_question_spec(
                qid, "medium",
                f"For the {kind} cubic unit cell shown with edge length a = {a_pm} pm (identical touching spheres), find the atomic radius r.",
                [(o, None) for o in opts_txt], 0, exp_txt, image=rel,
            ))
        else:
            opts_txt = [str(z)] + [str(x) for x in (1, 2, 4, 6) if x != z][:3]
            by_chap["the_solid_state"].append(build_question_spec(
                qid, "easy",
                f"Determine the effective number of atoms per unit cell (Z) in the {kind} lattice structure shown.",
                [(o, None) for o in opts_txt], 0,
                f"The {kind} unit cell has Z = {z} effective atoms (CN = {cn}, packing efficiency = {pe}%).",
                image=rel,
            ))

    # ── 3. CHEMICAL KINETICS (60 Qs: 30 Rate Plots + 30 Energy Profiles) ──
    for i in range(30):
        qid = f"{PREFIX}kin_plot_{i}"
        rel = f"/question-images/generated/chemistry/kin_plot_{i}.svg"
        if i % 3 == 0:
            k_val = rng.choice([0.02, 0.04, 0.05, 0.08, 0.1])
            make_kinetics_plot(0, f"-{k_val:g} M/s", "[R]₀ = 1.0 M", "[R] (M)", os.path.join(OUT_DIR, f"kin_plot_{i}.svg"), badge="Concentration [R] vs Time Plot")
            t_half = 1.0 / (2.0 * k_val)
            opts_txt = _uniq_opts(t_half, [0.693 / k_val, 1.0 / k_val, t_half * 0.5, k_val * 100], "s")
            by_chap["chemical_kinetics"].append(build_question_spec(
                qid, "medium",
                f"From the zero-order concentration vs time linear plot shown (initial [R]₀ = 1.0 M, slope = -{k_val:g} M/s), find the half-life t₁/₂.",
                [(o, None) for o in opts_txt], 0,
                f"For zero order, slope = -k -> k = {k_val:g} M/s, and t₁/₂ = [R]₀/(2k) = 1.0/(2×{k_val:g}) = {_num_str(t_half, 's')}.",
                image=rel,
            ))
        elif i % 3 == 1:
            k_val = rng.choice([0.0231, 0.03465, 0.0693, 0.01386, 0.0462])
            make_kinetics_plot(1, f"-{k_val:g} s⁻¹", "ln[R]₀", "ln[R]", os.path.join(OUT_DIR, f"kin_plot_{i}.svg"), badge="First-Order Kinetic Plot (ln[R] vs t)")
            t_half = 0.693 / k_val
            opts_txt = _uniq_opts(t_half, [1.0 / k_val, 0.5 / k_val, t_half * 2, t_half * 0.5], "s")
            by_chap["chemical_kinetics"].append(build_question_spec(
                qid, "medium",
                f"The linear ln[R] vs t graph shown has slope = -{k_val:g} s⁻¹. Calculate the half-life t₁/₂ of this reaction.",
                [(o, None) for o in opts_txt], 0,
                f"Linear ln[R] vs t indicates 1st order with k = {k_val:g} s⁻¹. Hence t₁/₂ = 0.693/{k_val:g} = {_num_str(t_half, 's')}.",
                image=rel,
            ))
        else:
            k_val = rng.choice([0.2, 0.4, 0.5, 1.0])
            make_kinetics_plot(2, f"+{k_val:g} M⁻¹s⁻¹", "1/[R]₀ = 1 M⁻¹", "1 / [R] (M⁻¹)", os.path.join(OUT_DIR, f"kin_plot_{i}.svg"), badge="Second-Order Kinetic Plot (1/[R] vs t)")
            t_half = 1.0 / (k_val * 1.0)
            opts_txt = _uniq_opts(t_half, [0.693 / k_val, 0.5 / k_val, t_half * 2, t_half * 3], "s")
            by_chap["chemical_kinetics"].append(build_question_spec(
                qid, "hard",
                f"The linear plot of 1/[R] vs time shown has intercept 1 M⁻¹ and slope +{k_val:g} M⁻¹s⁻¹. Find the first half-life t₁/₂.",
                [(o, None) for o in opts_txt], 0,
                f"Linear 1/[R] vs t confirms 2nd order with k = {k_val:g} M⁻¹s⁻¹ and [R]₀ = 1 M. Thus t₁/₂ = 1/(k[R]₀) = {_num_str(t_half, 's')}.",
                image=rel,
            ))

    for i in range(30):
        qid = f"{PREFIX}kin_ea_{i}"
        er = rng.choice([20, 30, 40, 50])
        ep = er + rng.choice([-15, 20, 30])
        ets = max(er, ep) + rng.choice([40, 50, 60, 80])
        cat_ts = ets - 25 if i % 3 == 2 else None
        rel = f"/question-images/generated/chemistry/kin_ea_{i}.svg"
        make_reaction_energy_profile(er, ets, ep, os.path.join(OUT_DIR, f"kin_ea_{i}.svg"), catalyzed_ts=cat_ts)
        if i % 3 == 0:
            ans = ets - er
            ask = "forward activation energy E_a(fwd)"
            alts = [ets - ep, ep - er, ets, ans + 20]
            exp_txt = f"E_a(fwd) = E_TS - E_reactants = {ets} - {er} = {ans} kJ/mol."
        elif i % 3 == 1:
            ans = ep - er
            ask = "enthalpy change ΔH = E_products - E_reactants"
            alts = [-ans if ans != 0 else 10, ets - er, ets - ep, ans + 15]
            exp_txt = f"ΔH = {ep} - {er} = {ans} kJ/mol ({'Exothermic' if ans < 0 else 'Endothermic'})."
        else:
            ans = cat_ts - er  # type: ignore
            ask = "catalyzed forward activation energy"
            alts = [ets - er, cat_ts - ep, ets - cat_ts, ans + 15]  # type: ignore
            exp_txt = f"With catalyst, barrier drops to {cat_ts} kJ/mol -> E_a(cat) = {cat_ts} - {er} = {ans} kJ/mol."
        opts_txt = _uniq_opts(ans, alts, "kJ/mol", allow_neg=(i % 3 == 1))
        by_chap["chemical_kinetics"].append(build_question_spec(
            qid, "easy" if i % 3 == 0 else "medium",
            f"From the reaction coordinate potential energy diagram shown, calculate the {ask}.",
            [(o, None) for o in opts_txt], 0, exp_txt, image=rel,
        ))

    # ── 4. ELECTROCHEMISTRY & SOLUTIONS (42 Qs: 24 Galvanic Cells + 18 Raoult Curves) ──
    gal_pairs = [
        ("Zn", -0.76, "Cu", +0.34),
        ("Mg", -2.36, "Cu", +0.34),
        ("Zn", -0.76, "Ag", +0.80),
        ("Fe", -0.44, "Cu", +0.34),
        ("Ni", -0.25, "Ag", +0.80),
        ("Mg", -2.36, "Ag", +0.80),
        ("Cd", -0.40, "Cu", +0.34),
        ("Al", -1.66, "Cu", +0.34),
    ]
    for i in range(24):
        qid = f"{PREFIX}elchem_{i}"
        an, ea, ca, ec = gal_pairs[i % len(gal_pairs)]
        ecell = ec - ea
        rel = f"/question-images/generated/chemistry/elchem_{i}.svg"
        make_galvanic_cell_diagram(an, ca, ea, ec, os.path.join(OUT_DIR, f"elchem_{i}.svg"))
        if i < 16:
            opts_txt = _uniq_opts(ecell, [ea - ec, abs(ec + ea), ecell * 0.5, ecell + 0.5], "V", allow_neg=False)
            by_chap["electrochemistry"].append(build_question_spec(
                qid, "easy",
                f"From the galvanic cell diagram shown ({an}²⁺/{an} = {ea:+.2f} V and {ca}²⁺/{ca} = {ec:+.2f} V), calculate the standard cell EMF E°_cell.",
                [(o, None) for o in opts_txt], 0,
                f"E°_cell = E°_cathode - E°_anode = ({ec:+.2f}) - ({ea:+.2f}) = {_num_str(ecell, 'V')}.",
                image=rel,
            ))
        else:
            ans_str = f"Anode: {an}, Cathode: {ca}"
            wrongs = [f"Anode: {ca}, Cathode: {an}", f"Both {an} and {ca} act as cathodes", "Salt bridge supplies electrons"]
            by_chap["electrochemistry"].append(build_question_spec(
                qid, "medium",
                "Based on the electron flow direction and standard reduction potentials in the galvanic cell shown, correctly identify the anode and cathode.",
                [(ans_str, None)] + [(w, None) for w in wrongs], 0,
                f"{an} has lower reduction potential ({ea:+.2f} V) and releases electrons, making it the Anode; {ca} is the Cathode.",
                image=rel,
            ))

    raoult_cases = [
        ("pos", "Acetone + Carbon disulphide (CS₂)", ["Chloroform + Acetone", "Benzene + Toluene", "Phenol + Aniline"], "Positive deviation (P_total > P_ideal) arises when A-B interactions are weaker than A-A/B-B, e.g. Acetone + CS₂."),
        ("neg", "Chloroform (CHCl₃) + Acetone", ["Ethanol + Acetone", "Benzene + Toluene", "n-Hexane + n-Heptane"], "Negative deviation occurs due to strong H-bonding between CHCl₃ and Acetone (ΔH_mix < 0)."),
        ("ideal", "Benzene + Toluene", ["Ethanol + Water", "HCl + Water", "Acetone + CS₂"], "Ideal solutions obey Raoult's law linearly across all mole fractions with ΔH_mix = 0."),
    ]
    for i in range(18):
        qid = f"{PREFIX}sol_{i}"
        kind, cor, wgs, exp_txt = raoult_cases[i % 3]
        rel = f"/question-images/generated/chemistry/sol_{i}.svg"
        make_raoult_curve(kind, os.path.join(OUT_DIR, f"sol_{i}.svg"))
        by_chap["solutions"].append(build_question_spec(
            qid, "medium",
            "Which binary liquid mixture exhibits the vapour pressure vs mole fraction behavior shown by the solid curve relative to dashed Raoult lines?",
            [(cor, None)] + [(w, None) for w in wgs], 0, exp_txt, image=rel,
        ))

    # ── 5. COORDINATION COMPOUNDS (30 Qs: CFT d-orbital splitting CFSE & Magnetic Moment) ──
    cft_cases = [
        ("octahedral", 4, True, -0.6, 4, "d⁴ high-spin: t₂g³ e_g¹ -> CFSE = -0.4(3) + 0.6(1) = -0.6 Δ₀, unpaired n = 4."),
        ("octahedral", 4, False, -1.6, 2, "d⁴ low-spin: t₂g⁴ e_g⁰ -> CFSE = -0.4(4) = -1.6 Δ₀, unpaired n = 2."),
        ("octahedral", 5, True, 0.0, 5, "d⁵ high-spin: t₂g³ e_g² -> CFSE = -1.2 + 1.2 = 0.0 Δ₀, unpaired n = 5."),
        ("octahedral", 5, False, -2.0, 1, "d⁵ low-spin: t₂g⁵ e_g⁰ -> CFSE = -0.4(5) = -2.0 Δ₀, unpaired n = 1."),
        ("octahedral", 6, True, -0.4, 4, "d⁶ high-spin: t₂g⁴ e_g² -> CFSE = -1.6 + 1.2 = -0.4 Δ₀, unpaired n = 4."),
        ("octahedral", 6, False, -2.4, 0, "d⁶ low-spin: t₂g⁶ e_g⁰ -> CFSE = -0.4(6) = -2.4 Δ₀, unpaired n = 0 (diamagnetic)."),
        ("octahedral", 7, True, -0.8, 3, "d⁷ high-spin: t₂g⁵ e_g² -> CFSE = -2.0 + 1.2 = -0.8 Δ₀, unpaired n = 3."),
        ("octahedral", 3, True, -1.2, 3, "d³ octahedral: t₂g³ e_g⁰ -> CFSE = -0.4(3) = -1.2 Δ₀, unpaired n = 3."),
        ("tetrahedral", 4, True, -0.4, 4, "d⁴ tetrahedral: e² t₂² -> CFSE = -0.6(2) + 0.4(2) = -0.4 Δ_t, unpaired n = 4."),
        ("tetrahedral", 7, True, -1.2, 3, "d⁷ tetrahedral: e⁴ t₂³ -> CFSE = -0.6(4) + 0.4(3) = -1.2 Δ_t, unpaired n = 3."),
    ]
    for i in range(30):
        qid = f"{PREFIX}cft_{i}"
        geom, dn, hs, cfse, unp, exp_txt = cft_cases[i % len(cft_cases)]
        sym = "Δ₀" if geom == "octahedral" else "Δ_t"
        rel = f"/question-images/generated/chemistry/cft_{i}.svg"
        make_cft_splitting(geom, dn, hs, os.path.join(OUT_DIR, f"cft_{i}.svg"))
        if i % 2 == 0:
            opts_txt = _uniq_opts(cfse, [cfse - 0.6, cfse + 0.8, 0.0 if cfse != 0 else -1.2, -cfse if cfse != 0 else -2.0], sym, allow_neg=True)
            by_chap["coordination_compounds"].append(build_question_spec(
                qid, "hard",
                f"From the {geom} crystal field splitting electron occupancy shown for a d^{dn} complex, calculate the Crystal Field Stabilization Energy (CFSE, ignoring pairing energy P).",
                [(o, None) for o in opts_txt], 0, exp_txt, image=rel,
            ))
        else:
            mu_val = math.sqrt(unp * (unp + 2))
            alts_n = [n for n in (0, 1, 2, 3, 4, 5) if n != unp]
            opts_txt = [_num_str(mu_val, "BM")] + [_num_str(math.sqrt(n * (n + 2)), "BM") for n in alts_n[:3]]
            by_chap["coordination_compounds"].append(build_question_spec(
                qid, "medium",
                f"Determine the spin-only magnetic moment μ = √(n(n+2)) BM for the d^{dn} crystal field electron configuration shown.",
                [(o, None) for o in opts_txt], 0,
                f"Count unpaired electrons in diagram: n = {unp}. μ = √({unp}×{unp+2}) = {_num_str(mu_val, 'BM')}.",
                image=rel,
            ))

    # ── 6. ORGANIC CHEMISTRY SKELETAL STRUCTURES (60 Qs across 4 Organic Chapters) ──
    org_catalog = [
        ("phenol", "alcohols_phenols_and_ethers", "Phenol", ["Benzyl alcohol", "Benzoic acid", "Anisole"], 13, 3, 6),
        ("anisole", "alcohols_phenols_and_ethers", "Methoxybenzene (Anisole)", ["Phenetole", "Phenol", "Acetophenone"], 16, 3, 6),
        ("pentan_2_ol", "alcohols_phenols_and_ethers", "Pentan-2-ol", ["Pentan-1-ol", "2-Methylbutan-2-ol", "Pentan-3-ol"], 17, 0, 0),
        ("p_nitrophenol", "alcohols_phenols_and_ethers", "4-Nitrophenol", ["2-Nitrophenol", "3-Nitrophenol", "Aniline"], 15, 4, 6),
        ("salicylic_acid", "alcohols_phenols_and_ethers", "2-Hydroxybenzoic acid (Salicylic acid)", ["4-Hydroxybenzoic acid", "Aspirin", "Phthalic acid"], 16, 4, 7),
        ("aniline", "amines", "Benzenamine (Aniline)", ["Benzamide", "Nitrobenzene", "Pyridine"], 14, 3, 6),
        ("m_dinitrobenzene", "amines", "1,3-Dinitrobenzene", ["1,4-Dinitrobenzene", "1,2-Dinitrobenzene", "3-Nitroaniline"], 16, 5, 6),
        ("benzaldehyde", "aldehydes_ketones_and_carboxylic_acids", "Benzenecarbaldehyde (Benzaldehyde)", ["Acetophenone", "Benzoic acid", "Benzyl alcohol"], 14, 4, 7),
        ("benzoic_acid", "aldehydes_ketones_and_carboxylic_acids", "Benzoic acid", ["Benzaldehyde", "Phenol", "Phenylacetic acid"], 15, 4, 7),
        ("pentan_3_one", "aldehydes_ketones_and_carboxylic_acids", "Pentan-3-one", ["Pentan-2-one", "Pentanal", "3-Methylbutan-2-one"], 15, 1, 1),
        ("3_chlorohexan_2_one", "aldehydes_ketones_and_carboxylic_acids", "3-Chlorohexan-2-one", ["4-Chlorohexan-2-one", "3-Chlorohexan-5-one", "3-Chloropentan-2-one"], 18, 1, 1),
        ("toluene", "hydrocarbons", "Methylbenzene (Toluene)", ["Ethylbenzene", "o-Xylene", "Cyclohexane"], 15, 3, 6),
        ("1_3_5_trimethylbenzene", "hydrocarbons", "1,3,5-Trimethylbenzene (Mesitylene)", ["1,2,3-Trimethylbenzene", "1,2,4-Trimethylbenzene", "p-Xylene"], 21, 3, 6),
        ("cyclohexene", "hydrocarbons", "Cyclohexene", ["Cyclohexane", "Benzene", "Cyclopentene"], 16, 1, 2),
        ("but_2_ene", "hydrocarbons", "But-2-ene", ["But-1-ene", "2-Methylpropene", "Butane"], 11, 1, 2),
        ("but_1_yne", "hydrocarbons", "But-1-yne", ["But-2-yne", "But-1-ene", "Propyne"], 9, 2, 0),
        ("2_methylbutane", "hydrocarbons", "2-Methylbutane", ["2,2-Dimethylpropane", "Pentane", "2-Methylpropane"], 17, 0, 0),
        ("4_methylpent_2_ene", "some_basic_principles_of_organic_chemistry", "4-Methylpent-2-ene", ["2-Methylpent-3-ene", "2-Methylpent-2-ene", "4-Methylpent-1-ene"], 17, 1, 2),
        ("2_bromo_3_methylpentane", "some_basic_principles_of_organic_chemistry", "2-Bromo-3-methylpentane", ["4-Bromo-3-methylpentane", "2-Bromo-3-methylbutane", "3-Bromo-2-methylpentane"], 19, 0, 0),
        ("hex_1_en_4_yne", "some_basic_principles_of_organic_chemistry", "Hex-1-en-4-yne", ["Hex-5-en-2-yne", "Hex-1-en-5-yne", "Hexa-1,4-diene"], 13, 3, 2),
    ]
    for rep in range(3):  # 20 structures x 3 question styles = 60 distinct questions
        for idx, (spec, chap, iupac, wrongs, sig, pi_c, sp2_c) in enumerate(org_catalog):
            i = rep * len(org_catalog) + idx
            qid = f"{PREFIX}org_{i}"
            rel = f"/question-images/generated/chemistry/org_{i}.svg"
            make_organic_structure(spec, os.path.join(OUT_DIR, f"org_{i}.svg"), badge="Organic Skeletal Structure")
            if rep == 0:
                by_chap[chap].append(build_question_spec(
                    qid, "medium",
                    "Write the correct IUPAC name for the skeletal organic structure shown in the diagram.",
                    [(iupac, None)] + [(w, None) for w in wrongs], 0,
                    f"Applying IUPAC priority & lowest-locant numbering to the skeletal structure gives {iupac}.",
                    image=rel,
                ))
            elif rep == 1:
                ans = f"{sig} σ, {pi_c} π"
                opts = [ans, f"{sig - 2} σ, {pi_c + 1} π", f"{sig + 2} σ, {pi_c} π", f"{sig} σ, {max(0, pi_c - 1) if pi_c > 0 else 1} π"]
                by_chap[chap].append(build_question_spec(
                    qid, "hard",
                    f"Count the total number of σ (sigma) and π (pi) covalent bonds in the skeletal structure of {iupac} shown (including all implicit C-H bonds).",
                    [(o, None) for o in opts], 0,
                    f"Counting every single bond (including C-H) gives {sig} σ bonds, plus {pi_c} π bond(s) from double/triple/aromatic bonds.",
                    image=rel,
                ))
            else:
                ans = f"{sp2_c} sp² carbons"
                pool_nums = [x for x in (0, 1, 2, 4, 6, 7) if x != sp2_c][:3]
                opts = [ans] + [f"{x} sp² carbons" for x in pool_nums]
                by_chap[chap].append(build_question_spec(
                    qid, "medium",
                    "How many sp²-hybridized carbon atoms are present in the organic structure shown?",
                    [(o, None) for o in opts], 0,
                    f"Each carbon with one double bond (alkene C=C, carbonyl C=O, or benzene ring carbon) is sp² hybridized -> {sp2_c} sp² carbons.",
                    image=rel,
                ))

    total = 0
    for chap, sp_list in by_chap.items():
        n = upsert_chapter_questions(chap, sp_list, PREFIX)
        print(f"  Chemistry {chap}.xml -> +{n} diagram Qs")
        total += n
    print(f"CHEMISTRY_GENERATED_TOTAL={total}")
    return total


if __name__ == "__main__":
    generate_chemistry()
