export const PRICING = {
  MONTHLY: 99,
  YEARLY: 899,
  YEARLY_REFERRAL: 699,
  WEEKLY: 7,
  TRIAL_UPFRONT: 7,
  TRIAL_DAYS: 7,
} as const;

export const LEGACY_PRICING: Record<string, number> = {
  "Pro Monthly": 49,
  "Pro Yearly": 399,
  "Weekly Pass": 7,
};

export function getYearlyPrice(isReferred: boolean): number {
  return isReferred ? PRICING.YEARLY_REFERRAL : PRICING.YEARLY;
}

export function getYearlySavingsPercent(isReferred: boolean): number {
  const annualAtMonthlyRate = PRICING.MONTHLY * 12;
  const yearlyPrice = getYearlyPrice(isReferred);
  return Math.round(((annualAtMonthlyRate - yearlyPrice) / annualAtMonthlyRate) * 100);
}

/**
 * Resolves the INR revenue attributable to a user's active/cancelling subscription.
 * Prefers `subscription.amountPaid` recorded at checkout/webhook time, and falls
 * back to legacy pricing when `amountPaid` is absent on historical records.
 */
export function resolveUserRevenue(user: any): number {
  const status = user?.subscription?.status;
  if (status !== "active" && status !== "cancelling") return 0;

  if (typeof user?.subscription?.amountPaid === "number") {
    return user.subscription.amountPaid;
  }

  const plan = user?.subscription?.plan || "";
  if (plan.includes("Yearly")) return LEGACY_PRICING["Pro Yearly"];
  if (plan.includes("Monthly")) return LEGACY_PRICING["Pro Monthly"];
  if (plan.includes("Weekly")) return LEGACY_PRICING["Weekly Pass"];
  return 0;
}

export function resolveUserMonthlyRevenue(user: any): number {
  const rev = resolveUserRevenue(user);
  if (rev === 0) return 0;
  const plan = user?.subscription?.plan || "";
  if (plan.includes("Yearly")) return Math.round(rev / 12);
  return rev;
}
