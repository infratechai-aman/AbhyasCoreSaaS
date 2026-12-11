"use client";

import React, { useEffect, useState } from "react";
import { Languages, Loader2 } from "lucide-react";
import { QuestionDiagram } from "@/components/ui/question-diagram";
import { FormulaText } from "@/components/ui/formula-text";
import { authenticatedFetch } from "@/lib/api";

interface OptionItem {
  id: string;
  text?: string;
  image?: string;
}

interface QuestionItem {
  id?: string;
  text?: string;
  image?: string;
  images?: string[];
  options: OptionItem[];
}

interface TranslatedContent {
  text: string;
  options: Record<string, string>;
}

interface TestQuestionViewProps {
  question?: QuestionItem | null;
  questionNumber: number;
  selectedOptionId?: string;
  onSelectOption: (optionId: string) => void;
  language?: "en" | "hi";
  onLanguageChange?: (lang: "en" | "hi") => void;
}

/**
 * Shared question stem + option list renderer for student test consoles.
 * Supports instant on-demand Hindi translation cached per question.
 */
export function TestQuestionView({
  question,
  questionNumber,
  selectedOptionId,
  onSelectOption,
  language: controlledLang,
  onLanguageChange,
}: TestQuestionViewProps) {
  const [internalLang, setInternalLang] = useState<"en" | "hi">(() => {
    if (typeof window !== "undefined") {
      try {
        return sessionStorage.getItem("abhyas_exam_lang") === "hi" ? "hi" : "en";
      } catch {
        return "en";
      }
    }
    return "en";
  });
  const lang = controlledLang ?? internalLang;
  const setLang = (next: "en" | "hi") => {
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem("abhyas_exam_lang", next);
      } catch {
        // Ignore
      }
    }
    if (onLanguageChange) onLanguageChange(next);
    else setInternalLang(next);
  };

  const [translated, setTranslated] = useState<TranslatedContent | null>(null);
  const [translating, setTranslating] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);

  const qKey = question
    ? `tr_hi_${question.id || questionNumber}_${(question.text || "").slice(0, 32)}`
    : "";

  useEffect(() => {
    setTranslated(null);
    setTranslateError(null);
    if (!question || lang !== "hi") return;

    let cancelled = false;

    try {
      const cached = sessionStorage.getItem(qKey);
      if (cached) {
        setTranslated(JSON.parse(cached));
        return;
      }
    } catch {
      // Ignore storage access errors
    }

    setTranslating(true);
    authenticatedFetch("/api/exam/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: question.text || "",
        options: (question.options || []).map((o) => ({
          id: o.id,
          text: o.text || "",
        })),
      }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Translation failed");
        return json;
      })
      .then((json) => {
        if (cancelled) return;
        const entry: TranslatedContent = {
          text: json.text || question.text || "",
          options: json.options || {},
        };
        setTranslated(entry);
        try {
          sessionStorage.setItem(qKey, JSON.stringify(entry));
        } catch {
          // Ignore quota issues
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setTranslateError(err?.message || "Hindi unavailable");
        }
      })
      .finally(() => {
        if (!cancelled) setTranslating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [lang, qKey, question]);

  if (!question) return null;

  const displayText =
    lang === "hi" && translated?.text
      ? translated.text
      : question.text || (question.image ? "Refer to the diagram below:" : "");

  return (
    <>
      <div className="flex items-center justify-end gap-2 mb-3">
        {translateError && lang === "hi" && (
          <span className="text-[11px] font-semibold text-rose-500">{translateError}</span>
        )}
        <div
          className="inline-flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5 text-[11px] font-bold"
          title="Switch question language (English / Hindi)"
        >
          <span className="px-1.5 text-slate-400 flex items-center">
            {translating ? (
              <Loader2 className="w-3 h-3 animate-spin text-indigo-600" />
            ) : (
              <Languages className="w-3.5 h-3.5" />
            )}
          </span>
          <button
            type="button"
            onClick={() => setLang("en")}
            className={`min-h-[44px] sm:min-h-[28px] min-w-[44px] sm:min-w-0 px-2.5 py-1 rounded-md transition-colors ${
              lang === "en"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setLang("hi")}
            className={`min-h-[44px] sm:min-h-[28px] min-w-[44px] sm:min-w-0 px-2.5 py-1 rounded-md transition-colors ${
              lang === "hi"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            हिंदी
          </button>
        </div>
      </div>

      <div className="text-[15px] md:text-[17px] leading-relaxed text-slate-800 font-medium mb-6 md:mb-10 pb-6 border-b border-slate-100">
        <div className="whitespace-pre-line break-words">
          <span className="mr-3 text-indigo-300 font-bold">Q.</span>
          <FormulaText text={displayText} />
        </div>
        <QuestionDiagram
          image={question.image}
          images={question.images}
          variant="question"
          alt={`Question ${questionNumber} diagram`}
        />
      </div>

      <div className="space-y-3">
        {(question.options || []).map((opt) => {
          const isSelected = selectedOptionId === opt.id;
          const displayOptText =
            lang === "hi" && translated?.options?.[opt.id]
              ? translated.options[opt.id]
              : opt.text;
          return (
            <div
              key={opt.id}
              onClick={() => onSelectOption(opt.id)}
              className={`group relative flex items-center p-3 md:p-4 rounded-xl md:rounded-2xl border-2 cursor-pointer transition-all ${
                isSelected
                  ? "border-indigo-600 bg-indigo-50/50 shadow-sm"
                  : "border-slate-200 hover:border-indigo-300 hover:bg-slate-50"
              }`}
            >
              <div
                className={`w-7 h-7 md:w-8 md:h-8 rounded-full border-2 flex items-center justify-center text-[12px] md:text-[13px] font-bold transition-colors mr-3 md:mr-4 shrink-0 ${
                  isSelected
                    ? "bg-indigo-600 border-indigo-600 text-white"
                    : "border-slate-300 text-slate-500 group-hover:border-indigo-400"
                }`}
              >
                {opt.id}
              </div>
              <div
                className={`flex-1 min-w-0 text-[14px] md:text-[15px] font-medium leading-relaxed ${
                  isSelected ? "text-indigo-900" : "text-slate-700"
                }`}
              >
                {displayOptText && <div className="whitespace-pre-line break-words"><FormulaText text={displayOptText} /></div>}
                <QuestionDiagram
                  image={opt.image}
                  variant="option"
                  alt={`Option ${opt.id} diagram`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
