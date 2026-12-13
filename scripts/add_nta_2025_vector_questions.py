"""Adds the Vector Algebra questions that were missing from 10 JEE Main 2025 papers.

The original import source had no Vector Algebra chapter, so every JEE Main paper lost
roughly one Maths question. These were transcribed from the official NTA question papers
(jeemain.nta.nic.in > Question Papers 2025) and their answers taken from NTA's final answer
keys (Session 1 as on 10.02.2025, Session 2 as on 18.04.2025). Every answer was also
re-derived by hand. The explanations are our own.

Run once from the repo root:  python scripts/add_nta_2025_vector_questions.py
It is idempotent: a paper that already holds its question is skipped.
"""

from __future__ import annotations

import json
import os
import re
import sys
from xml.sax.saxutils import escape

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.dirname(__file__))
from ingest_clean_pyqs import synthesize_numerical_options  # noqa: E402

QUESTIONS = [
    {
        "paper": "jee_main_2025_2nd_april_morning_shift",
        "nta_qid": "603421911",
        "text": "If a⃗ is a nonzero vector such that its projections on the vectors 2î − ĵ + 2k̂, î + 2ĵ − 2k̂ and k̂ are equal, then a unit vector along a⃗ is :",
        "options": ["(1/√155)(−7î + 9ĵ − 5k̂)", "(1/√155)(−7î + 9ĵ + 5k̂)", "(1/√155)(7î + 9ĵ − 5k̂)", "(1/√155)(7î + 9ĵ + 5k̂)"],
        "answer": "D",
        "explanation": "Let a⃗ = xî + yĵ + zk̂. Both 2î − ĵ + 2k̂ and î + 2ĵ − 2k̂ have magnitude 3, and k̂ has magnitude 1, so equal projections give\n(2x − y + 2z)/3 = (x + 2y − 2z)/3 = z.\nFrom (2x − y + 2z)/3 = z: 2x − y − z = 0, so y = 2x − z.\nFrom the first two being equal: x − 3y + 4z = 0. Substituting y gives −5x + 7z = 0, so z = 5x/7 and y = 9x/7.\nHence a⃗ is parallel to 7î + 9ĵ + 5k̂, whose magnitude is √(49 + 81 + 25) = √155.\nCorrect answer: (1/√155)(7î + 9ĵ + 5k̂).",
    },
    {
        "paper": "jee_main_2025_2nd_april_evening_shift",
        "nta_qid": "603421241",
        "text": "Let a⃗ = 2î − 3ĵ + k̂, b⃗ = 3î + 2ĵ + 5k̂ and a vector c⃗ be such that (a⃗ − c⃗) × b⃗ = −18î − 3ĵ + 12k̂ and a⃗ · c⃗ = 3. If b⃗ × c⃗ = d⃗, then |a⃗ · d⃗| is equal to :",
        "options": ["9", "12", "15", "18"],
        "answer": "C",
        "explanation": "(a⃗ − c⃗) × b⃗ = a⃗ × b⃗ − c⃗ × b⃗ = a⃗ × b⃗ + b⃗ × c⃗ = a⃗ × b⃗ + d⃗.\na⃗ × b⃗ = (2, −3, 1) × (3, 2, 5) = (−15 − 2, 3 − 10, 4 + 9) = (−17, −7, 13).\nSo d⃗ = (−18, −3, 12) − (−17, −7, 13) = (−1, 4, −1).\na⃗ · d⃗ = −2 − 12 − 1 = −15, so |a⃗ · d⃗| = 15.\nCorrect answer: 15.",
    },
    {
        "paper": "jee_main_2025_4th_april_morning_shift",
        "nta_qid": "347577166",
        "text": "Consider two vectors u⃗ = 3î − ĵ and v⃗ = 2î + ĵ − λk̂, λ > 0. The angle between them is given by cos⁻¹(√5/(2√7)). Let v⃗ = v⃗₁ + v⃗₂, where v⃗₁ is parallel to u⃗ and v⃗₂ is perpendicular to u⃗. Then the value |v⃗₁|² + |v⃗₂|² is equal to",
        "options": ["14", "10", "23/2", "25/2"],
        "answer": "A",
        "explanation": "Since v⃗₁ ⊥ v⃗₂, |v⃗₁|² + |v⃗₂|² = |v⃗|² = 5 + λ².\ncos θ = (u⃗ · v⃗)/(|u⃗||v⃗|) = (6 − 1)/(√10 · √(5 + λ²)) = √5/(2√7).\nSquaring: 25/(10(5 + λ²)) = 5/28, so 5 + λ² = 14 (λ² = 9).\nCorrect answer: 14.",
    },
    {
        "paper": "jee_main_2025_7th_april_morning_shift",
        "nta_qid": "3475772100",
        "text": "Let the angle θ, 0 < θ < π/2 between two unit vectors â and b̂ be sin⁻¹(√65/9). If the vector c⃗ = 3â + 6b̂ + 9(â × b̂), then the value of 9(c⃗ · â) − 3(c⃗ · b̂) is",
        "options": ["24", "27", "29", "31"],
        "answer": "C",
        "explanation": "sin θ = √65/9, so cos θ = √(1 − 65/81) = 4/9, and â · b̂ = 4/9. Also (â × b̂) is perpendicular to both â and b̂.\nc⃗ · â = 3 + 6(4/9) = 17/3.\nc⃗ · b̂ = 3(4/9) + 6 = 22/3.\n9(17/3) − 3(22/3) = 51 − 22 = 29.\nCorrect answer: 29.",
    },
    {
        "paper": "jee_main_2025_7th_april_evening_shift",
        "nta_qid": "6034212223",
        "text": "Let a⃗ and b⃗ be the vectors of the same magnitude such that (|a⃗ + b⃗| + |a⃗ − b⃗|)/(|a⃗ + b⃗| − |a⃗ − b⃗|) = √2 + 1. Then |a⃗ + b⃗|²/|a⃗|² is :",
        "options": ["2 + √2", "4 + 2√2", "1 + √2", "2 + 4√2"],
        "answer": "A",
        "explanation": "Let x = |a⃗ + b⃗|, y = |a⃗ − b⃗| and r = x/y. Then (r + 1)/(r − 1) = √2 + 1, which gives r = 1 + √2, so r² = 3 + 2√2.\nBecause |a⃗| = |b⃗|, x² + y² = 2|a⃗|² + 2|b⃗|² = 4|a⃗|².\nSo x²(1 + 1/r²) = 4|a⃗|², i.e. x²/|a⃗|² = 4r²/(r² + 1) = 4(3 + 2√2)/(4 + 2√2) = 2(3 + 2√2)/(2 + √2) = (3 + 2√2)(2 − √2) = 2 + √2.\nCorrect answer: 2 + √2.",
    },
    {
        "paper": "jee_main_2025",
        "nta_qid": "3475772501",
        "text": "Let a⃗ = î + 2ĵ + k̂ and b⃗ = 2î + ĵ − k̂. Let ĉ be a unit vector in the plane of the vectors a⃗ and b⃗ and be perpendicular to a⃗. Then such a vector ĉ is :",
        "options": ["(1/√3)(î − ĵ + k̂)", "(1/√3)(−î + ĵ − k̂)", "(1/√2)(−î + k̂)", "(1/√5)(ĵ − 2k̂)"],
        "answer": "C",
        "explanation": "A vector in the plane of a⃗ and b⃗ that is perpendicular to a⃗ is b⃗ − ((a⃗ · b⃗)/|a⃗|²) a⃗.\na⃗ · b⃗ = 2 + 2 − 1 = 3 and |a⃗|² = 6, so this is b⃗ − a⃗/2 = (3/2, 0, −3/2), which is parallel to î − k̂.\nThe unit vectors are ±(1/√2)(î − k̂); among the options only (1/√2)(−î + k̂) qualifies.\nCorrect answer: (1/√2)(−î + k̂).",
    },
    {
        "paper": "jee_main_2025_23rd_january_evening_shift",
        "nta_qid": "656445395",
        "text": "Let the point A divide the line segment joining the points P(−1, −1, 2) and Q(5, 5, 10) internally in the ratio r : 1 (r > 0). If O is the origin and (OQ⃗ · OA⃗) − (1/5)|OP⃗ × OA⃗|² = 10, then the value of r is :",
        "options": ["3", "√7", "7", "14"],
        "answer": "C",
        "explanation": "OA⃗ = (P⃗ + rQ⃗)/(r + 1) = (5r − 1, 5r − 1, 10r + 2)/(r + 1).\nOQ⃗ · OA⃗ = (25r − 5 + 25r − 5 + 100r + 20)/(r + 1) = (150r + 10)/(r + 1).\nOP⃗ × OA⃗ = r(P⃗ × Q⃗)/(r + 1), and P⃗ × Q⃗ = (−20, 20, 0), so |OP⃗ × OA⃗|² = 800r²/(r + 1)².\nThe condition becomes (150r + 10)(r + 1) − 160r² = 10(r + 1)², i.e. 20r² − 140r = 0, so r = 7.\nCorrect answer: 7.",
    },
    {
        "paper": "jee_main_2025_3rd_april_morning_shift",
        "nta_qid": "347577549",
        "text": "Let a⃗ = î + ĵ + k̂, b⃗ = 3î + 2ĵ − k̂, c⃗ = λĵ + μk̂ and d̂ be a unit vector such that a⃗ × d̂ = b⃗ × d̂ and c⃗ · d̂ = 1. If c⃗ is perpendicular to a⃗, then |3λd̂ + μc⃗|² is equal to __________. (Numerical Value Type)",
        "numerical": "5",
        "explanation": "a⃗ × d̂ = b⃗ × d̂ gives (a⃗ − b⃗) × d̂ = 0⃗, so d̂ is parallel to a⃗ − b⃗ = (−2, −1, 2): d̂ = ±(−2, −1, 2)/3.\nc⃗ ⊥ a⃗ gives λ + μ = 0, so c⃗ = λ(ĵ − k̂).\nTaking d̂ = (−2, −1, 2)/3: c⃗ · d̂ = λ(−1 − 2)/3 = −λ = 1, so λ = −1 and μ = 1.\n3λd̂ + μc⃗ = (2, 1, −2) + (0, −1, 1) = (2, 0, −1), whose squared magnitude is 5 (the other sign of d̂ gives the same value).\nCorrect answer: 5.",
    },
    {
        "paper": "jee_main_2025_3rd_april_evening_shift",
        "nta_qid": "34757799",
        "text": "Let a⃗ = î + 2ĵ + k̂, b⃗ = 3î − 3ĵ + 3k̂, c⃗ = 2î − ĵ + 2k̂ and d⃗ be a vector such that b⃗ × d⃗ = c⃗ × d⃗ and a⃗ · d⃗ = 4. Then |a⃗ × d⃗|² is equal to __________. (Numerical Value Type)",
        "numerical": "128",
        "explanation": "b⃗ × d⃗ = c⃗ × d⃗ gives (b⃗ − c⃗) × d⃗ = 0⃗, so d⃗ = t(b⃗ − c⃗) = t(1, −2, 1).\na⃗ · d⃗ = t(1 − 4 + 1) = −2t = 4, so t = −2 and d⃗ = (−2, 4, −2).\na⃗ × d⃗ = (1, 2, 1) × (−2, 4, −2) = (−4 − 4, −2 + 2, 4 + 4) = (−8, 0, 8).\n|a⃗ × d⃗|² = 64 + 0 + 64 = 128.\nCorrect answer: 128.",
    },
    {
        "paper": "jee_main_2025_4th_april_evening_shift",
        "nta_qid": "603421774",
        "text": "Let the three sides of a triangle ABC be given by the vectors 2î − ĵ + k̂, î − 3ĵ − 5k̂ and 3î − 4ĵ − 4k̂. Let G be the centroid of the triangle ABC. Then 6(|AG⃗|² + |BG⃗|² + |CG⃗|²) is equal to __________. (Numerical Value Type)",
        "numerical": "164",
        "explanation": "For any triangle, |AG⃗|² + |BG⃗|² + |CG⃗|² = (a² + b² + c²)/3, where a, b, c are the side lengths.\nThe squared side lengths are |2î − ĵ + k̂|² = 6, |î − 3ĵ − 5k̂|² = 35 and |3î − 4ĵ − 4k̂|² = 41 (the third side is the sum of the first two, so these do form a triangle).\nSo the sum is (6 + 35 + 41)/3 = 82/3, and 6 × 82/3 = 164.\nCorrect answer: 164.",
    },
]


