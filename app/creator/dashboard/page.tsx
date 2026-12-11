"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Users,
  CreditCard,
  TrendingUp,
  Sparkles,
  ShieldAlert,
  Link2 as LinkIcon,
  Copy,
  CheckCircle2,
  Lock,
  IndianRupee,
  Wallet,
  CalendarDays,
  CalendarRange,
  Calendar
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { authenticatedFetch } from "@/lib/api";
import {
  resolveCreatorDashboardViewState,
  type CreatorDashboardData,
} from "@/lib/creator-dashboard";

export default function AffiliateHubPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [redirecting, setRedirecting] = useState(false);
  const [data, setData] = useState<CreatorDashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setRedirecting(true);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let isRedirecting = false;
    setLoading(true);

    authenticatedFetch("/api/creator/referrals")
      .then(async (res) => {
        if (cancelled) return;
        const json = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          if (res.status === 404) {
            setError("NOT_CREATOR");
          } else if (res.status === 401) {
            isRedirecting = true;
            setRedirecting(true);
            try {
              await logout();
            } catch {}
            if (typeof window !== "undefined") {
              window.location.replace("/creator/login");
            }
          } else {
            setError(json.error || "Failed to load data.");
          }
        } else {
          setData(json.data ?? null);
        }
      })
      .catch((err) => {
        if (cancelled || isRedirecting) return;
        console.error(err);
        setError("Network error. Please try again.");
      })
      .finally(() => {
        if (!cancelled && !isRedirecting) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user, authLoading, logout]);

  const handleCopy = () => {
    if (!data?.codeId) return;
    navigator.clipboard.writeText(`https://abhyascore.com/register?ref=${data.codeId}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const viewState = resolveCreatorDashboardViewState({
    authLoading,
    loading,
    redirecting,
    hasUser: Boolean(user),
    error,
    data,
  });

  if (viewState === "loading" || viewState === "redirecting") {
    return (
      <div className="flex h-[60vh] w-full flex-col items-center justify-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600"></div>
        {viewState === "redirecting" && (
          <p className="text-[13px] font-medium text-slate-500">Redirecting to Creator Login...</p>
        )}
      </div>
    );
  }

  // Not a creator state
  if (viewState === "not_creator") {
    return (
      <div className="flex h-[70vh] flex-col items-center justify-center text-center px-4">
        <div className="flex h-24 w-24 items-center justify-center rounded-[32px] bg-gradient-to-br from-slate-100 to-slate-50 border border-slate-200 shadow-sm mb-6">
          <Lock className="h-10 w-10 text-slate-400" />
        </div>
        <h1 className="font-display text-3xl font-bold text-slate-900 mb-3">
          Creator Access Required
        </h1>
        <p className="text-[15px] text-slate-500 max-w-[400px] leading-relaxed">
          The Affiliate Hub is exclusively for verified AbhyasCore creators. If you are a creator, please make sure your account is linked to your promo code by contacting support.
        </p>
        <button 
          onClick={() => window.location.href = "mailto:support@abhyascore.com"}
          className="mt-8 rounded-2xl bg-slate-900 px-6 py-3.5 text-[14px] font-bold text-white shadow-xl shadow-slate-900/10 hover:bg-slate-800 transition-all hover:scale-[1.02]"
        >
          Contact Support
        </button>
      </div>
    );
  }

  if (viewState === "error" || error) {
    return (
      <div className="flex h-[50vh] flex-col items-center justify-center text-center px-4">
        <ShieldAlert className="h-12 w-12 text-rose-500 mb-4" />
        <h2 className="text-xl font-bold text-slate-900">Something went wrong</h2>
        <p className="text-slate-500 mt-2">{error}</p>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  return (
    <div className="mx-auto max-w-5xl animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Affiliate Hub
          </h1>
          <p className="mt-2 text-[14px] text-slate-500 font-medium">
            Track your referrals, conversions, and impact in real-time.
          </p>
        </div>
      </div>

      {/* Code Link Section */}
      <motion.div
         initial={{ opacity: 0, y: 20 }}
         animate={{ opacity: 1, y: 0 }}
         className="mb-8 rounded-[24px] border border-indigo-200/80 bg-gradient-to-r from-indigo-50/50 to-white p-6 sm:p-8 shadow-sm relative overflow-hidden"
      >
         <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none text-indigo-900">
           <LinkIcon className="w-32 h-32" />
         </div>
         
         <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
                  <Sparkles className="h-4 w-4" />
                </div>
                <h2 className="text-[15px] font-bold text-slate-900 uppercase tracking-widest">Your Custom Link</h2>
              </div>
              <p className="text-[13px] text-slate-500 font-medium">Share this link to automatically track signups and sales.</p>
            </div>
            
            <div className="flex items-center gap-3 bg-white p-2 pl-4 rounded-2xl border border-indigo-100 shadow-sm max-w-md w-full sm:w-auto">
               <span className="text-[14px] font-bold text-slate-700 truncate w-full sm:w-64 select-all">
                 https://abhyascore.com/register?ref={data?.codeId ?? ""}
               </span>
               <button 
                  type="button"
                  onClick={handleCopy}
                  aria-label="Copy referral link"
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-all ${copied ? 'bg-emerald-500 text-white' : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'}`}
               >
                 {copied ? <CheckCircle2 className="h-5 w-5" /> : <Copy className="h-4 w-4" />}
               </button>
            </div>
         </div>
      </motion.div>

      {/* ═══════ FINANCE SECTION ═══════ */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="mb-8 rounded-[24px] border border-emerald-200/80 bg-gradient-to-r from-emerald-50/40 via-white to-teal-50/40 p-6 sm:p-8 shadow-sm relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 p-8 opacity-[0.03] pointer-events-none text-emerald-900">
          <IndianRupee className="w-40 h-40" />
        </div>
        <div className="flex items-center gap-2 mb-6 relative z-10">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
            <Wallet className="h-4 w-4" />
          </div>
          <h2 className="text-[15px] font-bold text-slate-900 uppercase tracking-widest">Earnings</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 relative z-10">
          <div className="rounded-2xl bg-white border border-emerald-100 p-5 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-widest text-slate-500 mb-1">Total Revenue Generated</p>
            <div className="flex items-baseline gap-1">
              <span className="text-[11px] font-bold text-slate-500">₹</span>
              <span className="font-display text-[36px] font-bold tracking-tight text-slate-900">{data?.totalRevenue?.toLocaleString("en-IN") || 0}</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1 font-medium">From {data?.paidConversions ?? 0} paid conversions</p>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 p-5 shadow-lg shadow-emerald-500/20 text-white">
            <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-100/90 mb-1">Your Earnings (40%)</p>
            <div className="flex items-baseline gap-1">
              <span className="text-[11px] font-bold text-emerald-100">₹</span>
              <span className="font-display text-[36px] font-bold tracking-tight">{data?.creatorEarnings?.toLocaleString("en-IN") || 0}</span>
            </div>
            <p className="text-[11px] text-emerald-100/80 mt-1 font-medium">Commission rate: 40%</p>
          </div>
        </div>
      </motion.div>

      {/* ═══════ TIME-BASED REFERRAL CARDS ═══════ */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 mb-8">
        {[
          { label: "Today", value: data?.signupsToday ?? 0, icon: CalendarDays, color: "text-sky-600", bg: "bg-sky-50", border: "border-sky-100", gradient: "from-sky-500 to-blue-500" },
          { label: "This Week", value: data?.signupsThisWeek ?? 0, icon: CalendarRange, color: "text-violet-600", bg: "bg-violet-50", border: "border-violet-100", gradient: "from-violet-500 to-purple-500" },
          { label: "This Month", value: data?.signupsThisMonth ?? 0, icon: Calendar, color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-100", gradient: "from-amber-500 to-orange-500" },
        ].map((stat, i) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.08 }}
              className={`group relative overflow-hidden rounded-[24px] border ${stat.border} bg-white p-6 shadow-sm hover:shadow-md transition-all`}
            >
              <div className="flex items-center justify-between relative z-10">
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${stat.bg} ${stat.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-5 relative z-10">
                <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-500">Referrals {stat.label}</h3>
                <span className="mt-1 block font-display text-[32px] font-bold tracking-tight text-slate-900">
                  {stat.value}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* ═══════ OVERVIEW METRICS ═══════ */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 mb-8">
        {[
          { label: "Total Signups", value: data?.totalSignups ?? 0, icon: Users, color: "text-indigo-600", bg: "bg-indigo-50", border: "border-indigo-100" },
          { label: "Pro Conversions", value: data?.paidConversions ?? 0, icon: CreditCard, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-100" },
          { label: "Conversion Rate", value: `${data?.conversionRate ?? 0}%`, icon: TrendingUp, color: "text-violet-600", bg: "bg-violet-50", border: "border-violet-100" },
        ].map((stat, i) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.08 }}
              className={`group relative overflow-hidden rounded-[24px] border ${stat.border} bg-white p-6 shadow-sm hover:shadow-md transition-all`}
            >
              <div className="flex items-center justify-between relative z-10">
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${stat.bg} ${stat.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-5 relative z-10">
                <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-400">{stat.label}</h3>
                <span className="mt-1 block font-display text-[32px] font-bold tracking-tight text-slate-900">
                  {stat.value}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Recent Activity Table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="rounded-[24px] border border-slate-200/80 bg-white shadow-sm overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div>
            <h2 className="text-[16px] font-bold text-slate-900">Recent Signups</h2>
            <p className="text-[12px] text-slate-500 mt-0.5">Your latest 50 referred students.</p>
          </div>
          <div className="flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-100 px-3 py-1 text-[11px] font-bold text-emerald-600">
            LIVE
          </div>
        </div>
        
        {(data?.recentSignups?.length ?? 0) === 0 ? (
           <div className="p-12 text-center flex flex-col items-center">
              <div className="h-16 w-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                 <Users className="h-6 w-6 text-slate-300" />
              </div>
              <h3 className="text-[14px] font-bold text-slate-700">No signups yet</h3>
              <p className="text-[13px] text-slate-500 mt-1">Share your link to get started!</p>
           </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-slate-50/50 text-[11px] font-bold uppercase tracking-widest text-slate-500">
                <tr>
                  <th className="px-6 py-4 font-bold">User</th>
                  <th className="px-6 py-4 font-bold">Date Joined</th>
                  <th className="px-6 py-4 font-bold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.recentSignups ?? []).map((signup: any) => (
                  <tr key={signup.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap font-medium text-slate-700">
                      {signup.maskedEmail}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-slate-500">
                      {new Date(signup.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      {signup.isPaid ? (
                         <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-1 text-[11px] font-bold text-white shadow-sm">
                            <Sparkles className="h-3 w-3" /> PRO
                         </span>
                      ) : (
                         <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-500">
                            FREE
                         </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

    </div>
  );
}
