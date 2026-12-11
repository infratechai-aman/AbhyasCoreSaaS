const test = require("node:test");
const assert = require("node:assert/strict");
const { loadTs } = require("./load-ts.cjs");
const { resolveCreatorDashboardViewState } = loadTs("lib/creator-dashboard.ts");

test("creator dashboard stays in loading/redirecting state on 401 when data is null", () => {
  assert.equal(
    resolveCreatorDashboardViewState({
      authLoading: false,
      loading: false, // simulates .finally() running or already settled
      redirecting: true, // set on 401 before logout/redirect
      hasUser: true,
      error: null,
      data: null,
    }),
    "redirecting"
  );
});

test("creator dashboard handles !user cleanly by transitioning to redirecting", () => {
  assert.equal(
    resolveCreatorDashboardViewState({
      authLoading: false,
      loading: false,
      redirecting: false,
      hasUser: false,
      error: null,
      data: null,
    }),
    "redirecting"
  );
});

test("creator dashboard renders not_creator on 404 without touching data", () => {
  assert.equal(
    resolveCreatorDashboardViewState({
      authLoading: false,
      loading: false,
      redirecting: false,
      hasUser: true,
      error: "NOT_CREATOR",
      data: null,
    }),
    "not_creator"
  );
});

test("creator dashboard never enters ready state while data is null", () => {
  assert.equal(
    resolveCreatorDashboardViewState({
      authLoading: false,
      loading: false,
      redirecting: false,
      hasUser: true,
      error: null,
      data: null,
    }),
    "loading"
  );
});

test("creator dashboard renders ready only when data is populated", () => {
  assert.equal(
    resolveCreatorDashboardViewState({
      authLoading: false,
      loading: false,
      redirecting: false,
      hasUser: true,
      error: null,
      data: {
        codeId: "AMAN100",
        totalRevenue: 8990,
        creatorEarnings: 3596,
        paidConversions: 10,
        signupsToday: 2,
        signupsThisWeek: 12,
        signupsThisMonth: 45,
        totalSignups: 80,
        conversionRate: 12.5,
        recentSignups: [],
      },
    }),
    "ready"
  );
});
