"use client";

import { AccessDialog } from "@/components/access-dialog";
import React, { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2, XCircle, ChevronDown, ChevronUp,
  Trophy, Target, Clock, Zap, RotateCcw, LayoutDashboard,
  TrendingUp, AlertCircle, BookOpen, Download, Users, Dumbbell, ChevronLeft
} from "lucide-react";
import { LineChart, Line, XAxis, Tooltip, ResponsiveContainer, YAxis, AreaChart, Area, PieChart, Pie, Cell } from "recharts";
// html2canvas and jspdf are loaded dynamically on demand (see downloadReport)
// to avoid adding ~300kB to the initial page bundle.
import { useAuth } from "@/lib/auth-context";
import { getTestResultById, getUserTestHistory } from "@/lib/firebase-service";
import { QuestionDiagram } from "@/components/ui/question-diagram";
import { computeExamDiagnostics } from "@/lib/exam-diagnostics";
import { formatStopwatch } from "@/lib/exam-draft";
import { FormulaText } from "@/components/ui/formula-text";
import { estimateFromPercentage } from "@/lib/percentile";

interface Question {
  id: string;
  text: string;
  image?: string;
  images?: string[];
  options: { id: string; text: string; image?: string }[];
  answer: string;
  explanation: string;
  explanationImage?: string;
  difficulty: string;
  subject?: string;
  inferredSubject?: string;
  chapterSource?: string;
  paperTitle?: string;
}

interface ResultData {
  chapterName: string;
  subject: string;
  questions: Question[];
  answers: Record<string, string>;
  questionTimes?: Record<string, number>;
  timeTaken: number;
  attemptLimit?: number;
  totalScore?: number;
  rawScore?: number;
  maxScore?: number;
}

