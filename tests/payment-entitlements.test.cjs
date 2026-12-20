const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadTs } = require("./load-ts.cjs");
const { FieldValue } = require("firebase-admin/firestore");
const { effectivePlan } = loadTs("lib/free-access.ts");
const { subscriptionEntitlement, activateSubscriptionAndCountReferral: activate } =
  loadTs("lib/payment-server.ts");

const end = Math.floor(Date.now() / 1000) + 7 * 86400;
const sub = {
  id: "sub_test", plan_id: "monthly", status: "authenticated", start_at: end, paid_count: 0,
  notes: { user_id: "student", plan_type: "pro_monthly", plan_price: "99", trial_end: String(end) },
};
const active = { ...sub, status: "active", paid_count: 1 };
function fixture(user = {}) {
  user.subscription ??= {};
  const db = {
    collection: () => ({ doc: id => id }),
    runTransaction: fn => fn({
      get: async () => ({ exists: true, data: () => user }),
      update: (_, patch) => {
        for (const [path, value] of Object.entries(patch)) {
          const target = path.startsWith("subscription.") ? user.subscription : user;
          const key = path.split(".").pop();
          if (FieldValue.delete().isEqual(value)) delete target[key];
          else target[key] = value;
        }
      },
    }),
  };
  const apply = (entity, paymentId) => activate(db, {
    ...subscriptionEntitlement(entity, "student"), userId: "student",
    razorpaySubscriptionId: entity.id, planId: entity.plan_id, paymentId, preserveActivatedAt: true,
  });
  return { db, user, apply };
}

test("trial uses the exact provider deadline and the upfront amount, even on replay", async () => {
  const { user, apply } = fixture();
  await apply(sub, "addon");
  await apply(sub, "addon");
  const saved = user.subscription;
  assert.equal(saved.amountPaid, 7);
  assert.equal(saved.renewalAmount, 99);
  assert.equal(saved.renewalPlan, "Pro Monthly");
  assert.equal(Date.parse(saved.expiryDate), end * 1000);
  assert.equal(effectivePlan(saved, end * 1000 - 1), "Pro Trial");
  assert.equal(effectivePlan(saved, end * 1000), "Free");
});

test("unpaid, expired, failed or unrelated subscriptions grant no new access", () => {
  for (const status of ["created", "pending", "halted", "cancelled", "expired", "completed", "active"]) {
    assert.equal(subscriptionEntitlement({ ...sub, status }, "student"), null);
  }
  assert.equal(subscriptionEntitlement(sub, "another"), null);
  assert.equal(subscriptionEntitlement(sub, "student", end * 1000), null);
  assert.equal(subscriptionEntitlement({ ...sub, start_at: null, notes: { user_id: "student" } }, "student"), null);
});

test("paid renewal clears trial expiry and ignores out-of-order authentication", async () => {
  const { user, apply } = fixture();
  await apply(sub, "addon");
  await apply(active, "renewal");
  await apply(sub, "addon");
  const saved = user.subscription;
  assert.equal(saved.paymentId, "renewal");
  assert.equal(saved.expiryDate, undefined);
  assert.equal(saved.renewalAmount, undefined);
  assert.equal(saved.amountPaid, 99);
  assert.equal(effectivePlan(saved, end * 1000 + 1), "Pro Monthly");
});

test("trial cancellation does not restart renewal on duplicate events", async () => {
  const { user, apply } = fixture();
  await apply(sub, "addon");
  user.subscription.status = "cancelling";
  await apply(sub, "addon");
  assert.equal(user.subscription.status, "cancelling");
  assert.equal(effectivePlan(user.subscription, end * 1000), "Free");
});

test("direct and referred yearly checkouts retain the provider price", () => {
  for (const price of [699, 899]) {
    const result = subscriptionEntitlement({ ...active, plan_id: "annual", notes: {
      user_id: "student", plan_type: "pro_yearly", plan_price: String(price),
    } }, "student");
    assert.equal(result.plan, "Pro Yearly");
    assert.equal(result.amountPaid, price);
  }
});

test("the separate weekly order is account-bound and cannot extend on duplicate verification", async () => {
  const { user, db } = fixture({ pendingWeeklyOrder: { orderId: "order_test" } });
  const order = { userId: "student", amountPaid: 7, plan: "Weekly Pass", paymentId: "weekly", orderId: "order_test" };
  await assert.rejects(activate(db, { ...order, orderId: "other" }));
  await activate(db, order);
  const expiry = user.subscription.expiryDate;
  assert.equal((await activate(db, order)).alreadyActive, true);
  assert.equal(user.subscription.expiryDate, expiry);
  assert.equal(effectivePlan(user.subscription), "Weekly Pass");
});

test("a previous subscription cannot replace a newer paid membership", async () => {
  const { user, apply } = fixture({ subscription: {
    status: "active", plan: "Pro Yearly", razorpaySubscriptionId: "newer",
  } });
  assert.equal((await apply(active, "late")).ignored, true);
  assert.equal(effectivePlan(user.subscription), "Pro Yearly");
});
