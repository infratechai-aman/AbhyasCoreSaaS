import type { DocumentReference, Firestore } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";
import { LEGACY_PRICING, PRICING } from "./pricing";

export interface RazorpayPlanConfig {
  planId: string | undefined;
  planName: "Pro Monthly" | "Pro Yearly";
  planKey: "pro_monthly" | "pro_yearly";
  priceInr: number;
  isReferralPrice: boolean;
  totalCount: number;
}

export function getRazorpayPlanConfig(
  planType: "monthly" | "yearly",
  isReferred: boolean
): RazorpayPlanConfig {
  if (planType === "yearly") {
    if (isReferred) {
      return {
        planId: process.env.RAZORPAY_PLAN_YEARLY_REFERRAL_699,
        planName: "Pro Yearly",
        planKey: "pro_yearly",
        priceInr: PRICING.YEARLY_REFERRAL,
        isReferralPrice: true,
        totalCount: 10,
      };
    }
    return {
      planId: process.env.RAZORPAY_PLAN_YEARLY_899,
      planName: "Pro Yearly",
      planKey: "pro_yearly",
      priceInr: PRICING.YEARLY,
      isReferralPrice: false,
      totalCount: 10,
    };
  }

  return {
    planId: process.env.RAZORPAY_PLAN_MONTHLY_99,
    planName: "Pro Monthly",
    planKey: "pro_monthly",
    priceInr: PRICING.MONTHLY,
    isReferralPrice: false,
    // Razorpay caps total_count at 100 per interval for UPI/mandate subscriptions
    totalCount: 100,
  };
}

/**
 * Resolves a promo code document reference, trying exact ID first then uppercase
 * (since admin-created codes are normalized to uppercase).
 */
export async function findPromoCodeDoc(
  db: Firestore,
  rawCode: string
): Promise<{ ref: DocumentReference; data: FirebaseFirestore.DocumentData } | null> {
  const trimmed = rawCode.trim();
  if (!trimmed) return null;

  const exactRef = db.collection("promo_codes").doc(trimmed);
  const exactSnap = await exactRef.get();
  if (exactSnap.exists) {
    return { ref: exactRef, data: exactSnap.data()! };
  }

  const upper = trimmed.toUpperCase();
  if (upper !== trimmed) {
    const upperRef = db.collection("promo_codes").doc(upper);
    const upperSnap = await upperRef.get();
    if (upperSnap.exists) {
      return { ref: upperRef, data: upperSnap.data()! };
    }
  }

  return null;
}

export function isPromoValid(data: FirebaseFirestore.DocumentData | undefined): boolean {
  if (!data) return false;
  if (data.active === false) return false;
  const maxUses = typeof data.maxUses === "number" ? data.maxUses : 500;
  const currentUses = typeof data.currentUses === "number" ? data.currentUses : 0;
  return currentUses < maxUses;
}

export function inferPlanFromRazorpayData(opts: {
  planId?: string | null;
  notes?: Record<string, any> | null;
  fallbackPlanType?: string | null;
}): {
  plan: "Pro Monthly" | "Pro Yearly" | "Weekly Pass";
  amountPaid: number;
  isReferralPrice: boolean;
} {
  const { planId, notes, fallbackPlanType } = opts;

  if (planId) {
    if (planId === process.env.RAZORPAY_PLAN_YEARLY_REFERRAL_699) {
      return { plan: "Pro Yearly", amountPaid: PRICING.YEARLY_REFERRAL, isReferralPrice: true };
    }
    if (planId === process.env.RAZORPAY_PLAN_YEARLY_899) {
      return { plan: "Pro Yearly", amountPaid: PRICING.YEARLY, isReferralPrice: false };
    }
    if (planId === process.env.RAZORPAY_PLAN_MONTHLY_99) {
      return { plan: "Pro Monthly", amountPaid: PRICING.MONTHLY, isReferralPrice: false };
    }
    if (planId === process.env.RAZORPAY_PLAN_YEARLY_399) {
      return { plan: "Pro Yearly", amountPaid: LEGACY_PRICING["Pro Yearly"], isReferralPrice: false };
    }
    if (planId === process.env.RAZORPAY_PLAN_MONTHLY_49) {
      return { plan: "Pro Monthly", amountPaid: LEGACY_PRICING["Pro Monthly"], isReferralPrice: false };
    }
  }

  const planType = notes?.plan_type || fallbackPlanType || "pro_monthly";
  const parsedPrice = Number(notes?.plan_price);
  const isReferralPrice = notes?.is_referral_price === "true";

  if (planType === "weekly_pass" || planType === "weekly") {
    return { plan: "Weekly Pass", amountPaid: PRICING.WEEKLY, isReferralPrice: false };
  }

  if (planType === "pro_yearly" || planType === "yearly") {
    return {
      plan: "Pro Yearly",
      amountPaid: Number.isFinite(parsedPrice) && parsedPrice > 0
        ? parsedPrice
        : isReferralPrice
          ? PRICING.YEARLY_REFERRAL
          : PRICING.YEARLY,
      isReferralPrice,
    };
  }

  return {
    plan: "Pro Monthly",
    amountPaid: Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : PRICING.MONTHLY,
    isReferralPrice: false,
  };
}

