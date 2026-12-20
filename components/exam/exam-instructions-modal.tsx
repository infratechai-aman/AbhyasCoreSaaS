"use client";

import type { PaperRules } from "@/lib/neet-paper";
import { usePremium } from "@/lib/hooks/usePremium";
import { useState } from "react";
import { ArrowRight, CheckCircle2, FileText, Info, X } from "lucide-react";

export interface ExamInstructionsSection {
  name: string;
  count: number;
}

interface ExamInstructionsModalProps {
  isOpen: boolean;
  onStart: () => void;
  onCancel?: () => void;
  examTitle: string;
  examLabel?: string;
  paperRules?: PaperRules;
  questionCount: number;
  durationMinutes: number;
  sections?: ExamInstructionsSection[];
}

const STEPS = [
  { id: 1, label: "General Instructions" },
  { id: 2, label: "Exam Pattern" },
  { id: 3, label: "Navigation" },
  { id: 4, label: "Marking Scheme" },
  { id: 5, label: "Important Points" },
] as const;

export function ExamInstructionsModal({
  isOpen,
  onStart,
  onCancel,
  examTitle,
  examLabel = "Computer-Based Test",
  paperRules,
  questionCount,
  durationMinutes,
  sections = [],
}: ExamInstructionsModalProps) {
  const [activeStep, setActiveStep] = useState<number>(1);
  const [acknowledged, setAcknowledged] = useState(false);

  const { isPro } = usePremium();
  if (!isOpen) return null;

  const hours = Math.floor(durationMinutes / 60);
  const minsRemainder = durationMinutes % 60;
  const durationLabel =
    hours > 0
      ? minsRemainder > 0
        ? `${hours} hour${hours > 1 ? "s" : ""} ${minsRemainder} mins (${durationMinutes} minutes)`
        : `${hours} hour${hours > 1 ? "s" : ""} (${durationMinutes} minutes)`
      : `${durationMinutes} minutes`;

  const effectiveSections =
    sections.length > 0
      ? sections.filter((s) => s.name !== "Mixed")
      : [];

  const subjectsSummary =
    effectiveSections.length > 0
      ? ` (${effectiveSections.map((s) => s.name).join(", ")})`
      : "";

  const maxMarks = paperRules?.maxScore ?? questionCount * 4;
  const specialFormat = paperRules && questionCount !== 180;
  const formatNotice = specialFormat && (
    <div className="mb-4 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-sm leading-6 text-indigo-950">
      <strong className="block">{questionCount} questions · Final score out of {maxMarks}</strong>
      {questionCount > paperRules.attemptLimit
        ? "Choose any 180 of the 200 questions. The other 20 are optional and won’t count as skipped. To switch questions at the limit, clear a previous answer first."
        : "This AIPMT Mains paper originally had 120 questions. Attempt all 120. Your raw score (+4 correct, −1 wrong, 0 blank) out of 480 is multiplied by 1.5 for a final score out of 720."}
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="exam-instructions-heading"
      className="fixed inset-0 z-[90] bg-slate-950/65 sm:backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-4xl bg-white rounded-t-[28px] sm:rounded-2xl shadow-2xl border border-slate-200/80 overflow-hidden flex flex-col max-h-[calc(100dvh-var(--safe-top)-12px)] sm:max-h-[92dvh] animate-sheet-up sm:animate-rise-in pb-[env(safe-area-inset-bottom,0px)] sm:pb-0">
        {/* Top Royal Blue Header */}
        <div className="bg-gradient-to-r from-[#0d245d] via-[#13388f] to-[#1a47b8] px-5 sm:px-7 py-4 sm:py-5 text-white flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0 mt-0.5">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="exam-instructions-heading"
                  className="text-[20px] sm:text-[22px] font-display font-bold tracking-tight leading-tight"
                >
                  Instructions
                </h2>
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 text-blue-100 truncate max-w-[260px]">
                  {examTitle}
                </span>
              </div>
              <p className="text-[12px] sm:text-[13px] text-blue-100/90 mt-1">
                Please read the following instructions carefully before starting the exam.
              </p>
            </div>
          </div>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close instructions and return"
              className="min-w-[44px] min-h-[44px] p-2 rounded-lg flex items-center justify-center text-blue-100 hover:text-white hover:bg-white/15 transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Main 2-Column Body */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {/* Left Step Sidebar */}
          <nav
            aria-label="Instruction sections"
            className="md:w-64 bg-slate-50/90 border-b md:border-b-0 md:border-r border-slate-200 p-3 md:p-5 flex md:flex-col gap-2 overflow-x-auto shrink-0"
          >
            {STEPS.map((step) => {
              const isActive = activeStep === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveStep(step.id)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-[13px] font-semibold transition-all shrink-0 ${
                    isActive
                      ? "bg-blue-50 text-blue-700 border border-blue-200 shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 border border-transparent"
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                      isActive
                        ? "bg-blue-600 text-white"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {step.id}
                  </span>
                  <span className="whitespace-nowrap">{step.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Detailed Instructions Area */}
          <div key={activeStep} className="flex-1 min-h-0 min-w-0 p-4 sm:p-7 overflow-y-auto overscroll-contain flex flex-col justify-between gap-5">
            <div>
              {activeStep !== 3 && formatNotice}
              {activeStep === 1 && (
                <div>
                  <h3 className="text-[17px] font-bold text-slate-900 border-l-4 border-blue-600 pl-3 mb-4">
                    General Instructions
                  </h3>
                  <ol className="space-y-2.5 text-[13px] sm:text-[14px] text-slate-700 leading-relaxed list-decimal pl-5">
                    <li>
                      This is a computer-based test (CBT) for{" "}
                      <span className="font-semibold text-slate-900">{examTitle}</span> ({examLabel}).
                    </li>
                    <li>
                      The total duration of the exam is{" "}
                      <span className="font-semibold text-slate-900">{durationLabel}</span>. The countdown clock starts when you click &ldquo;Start Exam&rdquo;.
                    </li>
                    <li>
                      The paper consists of{" "}
                      <span className="font-semibold text-slate-900">{questionCount} questions</span>
                      {subjectsSummary}.
                    </li>
                    <li>All questions carry equal marks (+4 for each correct answer).</li>
                    <li>There is a negative marking of 1 mark (-1) for each incorrect response.</li>
                    <li>You can review, clear, or change your saved answers anytime before submitting.</li>
                    <li>Do not refresh the page or close the browser tab while the test is running.</li>
                    <li>Any unfair means or switching/tampering with the session may void the attempt.</li>
                  </ol>
                </div>
              )}

              {activeStep === 2 && (
                <div>
                  <h3 className="text-[17px] font-bold text-slate-900 border-l-4 border-blue-600 pl-3 mb-4">
                    Exam Pattern
                  </h3>
                  <p className="text-[13px] text-slate-600 mb-4">
                    Structure of <span className="font-semibold text-slate-800">{examTitle}</span>:
                  </p>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-[13px] [&_td]:px-2 [&_th]:px-2">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] tracking-wider">
                        <tr>
                          <th className="px-4 py-3 font-bold">Section / Subject</th>
                          <th className="px-4 py-3 font-bold text-right">Questions</th>
                          <th className="px-4 py-3 font-bold text-right">{specialFormat ? "Scoring" : "Max Marks"}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {effectiveSections.length > 0 ? (
                          effectiveSections.map((sec) => (
                            <tr key={sec.name} className="bg-white">
                              <td className="px-4 py-3 font-semibold text-slate-800">{sec.name}</td>
                              <td className="px-4 py-3 text-right text-slate-600 font-medium">{sec.count}</td>
                              <td className="px-4 py-3 text-right text-slate-800 font-bold">{specialFormat ? "+4 / −1" : sec.count * 4}</td>
                            </tr>
                          ))
                        ) : (
                          <tr className="bg-white">
                            <td className="px-4 py-3 font-semibold text-slate-800">{examLabel}</td>
                            <td className="px-4 py-3 text-right text-slate-600 font-medium">{questionCount}</td>
                            <td className="px-4 py-3 text-right text-slate-800 font-bold">{maxMarks}</td>
                          </tr>
                        )}
                        <tr className="bg-blue-50/60 font-bold text-slate-900">
                          <td className="px-4 py-3">Total</td>
                          <td className="px-4 py-3 text-right">{questionCount}</td>
                          <td className="px-4 py-3 text-right text-blue-700">{maxMarks} Marks</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeStep === 3 && (
                <div>
                  <h3 className="text-[17px] font-bold text-slate-900 border-l-4 border-blue-600 pl-3 mb-4">
                    Navigation &amp; Question Palette
                  </h3>
                  <p className="text-[13px] text-slate-600 mb-4">
                    Use the section tabs above the question panel or click any numbered tile in the Question Palette to jump directly.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                    <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                      <span className="w-7 h-7 rounded-md bg-emerald-500 text-white text-xs font-bold flex items-center justify-center shrink-0">1</span>
                      <div className="text-[12px]">
                        <div className="font-bold text-slate-800">Answered</div>
                        <div className="text-slate-500">Saved and counted in grading</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                      <span className="w-7 h-7 rounded-md bg-rose-500 text-white text-xs font-bold flex items-center justify-center shrink-0">2</span>
                      <div className="text-[12px]">
                        <div className="font-bold text-slate-800">Not Answered</div>
                        <div className="text-slate-500">Visited without saving an option</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                      <span className="w-7 h-7 rounded-md bg-slate-100 border border-slate-300 text-slate-600 text-xs font-bold flex items-center justify-center shrink-0">3</span>
                      <div className="text-[12px]">
                        <div className="font-bold text-slate-800">Not Visited</div>
                        <div className="text-slate-500">Question has not been opened yet</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                      <span className="w-7 h-7 rounded-md bg-indigo-500 text-white text-xs font-bold flex items-center justify-center shrink-0">4</span>
                      <div className="text-[12px]">
                        <div className="font-bold text-slate-800">Marked for Review</div>
                        <div className="text-slate-500">Flagged to revisit before Submit</div>
                      </div>
                    </div>
                  </div>
                  <p className="text-[12px] text-slate-500">
                    Controls: Use <span className="font-semibold text-slate-700">Save &amp; Next</span> to save your selection and advance, <span className="font-semibold text-slate-700">Prev</span> to revisit the previous question, <span className="font-semibold text-slate-700">Clear</span> to deselect an option, and <span className="font-semibold text-slate-700">Review</span> to flag for later.
                  </p>
                </div>
              )}

              {activeStep === 4 && (
                <div>
                  <h3 className="text-[17px] font-bold text-slate-900 border-l-4 border-blue-600 pl-3 mb-4">
                    Marking Scheme
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
                      <div className="text-[24px] font-display font-bold text-emerald-700">+4</div>
                      <div className="text-[12px] font-bold text-emerald-800 uppercase tracking-wider mt-1">Correct Answer</div>
                    </div>
                    <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-center">
                      <div className="text-[24px] font-display font-bold text-rose-600">-1</div>
                      <div className="text-[12px] font-bold text-rose-700 uppercase tracking-wider mt-1">Wrong Answer</div>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-100 border border-slate-200 text-center">
                      <div className="text-[24px] font-display font-bold text-slate-700">0</div>
                      <div className="text-[12px] font-bold text-slate-600 uppercase tracking-wider mt-1">Unattempted</div>
                    </div>
                  </div>
                  <p className="text-[13px] text-slate-600 leading-relaxed">
                    Each correct answer earns 4 raw marks. The final score is out of <strong>{maxMarks}</strong>. Only one option should be marked per question. Leaving a question blank or using Clear avoids the -1 penalty.
                  </p>
                </div>
              )}

              {activeStep === 5 && (
                <div>
                  <h3 className="text-[17px] font-bold text-slate-900 border-l-4 border-blue-600 pl-3 mb-4">
                    Important Points
                  </h3>
                  <ul className="space-y-3 text-[13px] sm:text-[14px] text-slate-700 leading-relaxed">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-1" />
                      <span>The test automatically submits when the countdown reaches <span className="font-semibold">00:00</span>.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-1" />
                      <span>Click on any physics, chemistry, biology, or math diagram to inspect it in full-screen zoom.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-1" />
                      <span>Detailed official answer keys, explanations, accuracy, and time taken open immediately after submission.</span>
                    </li>
                  </ul>
                  <label className="mt-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acknowledged}
                      onChange={(e) => setAcknowledged(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-[12px] sm:text-[13px] text-slate-700 font-medium">
                      I have read and understood all exam instructions, navigation rules, and the +4 / -1 marking scheme.
                    </span>
                  </label>
                </div>
              )}
            </div>

            {/* Bottom Callout + CTA Footer */}
            <div className="pt-2 border-t border-slate-100">
              <div className="bg-blue-50/90 border border-blue-200/80 rounded-xl px-4 py-3 flex items-start gap-3 mb-4">
                <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Info className="w-3.5 h-3.5" />
                </div>
                <div className="text-[13px] leading-snug">
                  <div className="font-bold text-slate-900">
                    Click on &lsquo;Start Exam&rsquo; to begin the test.
                  </div>
                  <div className="text-slate-600 mt-0.5">All the best!</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {activeStep > 1 && (
                    <button
                      type="button"
                      onClick={() => setActiveStep((s) => Math.max(1, s - 1))}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-[13px] font-semibold transition-colors"
                    >
                      Previous
                    </button>
                  )}
                  {activeStep < STEPS.length && (
                    <button
                      type="button"
                      onClick={() => setActiveStep((s) => Math.min(STEPS.length, s + 1))}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-blue-200 bg-blue-50/60 text-blue-700 hover:bg-blue-100 text-[13px] font-semibold transition-colors"
                    >
                      Next Section
                    </button>
                  )}
                </div>

                {!acknowledged && (
                  <span className="w-full text-[12px] text-slate-500 sm:w-auto sm:ml-auto">
                    Tick the declaration in the last section to begin.
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => (acknowledged ? onStart() : setActiveStep(STEPS.length))}
                  className={`${acknowledged ? "" : "opacity-60"} min-h-[44px] px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[14px] font-bold shadow-lg shadow-blue-600/25 flex items-center gap-2 transition-all ml-auto`}
                >
                  <span>{isPro ? "Start Exam" : "Start my 1 free test"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