export default function TestResultsPage() {
  const params = useParams();
  const router = useRouter();
  const { user, userData } = useAuth();
  const [data, setData] = useState<ResultData | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [expandedQ, setExpandedQ] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<"all" | "correct" | "wrong" | "unattempted">("all");
  const [showTrial, setShowTrial] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    async function fetchResult() {
      const stored = localStorage.getItem(`test_results_${params.chapterId}`);
      if (stored) {
        const result = JSON.parse(stored);
        setData(result);
        if (result.resultId && sessionStorage.getItem("freeTestResult") === result.resultId) {
          sessionStorage.removeItem("freeTestResult");
          setShowTrial(true);
        }
      } else {
        const dbResult = await getTestResultById(params.chapterId as string) as any;
        if (dbResult && dbResult.questions) {
          setData(dbResult);
        } else {
          router.push("/dashboard/repository");
        }
      }

      if (user) {
        const userHist = await getUserTestHistory(user.uid, 6);
        if (userHist) {
          let formatted = [...userHist].reverse().map((h: any, i: number) => ({
            name: `Test ${i + 1}`,
            score: h.accuracy || Math.round((h.correctCount / (h.correctCount + h.wrongCount)) * 100) || 0
          })).slice(-6);

          if (formatted.length === 1) {
            formatted.unshift({ name: "Start", score: 0 });
          }

          setHistory(formatted.length > 0 ? formatted : [{ name: "Start", score: 0 }, { name: "Test 1", score: 0 }]);
        }
      }
    }
    fetchResult();
  }, [params.chapterId, router, user]);

  if (!data) {
    return (
      <div className="min-h-screen bg-[#fafafc] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-500 font-medium font-display">Analyzing Performance...</p>
        </div>
      </div>
    );
  }

  const { questions, answers, questionTimes, chapterName, subject, timeTaken } = data;
  // Retain the entire paper for review. Optional blanks have no penalty.
  const total = data.attemptLimit ?? questions.length;
  const optionalCount = questions.length - total;
  const optionalIds = new Set(optionalCount > 0
    ? questions.filter(q => !answers[q.id]).slice(-optionalCount).map(q => q.id)
    : []);
  const scoredQuestions = questions.filter(q => !optionalIds.has(q.id));
  const questionNumbers = new Map(questions.map((q, i) => [q.id, i + 1]));
  const diagnostics = computeExamDiagnostics({
    questions: scoredQuestions,
    answers,
    questionTimes,
    subjectFallback: subject,
  });
  const correct = questions.filter(q => answers[q.id] === q.answer).length;
  const wrong = questions.filter(q => answers[q.id] && answers[q.id] !== q.answer).length;
  const unattempted = total - correct - wrong;
  const score = data.totalScore ?? (correct * 4 - wrong);
  const maxScore = data.maxScore ?? (total * 4);
  const percentage = Math.max(0, Math.round((score / maxScore) * 100));
  const accuracy = total - unattempted > 0 ? Math.round((correct / (total - unattempted)) * 100) : 0;
  const attempted = total - unattempted;

  // Treat the test's percentage score as if it were the same percentage on the real paper
  // (300 marks for JEE Main, 720 marks for NEET UG), then linearly interpolate real
  // published 2025 anchors from lib/percentile.ts.
  const percentileEstimate = estimateFromPercentage(percentage, userData?.targetExam);
  const candidatePool = percentileEstimate.candidatePool;
  const estPercentile = percentileEstimate.percentile;
  const estRank = percentileEstimate.rank;
  const headline =
    attempted === 0 ? "No answers submitted" : percentage >= 70 ? "Excellent work" : percentage >= 40 ? "Good attempt" : "Keep practising";
  const subline =
    attempted === 0
      ? "Attempt a few questions next time so we can analyse your performance."
      : `You attempted ${attempted} of ${total} questions with ${accuracy}% accuracy.`;

  // FIX: timeTaken is seconds spent, no need to subtract from 3600 anymore
  const timeMins = Math.floor(timeTaken / 60);
  const timeSecs = timeTaken % 60;

  // Compute real difficulty breakdown instead of Math.random()
  const difficultyBreakdown = (() => {
    const groups: Record<string, { correct: number; total: number }> = {
      Easy: { correct: 0, total: 0 },
      Medium: { correct: 0, total: 0 },
      Hard: { correct: 0, total: 0 },
    };
    scoredQuestions.forEach(q => {
      const d = (q.difficulty || 'medium').toLowerCase();
      const key = d === 'easy' ? 'Easy' : d === 'hard' ? 'Hard' : 'Medium';
      groups[key].total++;
      if (answers[q.id] === q.answer) groups[key].correct++;
    });
    return groups;
  })();

  // Compute dynamic strengths and weaknesses from difficulty performance
  const dynamicInsights = (() => {
    const strengths: string[] = [];
    const weaknesses: string[] = [];
    const easyAcc = difficultyBreakdown.Easy.total > 0 ? difficultyBreakdown.Easy.correct / difficultyBreakdown.Easy.total : 0;
    const medAcc = difficultyBreakdown.Medium.total > 0 ? difficultyBreakdown.Medium.correct / difficultyBreakdown.Medium.total : 0;
    const hardAcc = difficultyBreakdown.Hard.total > 0 ? difficultyBreakdown.Hard.correct / difficultyBreakdown.Hard.total : 0;
    if (easyAcc >= 0.7) strengths.push('Strong fundamentals (easy questions)');
    else if (easyAcc < 0.5 && difficultyBreakdown.Easy.total > 0) weaknesses.push('Revise basic concepts (easy questions)');
    if (medAcc >= 0.6) strengths.push('Good application skills (medium questions)');
    else if (medAcc < 0.4 && difficultyBreakdown.Medium.total > 0) weaknesses.push('Practice application-level problems');
    if (hardAcc >= 0.5) strengths.push('Excellent problem-solving (hard questions)');
    else if (hardAcc < 0.3 && difficultyBreakdown.Hard.total > 0) weaknesses.push('Focus on advanced/hard problems');
    if (unattempted === 0) strengths.push('Full attempt rate — no questions skipped');
    else if (unattempted > total * 0.3) weaknesses.push('Too many skipped — work on time management');
    if (accuracy >= 80) strengths.push('High accuracy under exam conditions');
    else if (wrong > correct && total - unattempted > 0) weaknesses.push('Reduce guessing — negative marking is costly');
    if (strengths.length === 0) strengths.push('Consistent attempt across difficulty levels');
    if (weaknesses.length === 0) weaknesses.push('Overall strong — keep refining edge cases');
    return { strengths, weaknesses };
  })();

  const filteredQs = questions.filter(q => {
    if (filterMode === "correct") return answers[q.id] === q.answer;
    if (filterMode === "wrong") return answers[q.id] && answers[q.id] !== q.answer;
    if (filterMode === "unattempted") return !answers[q.id] && !optionalIds.has(q.id);
    return true;
  });

  const getScoreColor = () => percentage >= 70 ? "text-emerald-500" : percentage >= 40 ? "text-amber-500" : "text-rose-500";
  const getScoreStroke = () => percentage >= 70 ? "#10b981" : percentage >= 40 ? "#f59e0b" : "#f43f5e";

  const downloadReport = async () => {
    const element = document.getElementById("report-dashboard");
    if (!element) return;
    setIsDownloading(true);
    try {
      // Dynamic import to avoid loading ~300kB on initial page load
      const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
        import("html2canvas"),
        import("jspdf"),
      ]);
      const canvas = await html2canvas(element, { scale: 2, backgroundColor: "#fafafc" });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF("p", "mm", "a4");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
      pdf.save(`AbhyasCore_Report_${chapterName.replace(/\s+/g, '_')}.pdf`);
    } catch (e) {
      console.error(e);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--app-bg)] md:bg-[#fafafc] font-sans pb-[calc(env(safe-area-inset-bottom,0px)+96px)] md:pb-20">
      {showTrial && <AccessDialog kind="result" onClose={() => setShowTrial(false)} />}
      <header className="bg-slate-900 text-white px-4 md:px-8 pt-[calc(env(safe-area-inset-top,0px)+12px)] md:pt-5 pb-4 md:pb-5 md:static sticky top-0 z-30">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/dashboard" aria-label="Back to dashboard" className="tap md:hidden -ml-1 h-11 w-11 shrink-0 rounded-full flex items-center justify-center text-white/90 active:bg-white/10">
              <ChevronLeft className="w-6 h-6" />
            </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-indigo-300 text-[11px] font-bold uppercase tracking-widest mb-1">
              <BookOpen className="w-3.5 h-3.5" /> Performance Report
            </div>
            <h1 className="font-display text-[18px] md:text-[20px] font-bold truncate">{chapterName}</h1>
          </div>
          </div>
          {/* Actions: inline on desktop, a fixed bottom bar on phones */}
          <div className="fixed md:static inset-x-0 bottom-0 z-40 md:z-auto flex gap-2 md:gap-3 px-4 md:px-0 pt-3 md:pt-0 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] md:pb-0 bg-white/90 md:bg-transparent backdrop-blur-xl md:backdrop-blur-none border-t border-slate-200 md:border-0">
            <button
              onClick={downloadReport}
              disabled={isDownloading}
              className="tap flex-1 md:flex-none justify-center flex items-center gap-2 px-5 h-12 md:h-auto md:py-2.5 rounded-2xl md:rounded-xl border border-slate-200 md:border-white/10 bg-white md:bg-white/5 hover:bg-white/10 text-slate-800 md:text-white font-semibold md:font-bold text-[14px] md:text-[13px] transition-colors"
            >
              {isDownloading ? <div className="w-4 h-4 border-2 border-slate-300 md:border-white/30 border-t-current rounded-full animate-spin" /> : <Download className="w-4 h-4" />}
              {isDownloading ? "Generating…" : <><span className="md:hidden">Report PDF</span><span className="hidden md:inline">Download Report</span></>}
            </button>
            <Link href="/dashboard" className="flex-1 md:flex-none">
              <button className="tap w-full justify-center flex items-center gap-2 px-5 h-12 md:h-auto md:py-2.5 rounded-2xl md:rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold md:font-bold text-[14px] md:text-[13px] transition-colors shadow-lg">
                <LayoutDashboard className="w-4 h-4" /> Dashboard
              </button>
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-4 md:py-8" id="report-dashboard">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">

          {/* Main Dashboard Card */}
          <div className="lg:col-span-8 bg-white rounded-[24px] border border-slate-200/60 p-5 md:p-8 shadow-[0_8px_30px_rgba(0,0,0,0.04)] relative overflow-hidden">
            <div className="flex flex-col md:flex-row gap-8 items-center mb-8">

              {/* Score Arc */}
              <div className="relative w-48 h-48 shrink-0 flex flex-col items-center justify-center">
                <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 120 120">
                  <circle cx="60" cy="60" r="46" fill="none" stroke="#eef2ff" strokeWidth="16" />
                  <circle
                    cx="60" cy="60" r="46" fill="none"
                    stroke="url(#scoreGradient)"
                    opacity={percentage > 0 ? 1 : 0}
                    strokeWidth="16" strokeLinecap={percentage >= 8 ? "round" : "butt"}
                    strokeDasharray={`${2 * Math.PI * 46}`}
                    strokeDashoffset={`${2 * Math.PI * 46 * (1 - percentage / 100)}`}
                    className="transition-all duration-1000 ease-out"
                  />
                  <defs>
                    <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#4f46e5" />
                      <stop offset="100%" stopColor="#8b5cf6" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="text-center z-10 flex flex-col items-center justify-center w-[96px] h-[96px] bg-white rounded-full shadow-[0_2px_12px_rgba(0,0,0,0.06)] border border-slate-50 absolute">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-tight mb-0.5">SCORE</div>
                  <div className="font-display text-[30px] font-bold text-slate-900 leading-none tracking-tight">{score}</div>
                  <div className="text-[11px] text-slate-400 font-bold mt-0.5">/ {maxScore}</div>
                </div>
                <div className="absolute -bottom-1 bg-indigo-600 text-white text-[11px] font-bold px-5 py-1.5 rounded-full shadow-lg border-[3px] border-white z-20">
                  {percentage}% Score
                </div>
              </div>

              <div className="flex-1 w-full flex flex-col justify-center">
                <div className="mb-6 text-center md:text-left">
                  <h2 className="font-display text-[24px] font-bold text-slate-900 mb-1.5 flex items-center justify-center md:justify-start gap-2">
                    {headline}
                  </h2>
                  <p className="text-slate-500 text-[13px] font-medium">
                    {subline}
                    {optionalCount > 0 && ` ${optionalCount} optional blanks excluded. All ${questions.length} questions are available for review.`}
                    {data.rawScore != null && total * 4 !== maxScore &&
                      ` Original score: ${data.rawScore}/${total * 4}. Final score: ${score}/${maxScore} (×1.5).`}
                  </p>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {/* Correct */}
                  <div className="bg-white border border-emerald-100 rounded-[16px] p-4 text-center shadow-sm relative overflow-hidden group hover:border-emerald-200 transition-colors">
                    <div className="absolute inset-0 bg-emerald-50/30 opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="relative z-10">
                      <div className="flex items-center justify-center gap-1.5 mb-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        <span className="text-[12px] font-bold text-slate-700">Correct</span>
                      </div>
                      <div className="text-[28px] font-display font-bold text-emerald-500 leading-none mb-1">{correct}</div>
                      <div className="text-[11px] text-emerald-500 font-bold tracking-wide">+4 marks</div>
                    </div>
                  </div>

                  {/* Wrong */}
                  <div className="bg-white border border-rose-100 rounded-[16px] p-4 text-center shadow-sm relative overflow-hidden group hover:border-rose-200 transition-colors">
                    <div className="absolute inset-0 bg-rose-50/30 opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="relative z-10">
                      <div className="flex items-center justify-center gap-1.5 mb-2">
                        <XCircle className="w-4 h-4 text-rose-500" />
                        <span className="text-[12px] font-bold text-slate-700">Wrong</span>
                      </div>
                      <div className="text-[28px] font-display font-bold text-rose-500 leading-none mb-1">{wrong}</div>
                      <div className="text-[11px] text-rose-500 font-bold tracking-wide">-1 mark</div>
                    </div>
                  </div>

                  {/* Skipped */}
                  <div className="bg-white border border-amber-100/60 rounded-[16px] p-4 text-center shadow-sm relative overflow-hidden group hover:border-amber-200 transition-colors">
                    <div className="absolute inset-0 bg-amber-50/30 opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="relative z-10">
                      <div className="flex items-center justify-center gap-1.5 mb-2">
                        <div className="w-4 h-4 rounded-full border-[2px] border-amber-500 flex items-center justify-center"><div className="w-2 h-0.5 bg-amber-500 rounded-full" /></div>
                        <span className="text-[12px] font-bold text-slate-700">Skipped</span>
                      </div>
                      <div className="text-[28px] font-display font-bold text-amber-500 leading-none mb-1">{unattempted}</div>
                      <div className="text-[11px] text-amber-500 font-bold tracking-wide">0 marks</div>
                    </div>
                  </div>

                  {/* Accuracy */}
                  <div className="bg-blue-50/30 border border-blue-100/80 rounded-[16px] p-4 text-center shadow-sm relative overflow-hidden group hover:border-blue-200 transition-colors">
                    <div className="absolute inset-0 bg-blue-50/50 opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="relative z-10">
                      <div className="flex items-center justify-center gap-1.5 mb-2">
                        <Target className="w-4 h-4 text-blue-600" />
                        <span className="text-[12px] font-bold text-blue-700">Accuracy</span>
                      </div>
                      <div className="text-[28px] font-display font-bold text-blue-600 leading-none mb-1">{accuracy}%</div>
                      <div className="text-[11px] text-blue-600/70 font-bold tracking-wide">Good</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 border-t border-slate-100 pt-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[12px] font-bold text-slate-500 uppercase tracking-widest">Your Performance Trend</h3>
                <div className="flex items-center gap-1.5 border border-slate-200 rounded-lg px-2.5 py-1 shadow-sm">
                  <span className="text-[11px] font-bold text-slate-600">Score</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </div>
              </div>
              <div className="h-[180px] w-full mt-6">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={history} margin={{ top: 20, right: 20, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 600 }} dy={10} />
                    <Tooltip cursor={{ stroke: '#e2e8f0', strokeWidth: 1, strokeDasharray: "4 4" }} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', fontWeight: 'bold' }} />
                    <Area type="monotone" dataKey="score" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorScore)" dot={{ r: 4, fill: '#6366f1', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6, fill: '#4f46e5', stroke: '#fff', strokeWidth: 2 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-r from-indigo-50 to-purple-50 p-3 px-6 flex items-center gap-3 border-t border-indigo-100/50">
              <Trophy className="w-5 h-5 text-indigo-500" />
              <p className="text-[13px] font-medium text-indigo-900">
                <strong>Keep it up!</strong> You&apos;re on the right track. Consistency is the key to success.
              </p>
            </div>
          </div>

          {/* Sidebar Stats */}
          <div className="lg:col-span-4 flex flex-col gap-4 md:gap-5">
            <div className="bg-white rounded-[24px] border border-slate-100 p-6 flex items-center gap-5 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
              <div className="w-12 h-12 rounded-full bg-indigo-50/50 border border-indigo-100/50 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5 text-indigo-500" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-slate-500 mb-0.5">Time Taken</div>
                <div className="font-display text-[20px] font-bold text-slate-800 leading-none mb-1">{timeMins}m {timeSecs}s</div>
                <div className="text-[11px] text-slate-400 font-medium">Keep practicing to improve speed!</div>
              </div>
            </div>

            <div className="bg-white rounded-[24px] border border-slate-100 p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
              <div className="flex items-center gap-5 mb-4">
                <div className="w-12 h-12 rounded-full bg-rose-50/50 border border-rose-100/50 flex items-center justify-center shrink-0">
                  <Target className="w-5 h-5 text-rose-500" />
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-widest text-slate-500 mb-0.5">Attempted</div>
                  <div className="font-display text-[20px] font-bold text-slate-800 leading-none mb-1">{total - unattempted} / {total}</div>
                  <div className="text-[11px] text-slate-400 font-medium">{Math.round(((total - unattempted) / total) * 100)}% Attempted</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-1.5 flex-1 bg-rose-50 rounded-full overflow-hidden">
                  <div className="h-full bg-rose-400 rounded-full" style={{ width: `${Math.round(((total - unattempted) / total) * 100)}%` }} />
                </div>
                <span className="text-[11px] font-bold text-slate-500">{Math.round(((total - unattempted) / total) * 100)}%</span>
              </div>
            </div>

            <div className="bg-white rounded-[24px] border border-slate-100 p-6 flex items-center gap-5 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
              <div className="w-12 h-12 rounded-full bg-emerald-50/50 border border-emerald-100/50 flex items-center justify-center shrink-0">
                <TrendingUp className="w-5 h-5 text-emerald-500" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-slate-500 mb-0.5">Final Score</div>
                <div className="font-display text-[20px] font-bold text-slate-800 leading-none mb-1">{score} / {maxScore}</div>
                <div className="text-[11px] text-slate-400 font-medium">Based on marking scheme</div>
              </div>
            </div>

            <div className="bg-white rounded-[24px] border border-slate-100 p-6 flex items-center gap-5 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
              <div className="w-12 h-12 rounded-full bg-purple-50/50 border border-purple-100/50 flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5 text-purple-500" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-slate-500 mb-0.5">Predicted Rank</div>
                <div className="font-display text-[20px] font-bold text-slate-800 leading-none mb-1">
                  {estRank.toLocaleString("en-IN")} <span className="text-[13px] font-semibold text-slate-500">of {(candidatePool / 100000).toFixed(1)} lakh</span>
                </div>
                <div className="text-[11px] text-slate-500 font-medium">Based on {percentileEstimate.exam === "NEET" ? "NEET UG 2025" : "JEE Main 2025"} ({Math.round(percentileEstimate.equivalentMarks)}/{percentileEstimate.maxMarks})</div>
              </div>
            </div>

            <div className="bg-white rounded-[24px] border border-slate-100 p-6 flex items-center gap-5 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
              <div className="w-12 h-12 rounded-full bg-blue-50/50 border border-blue-100/50 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5 text-blue-500" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">Estimated Percentile</div>
                <div className="font-display text-[20px] font-bold text-slate-800 leading-none mb-1">{estPercentile >= 100 ? "100" : estPercentile.toFixed(1)}</div>
                <div className="text-[11px] text-slate-500 font-medium">Estimated percentile (based on JEE Main 2025 / NEET UG 2025 results)</div>
              </div>
            </div>
          </div>
        </div>

        {/* Deep Analytics */}
        <div className="mb-8">
          <h3 className="text-[13px] font-bold text-slate-800 uppercase tracking-widest mb-4">Detailed Performance</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-100 rounded-[24px] p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
              <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-500 mb-6">Difficulty Breakdown</h4>
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <div className="relative w-28 h-28 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Easy', value: difficultyBreakdown.Easy.total, color: '#10b981' },
                          { name: 'Medium', value: difficultyBreakdown.Medium.total, color: '#f59e0b' },
                          { name: 'Hard', value: difficultyBreakdown.Hard.total, color: '#f43f5e' }
                        ].filter(d => d.value > 0)}
                        cx="50%" cy="50%" innerRadius={35} outerRadius={45}
                        paddingAngle={2} dataKey="value" stroke="none"
                      >
                        {[
                          { name: 'Easy', value: difficultyBreakdown.Easy.total, color: '#10b981' },
                          { name: 'Medium', value: difficultyBreakdown.Medium.total, color: '#f59e0b' },
                          { name: 'Hard', value: difficultyBreakdown.Hard.total, color: '#f43f5e' }
                        ].filter(d => d.value > 0).map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-[16px] font-bold text-slate-800 leading-none">{Math.round(((total - unattempted) / total) * 100)}%</span>
                    <span className="text-[11px] uppercase tracking-wider text-slate-400 font-bold mt-0.5">Attempted</span>
                  </div>
                </div>
                <div className="flex-1 w-full space-y-3">
                  {Object.entries(difficultyBreakdown).map(([level, stats]) => (
                    <div key={level} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${level === 'Easy' ? 'bg-emerald-500' : level === 'Medium' ? 'bg-amber-500' : 'bg-rose-500'}`} />
                        <span className="text-[12px] font-semibold text-slate-700">{level}</span>
                      </div>
                      <div className="text-[12px] font-bold text-slate-900">
                        {stats.correct} / {stats.total}
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Attempted</span>
                    <div className="text-[12px] font-bold text-slate-800">
                      {total - unattempted} / {total}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-emerald-50/40 rounded-[24px] border border-emerald-100 p-6 relative overflow-hidden group shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
              <Target className="absolute -bottom-4 -right-4 w-32 h-32 text-emerald-500/10 group-hover:scale-110 transition-transform duration-500" />
              <div className="flex items-center gap-2 mb-4 relative z-10">
                <Dumbbell className="w-4 h-4 text-emerald-500" />
                <h4 className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">Strengths</h4>
              </div>
              <ul className="space-y-2.5 text-[12px] text-emerald-800 font-medium list-disc pl-5 relative z-10">
                {dynamicInsights.strengths.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
              <p className="text-[12px] text-emerald-600 mt-6 font-semibold relative z-10">Great job! Keep building on your strengths.</p>
            </div>

            <div className="bg-rose-50/40 rounded-[24px] border border-rose-100 p-6 relative overflow-hidden group shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
              <TrendingUp className="absolute -bottom-4 -right-4 w-32 h-32 text-rose-500/10 group-hover:scale-110 transition-transform duration-500" />
              <div className="flex items-center gap-2 mb-4 relative z-10">
                <AlertCircle className="w-4 h-4 text-rose-500" />
                <h4 className="text-[11px] font-bold uppercase tracking-widest text-rose-700">Areas to Improve</h4>
              </div>
              <ul className="space-y-2.5 text-[12px] text-rose-800 font-medium list-disc pl-5 relative z-10">
                {dynamicInsights.weaknesses.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
              <p className="text-[12px] text-rose-600 mt-6 font-semibold relative z-10">Focus on these areas to boost your score.</p>
            </div>
          </div>
        </div>

        {/* AI Speed, Mistake & Subject Diagnostics */}
        {(diagnostics.hasTimingData || diagnostics.subjectStats.length > 1) && (
          <div className="mb-8 space-y-5">
            {diagnostics.hasTimingData && (
              <div className="bg-white rounded-[24px] border border-slate-200/70 p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-widest text-indigo-600 mb-1">
                      AI Behavioral &amp; Speed Coach
                    </div>
                    <h3 className="text-[17px] font-display font-bold text-slate-900">
                      Mistake Pattern &amp; Time Breakdown
                    </h3>
                  </div>
                  {diagnostics.biggestOpportunity && (
                    <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[12px] font-bold text-amber-800">
                      Biggest Opportunity: <span className="text-amber-950">{diagnostics.biggestOpportunity.name}</span> (+{diagnostics.biggestOpportunity.recoverableMarks} recoverable marks)
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/70">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Mastered In-Time</div>
                    <div className="text-[24px] font-display font-bold text-emerald-700 mt-1">{diagnostics.inTimeCorrect}</div>
                    <div className="text-[11px] text-emerald-600 mt-0.5">Solved within {diagnostics.idealSecPerQuestion}s pace</div>
                  </div>
                  <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/70">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Silly / Rushed Errors</div>
                    <div className="text-[24px] font-display font-bold text-amber-700 mt-1">{diagnostics.rushedWrong}</div>
                    <div className="text-[11px] text-amber-700/80 mt-0.5">Wrong answers under 25s</div>
                  </div>
                  <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200/70">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-rose-700">Over-Time Traps</div>
                    <div className="text-[24px] font-display font-bold text-rose-600 mt-1">{diagnostics.timeTrapWrong + diagnostics.overTimeSkipped}</div>
                    <div className="text-[11px] text-rose-600/80 mt-0.5">Wrong/skipped after long time</div>
                  </div>
                  <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200/70">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">Recoverable Potential</div>
                    <div className="text-[24px] font-display font-bold text-indigo-700 mt-1">+{diagnostics.totalRecoverableMarks}</div>
                    <div className="text-[11px] text-indigo-600 mt-0.5">From mistakes &amp; skips</div>
                  </div>
                </div>
              </div>
            )}

            {diagnostics.subjectStats.length > 1 && (
              <div className="bg-white rounded-[24px] border border-slate-200/70 p-6 shadow-sm overflow-hidden">
                <h3 className="text-[15px] font-display font-bold text-slate-900 mb-4">
                  Subject-Wise Scorecard &amp; Pace
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead className="text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                      <tr>
                        <th className="py-2.5 pr-4">Subject</th>
                        <th className="py-2.5 px-3 text-right">Score</th>
                        <th className="py-2.5 px-3 text-right">Correct</th>
                        <th className="py-2.5 px-3 text-right">Wrong</th>
                        <th className="py-2.5 px-3 text-right">Skipped</th>
                        <th className="py-2.5 px-3 text-right">Accuracy</th>
                        {diagnostics.hasTimingData && <th className="py-2.5 pl-3 text-right">Avg Time/Q</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {diagnostics.subjectStats.map((s) => (
                        <tr key={s.name} className="hover:bg-slate-50/60">
                          <td className="py-3 pr-4 font-bold text-slate-800">{s.name}</td>
                          <td className="py-3 px-3 text-right font-bold text-indigo-600">{s.score}/{s.maxScore}</td>
                          <td className="py-3 px-3 text-right font-semibold text-emerald-600">{s.correct}</td>
                          <td className="py-3 px-3 text-right font-semibold text-rose-500">{s.wrong}</td>
                          <td className="py-3 px-3 text-right font-semibold text-amber-500">{s.skipped}</td>
                          <td className="py-3 px-3 text-right font-bold text-slate-800">{s.accuracy}%</td>
                          {diagnostics.hasTimingData && (
                            <td className="py-3 pl-3 text-right font-semibold text-slate-600">{formatStopwatch(s.avgTimeSec)}</td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Question Review Tabs */}
        <div>
          <div className="flex flex-col md:flex-row items-center justify-between mb-5 gap-4">
            <h3 className="text-[18px] font-display font-bold text-slate-900">Review Mistakes</h3>
            <div className="flex flex-wrap gap-2 bg-white border border-slate-200 rounded-xl p-1 shadow-sm">
              {([
                { key: "all", label: `All (${questions.length})` },
                { key: "correct", label: `✓ Correct (${correct})` },
                { key: "wrong", label: `✗ Wrong (${wrong})` },
                { key: "unattempted", label: `− Skipped (${unattempted})` },
              ] as const).map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setFilterMode(tab.key)}
                  className={`min-h-[44px] px-4 py-2 rounded-lg text-[12px] font-bold transition-colors ${filterMode === tab.key ? "bg-slate-900 text-white" : "text-slate-500 hover:text-slate-700"
                    }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredQs.map((q, i) => {
              const userAnswer = answers[q.id];
              const isCorrect = userAnswer === q.answer;
              const isWrong = userAnswer && !isCorrect;
              const isSkipped = !userAnswer && !optionalIds.has(q.id);
              const isExpanded = expandedQ === q.id;
              const qDiag = diagnostics.perQuestionTag[q.id];

              return (
                <div key={q.id} style={{ contentVisibility: "auto", containIntrinsicSize: "auto 116px" }} className={`bg-white rounded-[20px] border-2 overflow-hidden transition-all shadow-sm ${isCorrect ? "border-emerald-200" : isWrong ? "border-rose-200" : "border-slate-200"
                  }`}>
                  <div
                    role="button"
                    tabIndex={0}
                    aria-expanded={isExpanded}
                    className="flex items-start gap-4 p-5 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 rounded-[inherit]"
                    onClick={() => setExpandedQ(isExpanded ? null : q.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setExpandedQ(isExpanded ? null : q.id);
                      }
                    }}
                  >
                    <div className="shrink-0 mt-0.5">
                      {isCorrect && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                      {isWrong && <XCircle className="w-5 h-5 text-rose-500" />}
                      {isSkipped && <AlertCircle className="w-5 h-5 text-slate-400" />}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Q{questionNumbers.get(q.id)}</span>
                        {optionalIds.has(q.id) && <span className="text-xs text-slate-500">Optional</span>}
                        <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${q.difficulty === "easy" ? "bg-emerald-50 text-emerald-600"
                          : q.difficulty === "medium" ? "bg-amber-50 text-amber-600" : "bg-rose-50 text-rose-600"
                          }`}>{q.difficulty}</span>
                        {q.image && (
                          <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-50 text-indigo-600">
                            Diagram
                          </span>
                        )}
                        {(q.inferredSubject || q.subject) && (
                          <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                            {q.inferredSubject || q.subject}
                          </span>
                        )}
                        {q.paperTitle && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-violet-50 text-violet-700 truncate max-w-[200px]">
                            {q.paperTitle}
                          </span>
                        )}
                        {qDiag && qDiag.timeSec > 0 && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600 inline-flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" /> {formatStopwatch(qDiag.timeSec)}
                            {qDiag.tag ? ` • ${qDiag.tag}` : ""}
                          </span>
                        )}
                      </div>
                      <p className={`text-[14px] font-medium text-slate-800 leading-snug break-words whitespace-pre-line ${isExpanded ? "" : "line-clamp-2"}`}>
                        {q.text ? (
                          <FormulaText text={q.text} />
                        ) : q.image ? (
                          "Refer to the diagram"
                        ) : (
                          `Question ${questionNumbers.get(q.id)}`
                        )}
                      </p>
                    </div>
                    <div className="shrink-0 text-slate-400 mt-0.5">
                      {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-slate-100 p-5 pt-4 bg-slate-50/50">
                      <QuestionDiagram
                        image={q.image}
                        images={q.images}
                        variant="question"
                        alt={`Question ${questionNumbers.get(q.id)} diagram`}
                        className="mb-4 mt-0"
                      />
                      <div className="space-y-2 mb-4">
                        {q.options.map(opt => {
                          const isCorrectOpt = opt.id === q.answer;
                          const isUserOpt = opt.id === userAnswer;
                          return (
                            <div key={opt.id} className={`flex items-center gap-3 p-3 rounded-xl border-2 text-[13px] font-medium ${isCorrectOpt ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                              : isUserOpt && !isCorrectOpt ? "border-rose-400 bg-rose-50 text-rose-800"
                                : "border-slate-200 text-slate-600"
                              }`}>
                              <span className={`w-7 h-7 rounded-full border-2 flex items-center justify-center font-bold text-[12px] shrink-0 ${isCorrectOpt ? "bg-emerald-500 border-emerald-500 text-white"
                                : isUserOpt ? "bg-rose-500 border-rose-500 text-white" : "border-slate-300 text-slate-400"
                                }`}>{opt.id}</span>
                              <div className="flex-1 min-w-0 break-words">
                                {opt.text && <div className="whitespace-pre-line break-words"><FormulaText text={opt.text} /></div>}
                                <QuestionDiagram
                                  image={opt.image}
                                  variant="option"
                                  alt={`Option ${opt.id} diagram`}
                                />
                              </div>
                              {isCorrectOpt && <span className="ml-auto text-[11px] font-bold text-emerald-700 uppercase tracking-wider shrink-0">Correct</span>}
                              {isUserOpt && !isCorrectOpt && <span className="ml-auto text-[11px] font-bold text-rose-700 uppercase tracking-wider shrink-0">Your Answer</span>}
                            </div>
                          );
                        })}
                      </div>
                      {(q.explanation || q.explanationImage) && (
                        <div className="flex gap-3 p-4 bg-indigo-50 rounded-xl border border-indigo-100">
                          <Zap className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                          <div className="flex-1 min-w-0 break-words overflow-hidden">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 mb-1 block">Explanation</span>
                            {q.explanation && (
                              <div className="text-[13px] text-indigo-900 leading-relaxed whitespace-pre-line break-words">
                                <FormulaText text={q.explanation} />
                              </div>
                            )}
                            <QuestionDiagram
                              image={q.explanationImage}
                              variant="explanation"
                              alt={`Question ${questionNumbers.get(q.id)} explanation diagram`}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
