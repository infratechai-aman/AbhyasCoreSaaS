"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { Mail, ArrowLeft, Loader2, AlertCircle, CheckCircle2, KeyRound } from "lucide-react";
import { auth } from "@/lib/firebase";
import { sendPasswordResetEmail } from "firebase/auth";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      if (!auth) throw new Error("Authentication service is not available.");
      await sendPasswordResetEmail(auth, email.trim());
      setSent(true);
    } catch (err: any) {
      // SECURITY: Never reveal whether an email exists in the system.
      // auth/user-not-found is treated as success to prevent user enumeration.
      if (err.code === "auth/user-not-found") {
        setSent(true); // Show the same "check your email" UI
      } else if (err.code === "auth/too-many-requests") {
        setError("Too many requests. Please wait a few minutes and try again.");
      } else if (err.code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--app-bg)] md:bg-[#fafafc] flex flex-col md:items-center md:justify-center md:p-4 selection:bg-indigo-100 font-sans">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
        className="w-full md:max-w-[440px] flex-1 md:flex-none flex flex-col px-5 md:px-0 pt-[calc(env(safe-area-inset-top,0px)+12px)] md:pt-0 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] md:pb-0"
      >
        {/* Back · phone */}
        <Link href="/login" aria-label="Back to login" className="tap md:hidden -ml-2 mb-4 h-11 w-11 rounded-full flex items-center justify-center text-slate-700 active:bg-slate-900/5">
          <ArrowLeft className="h-5 w-5" />
        </Link>

        {/* Logo */}
        <div className="flex flex-col items-start md:items-center mb-8 md:mb-10">
          <Link href="/" className="hidden md:flex flex-col items-center gap-3 mb-4">
            <Image src="/logo.png" alt="AbhyasCore Logo" width={280} height={176} className="h-44 w-auto object-contain" priority />
          </Link>
          <div className="md:hidden h-14 w-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-5">
            <KeyRound className="h-6 w-6" />
          </div>
          <h1 className="text-[30px] md:text-xl font-semibold md:font-bold text-slate-900 tracking-tight leading-tight">Reset password</h1>
          <p className="text-slate-500 text-[15px] md:text-sm mt-1.5 md:mt-1">We&apos;ll send you a link to reset your password</p>
        </div>

        {/* Card */}
        <div className="md:bg-white md:rounded-[32px] md:border md:border-slate-200/60 md:p-8 md:shadow-[0_20px_50px_rgba(0,0,0,0.04)]">
          {sent ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-4"
            >
              <div className="mx-auto w-16 h-16 bg-emerald-50 border border-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-5">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 mb-2">Check your email</h2>
              <p className="text-slate-500 text-[14px] leading-relaxed mb-6">
                We&apos;ve sent a password reset link to<br />
                <span className="font-bold text-slate-800">{email}</span>
              </p>
              <p className="text-slate-400 text-[12px] mb-6">
                Didn&apos;t receive it? Check your spam folder or try again.
              </p>
              <button
                onClick={() => { setSent(false); setEmail(""); }}
                className="text-[13px] font-bold text-indigo-600 hover:text-indigo-700 transition-colors"
              >
                Try a different email
              </button>
            </motion.div>
          ) : (
            <form onSubmit={handleReset} className="space-y-5">
              {error && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex items-center gap-3 p-4 rounded-2xl bg-red-50 border border-red-100 text-red-600 text-[13px] font-medium"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {error}
                </motion.div>
              )}

              <div>
                <label htmlFor="reset-email" className="text-[13px] font-medium text-slate-600 block mb-2 px-1">Email</label>
                <div className="relative group">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                  <input
                    id="reset-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    className="w-full h-14 pl-12 pr-4 bg-white md:bg-slate-50 border border-slate-200 rounded-2xl text-[16px] md:text-[14px] outline-none focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 transition-[border-color,box-shadow,background-color]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="tap w-full h-14 bg-indigo-600 md:bg-slate-900 text-white rounded-2xl text-[16px] md:text-[15px] font-semibold flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 md:shadow-slate-900/10 hover:bg-indigo-700 md:hover:bg-slate-800 disabled:opacity-50 disabled:pointer-events-none"
              >
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <>Send reset link <KeyRound className="h-4 w-4" /></>}
              </button>
            </form>
          )}
        </div>

        <p className="hidden md:block text-center mt-8 text-slate-500 text-[14px]">
          <Link href="/login" className="font-bold text-indigo-600 hover:text-indigo-700 underline underline-offset-4 inline-flex items-center gap-1">
            <ArrowLeft className="h-3 w-3" /> Back to Login
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
