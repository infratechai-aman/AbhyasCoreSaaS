import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { PRICING } from '@/lib/pricing';
import { adminDb } from '@/lib/firebase-admin';
import {
  activateSubscriptionAndCountReferral,
  subscriptionEntitlement,
} from '@/lib/payment-server';

/**
 * POST /api/payment/webhook
 *
 * Razorpay sends webhook events here for server-side payment confirmation.
 * This is the AUTHORITATIVE source for subscription status — not the client.
 *
 * Setup: Go to Razorpay Dashboard → Webhooks → Add New Webhook
 * URL: https://abhyascore.com/api/payment/webhook
 * Events: payment.captured, subscription.authenticated, subscription.activated,
 *         subscription.charged, subscription.cancelled, subscription.pending, subscription.halted,
 *         subscription.completed, payment.failed, refund.created, refund.processed
 * Secret: Set RAZORPAY_WEBHOOK_SECRET in your .env.local and Vercel
 */
const webhookRateLimiter = new Map<string, number[]>();

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "unknown";
    const now = Date.now();
    const hits = (webhookRateLimiter.get(ip) || []).filter(t => now - t < 60_000);
    if (hits.length > 50) {
      return NextResponse.json({ error: "Too many webhook requests" }, { status: 429 });
    }
    hits.push(now);
    webhookRateLimiter.set(ip, hits);
    const body = await req.text();
    const signature = req.headers.get('x-razorpay-signature');
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!secret) {
      console.error('[webhook] RAZORPAY_WEBHOOK_SECRET not configured. Rejecting event.');
      return NextResponse.json({ error: 'Webhook not configured.' }, { status: 500 });
    }

    if (!signature) {
      console.error('[webhook] Missing x-razorpay-signature header');
      return NextResponse.json({ error: 'Missing signature.' }, { status: 400 });
    }

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(body)
      .digest('hex');

    const hexRegex = /^[0-9a-f]+$/i;
    if (!hexRegex.test(signature) || signature.length % 2 !== 0) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
    }

    const sigBuffer = Buffer.from(signature, 'hex');
    const expectedBuffer = Buffer.from(expectedSignature, 'hex');
    if (sigBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedBuffer)) {
      console.error('[webhook] Invalid signature');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
    }

    const event = JSON.parse(body);
    const eventType = event.event;
    const payload = event.payload;

    if (!adminDb) {
      console.error('[webhook] Admin DB not initialized');
      return NextResponse.json({ error: 'Server error' }, { status: 500 });
    }

    // Idempotency: check if we already processed this event
    const eventId = event.event_id || `${eventType}_${crypto.createHash('sha256').update(body).digest('hex').slice(0, 16)}`;
    const webhookRef = adminDb.collection('webhook_events').doc(eventId);
    const existingEvent = await webhookRef.get();
    if (existingEvent.exists) {
      return NextResponse.json({ status: 'already_processed' });
    }

    switch (eventType) {
      case 'payment.captured': {
        const payment = payload.payment?.entity;
        if (!payment) break;

        const userId = payment.notes?.user_id;
        const planType = payment.notes?.plan_type;

        // A capture alone cannot distinguish a trial add-on from a renewal.
        // Recurring access comes from the subscription events or checkout verification.
        if (userId && planType === 'weekly_pass' && payment.order_id &&
            payment.currency === 'INR' && Number(payment.amount) === PRICING.WEEKLY * 100) {
          await activateSubscriptionAndCountReferral(adminDb, {
            userId,
            plan: 'Weekly Pass',
            amountPaid: PRICING.WEEKLY,
            orderId: payment.order_id,
            paymentId: payment.id,
          });
        }
        break;
      }

      case 'subscription.authenticated':
      case 'subscription.activated':
      case 'subscription.charged': {
        const subscription = payload.subscription?.entity;
        if (!subscription) break;

        const userId = subscription.notes?.user_id;
        if (userId) {
          const entitlement = subscriptionEntitlement(subscription, userId);
          if (!entitlement) break;
          await activateSubscriptionAndCountReferral(adminDb, {
            userId,
            ...entitlement,
            planId: subscription.plan_id,
            razorpaySubscriptionId: subscription.id,
            paymentId: payload.payment?.entity?.id || null,
            preserveActivatedAt: true,
          });
        }
        break;
      }

      case 'subscription.cancelled':
      case 'subscription.completed':
      case 'subscription.expired': {
        const subscription = payload.subscription?.entity;
        if (!subscription) break;

        const userId = subscription.notes?.user_id;
        if (userId) {
          const userRef = adminDb.collection('users').doc(userId);
          const userSnap = await userRef.get();

          if (userSnap.exists && subscription.id && userSnap.data()?.subscription?.razorpaySubscriptionId === subscription.id) {
            const current = userSnap.data()?.subscription;
            const endTimestamp = current.plan === 'Pro Trial'
              ? Date.parse(current.expiryDate) / 1000
              : subscription.ended_at || subscription.current_end;
            const nowSec = Math.floor(Date.now() / 1000);

            if (endTimestamp && endTimestamp > nowSec) {
              const expiryDate = new Date(endTimestamp * 1000).toISOString();
              await userRef.update({
                'subscription.status': 'cancelling',
                'subscription.expiryDate': expiryDate,
                'subscription.cancelledAt': new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              }, { lastUpdateTime: userSnap.updateTime! });
              console.info(`[webhook] User ${userId} cancel-at-cycle-end. Access until ${expiryDate}`);
            } else {
              await userRef.update({
                'subscription.plan': 'Free',
                'subscription.status': 'none',
                'subscription.cancelledAt': new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              }, { lastUpdateTime: userSnap.updateTime! });
              console.info(`[webhook] User ${userId} fully downgraded to Free.`);
            }
          }
        }
        break;
      }

      case 'subscription.pending':
      case 'subscription.halted': {
        const subscription = payload.subscription?.entity;
        if (!subscription) break;

        const userId = subscription.notes?.user_id;
        if (userId) {
          const userRef = adminDb.collection('users').doc(userId);
          const userSnap = await userRef.get();

          if (userSnap.exists && subscription.id && userSnap.data()?.subscription?.razorpaySubscriptionId === subscription.id) {
            await userRef.update({
              'subscription.status': 'past_due',
              updatedAt: new Date().toISOString(),
            }, { lastUpdateTime: userSnap.updateTime! });
          }
        }
        break;
      }

      case 'payment.failed': {
        const payment = payload.payment?.entity;
        console.warn('[webhook] Payment failed:', payment?.id, payment?.notes?.user_email);
        break;
      }

      case 'refund.created':
      case 'refund.processed': {
        const refund = payload.refund?.entity;
        if (refund) {
          const paymentId = refund.payment_id;
          console.info('[webhook] Refund event:', eventType, 'paymentId:', paymentId);

          if (paymentId) {
            const usersSnap = await adminDb.collection('users')
              .where('subscription.paymentId', '==', paymentId)
              .get();

            for (const userDoc of usersSnap.docs) {
              await userDoc.ref.update({
                'subscription.plan': 'Free',
                'subscription.status': 'none',
                'subscription.refundedAt': new Date().toISOString(),
                'subscription.refundId': refund.id,
                updatedAt: new Date().toISOString(),
              });
              console.info('[webhook] Downgraded user after refund:', userDoc.id);
            }
          }
        }
        break;
      }

      default:
        console.info('[webhook] Unhandled event type:', eventType);
    }

    await webhookRef.set({
      eventType,
      processedAt: new Date().toISOString(),
      userId: payload.payment?.entity?.notes?.user_id
           || payload.subscription?.entity?.notes?.user_id
           || null,
    });

    return NextResponse.json({ status: 'ok' });
  } catch (err: any) {
    console.error('[webhook] Error:', err);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