def build_xml(qid: str, q: dict) -> str:
    if "numerical" in q:
        options = [o["text"] for o in synthesize_numerical_options(q["numerical"])]
        answer = "A"  # synthesize_numerical_options puts the official value first; options are shuffled per student
    else:
        options, answer = q["options"], q["answer"]
    lines = [
        f'        <question id="{qid}">',
        "            <subject>Mathematics</subject>",
        f"            <text>{escape(q['text'])}</text>",
    ]
    for letter, opt in zip("ABCD", options):
        lines.append(f'            <option id="{letter}">{escape(opt)}</option>')
    lines += [
        f"            <answer>{answer}</answer>",
        f"            <explanation>{escape(q['explanation'])}</explanation>",
        "        </question>",
    ]
    return "\n".join(lines) + "\n"


def main() -> None:
    index_p = os.path.join(ROOT, "data", "pyq-chapter-index.json")
    index = json.load(open(index_p, encoding="utf-8"))
    vec = index["chapters"].setdefault("vector_algebra", {})
    added = []
    for q in QUESTIONS:
        path = os.path.join(ROOT, "raw_questions", q["paper"] + ".xml")
        xml = open(path, encoding="utf-8").read()
        if escape(q["text"])[:60] in xml:
            print("skip (already present):", q["paper"])
            continue
        nums = [int(n) for n in re.findall(r'id="%s_q(\d+)_[emh]"' % re.escape(q["paper"]), xml)]
        qid = f"{q['paper']}_q{max(nums) + 1}_m"
        assert "</medium>" in xml, path
        xml = xml.replace("    </medium>", build_xml(qid, q) + "    </medium>", 1)
        open(path, "w", encoding="utf-8", newline="\n").write(xml)
        vec.setdefault(q["paper"], []).append(qid)
        added.append((q["paper"], qid))
    json.dump(index, open(index_p, "w", encoding="utf-8"), separators=(",", ":"))
    for a in added:
        print("added", *a)


if __name__ == "__main__":
    main()
