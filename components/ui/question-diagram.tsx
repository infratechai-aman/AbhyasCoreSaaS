"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ZoomIn, X, ImageOff } from "lucide-react";

type DiagramVariant = "question" | "option" | "explanation" | "compact";

interface QuestionDiagramProps {
  image?: string;
  images?: string[];
  alt?: string;
  variant?: DiagramVariant;
  className?: string;
}

/**
 * Renders question, option, or explanation diagrams with clean framing,
 * fallback handling, and a click-to-zoom lightbox.
 */
export function QuestionDiagram({
  image,
  images,
  alt = "Question diagram",
  variant = "question",
  className = "",
}: QuestionDiagramProps) {
  const [zoomSrc, setZoomSrc] = useState<string | null>(null);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});

  const resolvedImages = React.useMemo(() => {
    const list: string[] = [];
    if (image && !list.includes(image)) list.push(image);
    if (Array.isArray(images)) {
      images.forEach((src) => {
        if (src && !list.includes(src)) list.push(src);
      });
    }
    return list;
  }, [image, images]);

  useEffect(() => {
    if (!zoomSrc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomSrc(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [zoomSrc]);

  if (resolvedImages.length === 0) return null;

  const isOption = variant === "option";
  const maxHeightClass =
    variant === "option"
      ? "max-h-[120px] md:max-h-[145px]"
      : variant === "compact"
      ? "max-h-[150px]"
      : variant === "explanation"
      ? "max-h-[210px] md:max-h-[240px]"
      : "max-h-[260px] md:max-h-[320px]";

  const containerLayout =
    resolvedImages.length > 1 && !isOption
      ? "grid grid-cols-1 sm:grid-cols-2 gap-3"
      : "flex flex-wrap gap-2.5";

  return (
    <>
      <span
        className={`${containerLayout} ${
          isOption ? "mt-2 block" : "mt-3 mb-1 block"
        } ${className}`}
      >
        {resolvedImages.map((src, idx) => {
          const isFailed = Boolean(failedSrcs[src]);
          const figureAlt =
            resolvedImages.length > 1 ? `${alt} (${idx + 1})` : alt;

          if (isFailed) {
            return (
              <span
                key={`${src}-${idx}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-400 text-[12px] font-medium"
              >
                <ImageOff className="w-4 h-4 shrink-0" />
                Diagram unavailable
              </span>
            );
          }

          if (isOption) {
            // Option rows may be <button>; avoid nested <button> elements.
            return (
              <span
                key={`${src}-${idx}`}
                className="relative inline-flex items-center justify-center rounded-xl border border-slate-200/90 bg-white p-2 shadow-sm max-w-[260px]"
              >
                <img
                  src={src}
                  alt={figureAlt}
                  loading="lazy"
                  draggable={false}
                  onContextMenu={(e) => e.preventDefault()}
                  onError={() =>
                    setFailedSrcs((prev) => ({ ...prev, [src]: true }))
                  }
                  className={`${maxHeightClass} w-auto max-w-full object-contain select-none rounded-md`}
                />
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Zoom diagram"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setZoomSrc(src);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.stopPropagation();
                      e.preventDefault();
                      setZoomSrc(src);
                    }
                  }}
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-lg bg-slate-900/75 text-white flex items-center justify-center opacity-80 hover:opacity-100 transition-opacity cursor-zoom-in"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </span>
              </span>
            );
          }

          return (
            <button
              key={`${src}-${idx}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomSrc(src);
              }}
              aria-label={`Enlarge ${figureAlt}`}
              className="group relative inline-flex flex-col items-center justify-center rounded-xl border border-slate-200/90 bg-white p-2.5 md:p-3 shadow-sm hover:border-indigo-300 hover:shadow-md transition-all cursor-zoom-in max-w-full text-left"
            >
              <img
                src={src}
                alt={figureAlt}
                loading="lazy"
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                onError={() =>
                  setFailedSrcs((prev) => ({ ...prev, [src]: true }))
                }
                className={`${maxHeightClass} w-auto max-w-full object-contain select-none rounded-md`}
              />
              <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-indigo-600 transition-colors">
                <ZoomIn className="w-3 h-3" />
                Click to zoom
              </span>
            </button>
          );
        })}
      </span>

      {zoomSrc && typeof document !== "undefined" && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged diagram"
          onClick={(e) => {
            e.stopPropagation();
            setZoomSrc(null);
          }}
          className="fixed inset-0 z-[200] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 md:p-8 cursor-zoom-out"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full max-h-[90vh] bg-white rounded-2xl p-4 md:p-6 shadow-2xl flex flex-col items-center justify-center cursor-default"
          >
            <button
              type="button"
              aria-label="Close diagram preview"
              onClick={() => setZoomSrc(null)}
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={zoomSrc}
              alt={alt}
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              className="max-h-[80vh] w-auto max-w-full object-contain select-none rounded-lg"
            />
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
