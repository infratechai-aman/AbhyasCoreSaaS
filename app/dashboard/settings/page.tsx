"use client";

import { useState, useMemo, useEffect } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { InstallAppSettingsCard } from "@/components/pwa/install-app";
import { 
  Bell, Shield, Moon, ChevronRight, Check, Zap, Target, 
  Crown, Calendar, CreditCard, Clock, AlertTriangle,
  Sparkles, ArrowUpRight, X, Trash2
} from "lucide-react";
import { effectivePlan } from "@/lib/free-access";
import { useAuth } from "@/lib/auth-context";
import { authenticatedFetch } from "@/lib/api";
import { PRICING, getYearlyPrice, getYearlySavingsPercent, resolveUserRevenue } from "@/lib/pricing";

export default function SettingsPage() {
  const { userData, user } = useAuth();
  const [notifications, setNotifications] = useState({ email: true, practice: true, results: false });
  const [dailyGoal, setDailyGoal] = useState(30);
  const [cancelling, setCancelling] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Load persisted preferences on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem("abhyas_settings");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.notifications) setNotifications(parsed.notifications);
        if (parsed.dailyGoal) setDailyGoal(parsed.dailyGoal);
      }
    } catch {}
  }, []);

  // Persist preferences on change
  useEffect(() => {
    try {
      localStorage.setItem("abhyas_settings", JSON.stringify({ notifications, dailyGoal }));
    } catch {}
  }, [notifications, dailyGoal]);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // Derive subscription info
  const sub = userData?.subscription;
  const isPro = effectivePlan(sub) !== "Free";
  const isTrial = sub?.plan === "Pro Trial";
  const endsWithoutRenewal = sub?.status === "cancelling" || sub?.plan === "Weekly Pass";
  const planName = isPro ? sub.plan : "Free Tier";
  const isYearly = sub?.plan?.includes("Yearly");
  const isWeekly = sub?.plan?.includes("Weekly");

  // Calculate next billing date
  const nextBillingDate = useMemo(() => {
    if (!isPro) return null;
    if (sub?.expiryDate && (isTrial || endsWithoutRenewal)) return new Date(sub.expiryDate);
    const activatedStr = sub?.activatedAt || userData?.createdAt;
    const activated = activatedStr ? new Date(activatedStr) : new Date();
    const now = new Date();
    
    if (isYearly) {
      // Add years until we're in the future
      let next = new Date(activated);
      while (next <= now) {
        next.setFullYear(next.getFullYear() + 1);
      }
      return next;
    } else if (isWeekly) {
      let next = new Date(activated);
      while (next <= now) {
        next.setDate(next.getDate() + 7);
      }
      return next;
    } else {
      // Monthly
      let next = new Date(activated);
      while (next <= now) {
        next.setMonth(next.getMonth() + 1);
      }
      return next;
    }
  }, [isPro, isTrial, endsWithoutRenewal, sub?.expiryDate, sub?.activatedAt, userData?.createdAt, isYearly, isWeekly]);

  const daysUntilBilling = useMemo(() => {
    if (!nextBillingDate) return null;
    const diff = nextBillingDate.getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }, [nextBillingDate]);

  const formatDate = (date: Date) => {
    return date.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  };

  const isReferredUser = !!userData?.referredBy;
  const effectiveYearlyPrice = getYearlyPrice(isReferredUser);
  const yearlySavingsPercent = getYearlySavingsPercent(isReferredUser);
  const resolvedAmount = isTrial ? sub.renewalAmount ?? PRICING.MONTHLY : resolveUserRevenue(userData);
  const planPrice = resolvedAmount > 0
    ? `₹${resolvedAmount}`
    : isYearly
      ? `₹${effectiveYearlyPrice}`
      : isWeekly
        ? `₹${PRICING.WEEKLY}`
        : `₹${PRICING.MONTHLY}`;
  const billingCycle = isYearly || (isTrial && sub.renewalPlan === "Pro Yearly") ? "year" : isWeekly ? "week" : "month";

  const handleCancelSubscription = async () => {
    setCancelling(true);
    try {
      const res = await authenticatedFetch("/api/payment/cancel-subscription", {
        method: "POST",
      });
      const data = await res.json();
      
      if (data.success) {
        setToast({ message: data.message || "Subscription cancelled.", type: "success" });
        setTimeout(() => window.location.reload(), 1500);
      } else {
        setToast({ message: data.error || "Failed to cancel subscription.", type: "error" });
      }
    } catch (err) {
      setToast({ message: "An error occurred. Please try again.", type: "error" });
    } finally {
      setCancelling(false);
      setShowCancelConfirm(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      const res = await authenticatedFetch("/api/account/delete", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setToast({ message: "Account deleted. Redirecting...", type: "success" });
        // Clear local data
        try { localStorage.clear(); sessionStorage.clear(); } catch {}
        setTimeout(() => window.location.href = "/", 2000);
      } else {
        setToast({ message: data.error || "Failed to delete account.", type: "error" });
      }
    } catch {
      setToast({ message: "An error occurred. Please contact support.", type: "error" });
    } finally {
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  if (!user || !userData) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#fafafc]">
        <h1 className="sr-only">Account Settings</h1>
        <div className="w-10 h-10 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <DashboardShell>
      <div className="flex flex-col h-full bg-[var(--app-bg)] md:bg-[#fafafc] px-4 pt-2 pb-4 md:p-8 overflow-x-hidden overflow-y-auto">
        
        {/* Header */}
        <div className="mb-6 md:mb-8 max-w-3xl">
          <div className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-bold tracking-[0.2em] uppercase mb-4 shadow-sm">
            <Shield className="w-3.5 h-3.5" /> Account & Preferences
          </div>
          <h1 className="text-[24px] md:text-[32px] font-display font-bold text-slate-900 tracking-tight leading-tight md:leading-none mb-2 md:mb-3">Settings</h1>
          <p className="text-slate-500 text-[14px]">
            Manage your membership, billing, and preferences.
          </p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_1fr] gap-8 max-w-5xl">
          
          {/* Left Column */}
          <div className="space-y-6">
            
            {/* ═══════════ MEMBERSHIP SECTION (Netflix-style) ═══════════ */}
            <div className="bg-white rounded-[24px] border border-slate-200/60 shadow-[0_2px_12px_rgba(0,0,0,0.02)] overflow-hidden">
              <div className="p-6 pb-0">
                <div className="flex items-center gap-2 mb-1">
                  <Crown className={`w-5 h-5 ${isPro ? "text-indigo-600" : "text-slate-400"}`} />
                  <h3 className="text-[18px] font-display font-bold text-slate-900">Membership</h3>
                </div>
                <p className="text-[12px] text-slate-500 mb-5">Plan Details</p>
              </div>

              {/* Plan Card with gradient top border */}
              <div className="mx-6 mb-5">
                <div className="rounded-xl overflow-hidden border border-slate-200">
                  <div className={`h-1.5 ${isPro ? "bg-gradient-to-r from-indigo-600 via-violet-500 to-indigo-600" : "bg-slate-300"}`} />
                  <div className="p-4">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[15px] font-bold text-slate-900">{planName}</span>
                      {isPro && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-bold uppercase tracking-wider border border-emerald-100">Active</span>
                      )}
                    </div>
                    <p className="text-[12px] text-slate-500 leading-relaxed">
                      {isPro 
                        ? endsWithoutRenewal ? "Access continues until the end of your current period."
                          : isTrial ? `₹${PRICING.TRIAL_UPFRONT} trial, then ${planPrice}/${billingCycle} with AutoPay.`
                          : `Unlimited mocks, AI tutor, PYQ archive, and full analytics — ${planPrice}/${billingCycle}.`
                        : "Limited access. Upgrade to Pro for unlimited mocks, AI tutor, and more."
                      }
                    </p>
                  </div>
                </div>
              </div>

              {/* Change Plan Row */}
              {isPro && !isYearly && (
                <button 
                  onClick={() => window.location.href = "/dashboard?checkout=Pro Yearly&direct=1"}
                  className="mx-6 mb-4 w-[calc(100%-48px)] flex items-center justify-between p-4 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors group"
                >
                  <div>
                    <span className="text-[14px] font-bold text-slate-900">Change plan</span>
                    <p className="text-[11px] text-slate-500">Switch to Yearly and save {yearlySavingsPercent}%</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-600 transition-colors" />
                </button>
              )}

              {!isPro && (
                <div className="mx-6 mb-4 space-y-2">
                  <button 
                    onClick={() => window.location.href = "/dashboard?checkout=Pro Monthly&direct=1"}
                    className="w-full flex items-center justify-between p-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition-colors group"
                  >
                    <div className="text-left">
                      <span className="text-[14px] font-bold">Upgrade to Pro</span>
                      <p className="text-[11px] text-indigo-200">₹{PRICING.WEEKLY}/week · ₹{PRICING.MONTHLY}/month · ₹{effectiveYearlyPrice}/year — unlock everything</p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-indigo-200 group-hover:text-white transition-colors" />
                  </button>
                </div>
              )}

              <div className="border-t border-slate-100" />

              {/* Payment Info Section */}
              <div className="p-6 pt-5">
                <p className="text-[12px] text-slate-500 font-bold uppercase tracking-wider mb-4">Payment Info</p>

                {isPro ? (
                  <div className="space-y-0">
                    {/* Next Payment */}
                    {nextBillingDate && (
                      <div className="flex items-start gap-4 p-4 rounded-xl border border-slate-200 mb-3">
                        <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                          <Calendar className="w-5 h-5" />
                        </div>
                        <div className="flex-1">
                          <div className="text-[14px] font-bold text-slate-900 mb-0.5">{endsWithoutRenewal ? "Access until" : "Next payment"}</div>
                          <div className="text-[13px] text-slate-700 font-medium">{formatDate(nextBillingDate)}</div>
                          <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5">
                            <Clock className="w-3 h-3" />
                            {endsWithoutRenewal ? "No further payment" : daysUntilBilling === 0
                              ? "Due today"
                              : daysUntilBilling === 1 
                                ? "Due tomorrow"
                                : `${daysUntilBilling} days remaining`
                            }
                          </div>
                        </div>
                        {!endsWithoutRenewal && <div className="text-right">
                          <span className="text-[18px] font-display font-black text-slate-900">{planPrice}</span>
                          <div className="text-[11px] text-slate-400 font-medium">/{billingCycle}</div>
                        </div>}
                      </div>
                    )}

                    {/* Activated On */}
                    {sub?.activatedAt && (
                      <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100 mb-3">
                        <span className="text-[11px] text-slate-500 font-medium">Member since</span>
                        <span className="text-[11px] text-slate-700 font-bold">
                          {formatDate(new Date(sub.activatedAt))}
                        </span>
                      </div>
                    )}

                    {/* Auto-renewal */}
                    <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
                      <span className="text-[11px] text-slate-500 font-medium">Auto-renewal</span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 font-bold">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        {endsWithoutRenewal ? "Off" : "Enabled"}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 p-4 rounded-xl bg-slate-50 border border-slate-100">
                    <CreditCard className="w-5 h-5 text-slate-400" />
                    <div>
                      <div className="text-[13px] font-bold text-slate-700">No active subscription</div>
                      <div className="text-[11px] text-slate-500">Upgrade to Pro to start your billing cycle.</div>
                    </div>
                  </div>
                )}
              </div>

              {/* Cancel Membership */}
              {isPro && !endsWithoutRenewal && (
                <>
                  <div className="border-t border-slate-100" />
                  <div className="p-6 pt-4 pb-5">
                    <button
                      onClick={() => setShowCancelConfirm(true)}
                      className="w-full py-3 rounded-xl border border-slate-200 hover:border-red-200 hover:bg-red-50/50 text-red-500 hover:text-red-600 font-bold text-[13px] transition-all"
                    >
                      Cancel Membership
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Profile Card */}
            <div className="bg-white rounded-[24px] border border-slate-200/60 p-6 shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
              <h3 className="text-[15px] font-bold text-slate-900 mb-6">Profile</h3>
              <div className="flex items-center gap-5 mb-6">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-600 to-indigo-500 text-white flex items-center justify-center font-display text-[22px] font-bold shadow-lg shadow-indigo-500/20">
                  {userData?.name ? userData.name.charAt(0).toUpperCase() : "A"}
                </div>
                <div className="flex-1">
                  <div className="text-[16px] font-bold text-slate-900">{userData?.name || "Aspirant"}</div>
                  <div className="text-[12px] text-slate-500 mb-2">{userData?.email || "No email available"}</div>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                    isPro
                      ? "bg-indigo-50 text-indigo-700 border-indigo-100"
                      : "bg-slate-100 text-slate-600 border-slate-200"
                  }`}>
                    <Zap className="w-2.5 h-2.5" />
                    {isPro ? sub.plan : "Free Member"}
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                {[
                  { label: "Full Name", value: userData?.name || "Aspirant" },
                  { label: "Email Address", value: userData?.email || "No email available" },
                  { label: "Academic Profile", value: userData?.academicClass || "Not specified" },
                ].map((field) => (
                  <div key={field.label} className="flex flex-col gap-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{field.label}</label>
                    <div className="h-10 px-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center text-[13px] font-medium text-slate-700">
                      {field.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
          
          {/* Right Column */}
          <div className="space-y-6">

            {/* Exam Target */}
            <div className="bg-white rounded-[24px] border border-slate-200/60 p-6 shadow-[0_2px_12px_rgba(0,0,0,0.02)] relative overflow-hidden">
              <h3 className="text-[15px] font-bold text-slate-900 mb-2">Target Examination</h3>
              <p className="text-[12px] text-slate-500 mb-5 leading-relaxed">
                Your target syllabus is permanently locked to customize question difficulty, subject logic, and AI metrics.
              </p>
              
              <div className="flex items-center gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl w-max">
                 <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold shadow-sm ${
                   userData?.targetExam === "NEET" 
                     ? "bg-emerald-100 text-emerald-600" 
                     : "bg-indigo-100 text-indigo-600"
                 }`}>
                   <Target className="w-5 h-5" />
                 </div>
                 <div>
                    <div className="text-[14px] font-bold text-slate-900">
                      {userData?.targetExam === "NEET" ? "NEET (UG)" : "JEE Main & Adv"}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500">
                      {userData?.targetExam === "NEET" ? "Physics, Chemistry, Biology" : "Physics, Chemistry, Mathematics"}
                    </div>
                 </div>
                 <div className="ml-4 px-3 py-1 bg-slate-200/50 border border-slate-300 text-slate-500 text-[11px] font-bold uppercase tracking-widest rounded-md">
                   Locked
                 </div>
              </div>
            </div>
            
            {/* Daily Goal */}
            <div className="bg-white rounded-[24px] border border-slate-200/60 p-6 shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
              <div className="flex items-center justify-between mb-5">
                <label htmlFor="settings-daily-goal" className="text-[15px] font-bold text-slate-900">Daily Practice Goal</label>
                <span className="text-[22px] font-display font-bold text-indigo-600">{dailyGoal}Q</span>
              </div>
              <input
                id="settings-daily-goal"
                aria-label="Daily Practice Goal in questions"
                type="range"
                min={10}
                max={100}
                step={5}
                value={dailyGoal}
                onChange={(e) => setDailyGoal(Number(e.target.value))}
                className="w-full accent-indigo-600 h-2 rounded-full"
              />
              <div className="flex justify-between text-[11px] font-bold text-slate-500 mt-2">
                <span>10 Q / day</span>
                <span>100 Q / day</span>
              </div>
            </div>

            <InstallAppSettingsCard />

            {/* Notifications */}
            <div className="bg-white rounded-[24px] border border-slate-200/60 p-6 shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
              <h3 className="text-[15px] font-bold text-slate-900 mb-5">Notifications</h3>
              <div className="space-y-4">
                {[
                  { key: "email", label: "Email Digests", desc: "Weekly performance reports" },
                  { key: "practice", label: "Practice Reminders", desc: "Daily study streak alerts" },
                  { key: "results", label: "Mock Test Results", desc: "Instant result notifications" },
                ].map((item) => (
                  <div key={item.key} className="flex items-center justify-between">
                    <div>
                      <div className="text-[13px] font-bold text-slate-800">{item.label}</div>
                      <div className="text-[11px] text-slate-400 font-medium">{item.desc}</div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={!!notifications[item.key as keyof typeof notifications]}
                      aria-label={item.label}
                      onClick={() => setNotifications(prev => ({ ...prev, [item.key]: !prev[item.key as keyof typeof prev] }))}
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-end shrink-0"
                    >
                      <span
                        className={`relative inline-flex w-10 rounded-full transition-colors ${
                          notifications[item.key as keyof typeof notifications] ? "bg-indigo-600" : "bg-slate-200"
                        }`}
                        style={{ height: "22px" }}
                      >
                        <span className={`absolute top-0.5 left-0.5 rounded-full bg-white shadow transition-transform ${
                          notifications[item.key as keyof typeof notifications] ? "translate-x-4.5" : "translate-x-0"
                        }`} style={{ width: "18px", height: "18px", transform: notifications[item.key as keyof typeof notifications] ? "translateX(18px)" : "translateX(0)" }} />
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Danger Zone */}
            <div className="bg-white rounded-[24px] border border-red-100 p-6 shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
              <h3 className="text-[15px] font-bold text-red-600 mb-4">Danger Zone</h3>
              <div className="space-y-3">
                <button 
                  onClick={() => setShowResetConfirm(true)}
                  className="w-full py-3 rounded-xl border-2 border-red-200 text-red-600 font-bold text-[13px] hover:bg-red-50 transition-colors"
                >
                  Reset All Progress Data
                </button>
                <button 
                  onClick={() => setShowDeleteConfirm(true)}
                  className="w-full min-h-[44px] py-3 rounded-xl bg-red-600 text-white font-bold text-[13px] hover:bg-red-700 transition-colors flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" /> Delete Account Permanently
                </button>
              </div>
            </div>

            {/* Reset Confirmation Modal */}
            {showResetConfirm && (
              <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4">
                <div className="bg-white rounded-[24px] w-full max-w-sm shadow-2xl p-6 text-center relative">
                  <button onClick={() => setShowResetConfirm(false)} className="absolute top-4 right-4 w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors"><X className="w-3.5 h-3.5" /></button>
                  <div className="w-14 h-14 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-4"><AlertTriangle className="w-7 h-7 text-red-500" /></div>
                  <h3 className="text-lg font-bold text-slate-900 mb-2">Reset All Progress?</h3>
                  <p className="text-[13px] text-slate-500 mb-6">This will clear your local settings and cached data. Your test results in the cloud will not be affected.</p>
                  <div className="flex gap-3">
                    <button onClick={() => setShowResetConfirm(false)} className="flex-1 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold text-[13px] hover:bg-slate-200 transition-colors">Cancel</button>
                    <button onClick={() => { localStorage.clear(); setShowResetConfirm(false); setToast({ message: "Local progress data has been reset.", type: "success" }); }} className="flex-1 py-3 bg-red-600 text-white rounded-xl font-bold text-[13px] hover:bg-red-700 transition-colors">Reset</button>
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>
      </div>

      {/* Cancel Confirmation Modal */}
      {showCancelConfirm && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4">
          <div className="bg-white rounded-[24px] w-full max-w-sm shadow-2xl animate-in zoom-in-95 duration-300 p-6 text-center relative">
            <button 
              onClick={() => setShowCancelConfirm(false)}
              className="absolute top-4 right-4 w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>

            <div className="w-14 h-14 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <h3 className="text-[18px] font-display font-bold text-slate-900 mb-2">Cancel Membership?</h3>
            <p className="text-[13px] text-slate-500 mb-1 leading-relaxed">
              You&apos;ll lose access to all Pro features at the end of your current billing cycle
              {nextBillingDate ? ` on ${formatDate(nextBillingDate)}` : ""}.
            </p>
            <p className="text-[11px] text-slate-400 mb-6">
              This action will instantly cancel your subscription renewal. You will retain access until the end of your billing cycle.
            </p>

            <div className="space-y-2">
              <button
                onClick={handleCancelSubscription}
                disabled={cancelling}
                className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-[14px] transition-colors"
              >
                {cancelling ? "Processing..." : "Yes, Cancel Membership"}
              </button>
              <button
                onClick={() => setShowCancelConfirm(false)}
                className="w-full py-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-[14px] transition-colors"
              >
                Keep My Membership
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Delete Account Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl border border-red-200 shadow-2xl p-8 max-w-md w-full">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center">
                <Trash2 className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Delete Account</h3>
                <p className="text-[12px] text-slate-500">This action cannot be undone.</p>
              </div>
            </div>
            <p className="text-[13px] text-slate-600 mb-6 leading-relaxed">
              All your data will be permanently deleted, including your profile, test results, AI chat history, and exam sessions. If you have an active subscription, please cancel it first.
            </p>
            <div className="space-y-3">
              <button
                onClick={handleDeleteAccount}
                disabled={deleting}
                className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-[14px] transition-colors"
              >
                {deleting ? "Deleting..." : "Yes, Delete My Account"}
              </button>
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="w-full py-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-[14px] transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div className={`fixed z-[200] flex items-center gap-3 rounded-2xl shadow-2xl border backdrop-blur-xl max-w-md
          bottom-20 left-4 right-4 px-4 py-3
          md:bottom-auto md:top-6 md:left-auto md:right-6 md:px-5 md:py-4
          ${toast.type === "success" ? "bg-emerald-50/95 border-emerald-200 text-emerald-900" : "bg-red-50/95 border-red-200 text-red-900"}
        `}>
          {toast.type === "success" ? (
            <Check className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
          )}
          <p className="text-[13px] font-semibold leading-snug flex-1">{toast.message}</p>
          <button onClick={() => setToast(null)} className="shrink-0 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </DashboardShell>
  );
}
