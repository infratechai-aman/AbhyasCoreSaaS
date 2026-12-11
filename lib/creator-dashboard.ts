export interface CreatorReferralSignup {
  id: string;
  maskedEmail: string;
  createdAt: string;
  isPaid: boolean;
}

export interface CreatorDashboardData {
  codeId: string;
  totalRevenue: number;
  creatorEarnings: number;
  paidConversions: number;
  signupsToday: number;
  signupsThisWeek: number;
  signupsThisMonth: number;
  totalSignups: number;
  conversionRate: number | string;
  recentSignups: CreatorReferralSignup[];
}

export type CreatorDashboardViewState =
  | "loading"
  | "redirecting"
  | "not_creator"
  | "error"
  | "ready";

export function resolveCreatorDashboardViewState(params: {
  authLoading: boolean;
  loading: boolean;
  redirecting: boolean;
  hasUser: boolean;
  error: string | null;
  data: CreatorDashboardData | null;
}): CreatorDashboardViewState {
  if (params.redirecting) return "redirecting";
  if (params.authLoading) return "loading";
  if (!params.hasUser) return "redirecting";
  if (params.loading) return "loading";
  if (params.error === "NOT_CREATOR") return "not_creator";
  if (params.error) return "error";
  if (!params.data) return "loading";
  return "ready";
}
