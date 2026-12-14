"use client";

import React from "react";

/**
 * Code-drawn diagrams for notes. Exact, sharp at any size, and in the app's
 * colours. Each diagram is keyed by id; a note block `{ type: "diagram", id }`
 * picks one. Text in diagrams stays short; explanations live in the notes.
 */

const C = {
  wire: "#334155",
  res: "#4f46e5",
  cell: "#0f172a",
  current: "#e11d48",
  electron: "#0891b2",
  field: "#7c3aed",
  grid: "#e2e8f0",
  muted: "#64748b",
  text: "#0f172a",
  fill: "#eef2ff",
  accent: "#f59e0b",
};

type P = { x: number; y: number };

function geo(a: P, b: P) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  // rounded so server and client render the same transform string
  const ang = Math.round(((Math.atan2(dy, dx) * 180) / Math.PI) * 1000) / 1000;
  const nx = -dy / len;
  const ny = dx / len;
  return { len, ang, nx, ny, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
}

function Label({ x, y, children, size = 13, color = C.text, anchor = "middle", italic = false, weight = 600 }: {
  x: number; y: number; children: React.ReactNode; size?: number; color?: string;
  anchor?: "start" | "middle" | "end"; italic?: boolean; weight?: number;
}) {
  return (
    <text x={x} y={y} fontSize={size} fill={color} textAnchor={anchor} dominantBaseline="middle"
      fontStyle={italic ? "italic" : "normal"} fontWeight={weight} style={{ fontFamily: "var(--font-body), system-ui" }}>
      {children}
    </text>
  );
}

