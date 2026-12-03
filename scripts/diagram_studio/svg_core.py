"""Core SVG canvas, grid, typography badges, arrows, and mathematical plotting engine."""

from __future__ import annotations
import html
import math
import os
from typing import Callable, Iterable, List, Optional, Sequence, Tuple


FONT_FAMILY = "Segoe UI, Arial, Helvetica, sans-serif"


def esc(text: str) -> str:
    return html.escape(str(text), quote=True)


class DiagramCanvas:
    """Self-contained SVG scientific canvas modeled after high-clarity STEM studios."""

    def __init__(
        self,
        width: int = 760,
        height: int = 440,
        badge: str = "",
        subtitle: str = "",
        grid: bool = True,
    ) -> None:
        self.width = width
        self.height = height
        self.badge = badge
        self.subtitle = subtitle
        self.grid = grid
        self.defs: List[str] = []
        self.layers: List[str] = []
        self._init_default_defs()

    def _init_default_defs(self) -> None:
        self.defs.append(
            '<pattern id="grid20" width="20" height="20" patternUnits="userSpaceOnUse">'
            '<path d="M 20 0 L 0 0 0 20" fill="none" stroke="#f1f5f9" stroke-width="1"/>'
            "</pattern>"
        )
        markers = [
            ("arrowBlue", "#2563eb"),
            ("arrowRed", "#dc2626"),
            ("arrowGreen", "#16a34a"),
            ("arrowAmber", "#d97706"),
            ("arrowPurple", "#7c3aed"),
            ("arrowSlate", "#334155"),
            ("axisArrow", "#475569"),
        ]
        for mid, color in markers:
            self.defs.append(
                f'<marker id="{mid}" viewBox="0 0 10 10" refX="7.5" refY="5" '
                f'markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">'
                f'<path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="{color}"/>'
                f"</marker>"
            )
        self.defs.append(
            '<radialGradient id="redSphere" cx="40%" cy="38%" r="60%">'
            '<stop offset="0%" stop-color="#fee2e2" stop-opacity="0.95"/>'
            '<stop offset="100%" stop-color="#fca5a5" stop-opacity="0.72"/>'
            "</radialGradient>"
        )
        self.defs.append(
            '<radialGradient id="blueSphere" cx="40%" cy="38%" r="60%">'
            '<stop offset="0%" stop-color="#dbeafe" stop-opacity="0.95"/>'
            '<stop offset="100%" stop-color="#93c5fd" stop-opacity="0.72"/>'
            "</radialGradient>"
        )

    def add_def(self, snippet: str) -> None:
        self.defs.append(snippet)

    def add(self, snippet: str) -> None:
        self.layers.append(snippet)

    def pill_badge(
        self,
        cx: float,
        cy: float,
        text: str,
        bg: str = "#ffffff",
        border: str = "#cbd5e1",
        fg: str = "#0f172a",
        font_size: int = 12,
        px: int = 12,
        height: int = 24,
        bold: bool = True,
    ) -> None:
        approx_w = max(36, int(len(text) * (font_size * 0.62) + px * 2))
        x = cx - approx_w / 2
        y = cy - height / 2
        weight = "700" if bold else "600"
        self.add(
            f'<rect x="{x:.1f}" y="{y:.1f}" width="{approx_w}" height="{height}" '
            f'rx="{height / 2:.1f}" fill="{bg}" stroke="{border}" stroke-width="1.2"/>'
            f'<text x="{cx:.1f}" y="{cy + font_size * 0.35:.1f}" text-anchor="middle" '
            f'font-size="{font_size}" font-weight="{weight}" fill="{fg}">{esc(text)}</text>'
        )

    def text(
        self,
        x: float,
        y: float,
        content: str,
        size: int = 13,
        color: str = "#0f172a",
        weight: str = "600",
        anchor: str = "start",
        italic: bool = False,
    ) -> None:
        style = ' font-style="italic"' if italic else ""
        self.add(
            f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="{anchor}" '
            f'font-size="{size}" font-weight="{weight}" fill="{color}"{style}>{esc(content)}</text>'
        )

    def arrow(
        self,
        x1: float,
        y1: float,
        x2: float,
        y2: float,
        color: str = "#2563eb",
        marker: str = "arrowBlue",
        width: float = 2.2,
        dashed: str = "",
    ) -> None:
        dash_attr = f' stroke-dasharray="{dashed}"' if dashed else ""
        self.add(
            f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" '
            f'stroke="{color}" stroke-width="{width}"{dash_attr} marker-end="url(#{marker})"/>'
        )

    def legend_row(self, items: Sequence[Tuple[str, str]], y: Optional[float] = None) -> None:
        """Draw a compact bottom legend strip: [(color, label), ...]."""
        ly = y if y is not None else self.height - 16
        total_est = sum(len(lbl) * 7 + 34 for _, lbl in items)
        cur_x = max(24.0, (self.width - total_est) / 2)
        for col, lbl in items:
            self.add(
                f'<line x1="{cur_x:.1f}" y1="{ly - 4:.1f}" x2="{cur_x + 16:.1f}" y2="{ly - 4:.1f}" '
                f'stroke="{col}" stroke-width="3" stroke-linecap="round"/>'
            )
            self.text(cur_x + 22, ly, lbl, size=11, color="#475569", weight="600")
            cur_x += len(lbl) * 7 + 34

    def render(self) -> str:
        header = []
        if self.badge:
            bw = max(140, int(len(self.badge) * 7.6 + 32))
            header.append(
                f'<rect x="20" y="14" width="{bw}" height="28" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>'
                f'<text x="{20 + bw / 2:.1f}" y="32" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">{esc(self.badge)}</text>'
            )
        if self.subtitle:
            header.append(
                f'<text x="{self.width - 20}" y="32" text-anchor="end" font-size="11.5" font-weight="600" fill="#64748b">{esc(self.subtitle)}</text>'
            )

        bg = (
            f'<rect width="{self.width}" height="{self.height}" fill="#ffffff"/>'
            + (
                f'<rect width="{self.width}" height="{self.height}" fill="url(#grid20)"/>'
                if self.grid
                else ""
            )
        )
        return (
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.width}" height="{self.height}" '
            f'viewBox="0 0 {self.width} {self.height}" font-family="{FONT_FAMILY}">'
            f'<defs>{"".join(self.defs)}</defs>'
            f"{bg}"
            f'{"".join(self.layers)}'
            f'{"".join(header)}'
            f"</svg>"
        )

    def save(self, out_path: str) -> str:
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        with open(out_path, "w", encoding="utf-8") as f:
            f.write(self.render())
        return out_path


