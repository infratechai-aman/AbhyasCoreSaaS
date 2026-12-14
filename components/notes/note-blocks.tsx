"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle, XCircle, Zap, Brain, BookOpen, Target, PenLine, CheckCircle2, Sparkles,
  Battery, Lightbulb, Thermometer, Cable, Atom, Gauge, Plug, FlaskConical, Leaf, Sun, Droplet, Magnet, Calculator, Eye, Heart,
} from "lucide-react";
import type { CalloutKind, MarkerColor, NoteBlock, PanelIcon } from "@/lib/notes/types";
import { RichText, MathBlock } from "./rich-text";
import { NOTE_DIAGRAMS } from "./diagrams";

export const MARKERS: MarkerColor[] = ["pink", "mint", "yellow", "sky", "lilac", "peach"];

/** Ink colour that goes with each marker, for titles and numbers. */
export const INK: Record<MarkerColor, string> = {
  pink: "text-pink-700", mint: "text-emerald-700", yellow: "text-amber-700",
  sky: "text-sky-700", lilac: "text-violet-700", peach: "text-orange-700",
};
const BADGE: Record<MarkerColor, string> = {
  pink: "bg-pink-500", mint: "bg-emerald-500", yellow: "bg-amber-500",
  sky: "bg-sky-500", lilac: "bg-violet-500", peach: "bg-orange-500",
};
const PAPER: Record<MarkerColor, string> = {
  pink: "bg-pink-50 border-pink-200", mint: "bg-emerald-50 border-emerald-200", yellow: "bg-amber-50 border-amber-200",
  sky: "bg-sky-50 border-sky-200", lilac: "bg-violet-50 border-violet-200", peach: "bg-orange-50 border-orange-200",
};

const ICONS: Record<PanelIcon, React.ElementType> = {
  zap: Zap, battery: Battery, bulb: Lightbulb, thermometer: Thermometer, cable: Cable, atom: Atom, gauge: Gauge,
  plug: Plug, flask: FlaskConical, leaf: Leaf, sun: Sun, droplet: Droplet, magnet: Magnet, calculator: Calculator,
  eye: Eye, heart: Heart,
};

const CALLOUT: Record<CalloutKind, { label: string; icon: React.ElementType; box: string; ink: string; tape: string }> = {
  important: { label: "Important!", icon: AlertTriangle, box: "bg-rose-50 border-rose-300", ink: "text-rose-600", tape: "#ffb3c7" },
  mistake: { label: "Common mistake", icon: XCircle, box: "bg-amber-50 border-amber-300", ink: "text-amber-700", tape: "#ffd46b" },
  trick: { label: "Exam trick", icon: Zap, box: "bg-emerald-50 border-emerald-300", ink: "text-emerald-700", tape: "#a7e8c0" },
  remember: { label: "Remember", icon: Brain, box: "bg-indigo-50 border-indigo-300", ink: "text-indigo-600", tape: "#c7c9ff" },
  syllabus: { label: "Syllabus note", icon: BookOpen, box: "bg-sky-50 border-sky-300", ink: "text-sky-700", tape: "#a8dcff" },
  pyq: { label: "How it's asked", icon: Target, box: "bg-violet-50 border-violet-300", ink: "text-violet-700", tape: "#dcc9ff" },
};

const P = "text-[16px] leading-[1.85] text-slate-800";
const WOBBLY = "rounded-[20px_10px_22px_12px/12px_20px_10px_22px]";

