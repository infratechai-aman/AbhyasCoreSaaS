"use client";

import { useState, Suspense, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { attemptSummary } from "@/lib/attempt-summary";
import { getUserTestHistory } from "@/lib/firebase-service";
import { authenticatedFetch } from "@/lib/api";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Syllabus } from "@/lib/syllabus";
import { useAuth } from "@/lib/auth-context";
import { trialCheckout } from "@/lib/free-access";
import { usePremium } from "@/lib/hooks/usePremium";
import { useRazorpay } from "@/lib/hooks/useRazorpay";
import { PRICING, getYearlyPrice, getYearlySavingsPercent } from "@/lib/pricing";
import { X, CheckCircle, AlertTriangle, Timer } from "lucide-react";
import { 
  FileText, 
  Database, 
  Clock, 
  Flame, 
  Crown, 
  Sparkles,
  Zap,
  ChevronRight,
  LayoutDashboard,
  Shield,
  Check,
  Star,
  Rocket,
  Play,
  Target,
  BookOpen,
  BrainCircuit,
  Gamepad2,
  SlidersHorizontal
} from "lucide-react";

function DashboardContent() {
  const router = useRouter();
  const { userData, user } = useAuth();
  const searchParams = useSearchParams();
  const { openCheckout, ensureReady } = useRazorpay();
  const paymentInFlightRef = useRef(false);
  const [quickTestOpen, setQuickTestOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [recentMocks, setRecentMocks] = useState<any[]>([]);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [difficulty, setDifficulty] = useState("Standard");
  const [quickSubject, setQuickSubject] = useState("Full PCMB Syllabus");
  const [showProModal, setShowProModal] = useState(false);
  const [selectedProPlan, setSelectedProPlan] = useState<"monthly" | "yearly">("monthly");
  const [isDebouncing, setIsDebouncing] = useState(false);

  // Auto-dismiss toast after 5 seconds
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  useEffect(() => {
    if (user?.uid) {
      getUserTestHistory(user.uid, 4).then(res => setRecentMocks(res));
    }
  }, [user?.uid]);

  // Auto-sync missing subscriptions for Free users (uses authenticated API)
  useEffect(() => {
    const checkMissingSubscription = async () => {
      if (!user?.uid || !user?.email || userData?.subscription?.plan !== "Free") return;
      
      try {
        const res = await authenticatedFetch("/api/payment/check-user-status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        });
        const data = await res.json();
        
        if (data.hasActiveSubscription && data.plan) {
          setToast({ message: "Your Pro plan has been restored and synced!", type: "success" });
          setTimeout(() => window.location.reload(), 1500);
        }
      } catch (err) {
        console.error("Auto-sync failed", err);
      }
    };

    // Only run this once per session to avoid spamming the API
    if (!sessionStorage.getItem("hasCheckedSubSyncV4")) {
      sessionStorage.setItem("hasCheckedSubSyncV4", "true");
      checkMissingSubscription();
    }
  }, [user, userData]);

  // Pro features check — use centralized hook that handles expiry
  const { isPro: isPremium } = usePremium();
  const isReferredUser = !!userData?.referredBy;
  const yearlyPrice = getYearlyPrice(isReferredUser);
  const yearlySavingsPercent = getYearlySavingsPercent(isReferredUser);

  const handleCheckout = async (planType: "monthly" | "yearly" = "monthly", skipTrial: boolean = false, trialOffer = false) => {
    if (isDebouncing || paymentInFlightRef.current) return;
    paymentInFlightRef.current = true;
    setIsDebouncing(true);
    setTimeout(() => setIsDebouncing(false), 3000);

    // Determine if this is a direct purchase (no trial)
    const isDirect = !trialCheckout(planType === "monthly", isReferredUser, skipTrial, trialOffer);

    try {
      setIsProcessingPayment(true);

      // Wait for Razorpay checkout.js BEFORE creating any backend subscription/order
      const sdkReady = await ensureReady(8000);
      if (!sdkReady) {
        setToast({ message: "Payment gateway is loading slowly. Please check your connection and try again.", type: "error" });
        setIsProcessingPayment(false);
        paymentInFlightRef.current = false;
        return;
      }

      // Use authenticated fetch — server will use the token to identify the user
      const res = await authenticatedFetch("/api/payment/create-subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planType, skipTrial, trialOffer }),
      });
      const data = await res.json();

      if (data.error) {
        setToast({ message: "Payment initialization failed: " + data.error, type: "error" });
        setIsProcessingPayment(false);
        paymentInFlightRef.current = false;
        return;
      }

      const priceLabel = planType === 'yearly' ? `${yearlyPrice}/year` : `${PRICING.MONTHLY}/month`;

      openCheckout({
        type: "subscription",
        subscriptionId: data.subscriptionId,
        name: "AbhyasCore Pro",
        description: isDirect
          ? `AbhyasCore Pro — ₹${priceLabel} with autopay`
          : `₹${PRICING.TRIAL_UPFRONT} for ${PRICING.TRIAL_DAYS}-day trial, then ₹${priceLabel}`,
        prefill: {
          name: userData?.displayName || userData?.name || "Aspirant",
          email: userData?.email || "",
        },
        onSuccess: async (response) => {
          try {
            const verifyRes = await authenticatedFetch("/api/payment/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...response, planType }),
            });
            const verifyData = await verifyRes.json();

            if (verifyData.success) {
              setToast({ message: `Payment successful! Your Pro plan is now active.`, type: "success" });
              setTimeout(() => window.location.reload(), 1500);
            } else {
              setToast({ message: "Activation not confirmed yet. Check your plan before paying again.", type: "error" });
            }
          } catch {
            setToast({ message: "Could not confirm activation. Check your plan before paying again.", type: "error" });
          } finally {
            setIsProcessingPayment(false);
            paymentInFlightRef.current = false;
          }
        },
        onError: () => {
          setIsProcessingPayment(false);
          paymentInFlightRef.current = false;
          setToast({ message: "Payment failed or cancelled.", type: "error" });
        },
        onDismiss: () => {
          setIsProcessingPayment(false);
          paymentInFlightRef.current = false;
        },
      });

    } catch (e) {
      console.error(e);
      setIsProcessingPayment(false);
      paymentInFlightRef.current = false;
    }
  };

  const handleWeeklyPass = async () => {
    if (isDebouncing || paymentInFlightRef.current) return;
    paymentInFlightRef.current = true;
    setIsDebouncing(true);
    setTimeout(() => setIsDebouncing(false), 3000);

    try {
      setIsProcessingPayment(true);

      const sdkReady = await ensureReady(8000);
      if (!sdkReady) {
        setToast({ message: "Payment gateway is loading slowly. Please check your connection and try again.", type: "error" });
        setIsProcessingPayment(false);
        paymentInFlightRef.current = false;
        return;
      }

      const res = await authenticatedFetch("/api/payment/create-weekly-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();

      if (data.error) {
        setToast({ message: data.error, type: "error" });
        setIsProcessingPayment(false);
        paymentInFlightRef.current = false;
        return;
      }

      openCheckout({
        type: "order",
        orderId: data.orderId,
        amount: data.amount,
        currency: data.currency || "INR",
        name: "AbhyasCore Weekly Pass",
        description: `₹${PRICING.WEEKLY} — ${PRICING.TRIAL_DAYS} days of full Pro access. One-time, no auto-renewal.`,
        prefill: {
          name: userData?.displayName || userData?.name || "Aspirant",
          email: userData?.email || "",
        },
        onSuccess: async (response) => {
          try {
            const verifyRes = await authenticatedFetch("/api/payment/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...response, planType: "weekly" }),
            });
            const verifyData = await verifyRes.json();
            if (verifyData.success) {
              setToast({ message: "Weekly Pass activated! Enjoy 7 days of Pro access.", type: "success" });
              setTimeout(() => window.location.reload(), 1500);
            } else {
              setToast({ message: "Weekly Pass pending confirmation. Check your plan before paying again.", type: "error" });
              setTimeout(() => window.location.reload(), 2000);
            }
          } catch {
            setToast({ message: "Could not confirm activation. Check your plan before paying again.", type: "error" });
            setTimeout(() => window.location.reload(), 1500);
          } finally {
            setIsProcessingPayment(false);
            paymentInFlightRef.current = false;
          }
        },
        onError: () => {
          setIsProcessingPayment(false);
          paymentInFlightRef.current = false;
          setToast({ message: "Payment failed or cancelled.", type: "error" });
        },
        onDismiss: () => {
          setIsProcessingPayment(false);
          paymentInFlightRef.current = false;
        },
      });
    } catch (e) {
      console.error(e);
      setIsProcessingPayment(false);
      paymentInFlightRef.current = false;
    }
  };

  // Auto-prompt payment for referred users OR if redirect hit from onboarding/landing page
  const checkoutTriggered = useRef(false);
  const checkoutIntent = searchParams?.get("checkout");
  const isReferredFromUrl = searchParams?.get("referred") === "1";
  const trialOffer = checkoutIntent === "Pro Monthly" && searchParams?.get("offer") === "trial";
  const isDirectFromUrl = searchParams?.get("direct") === "1";
  useEffect(() => {
    // IMPORTANT: Wait until user session and userData are fully loaded before triggering checkout
    if (!user || !userData) return;
    if (isProcessingPayment || checkoutTriggered.current) return;

    if (checkoutIntent) {
      // Strip query params so refreshing /dashboard never re-creates Razorpay orders
      router.replace("/dashboard", { scroll: false });

      // Don't trigger if they already have this exact plan
      if (trialOffer ? isPremium : userData?.subscription?.plan === checkoutIntent) return;

      checkoutTriggered.current = true;
      if (!trialOffer && (isReferredFromUrl || userData?.referredBy)) {
        // Referred users: show the Pro modal with their ₹699/yr offer
        setSelectedProPlan(checkoutIntent === "Pro Yearly" ? "yearly" : "monthly");
        setTimeout(() => setShowProModal(true), 300);
      } else {
        // direct=1 means user clicked upgrade from sidebar/settings/lock-screen → skip trial
        // No direct param means user came from onboarding ₹7 trial flow
        const shouldSkipTrial = isDirectFromUrl && !trialOffer;
        if (checkoutIntent === "Pro Monthly") {
          setTimeout(() => handleCheckout("monthly", shouldSkipTrial, trialOffer), 300);
        } else if (checkoutIntent === "Pro Yearly") {
          setTimeout(() => handleCheckout("yearly", shouldSkipTrial), 300);
        }
      }
    }
  }, [checkoutIntent, isProcessingPayment, isPremium, userData, user, router, isReferredFromUrl, isDirectFromUrl, trialOffer]);

  const startTest = () => {
    setGenerating(true);
    setTimeout(() => {
      setGenerating(false);
      setQuickTestOpen(false);
      router.push("/dashboard/practice-mode");
    }, 1500);
  };

  if (!user || !userData) {
    return (
      <div className="h-[100dvh] w-full flex items-center justify-center bg-[var(--app-bg)]">
        <h1 className="sr-only">Student Dashboard Overview</h1>
        <div className="w-10 h-10 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
      </div>
    );
  }

  const examTarget = userData?.targetExam || "JEE";
  const streak = Number(userData?.streak || 0);
  const weekBubbles = Array.from({ length: 7 }, (_, i) => i < Math.min(streak, 7));
  const subjects = (Object.keys(Syllabus.Class11) as Array<keyof typeof Syllabus.Class11>).filter((sub) => {
    if (examTarget === "JEE" && sub === "Biology") return false;
    if (examTarget === "NEET" && sub === "Mathematics") return false;
    return true;
  });
  const statCards = [
    { label: "Mocks completed", value: String(userData?.mocksCompleted || 0), icon: FileText, tint: "text-indigo-600 bg-indigo-50" },
    { label: "Questions solved", value: String(userData?.questionsSolved || 0), icon: Database, tint: "text-emerald-600 bg-emerald-50" },
    { label: "Performance index", value: String(userData?.performanceIndex || "0.0"), icon: Clock, tint: "text-orange-600 bg-orange-50" },
    { label: "Active streak", value: `${streak} ${streak === 1 ? "day" : "days"}`, icon: Flame, tint: "text-fuchsia-600 bg-fuchsia-50" },
  ];
  const shortcuts = [
    { label: "Daily target", href: "/dashboard/daily-target", icon: Target, tint: "bg-rose-50 text-rose-600" },
    { label: "Mock tests", href: "/dashboard/mock-tests", icon: FileText, tint: "bg-indigo-50 text-indigo-600" },
    { label: "Custom test", href: "/dashboard/custom-test", icon: SlidersHorizontal, tint: "bg-sky-50 text-sky-600" },
    { label: "PYQs", href: "/dashboard/pyq-archive", icon: BookOpen, tint: "bg-amber-50 text-amber-600" },
    { label: "AI Tutor", href: "/dashboard/ai-tutor", icon: BrainCircuit, tint: "bg-violet-50 text-violet-600" },
    { label: "Arcade", href: "/dashboard/games", icon: Gamepad2, tint: "bg-emerald-50 text-emerald-600" },
  ];
  const currentYear = new Date().getFullYear();
  const examYear = new Date().getMonth() > 4 ? currentYear + 1 : currentYear;
  const examDates = examTarget === "NEET" ? [
    { month: "Jan", day: "15", title: `NEET ${examYear} Registration Opens`, desc: "Application Window • nta.ac.in", color: "bg-blue-500" },
    { month: "Apr", day: "25", title: `NEET ${examYear} Admit Card`, desc: "Download from exams.nta.ac.in", color: "bg-orange-500" },
    { month: "May", day: "03", title: `NEET UG ${examYear} Exam`, desc: "2:00 PM – 5:00 PM IST • Offline", color: "bg-emerald-500" },
  ] : [
    { month: "Jan", day: "21", title: `JEE Main ${examYear} Session 1`, desc: "Jan 21 – 30 • B.E./B.Tech", color: "bg-blue-500" },
    { month: "Apr", day: "02", title: `JEE Main ${examYear} Session 2`, desc: "Apr 2 – 8 • B.E./B.Tech", color: "bg-orange-500" },
    { month: "May", day: "17", title: `JEE Advanced ${examYear}`, desc: "Paper 1 & 2 • IIT Exam", color: "bg-emerald-500" },
  ];

  const sectionTitle = "text-[16px] md:text-[15px] font-semibold text-slate-900 tracking-tight";
  const linkLabel = "tap inline-flex min-h-[44px] items-center gap-0.5 text-[13px] font-medium text-indigo-600 hover:text-indigo-700 -mr-1 px-1 py-1 rounded-md";

  return (
    <>
    <DashboardShell quickTestHandler={() => setQuickTestOpen(true)}>
      <h1 className="sr-only">Student Dashboard Overview</h1>
      <div className="flex flex-col lg:flex-row lg:h-full lg:overflow-hidden bg-[var(--app-bg)] md:bg-[#fafafc]">
        {/* ─────────── Central content ─────────── */}
        <div className="flex-1 min-w-0 px-4 pt-3 md:p-8 lg:overflow-y-auto">
          {/* Segmented control · desktop/tablet */}
          <div className="hidden md:inline-flex p-1 bg-white border border-slate-200/80 rounded-[10px] shadow-sm mb-8">
            <button aria-current="page" className="flex items-center justify-center gap-2 px-5 h-9 rounded-md bg-indigo-600 text-white text-[13px] font-medium">
              <LayoutDashboard className="h-4 w-4" />
              Overview
            </button>
            <button onClick={() => router.push('/dashboard/practice')} className="flex items-center justify-center gap-2 px-5 h-9 rounded-md text-slate-500 hover:text-slate-800 text-[13px] font-medium transition-colors">
              <Sparkles className="h-4 w-4 shrink-0" />
              Practice Hub
            </button>
          </div>

          <div className="hidden md:block mb-8">
            <h2 className="text-[28px] font-semibold text-slate-900 tracking-tight leading-[1.1] mb-2">Welcome back, {userData?.name || "Aspirant"}</h2>
            <p className="text-slate-500 text-[14px]">Here&apos;s your {userData?.subscription?.plan || "standard"} dashboard overview.</p>
          </div>

          {/* Today card · the one rich moment on the screen */}
          <section className="relative overflow-hidden rounded-[24px] bg-[#1e1e2f] text-white p-5 md:p-6 mb-6 md:mb-10">
            <div className="absolute -right-10 -top-16 h-48 w-48 rounded-full border border-white/[0.06]" aria-hidden />
            <div className="absolute -right-2 -top-6 h-28 w-28 rounded-full border border-white/[0.06]" aria-hidden />
            <div className="relative flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="text-[13px] text-slate-400 mb-1">{examTarget} {examYear} · Today</div>
                <div className="flex items-baseline gap-2">
                  <span className="text-[40px] md:text-[44px] font-semibold leading-none tracking-tight tabular">{streak}</span>
                  <span className="text-[15px] text-slate-300">day streak</span>
                </div>
              </div>
              <div className="h-11 w-11 shrink-0 rounded-2xl bg-white/[0.08] flex items-center justify-center">
                <Flame className="h-5 w-5 text-orange-400" />
              </div>
            </div>

            {/* Signature: OMR bubbles for the week */}
            <div className="relative mt-4 flex items-center gap-2" aria-label={`${Math.min(streak, 7)} of 7 days this week`}>
              {weekBubbles.map((on, i) => (
                <span
                  key={i}
                  className={`h-[18px] w-[18px] rounded-full border-[1.5px] ${on ? "bg-indigo-400 border-indigo-400" : "border-white/25"}`}
                />
              ))}
              <span className="ml-1 text-[12px] text-slate-400">{streak >= 7 ? "Full week" : `${7 - Math.min(streak, 7)} to a full week`}</span>
            </div>

            <div className="relative mt-5 grid grid-cols-2 gap-2.5 md:flex md:gap-3">
              <button
                onClick={() => setQuickTestOpen(true)}
                className="tap h-12 md:h-11 md:px-6 rounded-[14px] bg-white text-slate-900 text-[15px] md:text-[14px] font-semibold flex items-center justify-center gap-2 active:bg-slate-100"
              >
                <Play className="h-4 w-4 fill-current" /> Quick test
              </button>
              <button
                onClick={() => router.push('/dashboard/practice')}
                className="tap h-12 md:h-11 md:px-6 rounded-[14px] bg-white/[0.08] border border-white/10 text-white text-[15px] md:text-[14px] font-semibold flex items-center justify-center gap-2 active:bg-white/[0.12]"
              >
                <Sparkles className="h-4 w-4" /> Practice
              </button>
            </div>
          </section>

          {/* Stats */}
          <section aria-label="Your stats" className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5 mb-8 md:mb-12">
            {statCards.map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="bg-white rounded-[18px] p-4 md:p-5 border border-slate-200/70">
                  <div className={`h-8 w-8 rounded-[10px] flex items-center justify-center mb-3 md:mb-4 ${s.tint}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="text-[24px] md:text-[28px] font-semibold text-slate-900 leading-none tabular truncate">{s.value}</div>
                  <div className="text-[12px] md:text-[13px] text-slate-500 mt-1.5">{s.label}</div>
                </div>
              );
            })}
          </section>

          {/* Shortcuts · phone */}
          <section className="md:hidden mb-8">
            <h3 className={`${sectionTitle} mb-3`}>Jump back in</h3>
            <div className="grid grid-cols-3 gap-3">
              {shortcuts.map((s) => {
                const Icon = s.icon;
                return (
                  <button
                    key={s.href}
                    onClick={() => router.push(s.href)}
                    className="tap flex flex-col items-center justify-center gap-2 h-[88px] rounded-[18px] bg-white border border-slate-200/70 active:bg-slate-50"
                  >
                    <span className={`h-10 w-10 rounded-[12px] flex items-center justify-center ${s.tint}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-[12px] font-medium text-slate-700">{s.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Subjects */}
          <section className="mb-8 md:mb-12">
            <div className="flex items-center justify-between mb-3 md:mb-4">
              <h3 className={sectionTitle}>
                Current subjects <span className="text-slate-400 font-normal text-[13px] ml-1">Class 11</span>
              </h3>
              <button onClick={() => router.push('/dashboard/practice')} className={linkLabel}>
                Curriculum <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="snap-row -mx-4 px-4 scroll-px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-4 sm:overflow-visible">
              {subjects.map((sub) => {
                const chapters = Syllabus.Class11[sub];
                const total = chapters.length;
                const ready = chapters.filter(c => c.hasData).length;
                const percent = Math.round((ready / total) * 100);
                return (
                  <button
                    key={sub}
                    onClick={() => router.push('/dashboard/practice')}
                    className="tap w-[72%] sm:w-auto text-left bg-white rounded-[18px] border border-slate-200/70 p-4 md:p-5 hover:border-indigo-200 active:bg-slate-50"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[15px] md:text-[14px] font-semibold text-slate-900">{sub}</span>
                      <span className="text-[12px] font-medium text-indigo-600 tabular">{percent}%</span>
                    </div>
                    <div className="text-[12px] text-slate-500 mb-4">{ready} of {total} chapters ready</div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${percent}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Recent attempts */}
          <section>
            <div className="flex items-center justify-between mb-3 md:mb-4">
              <h3 className={sectionTitle}>Recent test attempts</h3>
              <button onClick={() => router.push('/dashboard/repository')} className={linkLabel}>
                Access vault <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {recentMocks.length > 0 ? (
              <ul className="rounded-[18px] bg-white border border-slate-200/70 overflow-hidden divide-y divide-slate-100 md:divide-y-0 md:bg-transparent md:border-0 md:rounded-none md:grid md:grid-cols-2 md:gap-4">
                {recentMocks.slice(0, 4).map((paper: any, i: number) => {
                  const isJEE = userData?.targetExam === "JEE";
                  const { score, maxScore, accuracy: acc } = attemptSummary(paper);
                  return (
                    <li key={i} className="md:bg-white md:rounded-[16px] md:border md:border-slate-200/70">
                      <div className="flex items-center gap-3 md:gap-4 px-4 py-3.5 md:p-5">
                        <div className="h-10 w-10 shrink-0 rounded-[12px] bg-indigo-50 text-indigo-600 flex items-center justify-center">
                          <FileText className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-[15px] md:text-[14px] font-semibold text-slate-900 truncate">{paper.chapterName || paper.subject}</div>
                          <div className="text-[12px] text-slate-500 truncate">
                            {isJEE ? "JEE pattern" : "NEET pattern"} · {paper.timestamp?.seconds ? new Date(paper.timestamp.seconds * 1000).toLocaleDateString() : "Just now"}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[15px] font-semibold text-slate-900 tabular">{score ?? "—"}/{maxScore ?? "—"}</div>
                          <div className={`text-[12px] font-medium tabular ${acc >= 70 ? "text-emerald-600" : acc >= 40 ? "text-amber-600" : "text-rose-600"}`}>{acc}% acc.</div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="py-10 px-6 flex flex-col items-center justify-center text-center bg-white md:bg-slate-50 rounded-[18px] border border-slate-200/70 border-dashed">
                <div className="h-12 w-12 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
                  <FileText className="w-5 h-5 text-slate-400" />
                </div>
                <p className="text-slate-900 text-[15px] font-semibold">No tests yet</p>
                <p className="text-slate-500 text-[13px] mt-1 max-w-[260px]">Start a quick mock or a chapter drill and your attempts show up here.</p>
                <button onClick={() => setQuickTestOpen(true)} className="tap mt-4 min-h-[44px] h-11 px-5 rounded-full bg-indigo-600 text-white text-[14px] font-semibold active:bg-indigo-700">
                  Start a quick test
                </button>
              </div>
            )}
          </section>

          <div className="h-6 md:h-12" />
        </div>

        {/* ─────────── Right rail (stacks below on phones) ─────────── */}
        <aside className="w-full lg:w-[300px] lg:bg-white lg:border-l border-slate-200 px-4 pb-2 md:p-6 flex flex-col gap-6 md:gap-8 shrink-0 lg:overflow-y-auto">
          {/* Plan status */}
          <div className="bg-white border border-slate-200/70 rounded-[18px] p-5 md:p-6 flex flex-col">
            <div className="flex items-center gap-3 mb-3 lg:flex-col lg:text-center lg:gap-0">
              <div className="h-11 w-11 rounded-[14px] bg-indigo-50 flex items-center justify-center text-indigo-600 shrink-0 lg:mx-auto lg:mb-3 lg:h-12 lg:w-12">
                <Crown className="h-5 w-5 lg:h-6 lg:w-6" />
              </div>
              <div className="min-w-0">
                <div className="text-[12px] text-slate-500 lg:mb-0.5">Plan status</div>
                <div className="text-[16px] lg:text-[15px] font-semibold text-slate-900">{isPremium ? userData?.subscription?.plan : "Free Tier"}</div>
              </div>
            </div>
            <p className="text-[13px] lg:text-[12px] leading-relaxed text-slate-500 mb-4 lg:text-center">
              {isPremium ? "Your subscription is currently active." : "You are missing out on AI insight drills and unlimited mocks."}
            </p>
            {!isPremium ? (
              <div className="flex flex-col gap-2 w-full">
                {!userData?.weeklyPassUsed && (
                  <button onClick={handleWeeklyPass} disabled={isProcessingPayment} className="tap w-full h-12 lg:h-10 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 disabled:opacity-50 text-white text-[14px] lg:text-[12px] font-semibold flex items-center justify-center gap-2">
                    <Timer className="w-4 h-4 lg:w-3.5 lg:h-3.5" /> ₹7 for 7 Days
                    <span className="text-[11px] opacity-80 font-medium">(one-time)</span>
                  </button>
                )}
                <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
                  <button onClick={() => handleCheckout("monthly", true)} disabled={isProcessingPayment} className="tap w-full h-11 lg:h-9 rounded-xl border border-indigo-200 text-indigo-700 text-[13px] lg:text-[12px] font-semibold hover:bg-indigo-50 disabled:opacity-50 flex items-center justify-center gap-1.5">
                    <Zap className="w-3.5 h-3.5" /> ₹{PRICING.MONTHLY}/mo
                  </button>
                  <button onClick={() => handleCheckout("yearly", true)} disabled={isProcessingPayment} className="tap w-full h-11 lg:h-9 rounded-xl bg-indigo-600 text-white text-[13px] lg:text-[12px] font-semibold hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-1.5">
                    <Crown className="w-3.5 h-3.5" /> ₹{yearlyPrice}/yr{isReferredUser ? " · Referral" : ""}
                  </button>
                </div>
              </div>
            ) : (
              <button onClick={() => router.push('/dashboard/settings')} className="tap w-full h-11 lg:h-9 rounded-xl border border-indigo-200 text-indigo-600 text-[13px] lg:text-[12px] font-semibold hover:bg-indigo-50">
                Manage billing
              </button>
            )}
          </div>

          {/* Exam calendar */}
          <div className="lg:flex-1">
            <div className="flex items-center justify-between mb-3 lg:mb-5">
              <h3 className={sectionTitle}>{examTarget === "NEET" ? "NEET exam updates" : "JEE exam updates"}</h3>
              <button onClick={() => setToast({ message: "Full calendar schedule is coming soon.", type: "success" })} className={linkLabel}>Full schedule</button>
            </div>

            <ul className="rounded-[18px] bg-white border border-slate-200/70 divide-y divide-slate-100 lg:bg-transparent lg:border-0 lg:divide-y-0 lg:space-y-4">
              {examDates.map((ev, i) => (
                <li key={i} className="flex items-center lg:items-start gap-3 px-4 py-3 lg:p-0">
                  <div className="flex flex-col items-center justify-center bg-white border border-slate-200 rounded-[10px] py-1.5 min-w-[48px]">
                    <span className="text-[11px] font-medium text-slate-400 mb-0.5">{ev.month}</span>
                    <span className="text-[15px] font-semibold text-slate-900 leading-none tabular">{ev.day}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[14px] lg:text-[12px] font-semibold text-slate-900 mb-0.5">{ev.title}</div>
                    <div className="text-[12px] lg:text-[11px] text-slate-500">{ev.desc}</div>
                  </div>
                  <span className={`h-2 w-2 rounded-full ${ev.color} shrink-0`} />
                </li>
              ))}
            </ul>

            <button onClick={() => setToast({ message: "Custom dates feature is coming soon.", type: "success" })} className="mt-3 lg:mt-6 min-h-[44px] inline-flex items-center text-[13px] lg:text-[12px] font-medium text-slate-500 hover:text-indigo-600 transition-colors">
              + Add important date
            </button>
          </div>

          {/* Pro tip */}
          <div className="bg-white lg:bg-[#1a1c29] border border-slate-200/70 lg:border-0 rounded-[18px] p-5 relative overflow-hidden">
            <div className="flex items-center gap-2 mb-2">
              <Zap className="h-4 w-4 text-amber-500 fill-amber-500" />
              <span className="text-[14px] lg:text-[13px] font-semibold text-slate-900 lg:text-white">Pro tip</span>
            </div>
            <p className="text-[13px] lg:text-[12px] leading-[1.6] text-slate-600 lg:text-slate-300 mb-3">
              Analyzing your mock tests right after attempting them boosts retention by 40%. Don&apos;t skip the post-mock AI review.
            </p>
            <button onClick={() => router.push('/dashboard/help-support')} className="min-h-[44px] text-[13px] lg:text-[12px] font-medium text-indigo-600 lg:text-indigo-300 hover:text-indigo-500 inline-flex items-center gap-0.5">
              Learn more <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </aside>
      </div>
    </DashboardShell>

    {/* ─────────── Quick test · bottom sheet on phones, dialog on desktop ─────────── */}
    {quickTestOpen && (
      <div className="fixed inset-0 z-[100] flex items-end md:items-center justify-center md:px-4" role="dialog" aria-modal="true" aria-labelledby="quick-test-title">
        <div className="absolute inset-0 bg-slate-950/40 animate-fade-in" onClick={() => !generating && setQuickTestOpen(false)} />
        <div className="relative bg-white w-full md:max-w-md rounded-t-[28px] md:rounded-[24px] shadow-2xl overflow-hidden animate-sheet-up md:animate-rise-in">
          <div className="md:hidden pt-2.5 flex justify-center"><span className="h-1.5 w-10 rounded-full bg-slate-300" /></div>
          <div className="px-6 pt-4 pb-4 md:py-5 md:border-b border-slate-100 flex items-center justify-between">
            <h3 id="quick-test-title" className="font-display font-bold text-slate-900 text-[20px] md:text-lg">Quick generate test</h3>
            <button onClick={() => setQuickTestOpen(false)} aria-label="Close" className="tap h-9 w-9 flex items-center justify-center text-slate-500 hover:text-slate-700 bg-slate-100 rounded-full">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-6 pb-[calc(env(safe-area-inset-bottom,0px)+24px)] md:p-6">
            {generating ? (
              <div className="py-8 flex flex-col items-center text-center">
                <div className="w-12 h-12 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin mb-4" />
                <div className="font-semibold text-slate-900">Assembling via AI…</div>
                <div className="text-[13px] text-slate-500 mt-2">Pulling weak topics from recent attempts.</div>
              </div>
            ) : (
              <>
                <div className="mb-5">
                  <label htmlFor="quick-subject" className="text-[13px] font-medium text-slate-600 block mb-2">Subject</label>
                  <select id="quick-subject" value={quickSubject} onChange={(e) => setQuickSubject(e.target.value)} className="w-full h-12 bg-slate-50 border border-slate-200 rounded-xl px-4 text-[15px] outline-none focus:border-indigo-500">
                    <option>Full PCMB Syllabus (JEE/NEET)</option>
                    <option>Physics Only</option>
                    <option>Chemistry Only</option>
                    <option>Mathematics Only</option>
                  </select>
                </div>

                <div className="mb-6">
                  <div className="text-[13px] font-medium text-slate-600 mb-2">Difficulty curve</div>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl" role="radiogroup" aria-label="Difficulty curve">
                    {["Standard", "Adaptive", "Hardcore"].map(d => (
                      <button key={d} role="radio" aria-checked={difficulty === d} onClick={() => setDifficulty(d)} className={`h-10 rounded-[10px] font-semibold text-[14px] transition-colors ${difficulty === d ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>{d}</button>
                    ))}
                  </div>
                </div>

                <button onClick={startTest} className="tap w-full h-14 md:h-12 bg-indigo-600 text-white rounded-2xl md:rounded-xl font-semibold text-[16px] md:text-[15px] hover:bg-indigo-700 flex items-center justify-center gap-2">
                  <Sparkles className="w-4 h-4" /> Start quick mock
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    )}

    {/* ═══════════════ PRO UPGRADE MODAL (for referred users) ═══════════════ */}
    {showProModal && (
      <div className="fixed inset-0 z-[200] flex items-end md:items-center justify-center md:p-4" role="dialog" aria-modal="true">
        <div className="absolute inset-0 bg-slate-950/50 animate-fade-in" onClick={() => setShowProModal(false)} />
        <div className="bg-white rounded-t-[28px] md:rounded-[32px] w-full md:max-w-md shadow-2xl overflow-y-auto overscroll-contain max-h-[92dvh] md:max-h-[90vh] flex flex-col animate-sheet-up md:animate-rise-in relative scrollbar-hide pb-[env(safe-area-inset-bottom,0px)]">
          {/* Close button */}
          <button 
            onClick={() => setShowProModal(false)}
            aria-label="Close"
            className="tap absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="p-6 md:p-8 pt-10 flex flex-col items-center text-center">
            {/* Pro Crown icon */}
            <div className="relative mx-auto w-14 h-14 mb-4">
              <div className="absolute inset-0 bg-indigo-500/20 rounded-full blur-[20px] animate-pulse" />
              <div className="relative w-14 h-14 bg-gradient-to-br from-indigo-600 to-violet-600 rounded-[18px] flex items-center justify-center shadow-2xl shadow-indigo-500/30">
                <Rocket className="w-7 h-7 text-white" />
              </div>
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-bold tracking-[0.2em] uppercase mb-3">
              <Star className="w-3 h-3 fill-indigo-500" /> Exclusive Invite
            </div>

            <h2 className="text-[22px] md:text-[26px] font-display font-bold text-slate-900 leading-tight mb-1">
              Unlock <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-600">AbhyasCore Pro</span>
            </h2>
            <p className="text-slate-500 text-[13px] mb-5 max-w-sm mx-auto">
              You&apos;ve been invited! Get unlimited access to every premium feature.
            </p>

            {/* Plan Selection */}
            <div className="grid grid-cols-2 gap-2 w-full mb-4">
              <button
                onClick={() => setSelectedProPlan("monthly")}
                className={`relative p-3 rounded-xl border-2 text-left transition-all ${
                  selectedProPlan === "monthly"
                    ? "border-indigo-600 bg-indigo-50 shadow-lg shadow-indigo-500/10"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Monthly</div>
                <div className="flex items-baseline gap-1">
                  <span className={`text-[20px] font-black ${selectedProPlan === "monthly" ? "text-indigo-700" : "text-slate-800"}`}>₹{PRICING.MONTHLY}</span>
                  <span className="text-[11px] text-slate-400 font-semibold">/month</span>
                </div>
                {selectedProPlan === "monthly" && (
                  <div className="absolute top-2.5 right-2.5 w-4 h-4 rounded-full bg-indigo-600 flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 text-white" />
                  </div>
                )}
              </button>
              <button
                onClick={() => setSelectedProPlan("yearly")}
                className={`relative p-3 rounded-xl border-2 text-left transition-all ${
                  selectedProPlan === "yearly"
                    ? "border-indigo-600 bg-indigo-50 shadow-lg shadow-indigo-500/10"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="absolute -top-2 right-2.5 px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[11px] font-bold tracking-wider">SAVE {yearlySavingsPercent}%</div>
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Yearly</div>
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className={`text-[20px] font-black ${selectedProPlan === "yearly" ? "text-indigo-700" : "text-slate-800"}`}>₹{yearlyPrice}</span>
                  {isReferredUser && (
                    <span className="text-[11px] text-slate-400 line-through font-semibold">₹{PRICING.YEARLY}</span>
                  )}
                  <span className="text-[11px] text-slate-400 font-semibold">/year</span>
                </div>
                {selectedProPlan === "yearly" && (
                  <div className="absolute top-2.5 right-2.5 w-4 h-4 rounded-full bg-indigo-600 flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 text-white" />
                  </div>
                )}
              </button>
            </div>

            {/* Pro features list */}
            <div className="bg-slate-50 rounded-xl border border-slate-200/60 p-4 mb-4 text-left w-full">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-[0.15em] mb-3">Everything You Get with Pro</div>
              <div className="space-y-2">
                {[
                  "Unlimited mock tests with repeats",
                  "Market Practice & Examination Repository",
                  "40,000 AI Tutor tokens per day",
                  "10 Custom Exams per day",
                  "Deep analytics & rank prediction",
                  "Priority support & early access",
                ].map((feat) => (
                  <div key={feat} className="flex items-center gap-2.5">
                    <div className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5" />
                    </div>
                    <span className="text-[12px] font-medium text-slate-700">{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2 w-full">
              {/* Go Pro CTA */}
              <button 
                onClick={() => {
                  setShowProModal(false);
                  handleCheckout(selectedProPlan, true);
                }}
                disabled={isProcessingPayment}
                className="w-full flex items-center justify-center gap-2 py-3.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-50 text-white rounded-[14px] font-bold text-[15px] transition-all shadow-xl shadow-indigo-500/25 hover:scale-[1.01]"
              >
                <Crown className="w-4.5 h-4.5" /> Go Pro Now — ₹{selectedProPlan === "yearly" ? `${yearlyPrice}/yr` : `${PRICING.MONTHLY}/mo`}
              </button>

              {/* Skip Option */}
              <button 
                onClick={() => setShowProModal(false)}
                className="w-full py-2 text-slate-400 hover:text-slate-600 text-[12px] font-semibold transition-colors"
              >
                Maybe later, continue with Free plan →
              </button>
            </div>

            {/* Trust badge */}
            <div className="mt-3 flex items-center justify-center gap-2 text-[11px] text-slate-400 font-bold">
              <Shield className="w-3 h-3" /> Secure checkout • Cancel anytime • Instant activation
            </div>
          </div>
        </div>
      </div>
    )}

    {/* Styled Toast Notification */}
    {toast && (
      <div role="status" aria-live="polite" className={`fixed z-[200] flex items-center gap-3 rounded-2xl shadow-2xl border backdrop-blur-xl max-w-md animate-rise-in
        bottom-[calc(env(safe-area-inset-bottom,0px)+86px)] left-4 right-4 px-4 py-3
        md:bottom-auto md:top-6 md:left-auto md:right-6 md:px-5 md:py-4
        ${
        toast.type === "success"
          ? "bg-emerald-50/95 border-emerald-200 text-emerald-900"
          : "bg-red-50/95 border-red-200 text-red-900"
      }`}>
        {toast.type === "success" ? (
          <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
        ) : (
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
        )}
        <p className="text-[13px] font-semibold leading-snug flex-1">{toast.message}</p>
        <button onClick={() => setToast(null)} aria-label="Dismiss" className="shrink-0 h-8 w-8 -mr-1 flex items-center justify-center rounded-full text-slate-400 hover:text-slate-600">
          <X className="w-4 h-4" />
        </button>
      </div>
    )}
    </>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={
      <div className="h-[100dvh] w-full flex items-center justify-center bg-[var(--app-bg)]">
        <div className="w-10 h-10 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
      </div>
    }>
      <DashboardContent />
    </Suspense>
  );
}