class AxesPlot:
    """Cartesian / scientific graph frame plotted accurately inside a DiagramCanvas."""

    def __init__(
        self,
        canvas: DiagramCanvas,
        box: Tuple[float, float, float, float],
        xlim: Tuple[float, float],
        ylim: Tuple[float, float],
        xlabel: str = "x",
        ylabel: str = "y",
        card: bool = True,
        zero_axes: bool = True,
    ) -> None:
        self.c = canvas
        self.x0, self.y0, self.w, self.h = box
        self.pad_l, self.pad_r, self.pad_t, self.pad_b = 58, 28, 36, 48
        self.px0 = self.x0 + self.pad_l
        self.px1 = self.x0 + self.w - self.pad_r
        self.py1 = self.y0 + self.h - self.pad_b  # bottom in screen coords
        self.py0 = self.y0 + self.pad_t            # top in screen coords
        self.xmin, self.xmax = xlim
        self.ymin, self.ymax = ylim
        self.xlabel = xlabel
        self.ylabel = ylabel

        if card:
            self.c.add(
                f'<rect x="{self.x0:.1f}" y="{self.y0:.1f}" width="{self.w:.1f}" height="{self.h:.1f}" '
                f'rx="14" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/>'
            )

        # Draw grid lines inside plot box
        if zero_axes:
            ay = self.sy(0) if self.ymin <= 0 <= self.ymax else self.py1
            ax = self.sx(0) if self.xmin <= 0 <= self.xmax else self.px0
            self.c.add(
                f'<line x1="{self.px0:.1f}" y1="{ay:.1f}" x2="{self.px1 + 10:.1f}" y2="{ay:.1f}" '
                f'stroke="#475569" stroke-width="1.8" marker-end="url(#axisArrow)"/>'
            )
            self.c.add(
                f'<line x1="{ax:.1f}" y1="{self.py1:.1f}" x2="{ax:.1f}" y2="{self.py0 - 10:.1f}" '
                f'stroke="#475569" stroke-width="1.8" marker-end="url(#axisArrow)"/>'
            )
            # Place ylabel cleanly above top arrow (start-aligned) so long titles never clip left!
            # Place xlabel right-aligned below tick labels so it never overlaps rightmost tick!
            self.c.text(self.px1 + 10, ay + 34, xlabel, size=11.5, color="#1e293b", weight="700", anchor="end")
            self.c.text(max(self.x0 + 14, ax - 16), self.py0 - 15, ylabel, size=11.5, color="#1e293b", weight="700", anchor="start")

    def sx(self, x: float) -> float:
        return self.px0 + (x - self.xmin) / (self.xmax - self.xmin) * (self.px1 - self.px0)

    def sy(self, y: float) -> float:
        return self.py1 - (y - self.ymin) / (self.ymax - self.ymin) * (self.py1 - self.py0)

    def xtick(self, x: float, label: str, dashed_v: bool = False) -> None:
        sx = self.sx(x)
        ay = self.sy(0) if self.ymin <= 0 <= self.ymax else self.py1
        if dashed_v:
            self.c.add(
                f'<line x1="{sx:.1f}" y1="{self.py0:.1f}" x2="{sx:.1f}" y2="{self.py1:.1f}" '
                f'stroke="#cbd5e1" stroke-width="1.3" stroke-dasharray="4 4"/>'
            )
        self.c.add(f'<line x1="{sx:.1f}" y1="{ay - 4:.1f}" x2="{sx:.1f}" y2="{ay + 4:.1f}" stroke="#475569" stroke-width="1.4"/>')
        self.c.text(sx, ay + 17, label, size=11, color="#334155", weight="700", anchor="middle")

    def ytick(self, y: float, label: str, dashed_h: bool = False) -> None:
        sy = self.sy(y)
        ax = self.sx(0) if self.xmin <= 0 <= self.xmax else self.px0
        if dashed_h:
            self.c.add(
                f'<line x1="{self.px0:.1f}" y1="{sy:.1f}" x2="{self.px1:.1f}" y2="{sy:.1f}" '
                f'stroke="#cbd5e1" stroke-width="1.3" stroke-dasharray="4 4"/>'
            )
        self.c.add(f'<line x1="{ax - 4:.1f}" y1="{sy:.1f}" x2="{ax + 4:.1f}" y2="{sy:.1f}" stroke="#475569" stroke-width="1.4"/>')
        self.c.text(ax - 8, sy + 4, label, size=11, color="#334155", weight="700", anchor="end")

    def plot_fn(
        self,
        fn: Callable[[float], Optional[float]],
        x_start: float,
        x_end: float,
        samples: int = 120,
        color: str = "#2563eb",
        width: float = 2.8,
        dashed: str = "",
        discontinuities: Sequence[float] = (),
    ) -> None:
        segments: List[List[Tuple[float, float]]] = [[]]
        prev_x: Optional[float] = None
        for i in range(samples + 1):
            x = x_start + (x_end - x_start) * i / samples
            # Break segment cleanly across jump discontinuities (avoid fake vertical line!)
            if prev_x is not None and any((prev_x < d <= x) or (x <= d < prev_x) for d in discontinuities):
                if segments[-1]:
                    segments.append([])
            prev_x = x
            y = fn(x)
            if y is None or not math.isfinite(y) or y < self.ymin - 1e-6 or y > self.ymax + 1e-6:
                if segments[-1]:
                    segments.append([])
                continue
            segments[-1].append((self.sx(x), self.sy(y)))
        dash_attr = f' stroke-dasharray="{dashed}"' if dashed else ""
        for seg in segments:
            if len(seg) < 2:
                continue
            d = "M " + " L ".join(f"{x:.1f} {y:.1f}" for x, y in seg)
            self.c.add(
                f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" '
                f'stroke-linecap="round" stroke-linejoin="round"{dash_attr}/>'
            )

    def plot_polyline(
        self,
        pts: Sequence[Tuple[float, float]],
        color: str = "#2563eb",
        width: float = 2.8,
        close: bool = False,
        fill: str = "none",
        fill_opacity: float = 0.18,
        dashed: str = "",
    ) -> None:
        d = "M " + " L ".join(f"{self.sx(x):.1f} {self.sy(y):.1f}" for x, y in pts)
        if close:
            d += " Z"
        dash_attr = f' stroke-dasharray="{dashed}"' if dashed else ""
        self.c.add(
            f'<path d="{d}" fill="{fill}" fill-opacity="{fill_opacity}" stroke="{color}" '
            f'stroke-width="{width}" stroke-linejoin="round" stroke-linecap="round"{dash_attr}/>'
        )

    def shade_between(
        self,
        fn_top: Callable[[float], float],
        fn_bot: Callable[[float], float],
        x_start: float,
        x_end: float,
        samples: int = 100,
        fill: str = "#3b82f6",
        opacity: float = 0.22,
    ) -> None:
        top_pts = []
        bot_pts = []
        for i in range(samples + 1):
            x = x_start + (x_end - x_start) * i / samples
            yt = max(self.ymin, min(self.ymax, fn_top(x)))
            yb = max(self.ymin, min(self.ymax, fn_bot(x)))
            top_pts.append((self.sx(x), self.sy(yt)))
            bot_pts.append((self.sx(x), self.sy(yb)))
        poly = top_pts + list(reversed(bot_pts))
        d = "M " + " L ".join(f"{x:.1f} {y:.1f}" for x, y in poly) + " Z"
        self.c.add(f'<path d="{d}" fill="{fill}" fill-opacity="{opacity}" stroke="none"/>')

    def dot(
        self,
        x: float,
        y: float,
        color: str = "#dc2626",
        r: float = 5.0,
        hollow: bool = False,
        label: str = "",
        dx: float = 8,
        dy: float = -8,
        anchor: str = "start",
    ) -> None:
        cx, cy = self.sx(x), self.sy(y)
        fill = "#ffffff" if hollow else color
        stroke = color if hollow else "#ffffff"
        sw = 2.2 if hollow else 1.5
        self.c.add(
            f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'
        )
        if label:
            self.c.text(cx + dx, cy + dy, label, size=11.5, color="#0f172a", weight="700", anchor=anchor)