// Only call with an entity fetched from Razorpay or from a verified subscription webhook.
// The upfront add-on authorizes future billing. It is not the first recurring charge.
export function subscriptionEntitlement(sub: {
  id: string;
  plan_id: string;
  status: string;
  start_at?: number | null;
  paid_count?: number;
  notes?: Record<string, any> | null;
}, userId: string, now = Date.now()) {
  if (!userId || !sub?.id || !sub.plan_id || sub.notes?.user_id !== userId) return null;
  const renewal = inferPlanFromRazorpayData({ planId: sub.plan_id, notes: sub.notes });
  if (renewal.plan === "Weekly Pass") return null;

  if (sub.status === "authenticated") {
    const end = Number(sub.start_at ?? sub.notes?.trial_end) * 1000;
    if (!Number.isSafeInteger(end) || end <= now || end > 8.64e15) return null;
    return {
      plan: "Pro Trial" as const,
      amountPaid: PRICING.TRIAL_UPFRONT,
      trialExpiry: new Date(end).toISOString(),
      renewalPlan: renewal.plan,
      renewalAmount: renewal.amountPaid,
      isReferralPrice: renewal.isReferralPrice,
    };
  }
  if (sub.status !== "active" || (sub.notes?.trial_end && !(Number(sub.paid_count) > 0))) return null;
  return renewal;
}

