"use client";

import { Lock, Sparkles, Crown, Zap } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { PRICING, getYearlyPrice } from "@/lib/pricing";

interface ProLockScreenProps {
  featureName: string;
  description?: string;
  /** If true, shows a trial-expired variant */
  isTrialExpired?: boolean;
}

/**
 * A premium-looking lock screen that blocks free-tier users
 * from accessing Pro-only features.
 */
export function ProLockScreen({ featureName, description, isTrialExpired }: ProLockScreenProps) {
  const { userData } = useAuth();
  const yearlyPrice = getYearlyPrice(!!userData?.referredBy);

  return (
    <div className="flex-1 flex items-center justify-center px-5 py-8 md:p-6 min-h-[70dvh] md:min-h-0">
      <div className="max-w-md w-full text-center">
        {/* Animated glow background */}
        <div className="relative mx-auto w-24 h-24 mb-8">
          <div className="relative w-24 h-24 bg-gradient-to-br from-indigo-600 to-violet-600 rounded-[28px] flex items-center justify-center shadow-xl shadow-indigo-600/20">
            <Lock className="w-10 h-10 text-white" />
          </div>
        </div>

        {/* Badge */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[12px] font-semibold mb-5">
          <Crown className="w-3.5 h-3.5" />
          {isTrialExpired ? "Trial Expired" : "Pro Feature"}
        </div>

        <h2 className="text-2xl md:text-3xl font-display font-bold text-slate-900 tracking-tight mb-3">
          {featureName} is{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-600">
            Pro Only
          </span>
        </h2>

        <p className="text-slate-500 text-[14px] leading-relaxed max-w-sm mx-auto mb-8">
          {description || (
            isTrialExpired
              ? "Your 7-day free trial has expired. Upgrade now to continue accessing premium features and accelerate your preparation."
              : "Unlock this feature and get unlimited access to the most advanced AI-powered preparation engine. Join thousands of serious rankers."
          )}
        </p>

        {/* Highlights */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-8">
          {[
            { icon: Zap, label: "Unlimited Mocks" },
            { icon: Sparkles, label: "AI Analytics" },
            { icon: Crown, label: "Full Access" },
          ].map((item) => (
            <div
              key={item.label}
              className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-3 rounded-2xl bg-white border border-slate-200/60"
            >
              <item.icon className="w-4 h-4 text-indigo-600 shrink-0" />
              <span className="text-[12px] font-semibold text-slate-700 text-center leading-tight">{item.label}</span>
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mx-auto w-full">
          <Link href="/dashboard?checkout=Pro%20Monthly&direct=1" className="w-full sm:w-auto">
            <button className="tap w-full px-6 h-14 sm:h-12 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded-2xl font-semibold text-[15px] sm:text-[14px] shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2">
              <Zap className="w-4 h-4" />
              Pro (₹{PRICING.MONTHLY}/mo)
            </button>
          </Link>
          <Link href="/dashboard?checkout=Pro%20Yearly&direct=1" className="w-full sm:w-auto">
            <button className="tap w-full px-6 h-14 sm:h-12 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded-2xl font-semibold text-[15px] sm:text-[14px] shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2">
              <Crown className="w-4 h-4" />
              Pro (₹{yearlyPrice}/yr)
            </button>
          </Link>
        </div>

        <p className="mt-4 text-[11px] font-medium text-slate-400">
          Secure checkout • Cancel anytime • Instant activation
        </p>
      </div>
    </div>
  );
}
