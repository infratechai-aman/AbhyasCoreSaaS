import { trialCheckout, effectivePlan } from "@/lib/free-access";
import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { requireAuth } from '@/lib/auth-middleware';
import { adminDb } from '@/lib/firebase-admin';
import { isRateLimited } from '@/lib/rate-limit';
import { parseBodyWithLimit } from '@/lib/body-limit';
import {
  findPromoCodeDoc,
  getRazorpayPlanConfig,
  isPromoValid,
} from '@/lib/payment-server';
import { PRICING } from '@/lib/pricing';

const PENDING_SUB_TTL_MS = 30 * 60 * 1000; // 30 minutes

export async function POST(req: Request) {
  try {
    // 1. Authenticate
    const authResult = await requireAuth(req);
    if (authResult instanceof NextResponse) return authResult;

    // 2. Rate limit
    if (await isRateLimited(`create-sub:${authResult.uid}`, 5, 60_000)) {
      return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
    }

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });

    const body = await parseBodyWithLimit(req, '256kb');
    if (body instanceof NextResponse) return body;
    const rawPlanType = body.planType === 'yearly' ? 'yearly' : 'monthly';
    const skipTrial = Boolean(body.skipTrial);

    const userId = authResult.uid;
    const userEmail = authResult.email;

    // 3. Validate referral status SERVER-SIDE without consuming promo quota yet.
    //    Quota (promo_codes.currentUses) is incremented only on verified/captured payment.
    let isReferred = false;
    let referralCode = '';
    let userData: FirebaseFirestore.DocumentData | undefined;

    if (adminDb) {
      const userSnap = await adminDb.collection('users').doc(userId).get();
      if (userSnap.exists) {
        userData = userSnap.data();
        const rawCode = typeof userData?.referredBy === 'string' ? userData.referredBy.trim() : '';
        if (rawCode) {
          try {
            const promo = await findPromoCodeDoc(adminDb, rawCode);
            if (promo && isPromoValid(promo.data)) {
              isReferred = true;
              referralCode = promo.ref.id;
            }
          } catch (promoErr) {
            console.error('[create-subscription] Promo lookup failed:', promoErr);
          }
        }
      }
    }

    const planConfig = getRazorpayPlanConfig(rawPlanType, isReferred);
    const { planId, planKey, priceInr, isReferralPrice, totalCount } = planConfig;

    if (!planId) {
      console.error(`[create-subscription] Missing Razorpay plan ID for ${planKey} (referred=${isReferred})`);
      return NextResponse.json(
        { error: 'Plan ID not configured. Contact support.' },
        { status: 500 }
      );
    }

    if (body.trialOffer === true && (skipTrial || rawPlanType !== 'monthly')) {
      return NextResponse.json({ error: 'Invalid trial selection.' }, { status: 400 });
    }
    const useTrial = trialCheckout(rawPlanType === "monthly", isReferred, skipTrial, body.trialOffer === true);
    if (body.trialOffer && (!userData || effectivePlan(userData.subscription) !== "Free")) {
      return NextResponse.json({ error: "Please check your subscription before starting a trial." }, { status: 409 });
    }

    // 4. Reuse recent unpaid ('created') subscription for the same user/plan/mode
    //    so double-clicks or modal dismissals do not pile up orphan Razorpay orders.
    const pending = userData?.pendingSubscription;
    if (
      pending?.subscriptionId &&
      pending.planId === planId &&
      pending.isTrial === useTrial &&
      typeof pending.createdAt === 'number' &&
      Date.now() - pending.createdAt < PENDING_SUB_TTL_MS
    ) {
      try {
        const existingSub: any = await razorpay.subscriptions.fetch(pending.subscriptionId);
        if (existingSub && existingSub.status === 'created') {
          return NextResponse.json({
            subscriptionId: existingSub.id,
            status: existingSub.status,
            reused: true,
          });
        }
      } catch {
        // Pending subscription expired or missing — create a fresh one below
      }
    }

    const sharedNotes = {
      user_id: userId,
      user_email: userEmail,
      plan_type: planKey,
      plan_id: planId,
      plan_price: String(priceInr),
      is_referral_price: isReferralPrice ? 'true' : 'false',
      referral: isReferred ? 'true' : 'false',
      referral_code: referralCode,
    };

    let subscription: any;

    if (!useTrial) {
      // Referred users OR direct purchase: skip trial, go straight to full plan
      subscription = await razorpay.subscriptions.create({
        plan_id: planId,
        customer_notify: 1,
        total_count: totalCount,
        notes: sharedNotes,
      });
    } else {
      // Trial flow: 7-day trial with ₹7 upfront addon
      const trialDays = PRICING.TRIAL_DAYS;
      const upfrontAmount = PRICING.TRIAL_UPFRONT * 100; // ₹7 in paise
      const trialEndTimestamp = Math.floor(Date.now() / 1000) + trialDays * 24 * 60 * 60;

      subscription = await razorpay.subscriptions.create({
        plan_id: planId,
        customer_notify: 1,
        total_count: totalCount,
        start_at: trialEndTimestamp,
        addons: [
          {
            item: {
              name: '7-Day Pro Trial',
              amount: upfrontAmount,
              currency: 'INR',
            },
          },
        ],
        notes: { ...sharedNotes, trial_end: String(trialEndTimestamp) },
      });
    }

    if (adminDb && userData) {
      await adminDb.collection('users').doc(userId).update({
        pendingSubscription: {
          subscriptionId: subscription.id,
          planId,
          planType: rawPlanType,
          isTrial: useTrial,
          createdAt: Date.now(),
        },
        updatedAt: new Date().toISOString(),
      }).catch((err) => {
        console.warn('[create-subscription] Failed to persist pendingSubscription:', err);
      });
    }

    return NextResponse.json({
      subscriptionId: subscription.id,
      status: subscription.status,
    });
  } catch (error: any) {
    console.error('[create-subscription] Error:', error?.error?.description || error?.message || error);
    return NextResponse.json({ error: error?.error?.description || 'Failed to create subscription.' }, { status: 500 });
  }
}