export async function activateSubscriptionAndCountReferral(
  db: Firestore,
  params: {
    userId: string;
    plan: "Pro Monthly" | "Pro Yearly" | "Weekly Pass" | "Pro Trial";
    trialExpiry?: string;
    renewalPlan?: string;
    renewalAmount?: number;
    orderId?: string;
    amountPaid: number;
    planId?: string | null;
    isReferralPrice?: boolean;
    razorpaySubscriptionId?: string | null;
    paymentId?: string | null;
    preserveActivatedAt?: boolean;
  }
): Promise<{ alreadyActive: boolean; ignored?: boolean }> {
  const {
    userId,
    plan,
    amountPaid,
    planId,
    isReferralPrice = false,
    razorpaySubscriptionId,
    paymentId,
    preserveActivatedAt = false,
  } = params;

  const userRef = db.collection("users").doc(userId);

  return db.runTransaction(async (tx) => {
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) {
      throw new Error("Payment account not found");
    }

    const userData = userSnap.data()!;
    const existingSub = userData.subscription || {};

    const sameSubscription = !!razorpaySubscriptionId &&
      existingSub.razorpaySubscriptionId === razorpaySubscriptionId;
    if (plan === "Weekly Pass") {
      if (paymentId && existingSub.paymentId === paymentId) return { alreadyActive: true };
      if (!params.orderId || userData.pendingWeeklyOrder?.orderId !== params.orderId || userData.weeklyPassUsed) {
        throw new Error("Weekly order does not match pending checkout");
      }
    } else {
      if (!razorpaySubscriptionId) throw new Error("Missing subscription reference");
      if (!sameSubscription && existingSub.razorpaySubscriptionId &&
          userData.pendingSubscription?.subscriptionId !== razorpaySubscriptionId) {
        return { alreadyActive: false, ignored: true };
      }
      if (sameSubscription && (existingSub.status === "cancelling" ||
          existingSub.status === "canceled" || existingSub.refundedAt ||
          (existingSub.status === "none" && existingSub.cancelledAt) ||
          (plan === "Pro Trial" && existingSub.plan !== "Pro Trial"))) {
        return { alreadyActive: existingSub.status === "active", ignored: true };
      }
    }

    // Read promo doc BEFORE any writes if referral has not yet been counted
    let promoRefToIncrement: DocumentReference | null = null;
    const referralCode = typeof userData.referredBy === "string" ? userData.referredBy.trim() : "";
    if (referralCode && !userData.referralCounted) {
      const exactRef = db.collection("promo_codes").doc(referralCode);
      const exactSnap = await tx.get(exactRef);
      if (exactSnap.exists) {
        if (isPromoValid(exactSnap.data())) {
          promoRefToIncrement = exactRef;
        }
      } else {
        const upper = referralCode.toUpperCase();
        if (upper !== referralCode) {
          const upperRef = db.collection("promo_codes").doc(upper);
          const upperSnap = await tx.get(upperRef);
          if (upperSnap.exists && isPromoValid(upperSnap.data())) {
            promoRefToIncrement = upperRef;
          }
        }
      }
    }

    const nowIso = new Date().toISOString();
    const updateData: Record<string, any> = {
      "subscription.plan": plan,
      "subscription.status": "active",
      "subscription.amountPaid": amountPaid,
      "subscription.isReferralPrice": isReferralPrice,
      "subscription.activatedAt":
        sameSubscription && preserveActivatedAt && existingSub.activatedAt ? existingSub.activatedAt : nowIso,
      updatedAt: nowIso,
      pendingSubscription: FieldValue.delete(),
      pendingWeeklyOrder: FieldValue.delete(),
    };

    if (!sameSubscription) {
      for (const key of ["cancelledAt", "cancelReason", "refundedAt", "refundId", "expiredAt", "paymentId"]) {
        updateData[`subscription.${key}`] = FieldValue.delete();
      }
    }
    if (planId) {
      updateData["subscription.planId"] = planId;
    }
    if (razorpaySubscriptionId) {
      updateData["subscription.razorpaySubscriptionId"] = razorpaySubscriptionId;
    }
    if (paymentId) {
      updateData["subscription.paymentId"] = paymentId;
    }

    if (plan === "Weekly Pass") {
      const expiry = new Date();
      expiry.setDate(expiry.getDate() + PRICING.TRIAL_DAYS);
      updateData["subscription.expiryDate"] = expiry.toISOString();
      updateData.weeklyPassUsed = true;
      updateData["subscription.razorpaySubscriptionId"] = FieldValue.delete();
      updateData["subscription.planId"] = FieldValue.delete();
    } else if (plan === "Pro Trial") {
      if (!params.trialExpiry || !(Date.parse(params.trialExpiry) > Date.now())) {
        throw new Error("Invalid trial expiry");
      }
      updateData["subscription.expiryDate"] = params.trialExpiry;
      updateData["subscription.renewalPlan"] = params.renewalPlan;
      updateData["subscription.renewalAmount"] = params.renewalAmount;
    } else {
      updateData["subscription.expiryDate"] = FieldValue.delete();
      if (existingSub.plan === "Pro Trial") updateData["subscription.activatedAt"] = nowIso;
    }
    if (plan !== "Pro Trial") {
      updateData["subscription.renewalPlan"] = FieldValue.delete();
      updateData["subscription.renewalAmount"] = FieldValue.delete();
    }

    if (promoRefToIncrement) {
      updateData.referralCounted = true;
      tx.update(promoRefToIncrement, { currentUses: FieldValue.increment(1) });
    }

    tx.update(userRef, updateData);

    const alreadyActive =
      !!razorpaySubscriptionId &&
      existingSub.razorpaySubscriptionId === razorpaySubscriptionId &&
      existingSub.status === "active";

    return { alreadyActive };
  });
}