function Wire({ pts }: { pts: P[] }) {
  return <polyline points={pts.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke={C.wire} strokeWidth={2} strokeLinejoin="round" />;
}

/** Zig-zag resistor from a to b, label on the normal side (offset > 0 = left of a→b). */
function Resistor({ a, b, label, offset = 16, zig = 40 }: { a: P; b: P; label?: string; offset?: number; zig?: number }) {
  const g = geo(a, b);
  const s = g.len / 2 - zig / 2;
  const n = 6;
  const step = zig / n;
  let d = `M0,0 L${s},0`;
  for (let i = 0; i < n; i++) d += ` L${s + step * (i + 0.5)},${i % 2 ? 7 : -7}`;
  d += ` L${s + zig},0 L${g.len},0`;
  return (
    <g>
      <path d={d} transform={`translate(${a.x},${a.y}) rotate(${g.ang})`} fill="none" stroke={C.res} strokeWidth={2.2} strokeLinejoin="round" />
      {label && <Label x={g.mx + g.nx * -offset} y={g.my + g.ny * -offset} color={C.res} italic>{label}</Label>}
    </g>
  );
}

/** Cell: long thin plate (+) then short thick plate (−), along a→b. */
function Cell({ a, b, label, offset = 22, plus = true }: { a: P; b: P; label?: string; offset?: number; plus?: boolean }) {
  const g = geo(a, b);
  const m = g.len / 2;
  return (
    <g>
      <g transform={`translate(${a.x},${a.y}) rotate(${g.ang})`}>
        <line x1={0} y1={0} x2={m - 4} y2={0} stroke={C.wire} strokeWidth={2} />
        <line x1={m - 4} y1={-13} x2={m - 4} y2={13} stroke={C.cell} strokeWidth={2} />
        <line x1={m + 4} y1={-7} x2={m + 4} y2={7} stroke={C.cell} strokeWidth={5} />
        <line x1={m + 4} y1={0} x2={g.len} y2={0} stroke={C.wire} strokeWidth={2} />
      </g>
      {plus && (
        <>
          <Label x={a.x + (b.x - a.x) * ((m - 14) / g.len) + g.nx * 12} y={a.y + (b.y - a.y) * ((m - 14) / g.len) + g.ny * 12 - 10} size={11} color={C.muted}>+</Label>
        </>
      )}
      {label && <Label x={g.mx + g.nx * -offset} y={g.my + g.ny * -offset} italic>{label}</Label>}
    </g>
  );
}

function Galvo({ x, y, r = 13 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#fff" stroke={C.wire} strokeWidth={2} />
      <Label x={x} y={y + 1} size={13} weight={700}>G</Label>
    </g>
  );
}

function Dot({ x, y, label, dx = 0, dy = -14 }: { x: number; y: number; label?: string; dx?: number; dy?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={3.5} fill={C.wire} />
      {label && <Label x={x + dx} y={y + dy} weight={700}>{label}</Label>}
    </g>
  );
}

/** Small filled arrowhead at p pointing along angle (deg). */
function Arrow({ x, y, ang, color = C.current, size = 8 }: { x: number; y: number; ang: number; color?: string; size?: number }) {
  return <path d={`M${size},0 L${-size * 0.7},${-size * 0.6} L${-size * 0.7},${size * 0.6} Z`} transform={`translate(${x},${y}) rotate(${ang})`} fill={color} />;
}

function LineArrow({ a, b, color, width = 2.2, label, lx, ly, italic = true }: {
  a: P; b: P; color: string; width?: number; label?: string; lx?: number; ly?: number; italic?: boolean;
}) {
  const g = geo(a, b);
  return (
    <g>
      <line x1={a.x} y1={a.y} x2={b.x - Math.cos((g.ang * Math.PI) / 180) * 6} y2={b.y - Math.sin((g.ang * Math.PI) / 180) * 6} stroke={color} strokeWidth={width} />
      <Arrow x={b.x - Math.cos((g.ang * Math.PI) / 180) * 4} y={b.y - Math.sin((g.ang * Math.PI) / 180) * 4} ang={g.ang} color={color} size={7} />
      {label && <Label x={lx ?? g.mx} y={ly ?? g.my - 12} color={color} italic={italic}>{label}</Label>}
    </g>
  );
}

function Axes({ ox, oy, w, h, xl, yl }: { ox: number; oy: number; w: number; h: number; xl: string; yl: string }) {
  return (
    <g>
      <LineArrow a={{ x: ox, y: oy }} b={{ x: ox + w, y: oy }} color={C.wire} width={1.6} />
      <LineArrow a={{ x: ox, y: oy }} b={{ x: ox, y: oy - h }} color={C.wire} width={1.6} />
      <Label x={ox + w} y={oy + 16} anchor="end" italic size={12}>{xl}</Label>
      <Label x={ox - 8} y={oy - h + 4} anchor="end" italic size={12}>{yl}</Label>
      <Label x={ox - 8} y={oy + 10} anchor="end" size={11} color={C.muted}>O</Label>
    </g>
  );
}

/* ----------------------------------------------------------------- diagrams */

function Drift() {
  // conductor with fixed ions, one electron's zig-zag path drifting against E
  const ions: P[] = [];
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) ions.push({ x: 52 + i * 34, y: 78 + j * 32 });
  const path: P[] = [
    { x: 300, y: 112 }, { x: 268, y: 88 }, { x: 282, y: 138 }, { x: 236, y: 118 }, { x: 246, y: 84 },
    { x: 200, y: 130 }, { x: 188, y: 92 }, { x: 150, y: 116 }, { x: 160, y: 140 }, { x: 112, y: 96 }, { x: 84, y: 124 },
  ];
  return (
    <svg viewBox="0 0 360 210" role="img" aria-label="Electron drift in a conductor">
      <rect x={26} y={58} width={308} height={104} rx={18} fill={C.fill} stroke="#c7d2fe" strokeWidth={1.5} />
      {ions.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r={6} fill="#fff" stroke="#a5b4fc" strokeWidth={1.2} />
          <Label x={p.x} y={p.y + 0.5} size={9} color="#6366f1">+</Label>
        </g>
      ))}
      <polyline points={path.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke={C.electron} strokeWidth={1.8} strokeDasharray="4 3" />
      <circle cx={path[path.length - 1].x} cy={path[path.length - 1].y} r={6.5} fill={C.electron} />
      <Label x={path[path.length - 1].x} y={path[path.length - 1].y + 0.5} size={10} color="#fff">−</Label>
      <circle cx={path[0].x} cy={path[0].y} r={4} fill="none" stroke={C.electron} strokeWidth={1.5} />
      <LineArrow a={{ x: 120, y: 34 }} b={{ x: 240, y: 34 }} color={C.field} label="E" lx={180} ly={20} />
      <LineArrow a={{ x: 250, y: 186 }} b={{ x: 130, y: 186 }} color={C.electron} label="" />
      <Label x={190} y={200} size={12} color={C.electron} italic>drift velocity v<tspan dy={3} fontSize={9}>d</tspan><tspan dy={-3}> (electrons)</tspan></Label>
      <LineArrow a={{ x: 290, y: 186 }} b={{ x: 340, y: 186 }} color={C.current} />
      <Label x={316} y={200} size={12} color={C.current} italic>I</Label>
    </svg>
  );
}

