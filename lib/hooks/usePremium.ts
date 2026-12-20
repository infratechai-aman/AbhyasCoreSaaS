"use client";

import { useAuth } from "@/lib/auth-context";
import { effectivePlan, freeTestAvailable } from "@/lib/free-access";
import { PLAN_LIMITS } from "@/lib/types";

/**
 * Returns the current ISO date string in YYYY-MM-DD format.
 */
function getTodayISO(): string {
  return new Date().toISOString().split("T")[0];
}

/**
 * Central hook for plan-based feature gating.
 *
 * Reads the user's subscription and usage data from the auth context
 * and returns boolean flags + limit values for every gated feature.
 */
export function usePremium() {
  const { userData } = useAuth();

  // ── Resolve the effective plan ──
  const subscription = userData?.subscription;
  const plan = effectivePlan(subscription);
  const isPro = plan === "Pro Trial" || plan === "Pro Monthly" || plan === "Pro Yearly" || plan === "Weekly Pass";
  const isTrial = plan === "Pro Trial";
  const isTrialExpired =
    subscription?.plan === "Pro Trial" &&
    subscription?.expiryDate &&
    new Date() > new Date(subscription.expiryDate);

  // ── Usage tracking ──
  const usage = userData?.usage;
  const today = getTodayISO();

  // Reset daily counters if the tracked day is stale
  const examsAttemptedToday =
    usage?.lastTrackedDate === today ? (usage?.examsAttemptedToday ?? 0) : 0;
  const aiTokensUsedToday =
    usage?.lastTrackedDate === today ? (usage?.aiTokensUsedToday ?? 0) : 0;
  const customExamsCreatedToday =
    usage?.lastTrackedDate === today ? (usage?.customExamsCreatedToday ?? 0) : 0;

  const completedExamIds: string[] = usage?.completedExamIds ?? [];

  const limits = PLAN_LIMITS[plan] ?? PLAN_LIMITS.Free;

  // ── Feature Gates ──
  const canAccessMarketPractice = limits.canAccessMarketPractice;
  const canAccessRepository = limits.canAccessRepository;

  const canAttemptExam = isPro || freeTestAvailable(usage);
  const remainingExamsToday = isPro
    ? 999999
    : Number(canAttemptExam);

  const canRepeatExam = (examId: string) => {
    if (limits.canRepeatExams) return true;
    return canAttemptExam && !completedExamIds.includes(examId);
  };

  const canUseAITutor = aiTokensUsedToday < limits.aiTokensPerDay;
  const remainingAITokens = Math.max(0, limits.aiTokensPerDay - aiTokensUsedToday);

  const canUseCustomBuilder = isPro
    ? customExamsCreatedToday < limits.customExamsPerDay
    : canAttemptExam;
  const remainingCustomExams = isPro
    ? Math.max(0, limits.customExamsPerDay - customExamsCreatedToday)
    : Number(canAttemptExam);

  // Trial remaining days
  const trialDaysRemaining = (() => {
    if (!isTrial || !subscription?.expiryDate) return 0;
    const diff = new Date(subscription.expiryDate).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / 86400000));
  })();

  return {
    plan,
    isPro,
    isTrial,
    isTrialExpired,
    trialDaysRemaining,

    // Feature gates
    canAccessMarketPractice,
    canAccessRepository,
    canAttemptExam,
    remainingExamsToday,
    canRepeatExam,
    canUseAITutor,
    remainingAITokens,
    canUseCustomBuilder,
    remainingCustomExams,

    // Limits for display
    limits,
    examsAttemptedToday,
    aiTokensUsedToday,
    completedExamIds,
  };
}