export function NoteBlockView({ block, figNo, accent = "yellow" }: { block: NoteBlock; figNo?: number; accent?: MarkerColor }) {
  switch (block.type) {
    case "text":
      return (
        <p className={P}>
          <RichText text={block.text} />
        </p>
      );

    case "definition":
      return (
        <div className={`nb-tape nb-tape-one relative mx-1 bg-[#fff6b8] px-5 pt-6 pb-4 shadow-[2px_4px_0_rgba(15,23,42,0.06)] ${WOBBLY} -rotate-[0.4deg]`}>
          <div className="nb-hand text-[15px] font-bold text-amber-800">Definition ✎</div>
          <div className="nb-head text-[21px] font-extrabold text-slate-900 leading-tight mt-0.5">
            <span className="notes-ul">
              <RichText text={block.term} />
            </span>
          </div>
          <p className={`${P} mt-2`}>
            <RichText text={block.text} />
          </p>
        </div>
      );

    case "formula":
      return (
        <div className={`relative border-2 border-slate-800/80 bg-white p-4 md:p-5 shadow-[4px_4px_0_rgba(79,70,229,0.18)] ${WOBBLY}`}>
          <div className="flex items-center justify-between gap-2">
            <span className={`nb-head nb-marker nb-mk-${accent} text-[15px] font-extrabold text-slate-900`}>{block.label}</span>
            <span className="nb-hand text-[14px] font-bold text-indigo-600 whitespace-nowrap">formula ★</span>
          </div>
          <MathBlock tex={block.tex} fit className="notes-formula my-2 text-slate-900 overflow-x-auto overflow-y-hidden" />
          {block.where && block.where.length > 0 && (
            <dl className="mt-2 grid gap-1.5 border-t-2 border-dashed border-slate-200 pt-3">
              {block.where.map((w, i) => (
                <div key={i} className="flex items-baseline gap-3 text-[14px]">
                  <dt className="min-w-[44px] text-slate-900">
                    <RichText text={`$${w.symbol}$`} />
                  </dt>
                  <dd className="text-slate-600 flex-1">
                    <RichText text={w.meaning} />
                  </dd>
                  {w.unit && (
                    <dd className="text-slate-500 text-[13px] whitespace-nowrap">
                      <RichText text={w.unit} />
                    </dd>
                  )}
                </div>
              ))}
            </dl>
          )}
          {block.note && (
            <p className="nb-hand mt-3 text-[16px] leading-snug text-indigo-700">
              → <RichText text={block.note} />
            </p>
          )}
        </div>
      );

    case "callout": {
      const c = CALLOUT[block.kind];
      const Icon = c.icon;
      return (
        <div className={`nb-tape nb-tape-one relative border-2 border-dashed px-4 pt-5 pb-4 ${c.box} ${WOBBLY}`} style={{ ["--tape" as string]: c.tape }}>
          <div className={`nb-hand flex items-center gap-2 text-[18px] font-bold ${c.ink}`}>
            <Icon className="h-5 w-5" aria-hidden />
            {block.title ?? c.label}
          </div>
          <p className="mt-1 text-[15.5px] leading-[1.8] text-slate-800">
            <RichText text={block.text} />
          </p>
        </div>
      );
    }

    case "list":
      return block.ordered ? (
        <ol className="space-y-3">
          {block.items.map((it, i) => (
            <li key={i} className="flex gap-3">
              <span className={`nb-hand mt-0.5 h-7 w-7 shrink-0 rounded-full ${BADGE[accent]} text-white text-[16px] font-bold flex items-center justify-center shadow-sm`}>
                {i + 1}
              </span>
              <span className={`${P} min-w-0`}>
                <RichText text={it} />
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <ul className="space-y-2.5">
          {block.items.map((it, i) => (
            <li key={i} className="flex gap-3">
              <span className={`nb-hand mt-[2px] shrink-0 text-[18px] font-bold ${INK[accent]}`}>➜</span>
              <span className={`${P} min-w-0`}>
                <RichText text={it} />
              </span>
            </li>
          ))}
        </ul>
      );

    case "table":
      return (
        <figure>
          <div className={`overflow-x-auto border-2 border-slate-800/70 bg-white ${WOBBLY}`}>
            <table className="w-full text-[14.5px]">
              <thead className="text-left">
                <tr className="border-b-2 border-slate-800/70">
                  {block.head.map((h, i) => (
                    <th key={i} className="px-4 py-2.5 whitespace-nowrap">
                      <span className={`nb-head nb-marker nb-mk-${accent} text-[14px] font-extrabold text-slate-900`}>
                        <RichText text={h} />
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((r, i) => (
                  <tr key={i} className="border-t border-dashed border-slate-300">
                    {r.map((cell, j) => (
                      <td key={j} className={`px-4 py-2.5 text-slate-700 ${j === 0 ? "font-semibold text-slate-900" : ""}`}>
                        <RichText text={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {block.caption && <figcaption className="nb-hand mt-2 text-[15px] text-slate-600">{block.caption}</figcaption>}
        </figure>
      );

    case "diagram": {
      const D = NOTE_DIAGRAMS[block.id];
      return (
        <figure className={`nb-tape relative bg-white p-3 pt-5 md:p-5 md:pt-6 shadow-[0_2px_0_rgba(15,23,42,0.05)] border border-slate-200 ${WOBBLY}`}>
          <div className="mx-auto max-w-[520px] [&>svg]:w-full [&>svg]:h-auto">
            {D ? <D /> : <div className="p-6 text-center text-sm text-rose-600">Missing diagram: {block.id}</div>}
          </div>
          <figcaption className="mt-3 text-[13.5px] text-slate-600 text-center">
            {figNo !== undefined && <span className="nb-hand text-[16px] font-bold text-indigo-600">Fig. {figNo} · </span>}
            <RichText text={block.caption} />
          </figcaption>
        </figure>
      );
    }

    case "svg":
      return (
        <figure className={`nb-tape relative bg-white p-3 pt-5 md:p-5 md:pt-6 shadow-[0_2px_0_rgba(15,23,42,0.05)] border border-slate-200 ${WOBBLY}`}>
          <div
            role="img"
            aria-label={block.alt}
            className="notes-svg -mx-2 sm:mx-auto max-w-[520px] [&>svg]:w-full [&>svg]:h-auto"
            // trusted content from data/notes, checked by scripts/notes/check-notes.js
            dangerouslySetInnerHTML={{ __html: block.svg }}
          />
          <figcaption className="mt-3 text-[13.5px] text-slate-600 text-center">
            {figNo !== undefined && <span className="nb-hand text-[16px] font-bold text-indigo-600">Fig. {figNo} · </span>}
            <RichText text={block.caption} />
          </figcaption>
        </figure>
      );

    case "image":
      return (
        <figure className={`nb-tape relative bg-white p-3 pt-5 md:p-5 md:pt-6 border border-slate-200 ${WOBBLY}`}>
          <LabelledImage block={block} />
          <figcaption className="mt-3 text-[13.5px] text-slate-600 text-center">
            {figNo !== undefined && <span className="nb-hand text-[16px] font-bold text-indigo-600">Fig. {figNo} · </span>}
            <RichText text={block.caption} />
          </figcaption>
        </figure>
      );

    case "example":
      return (
        <div className={`relative border-2 border-slate-800/80 bg-white overflow-hidden shadow-[4px_4px_0_rgba(15,23,42,0.08)] ${WOBBLY}`}>
          <div className="flex items-center gap-2 border-b-2 border-dashed border-slate-300 px-4 py-2.5 bg-[#f4f1ff]">
            <PenLine className="h-5 w-5 text-indigo-600" aria-hidden />
            <span className="nb-hand text-[19px] font-bold text-indigo-700">{block.title ?? "Solved example"}</span>
          </div>
          <div className="p-4 md:p-5 space-y-3">
            <p className="text-[15.5px] leading-[1.8] text-slate-900 font-medium">
              <span className="nb-hand mr-1 text-[17px] font-bold text-pink-600">Q.</span>
              <RichText text={block.question} />
            </p>
            <ol className="space-y-2.5">
              {block.steps.map((s, i) => (
                <li key={i} className="flex gap-3 text-[15px] leading-[1.8] text-slate-700">
                  <span className="nb-hand mt-0.5 h-6 w-6 shrink-0 rounded-full border-2 border-indigo-400 text-indigo-600 text-[14px] font-bold flex items-center justify-center">
                    {i + 1}
                  </span>
                  <span className="min-w-0">
                    <RichText text={s} />
                  </span>
                </li>
              ))}
            </ol>
            <div className={`flex items-start gap-2 border-2 border-emerald-400 bg-emerald-50 px-3 py-2.5 text-[15px] text-emerald-900 ${WOBBLY}`}>
              <CheckCircle2 className="h-5 w-5 mt-0.5 shrink-0 text-emerald-600" aria-hidden />
              <span className="min-w-0">
                <span className="nb-hand mr-1 text-[17px] font-bold text-emerald-700">Ans.</span>
                <RichText text={block.answer} />
              </span>
            </div>
          </div>
        </div>
      );

    case "mnemonic": {
      const col = block.color ?? accent;
      return (
        <div className={`nb-tape relative border-2 border-slate-800/80 nb-paper px-5 pt-7 pb-5 text-center ${WOBBLY}`}>
          <div className="nb-hand inline-flex items-center gap-1.5 text-[16px] font-bold text-slate-600">
            <Sparkles className="h-4 w-4 text-amber-500" aria-hidden /> Mnemonic · {block.title}
          </div>
          <div className="mt-2">
            <span className={`nb-head nb-marker nb-mk-${col} text-[clamp(22px,7vw,34px)] font-extrabold leading-snug [overflow-wrap:anywhere] text-slate-900`}>
              {block.key}
            </span>
          </div>
          <p className="nb-hand mt-3 text-[17px] leading-relaxed text-slate-700">
            <RichText text={block.expansion} />
          </p>
        </div>
      );
    }

    case "panels":
      return (
        <div>
          {block.title && (
            <div className="mb-3 text-center">
              <span className={`nb-head nb-marker nb-mk-${accent} text-[20px] font-extrabold text-slate-900`}>{block.title}</span>
            </div>
          )}
          <div className={`grid gap-3 ${block.items.length === 3 || block.items.length >= 5 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2"}`}>
            {block.items.map((it, i) => {
              const col = it.color ?? MARKERS[(MARKERS.indexOf(accent) + i) % MARKERS.length];
              const Icon = it.icon ? ICONS[it.icon] : null;
              return (
                <div key={i} className={`relative border-2 p-4 ${PAPER[col]} ${WOBBLY}`}>
                  <div className="flex items-start gap-2.5">
                    <span className={`nb-head h-8 w-8 shrink-0 rounded-full ${BADGE[col]} text-white text-[17px] font-extrabold flex items-center justify-center shadow-sm`}>
                      {i + 1}
                    </span>
                    <h4 className={`nb-head text-[17px] font-extrabold leading-tight pt-1 ${INK[col]}`}>
                      <RichText text={it.title} />
                    </h4>
                  </div>
                  {it.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={it.image} alt="" className="mt-3 w-full aspect-[4/3] object-cover rounded-xl border border-white shadow-sm" loading="lazy" />
                  ) : Icon ? (
                    <div className="mt-3 flex justify-center">
                      <span className="h-16 w-16 rounded-full bg-white/80 border-2 border-white shadow-sm flex items-center justify-center">
                        <Icon className={`h-8 w-8 ${INK[col]}`} aria-hidden />
                      </span>
                    </div>
                  ) : null}
                  <ul className="mt-3 space-y-1.5">
                    {it.points.map((pt, k) => (
                      <li key={k} className="flex gap-2 text-[14.5px] leading-[1.65] text-slate-800">
                        <span className={`shrink-0 font-bold ${INK[col]}`}>•</span>
                        <span className="min-w-0">
                          <RichText text={pt} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      );

    case "compare":
      return (
        <div className="grid gap-3 md:grid-cols-2">
          {[block.left, block.right].map((side, k) => {
            const col: MarkerColor = k === 0 ? "sky" : "pink";
            return (
              <div key={k} className={`border-2 p-4 ${PAPER[col]} ${WOBBLY} ${k === 0 ? "-rotate-[0.4deg]" : "rotate-[0.4deg]"}`}>
                <div className="mb-2">
                  <span className={`nb-head nb-marker nb-mk-${col} text-[18px] font-extrabold text-slate-900`}>
                    <RichText text={side.title} />
                  </span>
                </div>
                <ul className="space-y-1.5">
                  {side.points.map((pt, i) => (
                    <li key={i} className="text-[15px] leading-[1.7] text-slate-800 flex gap-2">
                      <span className={`nb-hand font-bold ${INK[col]}`}>✓</span>
                      <span className="min-w-0">
                        <RichText text={pt} />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      );
  }
}

/** Image with numbered markers drawn by code and the names listed below it (readable on any phone); while the picture is not made yet it shows a placeholder, not a broken image. */
function LabelledImage({ block }: { block: Extract<NoteBlock, { type: "image" }> }) {
  const [missing, setMissing] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // an image that failed before React hydrated never fires onError, so check once on mount
  useEffect(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth === 0) setMissing(true);
  }, []);
  if (missing)
    return (
      <div className="mx-auto flex max-w-[560px] aspect-[16/9] flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center">
        <span className="nb-hand text-[18px] font-bold text-slate-500">Diagram coming soon</span>
        <span className="text-[12.5px] text-slate-400">{block.alt}</span>
      </div>
    );
  return (
    <div className="mx-auto max-w-[560px]">
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={img} src={block.src} alt={block.alt} className="w-full h-auto rounded-xl" loading="lazy" onError={() => setMissing(true)} />
        {block.labels?.map((l, i) => (
          <span key={i} aria-hidden style={{ left: `${l.x}%`, top: `${l.y}%` }}
            className="absolute flex h-4 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-indigo-300 bg-white/90 text-[10px] font-semibold leading-none text-indigo-700 md:h-[22px] md:w-[22px] md:text-[12px]">
            {i + 1}
          </span>
        ))}
      </div>
      {block.labels && (
        <ol className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 min-[420px]:grid-cols-2">
          {block.labels.map((l, i) => (
            <li key={i} className="flex min-w-0 items-start gap-2 text-[13.5px] leading-snug text-slate-700">
              <span className="mt-px flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 text-[10.5px] font-semibold leading-none text-indigo-700">{i + 1}</span>
              <span className="min-w-0">{l.text}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