function ViGraphs() {
  return (
    <svg viewBox="0 0 360 212" role="img" aria-label="V-I graphs: ohmic and non-ohmic">
      <Axes ox={30} oy={160} w={130} h={130} xl="V" yl="I" />
      <line x1={30} y1={160} x2={150} y2={50} stroke={C.res} strokeWidth={2.6} />
      <Label x={95} y={200} size={12} weight={700}>Ohmic (metal wire)</Label>
      <Label x={98} y={132} size={11} color={C.muted} anchor="start">slope = 1/R</Label>

      <Axes ox={210} oy={160} w={130} h={130} xl="V" yl="I" />
      <path d="M210,160 C260,158 285,150 300,120 S318,60 322,42" fill="none" stroke={C.current} strokeWidth={2.6} />
      <Label x={275} y={200} size={12} weight={700}>Non-ohmic (diode)</Label>
    </svg>
  );
}

function RhoT() {
  return (
    <svg viewBox="0 0 360 212" role="img" aria-label="Resistivity versus temperature for a metal and a semiconductor">
      <Axes ox={30} oy={160} w={130} h={130} xl="T" yl="ρ" />
      <path d="M30,138 C60,137 75,132 95,118 L150,62" fill="none" stroke={C.res} strokeWidth={2.6} />
      <line x1={26} y1={138} x2={34} y2={138} stroke={C.muted} />
      <Label x={20} y={138} size={10} color={C.muted} anchor="end">ρ₀</Label>
      <Label x={95} y={200} size={12} weight={700}>Metal (copper)</Label>

      <Axes ox={210} oy={160} w={130} h={130} xl="T" yl="ρ" />
      <path d="M222,40 C232,110 260,140 330,148" fill="none" stroke={C.current} strokeWidth={2.6} />
      <Label x={275} y={200} size={12} weight={700}>Semiconductor</Label>
    </svg>
  );
}

function CellCircuit() {
  return (
    <svg viewBox="0 0 360 220" role="img" aria-label="Cell of emf epsilon and internal resistance r connected to an external resistor R">
      <rect x={70} y={22} width={220} height={58} rx={12} fill="none" stroke="#a5b4fc" strokeDasharray="5 4" strokeWidth={1.4} />
      <Label x={180} y={12} size={11} color="#6366f1">the real cell</Label>
      <Wire pts={[{ x: 40, y: 50 }, { x: 90, y: 50 }]} />
      <Cell a={{ x: 90, y: 50 }} b={{ x: 160, y: 50 }} label="ε" offset={22} plus={false} />
      <Resistor a={{ x: 160, y: 50 }} b={{ x: 270, y: 50 }} label="r" offset={18} zig={36} />
      <Wire pts={[{ x: 270, y: 50 }, { x: 320, y: 50 }, { x: 320, y: 170 }]} />
      <Wire pts={[{ x: 40, y: 50 }, { x: 40, y: 170 }]} />
      <Resistor a={{ x: 40, y: 170 }} b={{ x: 320, y: 170 }} label="R" offset={-20} />
      <Dot x={60} y={50} label="A" dy={-14} />
      <Dot x={300} y={50} label="B" dy={-14} />
      <Arrow x={320} y={110} ang={-90} />
      <Label x={334} y={110} color={C.current} italic>I</Label>
      <Label x={180} y={128} size={12.5} color={C.text}>V(A,B) = ε − Ir</Label>
    </svg>
  );
}

function VvsI() {
  return (
    <svg viewBox="0 0 360 214" role="img" aria-label="Terminal voltage versus current for a cell">
      <Axes ox={60} oy={165} w={280} h={140} xl="I" yl="V" />
      <line x1={60} y1={45} x2={290} y2={165} stroke={C.res} strokeWidth={2.8} />
      <Dot x={60} y={45} />
      <Dot x={290} y={165} />
      <Label x={50} y={45} anchor="end" italic>ε</Label>
      <Label x={290} y={182} italic>ε / r</Label>
      <Label x={200} y={92} size={12} color={C.muted}>slope = − r</Label>
      <Label x={76} y={36} size={11} color={C.muted} anchor="start">open circuit (I = 0)</Label>
      <Label x={290} y={202} size={11} color={C.muted}>short circuit (V = 0)</Label>
    </svg>
  );
}

