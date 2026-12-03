"""Shared idempotent XML injector and integrity verifier for generated diagram MCQs."""

from __future__ import annotations
import os
import xml.etree.ElementTree as ET
from typing import Dict, List, Optional, Tuple

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
RAW_DIR = os.path.join(ROOT_DIR, "raw_questions")
PUBLIC_DIR = os.path.join(ROOT_DIR, "public")


def _assert_asset_exists(rel_url: Optional[str]) -> None:
    if not rel_url:
        return
    abs_p = os.path.join(PUBLIC_DIR, rel_url.lstrip("/").replace("/", os.sep))
    if not os.path.isfile(abs_p) or os.path.getsize(abs_p) < 100:
        raise FileNotFoundError(f"Generated diagram missing or empty: {abs_p}")


def build_question_spec(
    qid: str,
    tier: str,
    text: str,
    options: List[Tuple[str, Optional[str]]],  # [(opt_text, opt_image_or_None), ...]
    correct_idx: int,
    explanation: str,
    image: Optional[str] = None,
    explanation_image: Optional[str] = None,
) -> Dict:
    assert tier in ("easy", "medium", "hard"), f"Invalid tier {tier}"
    assert len(options) == 4, f"{qid}: must have 4 options"
    assert 0 <= correct_idx < 4, f"{qid}: invalid correct_idx"
    # Verify non-duplicate text options unless diagram options differentiate them
    texts_only = [t for t, img in options if not img]
    assert len(set(texts_only)) == len(texts_only), f"{qid}: duplicate text options {options}"
    _assert_asset_exists(image)
    _assert_asset_exists(explanation_image)
    for _, oimg in options:
        _assert_asset_exists(oimg)

    return {
        "id": qid,
        "tier": tier,
        "text": text,
        "options": options,
        "answer": ["A", "B", "C", "D"][correct_idx],
        "explanation": explanation,
        "image": image,
        "explanationImage": explanation_image,
    }


def upsert_chapter_questions(chapter_stem: str, specs: List[Dict], prefix: str) -> int:
    """Replaces any previously generated questions matching prefix in chapter_stem.xml, then appends specs."""
    fpath = os.path.join(RAW_DIR, f"{chapter_stem}.xml")
    if not os.path.isfile(fpath):
        raise FileNotFoundError(f"Chapter XML not found: {fpath}")

    tree = ET.parse(fpath)
    root = tree.getroot()

    # Remove old generated questions with matching id prefix (idempotent)
    for tier in ("easy", "medium", "hard"):
        tier_el = root.find(tier)
        if tier_el is None:
            continue
        for q_el in list(tier_el.findall("question")):
            if q_el.attrib.get("id", "").startswith(prefix):
                tier_el.remove(q_el)

    for sp in specs:
        tier_el = root.find(sp["tier"])
        if tier_el is None:
            tier_el = ET.SubElement(root, sp["tier"])
        q_el = ET.SubElement(tier_el, "question", {"id": sp["id"]})
        t_el = ET.SubElement(q_el, "text")
        t_el.text = sp["text"]
        if sp.get("image"):
            img_el = ET.SubElement(q_el, "image")
            img_el.text = sp["image"]
        for idx, (opt_txt, opt_img) in enumerate(sp["options"]):
            oid = ["A", "B", "C", "D"][idx]
            attrib = {"id": oid}
            if opt_img:
                attrib["image"] = opt_img
            o_el = ET.SubElement(q_el, "option", attrib)
            o_el.text = opt_txt
        a_el = ET.SubElement(q_el, "answer")
        a_el.text = sp["answer"]
        e_el = ET.SubElement(q_el, "explanation")
        e_el.text = sp["explanation"]
        if sp.get("explanationImage"):
            ei_el = ET.SubElement(q_el, "explanationImage")
            ei_el.text = sp["explanationImage"]

    ET.indent(tree, space="    ")
    tree.write(fpath, encoding="utf-8", xml_declaration=True)
    return len(specs)
