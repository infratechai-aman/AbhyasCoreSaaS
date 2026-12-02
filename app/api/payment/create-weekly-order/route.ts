import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { requireAuth } from '@/lib/auth-middleware';
import { adminDb } from '@/lib/firebase-admin';
import { isRateLimited } from '@/lib/rate-limit';
import { PRICING } from '@/lib/pricing';

const PENDING_ORDER_TTL_MS = 30 * 60 * 1000;

export async function POST(req: Request) {
  try {
    // 1. Authenticate
    const authResult = await requireAuth(req);
    if (authResult instanceof NextResponse) return authResult;

    // 2. Rate limit
    if (await isRateLimited(`weekly:${authResult.uid}`, 3, 60_000)) {
      return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
    }

    const userId = authResult.uid;
    const userEmail = authResult.email;
    let userData: FirebaseFirestore.DocumentData | undefined;

    // 3. Enforce one-time-per-account rule using Admin SDK
    if (adminDb) {
      const userSnap = await adminDb.collection('users').doc(userId).get();
      if (userSnap.exists) {
        userData = userSnap.data();
        if (userData?.weeklyPassUsed === true) {
          return NextResponse.json(
            { error: 'Weekly Pass has already been used on this account. Upgrade to Pro Monthly.' },
            { status: 403 }
          );
        }
      }
    }

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });

    // 4. Reuse recent unpaid Weekly Pass order so duplicate clicks don't spawn extra orders
    const pendingOrder = userData?.pendingWeeklyOrder;
    if (
      pendingOrder?.orderId &&
      typeof pendingOrder.createdAt === 'number' &&
      Date.now() - pendingOrder.createdAt < PENDING_ORDER_TTL_MS
    ) {
      try {
        const existingOrder: any = await razorpay.orders.fetch(pendingOrder.orderId);
        if (existingOrder && existingOrder.status === 'created') {
          return NextResponse.json({
            orderId: existingOrder.id,
            amount: existingOrder.amount,
            currency: existingOrder.currency,
            reused: true,
          });
        }
      } catch {
        // Proceed to create a fresh order
      }
    }

    const order = await razorpay.orders.create({
      amount: PRICING.WEEKLY * 100, // ₹7 in paise
      currency: 'INR',
      receipt: `weekly_${userId}_${Date.now()}`,
      notes: {
        user_id: userId,
        user_email: userEmail,
        plan_type: 'weekly_pass',
        plan_price: String(PRICING.WEEKLY),
      },
    });

    if (adminDb && userData) {
      await adminDb.collection('users').doc(userId).update({
        pendingWeeklyOrder: {
          orderId: order.id,
          createdAt: Date.now(),
        },
        updatedAt: new Date().toISOString(),
      }).catch(() => {});
    }

    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
    });
  } catch (error: any) {
    console.error('[create-weekly-order] Error:', error);
    return NextResponse.json({ error: 'Failed to create order.' }, { status: 500 });
  }
}