function SeriesParallel() {
  return (
    <svg viewBox="0 0 360 250" role="img" aria-label="Resistors in series and in parallel">
      <Label x={20} y={18} anchor="start" size={12} weight={700} color={C.muted}>SERIES: same current</Label>
      <Dot x={20} y={55} />
      <Resistor a={{ x: 20, y: 55 }} b={{ x: 120, y: 55 }} label="R₁" />
      <Resistor a={{ x: 120, y: 55 }} b={{ x: 220, y: 55 }} label="R₂" />
      <Resistor a={{ x: 220, y: 55 }} b={{ x: 320, y: 55 }} label="R₃" />
      <Dot x={320} y={55} />
      <Arrow x={38} y={55} ang={0} size={6} />

      <Label x={20} y={112} anchor="start" size={12} weight={700} color={C.muted}>PARALLEL: same voltage</Label>
      <Wire pts={[{ x: 20, y: 185 }, { x: 80, y: 185 }]} />
      <Wire pts={[{ x: 80, y: 140 }, { x: 80, y: 230 }]} />
      <Wire pts={[{ x: 280, y: 140 }, { x: 280, y: 230 }]} />
      <Wire pts={[{ x: 280, y: 185 }, { x: 320, y: 185 }]} />
      <Resistor a={{ x: 80, y: 140 }} b={{ x: 280, y: 140 }} label="R₁" />
      <Resistor a={{ x: 80, y: 185 }} b={{ x: 280, y: 185 }} label="R₂" />
      <Resistor a={{ x: 80, y: 230 }} b={{ x: 280, y: 230 }} label="R₃" />
      <Dot x={20} y={185} />
      <Dot x={320} y={185} />
    </svg>
  );
}

function Kirchhoff() {
  return (
    <svg viewBox="0 0 360 220" role="img" aria-label="Junction rule and loop rule">
      <Label x={85} y={16} size={12} weight={700} color={C.muted}>JUNCTION RULE</Label>
      <Dot x={85} y={110} />
      <LineArrow a={{ x: 20, y: 110 }} b={{ x: 80, y: 110 }} color={C.current} label="I₁" lx={42} ly={96} />
      <LineArrow a={{ x: 90, y: 106 }} b={{ x: 140, y: 56 }} color={C.current} label="I₂" lx={130} ly={80} />
      <LineArrow a={{ x: 90, y: 114 }} b={{ x: 140, y: 164 }} color={C.current} label="I₃" lx={130} ly={144} />
      <Label x={85} y={195} size={12.5}>I₁ = I₂ + I₃</Label>

      <Label x={270} y={16} size={12} weight={700} color={C.muted}>LOOP RULE</Label>
      <Wire pts={[{ x: 200, y: 50 }, { x: 200, y: 75 }]} />
      <Cell a={{ x: 200, y: 75 }} b={{ x: 200, y: 145 }} label="ε" offset={-22} plus={false} />
      <Wire pts={[{ x: 200, y: 145 }, { x: 200, y: 170 }, { x: 340, y: 170 }, { x: 340, y: 50 }]} />
      <Resistor a={{ x: 200, y: 50 }} b={{ x: 340, y: 50 }} label="R₁" />
      <Resistor a={{ x: 340, y: 50 }} b={{ x: 340, y: 170 }} label="R₂" offset={-20} />
      <path d="M248,92 A22,22 0 1 1 248,128" fill="none" stroke={C.field} strokeWidth={1.8} />
      <Arrow x={248} y={128} ang={200} color={C.field} size={7} />
      <Label x={270} y={195} size={12.5}>Σε − ΣIR = 0</Label>
    </svg>
  );
}

function Wheatstone() {
  const A = { x: 50, y: 110 }, B = { x: 180, y: 30 }, Cc = { x: 310, y: 110 }, D = { x: 180, y: 190 };
  return (
    <svg viewBox="0 0 450 260" role="img" aria-label="Wheatstone bridge with resistors P, Q, R, S and galvanometer G">
      <Resistor a={A} b={B} label="P" offset={18} />
      <Resistor a={B} b={Cc} label="Q" offset={18} />
      <Resistor a={A} b={D} label="R" offset={-18} />
      <Resistor a={D} b={Cc} label="S" offset={-18} />
      <Wire pts={[B, { x: 180, y: 97 }]} />
      <Galvo x={180} y={110} />
      <Wire pts={[{ x: 180, y: 123 }, D]} />
      <Wire pts={[A, { x: 50, y: 235 }, { x: 140, y: 235 }]} />
      <Cell a={{ x: 140, y: 235 }} b={{ x: 220, y: 235 }} label="ε" offset={-20} plus={false} />
      <Wire pts={[{ x: 220, y: 235 }, { x: 310, y: 235 }, Cc]} />
      <Dot x={A.x} y={A.y} label="A" dx={-12} dy={0} />
      <Dot x={B.x} y={B.y} label="B" dy={-14} />
      <Dot x={Cc.x} y={Cc.y} label="C" dx={12} dy={0} />
      <Dot x={D.x} y={D.y} label="D" dy={16} />
      <Label x={340} y={100} size={11.5} color={C.muted} anchor="start">I<tspan dy={3} fontSize={8.5}>g</tspan><tspan dy={-3}> = 0 when</tspan></Label>
      <Label x={340} y={120} size={13} anchor="start" weight={700}>P/Q = R/S</Label>
    </svg>
  );
}

