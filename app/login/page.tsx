"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useAuth } from "@/lib/auth-context";
import { motion } from "framer-motion";
import {
  Sparkles,
  Mail,
  Lock,
  ArrowRight,
  Chrome,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff
} from "lucide-react";
import { auth } from "@/lib/firebase";
import { signInWithEmailAndPassword } from "firebase/auth";
import { captureReferralFromUrl } from "@/lib/referral";

export default function LoginPage() {
  const router = useRouter();
  const { signInWithGoogle, user } = useAuth();

  // Capture any ?ref= param if present on login URL
  useEffect(() => {
    captureReferralFromUrl();
  }, []);

  // Redirect already-logged-in users to dashboard
  useEffect(() => {
    if (user) router.replace("/dashboard");
  }, [user, router]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      if (!auth) throw new Error("Authentication service is not available.");
      await signInWithEmailAndPassword(auth, email, password);
      // Full page navigation to properly initialize auth context + Firestore listeners
      window.location.href = "/dashboard";
    } catch (err: any) {
      let friendlyMessage = "Incorrect email or password. Please try again.";
      if (err.message) {
        if (err.message.includes("auth/wrong-password") || err.message.includes("auth/invalid-credential") || err.message.includes("auth/user-not-found")) {
          friendlyMessage = "Incorrect email or password. Please try again.";
        } else if (err.message.includes("auth/too-many-requests")) {
          friendlyMessage = "Too many failed attempts. Please try again later.";
        }
      }
      setError(friendlyMessage);
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      await signInWithGoogle();
      window.location.href = "/dashboard";
    } catch (err: any) {
      setError(err?.message || "Google sign-in failed. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--app-bg)] md:bg-[#fafafc] flex flex-col md:items-center md:justify-center md:p-4 selection:bg-indigo-100 font-sans">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
        className="w-full md:max-w-[440px] flex-1 md:flex-none flex flex-col px-5 md:px-0 pt-[calc(env(safe-area-inset-top,0px)+20px)] md:pt-0 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] md:pb-0"
      >
        {/* Brand */}
        <div className="flex flex-col items-start md:items-center mb-8 md:mb-10">
          <Link href="/" aria-label="AbhyasCore home" className="mb-6 md:mb-4 rounded-2xl">
            <Image src="/logo.png" alt="AbhyasCore Logo" width={280} height={176} className="h-20 md:h-44 w-auto object-contain" priority />
          </Link>
          <h1 className="text-[30px] md:text-xl font-semibold md:font-bold text-slate-900 tracking-tight leading-tight">Welcome back</h1>
          <p className="text-slate-500 text-[15px] md:text-sm mt-1.5 md:mt-1">Sign in to continue your rank-building journey</p>
        </div>

        {/* Form — flat on phones, card on desktop */}
        <div className="md:bg-white md:rounded-[32px] md:border md:border-slate-200/60 md:p-8 md:shadow-[0_20px_50px_rgba(0,0,0,0.04)]">
          <form onSubmit={handleLogin} className="space-y-4 md:space-y-5" noValidate={false}>
            {error && (
              <motion.div
                role="alert"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-3 p-4 rounded-2xl bg-red-50 border border-red-100 text-red-600 text-[14px] md:text-[13px] font-medium"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </motion.div>
            )}

            <div>
              <label htmlFor="login-email" className="text-[13px] font-medium text-slate-600 block mb-2 px-1">Email</label>
              <div className="relative group">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                <input
                  id="login-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full h-14 pl-12 pr-4 bg-white md:bg-slate-50 border border-slate-200 rounded-2xl text-[16px] md:text-[14px] outline-none focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 transition-[border-color,box-shadow,background-color]"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center px-1 mb-2">
                <label htmlFor="login-password" className="text-[13px] font-medium text-slate-600 block">Password</label>
                <Link href="/forgot-password" className="inline-flex min-h-[44px] items-center text-[13px] font-medium text-indigo-600 hover:text-indigo-700 py-2">Forgot password?</Link>
              </div>
              <div className="relative group">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Your password"
                  required
                  className="w-full h-14 pl-12 pr-14 bg-white md:bg-slate-50 border border-slate-200 rounded-2xl text-[16px] md:text-[14px] outline-none focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 transition-[border-color,box-shadow,background-color]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 h-11 w-11 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="tap w-full h-14 mt-2 bg-indigo-600 md:bg-slate-900 text-white rounded-2xl text-[16px] md:text-[15px] font-semibold flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 md:shadow-slate-900/10 hover:bg-indigo-700 md:hover:bg-slate-800 disabled:opacity-50 disabled:pointer-events-none"
            >
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <>Sign in <ArrowRight className="h-4 w-4" /></>}
            </button>
          </form>

          <div className="relative my-6 md:my-8 text-center">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200 md:border-slate-100"></div></div>
            <span className="relative px-3 bg-[var(--app-bg)] md:bg-white text-[13px] text-slate-400">or</span>
          </div>

          <button
            onClick={handleGoogleSignIn}
            type="button"
            disabled={loading}
            className="tap w-full h-14 bg-white border border-slate-200 rounded-2xl flex items-center justify-center gap-3 hover:bg-slate-50 font-semibold text-[15px] md:text-[14px] text-slate-700 disabled:opacity-50"
          >
            <Chrome className="h-[18px] w-[18px] text-indigo-500" /> Continue with Google
          </button>
        </div>

        <p className="mt-auto md:mt-8 pt-8 md:pt-0 text-center text-slate-500 text-[15px] md:text-[14px]">
          New to AbhyasCore?{" "}
          <Link href="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">Create account</Link>
        </p>
      </motion.div>
    </div>
  );
}
