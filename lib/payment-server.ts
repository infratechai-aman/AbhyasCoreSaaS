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

export async function activateSubscriptionAndCountReferral(
  db: Firestore,
  params: {
    userId: string;
    plan: "Pro Monthly" | "Pro Yearly" | "Weekly Pass";
    amountPaid: number;
    planId?: string | null;
    isReferralPrice?: boolean;
    razorpaySubscriptionId?: string | null;
    paymentId?: string | null;
    preserveActivatedAt?: boolean;
  }
): Promise<{ alreadyActive: boolean }> {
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
      return { alreadyActive: false };
    }

    const userData = userSnap.data()!;
    const existingSub = userData.subscription || {};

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
        preserveActivatedAt && existingSub.activatedAt ? existingSub.activatedAt : nowIso,
      updatedAt: nowIso,
      pendingSubscription: FieldValue.delete(),
      pendingWeeklyOrder: FieldValue.delete(),
    };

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