function MetreBridge() {
  const L = 40, Rr = 320, wy = 150;
  const l = 40; // balance length in cm, for the picture
  const jx = L + ((Rr - L) * l) / 100;
  return (
    <svg viewBox="0 0 360 260" role="img" aria-label="Metre bridge">
      {/* copper strips with two gaps */}
      <Wire pts={[{ x: L, y: wy }, { x: L, y: 60 }, { x: 70, y: 60 }]} />
      <Resistor a={{ x: 70, y: 60 }} b={{ x: 150, y: 60 }} label="R" zig={32} />
      <Wire pts={[{ x: 150, y: 60 }, { x: 210, y: 60 }]} />
      <Resistor a={{ x: 210, y: 60 }} b={{ x: 290, y: 60 }} label="S" zig={32} />
      <Wire pts={[{ x: 290, y: 60 }, { x: Rr, y: 60 }, { x: Rr, y: wy }]} />
      <Dot x={180} y={60} label="B" dy={-14} />
      {/* the 1 m wire */}
      <line x1={L} y1={wy} x2={Rr} y2={wy} stroke={C.accent} strokeWidth={3.5} strokeLinecap="round" />
      {[20, 40, 60, 80].map((t) => (
        <g key={t}>
          <line x1={L + ((Rr - L) * t) / 100} y1={wy + 4} x2={L + ((Rr - L) * t) / 100} y2={wy + 10} stroke={C.muted} />
          <Label x={L + ((Rr - L) * t) / 100} y={wy + 19} size={9} color={C.muted}>{t}</Label>
        </g>
      ))}
      {/* galvanometer to jockey */}
      <Wire pts={[{ x: 180, y: 60 }, { x: 180, y: 85 }]} />
      <Galvo x={180} y={98} />
      <Wire pts={[{ x: 180, y: 111 }, { x: jx, y: wy - 8 }]} />
      <path d={`M${jx},${wy - 1} l-5,-9 l10,0 Z`} fill={C.wire} />
      <Label x={jx + 12} y={wy - 14} size={11} color={C.muted} weight={700}>J</Label>
      {/* lengths */}
      <line x1={L} y1={wy + 34} x2={jx} y2={wy + 34} stroke={C.field} strokeWidth={1.4} />
      <line x1={jx} y1={wy + 34} x2={Rr} y2={wy + 34} stroke={C.current} strokeWidth={1.4} />
      <Label x={(L + jx) / 2} y={wy + 46} size={12} color={C.field} italic>l</Label>
      <Label x={(jx + Rr) / 2} y={wy + 46} size={12} color={C.current} italic>100 − l</Label>
      {/* cell */}
      <Wire pts={[{ x: L, y: wy }, { x: L, y: 232 }, { x: 140, y: 232 }]} />
      <Cell a={{ x: 140, y: 232 }} b={{ x: 220, y: 232 }} label="ε" offset={-18} plus={false} />
      <Wire pts={[{ x: 220, y: 232 }, { x: Rr, y: 232 }, { x: Rr, y: wy }]} />
      <Dot x={L} y={wy} label="A" dx={-12} dy={0} />
      <Dot x={Rr} y={wy} label="C" dx={12} dy={0} />
    </svg>
  );
}

export const NOTE_DIAGRAMS: Record<string, () => React.ReactElement> = {
  "drift": Drift,
  "vi-graphs": ViGraphs,
  "rho-t": RhoT,
  "cell-circuit": CellCircuit,
  "v-vs-i": VvsI,
  "series-parallel": SeriesParallel,
  "kirchhoff": Kirchhoff,
  "wheatstone": Wheatstone,
  "metre-bridge": MetreBridge,
};
