import { NextResponse } from 'next/server';
import { effectivePlan } from '@/lib/free-access';
import { requireAuth } from '@/lib/auth-middleware';
import { adminDb } from '@/lib/firebase-admin';
import { isRateLimited } from '@/lib/rate-limit';

export async function POST(req: Request) {
  try {
    // 1. Authenticate
    const authResult = await requireAuth(req);
    if (authResult instanceof NextResponse) return authResult;

    // 2. Rate limit
    if (await isRateLimited(`check-status:${authResult.uid}`, 5, 60_000)) {
      return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
    }

    if (!adminDb) return NextResponse.json({ error: 'Service unavailable.' }, { status: 503 });
    const snap = await adminDb.collection('users').doc(authResult.uid).get();
    const sub = snap.data()?.subscription;
    const plan = effectivePlan(sub);
    if (plan !== 'Free') {
      return NextResponse.json({
        hasActiveSubscription: true,
        plan,
        subscriptionId: sub.razorpaySubscriptionId || sub.paymentId || 'firestore',
      });
    }
    return NextResponse.json({ hasActiveSubscription: false });
  } catch (error: any) {
    // SECURITY (VULN-25): Sanitize error message
    console.error('[check-user-status] Error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}
