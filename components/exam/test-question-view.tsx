"use client";

import React from "react";
import { QuestionDiagram } from "@/components/ui/question-diagram";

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

interface TestQuestionViewProps {
  question?: QuestionItem | null;
  questionNumber: number;
  selectedOptionId?: string;
  onSelectOption: (optionId: string) => void;
}

/**
 * Shared question stem + option list renderer for student test consoles.
 */
export function TestQuestionView({
  question,
  questionNumber,
  selectedOptionId,
  onSelectOption,
}: TestQuestionViewProps) {
  if (!question) return null;

  return (
    <>
      <div className="text-[15px] md:text-[17px] leading-relaxed text-slate-800 font-medium mb-6 md:mb-10 pb-6 border-b border-slate-100">
        <div>
          <span className="mr-3 text-indigo-300 font-bold">Q.</span>
          {question.text || (question.image ? "Refer to the diagram below:" : "")}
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
                {opt.text && <div>{opt.text}</div>}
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
