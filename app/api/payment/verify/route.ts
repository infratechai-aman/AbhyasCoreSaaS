import { NextResponse } from 'next/server';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import { requireAuth } from '@/lib/auth-middleware';
import { adminDb } from '@/lib/firebase-admin';
import { isRateLimited } from '@/lib/rate-limit';
import { parseBodyWithLimit } from '@/lib/body-limit';
import {
  activateSubscriptionAndCountReferral,
  inferPlanFromRazorpayData,
} from '@/lib/payment-server';
import { PRICING } from '@/lib/pricing';

function isSignatureValid(expectedHex: string, receivedHex: string): boolean {
  const hexRegex = /^[0-9a-f]+$/i;
  if (!hexRegex.test(receivedHex) || receivedHex.length % 2 !== 0) {
    return false;
  }
  const genBuffer = Buffer.from(expectedHex, 'hex');
  const sigBuffer = Buffer.from(receivedHex, 'hex');
  return genBuffer.length === sigBuffer.length && crypto.timingSafeEqual(genBuffer, sigBuffer);
}

export async function POST(req: Request) {
  try {
    // 1. Authenticate
    const authResult = await requireAuth(req);
    if (authResult instanceof NextResponse) return authResult;

    // 2. Rate limit: 5 verifications per minute per user
    if (await isRateLimited(`verify:${authResult.uid}`, 5, 60_000)) {
      return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
    }

    const body = await parseBodyWithLimit(req, '256kb');
    if (body instanceof NextResponse) return body;
    const {
      razorpay_payment_id,
      razorpay_subscription_id,
      razorpay_order_id,
      razorpay_signature,
      planType,
    } = body;

    if (!razorpay_payment_id || typeof razorpay_payment_id !== 'string' ||
      !razorpay_signature || typeof razorpay_signature !== 'string') {
      return NextResponse.json({ success: false, message: 'Missing payment parameters.' }, { status: 400 });
    }

    const isOrderVerification = typeof razorpay_order_id === 'string' && razorpay_order_id.length > 0;
    const isSubVerification = typeof razorpay_subscription_id === 'string' && razorpay_subscription_id.length > 0;

    if (!isOrderVerification && !isSubVerification) {
      return NextResponse.json({ success: false, message: 'Missing payment reference ID.' }, { status: 400 });
    }

    // 3. Verify Razorpay signature
    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      console.error('[verify] RAZORPAY_KEY_SECRET is not configured');
      return NextResponse.json({ error: 'Payment service misconfigured.' }, { status: 500 });
    }

    // Razorpay signs subscription checkouts as (payment_id|subscription_id)
    // and order checkouts as (order_id|payment_id).
    const signaturePayload = isSubVerification
      ? `${razorpay_payment_id}|${razorpay_subscription_id}`
      : `${razorpay_order_id}|${razorpay_payment_id}`;

    const generatedSignature = crypto
      .createHmac('sha256', secret)
      .update(signaturePayload)
      .digest('hex');

    if (!isSignatureValid(generatedSignature, razorpay_signature)) {
      return NextResponse.json({ success: false, message: 'Invalid signature' }, { status: 400 });
    }

    // 4. Server-side entitlement via Admin SDK
    if (!adminDb) {
      console.error('[verify] Admin DB not initialized');
      return NextResponse.json({ error: 'Server configuration error.' }, { status: 500 });
    }

    if (isOrderVerification) {
      const { alreadyActive } = await activateSubscriptionAndCountReferral(adminDb, {
        userId: authResult.uid,
        plan: 'Weekly Pass',
        amountPaid: PRICING.WEEKLY,
        isReferralPrice: false,
        paymentId: razorpay_payment_id,
      });

      return NextResponse.json(
        { success: true, ...(alreadyActive ? { message: 'Already activated.' } : {}) },
        { status: 200 }
      );
    }

    // Fetch authoritative subscription details from Razorpay so plan/price cannot be spoofed by client
    let subPlanId: string | null = null;
    let subNotes: Record<string, any> | null = null;

    if (process.env.RAZORPAY_KEY_ID) {
      try {
        const razorpay = new Razorpay({
          key_id: process.env.RAZORPAY_KEY_ID,
          key_secret: secret,
        });
        const rzpSub: any = await razorpay.subscriptions.fetch(razorpay_subscription_id);
        subPlanId = rzpSub?.plan_id || null;
        subNotes = rzpSub?.notes || null;
      } catch (fetchErr) {
        console.warn('[verify] Failed to fetch subscription details from Razorpay:', fetchErr);
      }
    }

    const inferred = inferPlanFromRazorpayData({
      planId: subPlanId,
      notes: subNotes,
      fallbackPlanType: planType,
    });

    const { alreadyActive } = await activateSubscriptionAndCountReferral(adminDb, {
      userId: authResult.uid,
      plan: inferred.plan,
      amountPaid: inferred.amountPaid,
      planId: subPlanId,
      isReferralPrice: inferred.isReferralPrice,
      razorpaySubscriptionId: razorpay_subscription_id,
      paymentId: razorpay_payment_id,
      preserveActivatedAt: true,
    });

    return NextResponse.json(
      { success: true, ...(alreadyActive ? { message: 'Already activated.' } : {}) },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('[verify] Error:', err);
    return NextResponse.json({ success: false, message: 'Verification failed.' }, { status: 500 });
  }
}
