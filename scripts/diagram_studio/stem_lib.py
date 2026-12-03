"""Chemistry, Mathematics, and Biology vector SVG primitives."""

from __future__ import annotations
import math
from typing import Dict, List, Optional, Sequence, Tuple
from .svg_core import DiagramCanvas, esc


# ══════════════════════════════════════════════════════════════
# CHEMISTRY PRIMITIVES (Skeletal Structures, Unit Cells, CFT)
# ══════════════════════════════════════════════════════════════

def draw_polygon_ring(
    c: DiagramCanvas,
    cx: float,
    cy: float,
    n_sides: int = 6,
    r: float = 52.0,
    rot_deg: float = -90.0,
    aromatic: bool = False,
    double_bonds: Sequence[int] = (),
    substituents: Optional[Dict[int, str]] = None,
) -> List[Tuple[float, float]]:
    """Draws a crisp bond-line skeletal ring with optional double bonds & vertex substituents."""
    verts: List[Tuple[float, float]] = []
    for k in range(n_sides):
        ang = math.radians(rot_deg + k * (360.0 / n_sides))
        verts.append((cx + r * math.cos(ang), cy + r * math.sin(ang)))

    for k in range(n_sides):
        x1, y1 = verts[k]
        x2, y2 = verts[(k + 1) % n_sides]
        c.add(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="#0f172a" stroke-width="2.6" stroke-linecap="round"/>')
        if k in double_bonds:
            mx, my = (x1 + x2) / 2, (y1 + y2) / 2
            ix, iy = cx - mx, cy - my
            L = math.hypot(ix, iy) or 1.0
            nx, ny = ix / L * 7.5, iy / L * 7.5
            sx1 = x1 + (x2 - x1) * 0.16 + nx
            sy1 = y1 + (y2 - y1) * 0.16 + ny
            sx2 = x1 + (x2 - x1) * 0.84 + nx
            sy2 = y1 + (y2 - y1) * 0.84 + ny
            c.add(f'<line x1="{sx1:.1f}" y1="{sy1:.1f}" x2="{sx2:.1f}" y2="{sy2:.1f}" stroke="#2563eb" stroke-width="2.2" stroke-linecap="round"/>')

    if aromatic:
        c.add(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r * 0.54:.1f}" fill="none" stroke="#2563eb" stroke-width="2.2" stroke-dasharray="none"/>')

    if substituents:
        for idx, sub in substituents.items():
            vx, vy = verts[idx % n_sides]
            dx, dy = vx - cx, vy - cy
            L = math.hypot(dx, dy) or 1.0
            ux, uy = dx / L, dy / L
            ex, ey = vx + ux * 30, vy + uy * 30
            c.add(f'<line x1="{vx:.1f}" y1="{vy:.1f}" x2="{ex:.1f}" y2="{ey:.1f}" stroke="#0f172a" stroke-width="2.3" stroke-linecap="round"/>')
            lx, ly = ex + ux * 16, ey + uy * 16
            color = "#dc2626" if any(x in sub for x in ("O", "N", "Cl", "Br", "F", "S")) else "#0f172a"
            c.text(lx, ly + 4, sub, size=13.5, color=color, weight="700", anchor="middle")
    return verts


def draw_acyclic_chain(
    c: DiagramCanvas,
    x_start: float,
    y_mid: float,
    n_carbons: int,
    step_x: float = 48.0,
    amp_y: float = 24.0,
    double_bonds: Sequence[int] = (),
    triple_bonds: Sequence[int] = (),
    attachments: Optional[Dict[int, Tuple[str, str]]] = None,
) -> List[Tuple[float, float]]:
    """Draws zig-zag skeletal carbon chain with substituents (attachments: {idx: (dir 'up'|'down'|'double', label)})."""
    pts: List[Tuple[float, float]] = []
    for i in range(n_carbons):
        x = x_start + i * step_x
        y = y_mid + (amp_y if i % 2 == 1 else -amp_y)
        pts.append((x, y))

    for i in range(n_carbons - 1):
        x1, y1 = pts[i]
        x2, y2 = pts[i + 1]
        c.add(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="#0f172a" stroke-width="2.6" stroke-linecap="round"/>')
        dx, dy = x2 - x1, y2 - y1
        L = math.hypot(dx, dy) or 1.0
        px, py = -dy / L, dx / L
        if i in double_bonds:
            ox, oy = px * 5.5, py * 5.5
            c.add(f'<line x1="{x1 + dx * 0.14 + ox:.1f}" y1="{y1 + dy * 0.14 + oy:.1f}" x2="{x2 - dx * 0.14 + ox:.1f}" y2="{y2 - dy * 0.14 + oy:.1f}" stroke="#2563eb" stroke-width="2.3" stroke-linecap="round"/>')
        if i in triple_bonds:
            for s in (-5.5, 5.5):
                ox, oy = px * s, py * s
                c.add(f'<line x1="{x1 + dx * 0.12 + ox:.1f}" y1="{y1 + dy * 0.12 + oy:.1f}" x2="{x2 - dx * 0.12 + ox:.1f}" y2="{y2 - dy * 0.12 + oy:.1f}" stroke="#2563eb" stroke-width="2" stroke-linecap="round"/>')

    if attachments:
        for idx, (mode, label) in attachments.items():
            vx, vy = pts[idx]
            dy_dir = -1 if (mode in ("up", "double_up") or (mode == "auto" and idx % 2 == 0)) else 1
            ex, ey = vx, vy + dy_dir * 36
            color = "#dc2626" if any(k in label for k in ("O", "N", "Cl", "Br", "F", "OH", "CHO", "COOH")) else "#0f172a"
            if "double" in mode:
                c.add(f'<line x1="{vx - 3:.1f}" y1="{vy:.1f}" x2="{ex - 3:.1f}" y2="{ey:.1f}" stroke="#dc2626" stroke-width="2.2"/>')
                c.add(f'<line x1="{vx + 3:.1f}" y1="{vy:.1f}" x2="{ex + 3:.1f}" y2="{ey:.1f}" stroke="#dc2626" stroke-width="2.2"/>')
            else:
                c.add(f'<line x1="{vx:.1f}" y1="{vy:.1f}" x2="{ex:.1f}" y2="{ey:.1f}" stroke="#0f172a" stroke-width="2.3"/>')
            c.text(ex, ey + (16 if dy_dir > 0 else -8), label, size=13.5, color=color, weight="700", anchor="middle")
    return pts


def draw_unit_cell(c: DiagramCanvas, cx: float, cy: float, kind: str = "FCC", size: float = 135.0) -> None:
    """Draws 3D isometric SC / BCC / FCC cubic unit cell with clear atom highlights."""
    dx, dy = size * 0.42, -size * 0.30
    x0, y0 = cx - size * 0.65, cy - size * 0.35
    front = [(x0, y0), (x0 + size, y0), (x0 + size, y0 + size), (x0, y0 + size)]
    back = [(x + dx, y + dy) for x, y in front]

    # Back & connecting dashed edges
    for i in range(4):
        x1, y1 = back[i]
        x2, y2 = back[(i + 1) % 4]
        dash = ' stroke-dasharray="5 4"' if i in (2, 3) else ""
        col = "#94a3b8" if i in (2, 3) else "#334155"
        c.add(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{col}" stroke-width="1.8"{dash}/>')
        fx, fy = front[i]
        dash2 = ' stroke-dasharray="5 4"' if i == 3 else ""
        col2 = "#94a3b8" if i == 3 else "#334155"
        c.add(f'<line x1="{fx:.1f}" y1="{fy:.1f}" x2="{x1:.1f}" y2="{y1:.1f}" stroke="{col2}" stroke-width="1.8"{dash2}/>')

    for i in range(4):
        x1, y1 = front[i]
        x2, y2 = front[(i + 1) % 4]
        c.add(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="#0f172a" stroke-width="2.2"/>')

    def atom(pt: Tuple[float, float], fill: str, r: float = 9.0) -> None:
        c.add(f'<circle cx="{pt[0]:.1f}" cy="{pt[1]:.1f}" r="{r}" fill="{fill}" stroke="#0f172a" stroke-width="1.5"/>')

    # Corners (behind first, then front)
    for pt in back:
        atom(pt, "#93c5fd", 8.5)
    k = kind.upper()
    if k == "BCC":
        atom((cx - 2, cy - 2), "#ef4444", 12.0)
        c.text(cx + 20, cy + 4, "Body center", size=11, color="#b91c1c", weight="700")
    elif k == "FCC":
        faces = [
            ((front[0][0] + back[2][0]) / 2, (front[0][1] + back[2][1]) / 2),  # not quite front, use avg of 4 face corners
        ]
        face_centers = [
            ((front[0][0] + front[2][0]) / 2, (front[0][1] + front[2][1]) / 2),  # front
            ((back[0][0] + back[2][0]) / 2, (back[0][1] + back[2][1]) / 2),    # back
            ((front[0][0] + back[1][0]) / 2, (front[0][1] + back[1][1]) / 2),  # top
            ((front[3][0] + back[2][0]) / 2, (front[3][1] + back[2][1]) / 2),  # bottom
            ((front[0][0] + back[3][0]) / 2, (front[0][1] + back[3][1]) / 2),  # left
            ((front[1][0] + back[2][0]) / 2, (front[1][1] + back[2][1]) / 2),  # right
        ]
        for fc in face_centers:
            atom(fc, "#fca5a5", 9.0)
    for pt in front:
        atom(pt, "#2563eb", 9.0)

    c.text((front[3][0] + front[2][0]) / 2, front[3][1] + 22, "Edge length = a", size=12, color="#334155", weight="700", anchor="middle")


# ══════════════════════════════════════════════════════════════
# MATHEMATICS PRIMITIVES (Exact Venn Region Shading Engine)
# ══════════════════════════════════════════════════════════════

def draw_venn_2set(
    c: DiagramCanvas,
    cx: float,
    cy: float,
    region_fn,
    w: float = 340,
    h: float = 220,
    label_a: str = "A",
    label_b: str = "B",
    shade_color: str = "#6366f1",
) -> None:
    """Renders exact set-theoretic 2-circle Venn shading via crisp SVG clipPaths + grid mask."""
    uid = f"v{abs(hash((cx, cy, label_a, label_b, region_fn(True, False), region_fn(False, True), region_fn(True, True), region_fn(False, False)))) % 1000000}"
    rx, ry = cx - 48, cy + 6
    bx, by = cx + 48, cy + 6
    r = 72
    ux0, uy0 = cx - w / 2, cy - h / 2

    # Compute exact SVG mask / cell fill by fine vector strips inside universal box
    # Even cleaner: render the exact boolean combination directly using 4px SVG rects clipped by shapes!
    # Wait: 4 pure SVG shapes cover ALL 4 disjoint atoms of 2 sets cleanly!
    # Atom 1: Outside both = rect minus both circles
    # Atom 2: A \ B = circle A minus circle B
    # Atom 3: B \ A = circle B minus circle A
    # Atom 4: A ∩ B = circle A clipped to circle B
    c.add_def(
        f'<clipPath id="{uid}_cA"><circle cx="{rx:.1f}" cy="{ry:.1f}" r="{r}"/></clipPath>'
        f'<clipPath id="{uid}_cB"><circle cx="{bx:.1f}" cy="{by:.1f}" r="{r}"/></clipPath>'
        f'<mask id="{uid}_notB"><rect x="{ux0}" y="{uy0}" width="{w}" height="{h}" fill="white"/><circle cx="{bx:.1f}" cy="{by:.1f}" r="{r}" fill="black"/></mask>'
        f'<mask id="{uid}_notA"><rect x="{ux0}" y="{uy0}" width="{w}" height="{h}" fill="white"/><circle cx="{rx:.1f}" cy="{ry:.1f}" r="{r}" fill="black"/></mask>'
        f'<mask id="{uid}_notBoth"><rect x="{ux0}" y="{uy0}" width="{w}" height="{h}" fill="white"/><circle cx="{rx:.1f}" cy="{ry:.1f}" r="{r}" fill="black"/><circle cx="{bx:.1f}" cy="{by:.1f}" r="{r}" fill="black"/></mask>'
    )
    c.add(f'<rect x="{ux0:.1f}" y="{uy0:.1f}" width="{w:.1f}" height="{h:.1f}" rx="12" fill="#ffffff" stroke="#334155" stroke-width="2"/>')
    if region_fn(False, False):
        c.add(f'<rect x="{ux0:.1f}" y="{uy0:.1f}" width="{w:.1f}" height="{h:.1f}" rx="12" fill="{shade_color}" fill-opacity="0.32" mask="url(#{uid}_notBoth)"/>')
    if region_fn(True, False):
        c.add(f'<circle cx="{rx:.1f}" cy="{ry:.1f}" r="{r}" fill="{shade_color}" fill-opacity="0.38" mask="url(#{uid}_notB)"/>')
    if region_fn(False, True):
        c.add(f'<circle cx="{bx:.1f}" cy="{by:.1f}" r="{r}" fill="{shade_color}" fill-opacity="0.38" mask="url(#{uid}_notA)"/>')
    if region_fn(True, True):
        c.add(f'<circle cx="{rx:.1f}" cy="{ry:.1f}" r="{r}" fill="{shade_color}" fill-opacity="0.46" clip-path="url(#{uid}_cB)"/>')

    c.add(f'<circle cx="{rx:.1f}" cy="{ry:.1f}" r="{r}" fill="none" stroke="#1d4ed8" stroke-width="2.4"/>')
    c.add(f'<circle cx="{bx:.1f}" cy="{by:.1f}" r="{r}" fill="none" stroke="#dc2626" stroke-width="2.4"/>')
    c.text(ux0 + 14, uy0 + 22, "U", size=14, color="#334155", weight="700")
    c.text(rx - 52, ry - 54, label_a, size=14, color="#1d4ed8", weight="700", anchor="middle")
    c.text(bx + 52, by - 54, label_b, size=14, color="#dc2626", weight="700", anchor="middle")


def draw_venn_3set(
    c: DiagramCanvas,
    cx: float,
    cy: float,
    region_fn,
    w: float = 360,
    h: float = 260,
    shade_color: str = "#6366f1",
) -> None:
    """Exact 8-atom Boolean shading for 3-circle Venn diagrams."""
    r = 72
    A = (cx - 44, cy - 26)
    B = (cx + 44, cy - 26)
    C = (cx, cy + 42)
    ux0, uy0 = cx - w / 2, cy - h / 2
    sig = tuple(region_fn(a, b, k) for a in (False, True) for b in (False, True) for k in (False, True))
    uid = f"v3_{abs(hash((cx, cy, sig))) % 1000000}"

    defs = [
        f'<clipPath id="{uid}_cA"><circle cx="{A[0]:.1f}" cy="{A[1]:.1f}" r="{r}"/></clipPath>',
        f'<clipPath id="{uid}_cB"><circle cx="{B[0]:.1f}" cy="{B[1]:.1f}" r="{r}"/></clipPath>',
        f'<clipPath id="{uid}_cC"><circle cx="{C[0]:.1f}" cy="{C[1]:.1f}" r="{r}"/></clipPath>',
    ]
    # 8 disjoint masks on universal rect
    for idx in range(8):
        inA, inB, inC = bool(idx & 4), bool(idx & 2), bool(idx & 1)
        if not region_fn(inA, inB, inC):
            continue
        m_items = [f'<rect x="{ux0}" y="{uy0}" width="{w}" height="{h}" fill="{"black" if (inA or inB or inC) else "white"}"/>']
        # Simpler pixel-free exact mask per atom:
        # Start white everywhere, intersect included sets, subtract excluded sets via layered groups?
        # Even cleaner: start white rect, apply black circles for excluded, or start inside first included circle!
    c.add_def("".join(defs))
    c.add(f'<rect x="{ux0:.1f}" y="{uy0:.1f}" width="{w:.1f}" height="{h:.1f}" rx="12" fill="#ffffff" stroke="#334155" stroke-width="2"/>')

    # Vector atomic cell grid inside U clipped? 12x12 lattice inside SVG is heavy; 8 clean SVG masks are tiny!
    # Mask helper for each (inA, inB, inC): fill=white inside included & black inside excluded using clip+mask:
    for idx in range(8):
        inA, inB, inC = bool(idx & 4), bool(idx & 2), bool(idx & 1)
        if not region_fn(inA, inB, inC):
            continue
        mid = f"{uid}_m{idx}"
        excl = []
        if not inA:
            excl.append(f'<circle cx="{A[0]:.1f}" cy="{A[1]:.1f}" r="{r}" fill="black"/>')
        if not inB:
            excl.append(f'<circle cx="{B[0]:.1f}" cy="{B[1]:.1f}" r="{r}" fill="black"/>')
        if not inC:
            excl.append(f'<circle cx="{C[0]:.1f}" cy="{C[1]:.1f}" r="{r}" fill="black"/>')
        c.add_def(f'<mask id="{mid}"><rect x="{ux0}" y="{uy0}" width="{w}" height="{h}" fill="white"/>{"".join(excl)}</mask>')
        elem = f'<rect x="{ux0:.1f}" y="{uy0:.1f}" width="{w:.1f}" height="{h:.1f}" fill="{shade_color}" fill-opacity="0.38" mask="url(#{mid})"'
        # Nest clip-paths for included sets via <g>
        open_g, close_g = "", ""
        if inA:
            open_g += f'<g clip-path="url(#{uid}_cA)">'
            close_g = "</g>" + close_g
        if inB:
            open_g += f'<g clip-path="url(#{uid}_cB)">'
            close_g = "</g>" + close_g
        if inC:
            open_g += f'<g clip-path="url(#{uid}_cC)">'
            close_g = "</g>" + close_g
        c.add(f"{open_g}{elem}/>{close_g}")

    c.add(f'<circle cx="{A[0]:.1f}" cy="{A[1]:.1f}" r="{r}" fill="none" stroke="#1d4ed8" stroke-width="2.2"/>')
    c.add(f'<circle cx="{B[0]:.1f}" cy="{B[1]:.1f}" r="{r}" fill="none" stroke="#dc2626" stroke-width="2.2"/>')
    c.add(f'<circle cx="{C[0]:.1f}" cy="{C[1]:.1f}" r="{r}" fill="none" stroke="#16a34a" stroke-width="2.2"/>')
    c.text(ux0 + 14, uy0 + 22, "U", size=14, color="#334155", weight="700")
    c.text(A[0] - 46, A[1] - 46, "A", size=14, color="#1d4ed8", weight="700", anchor="middle")
    c.text(B[0] + 46, B[1] - 46, "B", size=14, color="#dc2626", weight="700", anchor="middle")
    c.text(C[0], C[1] + r + 18, "C", size=14, color="#16a34a", weight="700", anchor="middle")


# ══════════════════════════════════════════════════════════════
# BIOLOGY PRIMITIVES (Pedigrees, Pyramids, Pointer Callouts)
# ══════════════════════════════════════════════════════════════

def draw_callout(
    c: DiagramCanvas,
    tx: float,
    ty: float,
    lx: float,
    ly: float,
    label: str,
    color: str = "#dc2626",
) -> None:
    """Clean biology pointer line + circular callout pill (A, B, C, D or named label)."""
    c.add(f'<line x1="{tx:.1f}" y1="{ty:.1f}" x2="{lx:.1f}" y2="{ly:.1f}" stroke="{color}" stroke-width="1.8" stroke-dasharray="3 2"/>')
    c.add(f'<circle cx="{tx:.1f}" cy="{ty:.1f}" r="3.5" fill="{color}"/>')
    if len(label) <= 2:
        c.add(f'<circle cx="{lx:.1f}" cy="{ly:.1f}" r="13" fill="#ffffff" stroke="{color}" stroke-width="2"/>')
        c.text(lx, ly + 4.5, label, size=13, color=color, weight="700", anchor="middle")
    else:
        c.pill_badge(lx, ly, label, bg="#ffffff", border=color, fg="#0f172a", font_size=11.5, px=8, height=22)


def draw_pedigree_chart(
    c: DiagramCanvas,
    ox: float,
    oy: float,
    gen1_parents: Tuple[bool, bool],
    gen2_children: Sequence[Tuple[str, bool, Optional[Tuple[str, bool, Sequence[Tuple[str, bool]]]]]],
) -> None:
    """Renders an accurate 3-generation genetics pedigree chart.
    gen1_parents: (father_affected, mother_affected)
    gen2_children: [(sex 'M'|'F', affected, spouse_and_children_or_None), ...]
      where spouse_and_children_or_None = (spouse_sex, spouse_affected, [(sex, affected), ...])
    """
    def sym(sex: str, x: float, y: float, aff: bool, lbl: str = "") -> None:
        fill = "#1e293b" if aff else "#ffffff"
        if sex == "M":
            c.add(f'<rect x="{x - 14:.1f}" y="{y - 14:.1f}" width="28" height="28" rx="3" fill="{fill}" stroke="#0f172a" stroke-width="2.4"/>')
        else:
            c.add(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="14" fill="{fill}" stroke="#0f172a" stroke-width="2.4"/>')
        if lbl:
            c.text(x, y + 26, lbl, size=10.5, color="#475569", weight="700", anchor="middle")

    y1, y2, y3 = oy, oy + 95, oy + 190
    c.text(46, y1 + 5, "I", size=14, color="#64748b", weight="700")
    c.text(46, y2 + 5, "II", size=14, color="#64748b", weight="700")
    c.text(46, y3 + 5, "III", size=14, color="#64748b", weight="700")

    p1x, p2x = ox - 45, ox + 45
    sym("M", p1x, y1, gen1_parents[0])
    sym("F", p2x, y1, gen1_parents[1])
    c.add(f'<line x1="{p1x + 14:.1f}" y1="{y1:.1f}" x2="{p2x - 14:.1f}" y2="{y1:.1f}" stroke="#0f172a" stroke-width="2.2"/>')
    c.add(f'<line x1="{ox:.1f}" y1="{y1:.1f}" x2="{ox:.1f}" y2="{y1 + 45:.1f}" stroke="#0f172a" stroke-width="2.2"/>')

    # Layout Gen II evenly
    n2 = len(gen2_children)
    xs2: List[float] = []
    cur = ox - (n2 - 1) * 75
    for idx, ch in enumerate(gen2_children):
        xs2.append(cur + idx * 145)

    c.add(f'<line x1="{xs2[0]:.1f}" y1="{y1 + 45:.1f}" x2="{xs2[-1]:.1f}" y2="{y1 + 45:.1f}" stroke="#0f172a" stroke-width="2.2"/>')
    for idx, (sex, aff, family) in enumerate(gen2_children):
        cx = xs2[idx]
        c.add(f'<line x1="{cx:.1f}" y1="{y1 + 45:.1f}" x2="{cx:.1f}" y2="{y2 - 14:.1f}" stroke="#0f172a" stroke-width="2.2"/>')
        sym(sex, cx, y2, aff)
        if family:
            sp_sex, sp_aff, g3 = family
            spx = cx + 76
            sym(sp_sex, spx, y2, sp_aff)
            c.add(f'<line x1="{cx + 14:.1f}" y1="{y2:.1f}" x2="{spx - 14:.1f}" y2="{y2:.1f}" stroke="#0f172a" stroke-width="2.2"/>')
            mid_mx = (cx + spx) / 2
            c.add(f'<line x1="{mid_mx:.1f}" y1="{y2:.1f}" x2="{mid_mx:.1f}" y2="{y2 + 45:.1f}" stroke="#0f172a" stroke-width="2.2"/>')
            n3 = len(g3)
            g3_xs = [mid_mx - (n3 - 1) * 28 + j * 56 for j in range(n3)]
            c.add(f'<line x1="{g3_xs[0]:.1f}" y1="{y2 + 45:.1f}" x2="{g3_xs[-1]:.1f}" y2="{y2 + 45:.1f}" stroke="#0f172a" stroke-width="2.2"/>')
            for j, (s3, a3) in enumerate(g3):
                c.add(f'<line x1="{g3_xs[j]:.1f}" y1="{y2 + 45:.1f}" x2="{g3_xs[j]:.1f}" y2="{y3 - 14:.1f}" stroke="#0f172a" stroke-width="2.2"/>')
                sym(s3, g3_xs[j], y3, a3)
