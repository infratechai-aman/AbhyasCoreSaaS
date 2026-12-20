import type { PlanType, UserSubscription, UserUsage } from "./types";

export function effectivePlan(sub?: Partial<UserSubscription>, now = Date.now()): PlanType {
  if (!sub || (sub.status !== "active" && sub.status !== "cancelling")) return "Free";
  const { plan, expiryDate } = sub;
  const timed = plan === "Weekly Pass" || plan === "Pro Trial";
  if (!timed && plan !== "Pro Monthly" && plan !== "Pro Yearly") return "Free";
  if (timed || (sub.status === "cancelling" && expiryDate)) {
    if (!expiryDate || !(Date.parse(expiryDate) > now)) return "Free";
  }
  return plan;
}

// The original completedExamIds survives daily counter resets on older accounts.
export function freeTestAvailable(usage?: Partial<UserUsage>, sessionId?: string) {
  if (usage?.freeExamSessionId) return !!sessionId && usage.freeExamSessionId === sessionId;
  return !usage?.completedExamIds?.length && !usage?.examsAttemptedToday && !usage?.customExamsCreatedWeek;
}

export function notesAvailable(usage: Partial<UserUsage> | undefined, chapter: string) {
  return !usage?.freeNotesChapter || usage.freeNotesChapter === chapter;
}

export function trialCheckout(monthly: boolean, referred: boolean, skipTrial: boolean, offer: boolean) {
  return !skipTrial && (!referred || (monthly && offer));
}
