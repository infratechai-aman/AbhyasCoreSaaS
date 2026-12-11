"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import Image from "next/image";
import { 
  Sparkles, 
  Mail, 
  Lock, 
  User, 
  ArrowRight, 
  AlertCircle,
  Loader2,
  ChevronRight,
  Chrome,
  Eye,
  EyeOff
} from "lucide-react";
import { auth, db } from "@/lib/firebase";
import { createUserWithEmailAndPassword, updateProfile, sendEmailVerification, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { doc, setDoc, getDoc } from "firebase/firestore";
import { Suspense } from "react";
import { validateRegistrationEmail } from "@/lib/disposable-emails";
import { useAuth } from "@/lib/auth-context";
import { captureReferralFromUrl, getStoredReferralCode, persistReferralCode } from "@/lib/referral";
import { PRICING } from "@/lib/pricing";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const urlRef = searchParams.get("ref") || "";
  const [activeRef, setActiveRef] = useState(urlRef.trim());

  useEffect(() => {
    if (urlRef.trim()) {
      const saved = persistReferralCode(urlRef);
      if (saved) setActiveRef(saved);
    } else {
      const captured = captureReferralFromUrl();
      if (captured) setActiveRef(captured);
    }
  }, [urlRef]);

  // Redirect already-logged-in users to dashboard
  useEffect(() => {
    if (user) router.replace("/dashboard");
  }, [user, router]);
  
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [targetExam, setTargetExam] = useState("JEE");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    
    try {
      if (!auth) throw new Error("Authentication service is not available.");
      if (!db) throw new Error("Database service is not available.");

      // Input validation
      const trimmedName = name.trim().replace(/<[^>]*>/g, ''); // Strip HTML tags
      if (trimmedName.length < 2 || trimmedName.length > 50) {
        throw new Error("Name must be between 2 and 50 characters.");
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        throw new Error("Please enter a valid email address.");
      }

      if (password.length < 8) {
        throw new Error("Password must be at least 8 characters long.");
      }
      if (!/[A-Z]/.test(password)) {
        throw new Error("Password must contain at least one uppercase letter.");
      }
      if (!/[a-z]/.test(password)) {
        throw new Error("Password must contain at least one lowercase letter.");
      }
      if (!/[0-9]/.test(password)) {
        throw new Error("Password must contain at least one number.");
      }

      // Block disposable/temporary emails (CRITICAL-26)
      const emailError = validateRegistrationEmail(email);
      if (emailError) {
        throw new Error(emailError);
      }

      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      
      // Update Auth Profile
      await updateProfile(user, { displayName: trimmedName });

      // Use the referral code from the URL or persisted storage. The backend will validate it later.
      const finalReferredBy = (urlRef || activeRef || getStoredReferralCode() || "").trim() || null;
      
      // Check if user doc already exists (leftover from testing or auth-context race condition)
      const userDoc = await getDoc(doc(db, "users", user.uid));

      // Create or update Firestore User Doc
      await setDoc(doc(db, "users", user.uid), {
        name: trimmedName,
        email,
        targetExam,
        createdAt: userDoc.exists() ? userDoc.data()?.createdAt || new Date().toISOString() : new Date().toISOString(),
        streak: 0,
        questionsSolved: 0,
        mocksCompleted: 0,
        ...(!userDoc.exists() && { subscription: { plan: "Free", status: "none" } }),
        ...(finalReferredBy && { referredBy: finalReferredBy })
      }, { merge: true });

      // Store referral flag for onboarding modal (Firestore snapshot may not sync in time)
      if (finalReferredBy) {
        try { sessionStorage.setItem("abhyas_referred", "1"); } catch {}
      }

      // Trigger Email Verification
      await sendEmailVerification(user);
      
      router.push("/verify-email");
    } catch (err: any) {
      setError(err.message || "Failed to create account. Please try again.");
      setLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
    setLoading(true);
    setError("");
    try {
      if (!auth) throw new Error("Authentication service is not available.");
      if (!db) throw new Error("Database service is not available.");
      
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      // check if user document already exists
      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (!userDoc.exists() || !userDoc.data()?.targetExam) {
        // Use the referral code from the URL or persisted storage.
        const finalReferredBy = (urlRef || activeRef || getStoredReferralCode() || "").trim() || null;

        await setDoc(doc(db, "users", user.uid), {
          name: user.displayName || "Aspirant",
          email: user.email,
          targetExam: targetExam,
          createdAt: userDoc.exists() ? userDoc.data()?.createdAt || new Date().toISOString() : new Date().toISOString(),
          streak: 0,
          questionsSolved: 0,
          mocksCompleted: 0,
          ...(!userDoc.exists() && { subscription: { plan: "Free", status: "none" } }),
          ...(finalReferredBy && { referredBy: finalReferredBy })
        }, { merge: true });

        if (finalReferredBy) {
          try { sessionStorage.setItem("abhyas_referred", "1"); } catch {}
        }
      }
      
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message || "Failed to register with Google.");
      setLoading(false);
    }
  };

  const fieldCls = "w-full h-14 pl-12 pr-4 bg-white md:bg-slate-50 border border-slate-200 rounded-2xl text-[16px] md:text-[14px] outline-none focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 transition-[border-color,box-shadow,background-color]";
  const labelCls = "text-[13px] font-medium text-slate-600 block mb-2 px-1";
  const iconCls = "absolute left-4 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-slate-400 group-focus-within:text-indigo-500 transition-colors pointer-events-none";

  return (
    <div className="min-h-[100dvh] bg-[var(--app-bg)] md:bg-[#fafafc] flex flex-col md:items-center md:justify-center md:p-4 selection:bg-indigo-100 font-sans">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
        className="w-full md:max-w-[480px] flex-1 md:flex-none flex flex-col px-5 md:px-0 pt-[calc(env(safe-area-inset-top,0px)+20px)] md:pt-0 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] md:pb-0"
      >
        {/* Brand */}
        <div className="flex flex-col items-start md:items-center mb-7 md:mb-8 md:text-center">
          <Link href="/" aria-label="AbhyasCore home" className="mb-5 md:mb-4 rounded-2xl">
            <Image src="/logo.png" alt="AbhyasCore Logo" width={280} height={176} className="h-20 md:h-44 w-auto object-contain" priority />
          </Link>
          <h1 className="text-[30px] md:text-xl font-semibold md:font-bold text-slate-900 tracking-tight leading-tight">Create your account</h1>
          <p className="text-slate-500 text-[15px] md:text-sm mt-1.5 md:mt-1">Join 50,000+ aspirants preparing smarter with AI</p>
          {activeRef && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3.5 py-1.5 text-[12px] font-semibold text-emerald-700">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              Referral &ldquo;{activeRef}&rdquo; applied — Pro Yearly at ₹{PRICING.YEARLY_REFERRAL}/yr
            </div>
          )}
        </div>

        <div className="md:bg-white md:rounded-[32px] md:border md:border-slate-200/60 md:p-8 md:shadow-[0_20px_50px_rgba(0,0,0,0.04)]">
          <form onSubmit={handleRegister} className="space-y-4">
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

            {/* Target exam — segmented control instead of a dropdown */}
            <div>
              <span id="register-exam-label" className={labelCls}>Target exam</span>
              <div role="radiogroup" aria-labelledby="register-exam-label" className="grid grid-cols-3 gap-1 p-1 bg-slate-200/60 md:bg-slate-100 rounded-2xl">
                {[
                  { v: "JEE", l: "JEE Mains" },
                  { v: "NEET", l: "NEET UG" },
                  { v: "Advanced", l: "JEE Adv." },
                ].map((o) => (
                  <button
                    key={o.v}
                    type="button"
                    role="radio"
                    aria-checked={targetExam === o.v}
                    onClick={() => setTargetExam(o.v)}
                    className={`h-11 rounded-xl text-[14px] font-semibold transition-colors ${
                      targetExam === o.v ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    {o.l}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="register-name" className={labelCls}>Full name</label>
              <div className="relative group">
                <User className={iconCls} />
                <input
                  id="register-name"
                  type="text"
                  autoComplete="name"
                  autoCapitalize="words"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  required
                  className={fieldCls}
                />
              </div>
            </div>

            <div>
              <label htmlFor="register-email" className={labelCls}>Email</label>
              <div className="relative group">
                <Mail className={iconCls} />
                <input
                  id="register-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className={fieldCls}
                />
              </div>
            </div>

            <div>
              <label htmlFor="register-password" className={labelCls}>Create password</label>
              <div className="relative group">
                <Lock className={iconCls} />
                <input
                  id="register-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  required
                  minLength={8}
                  className={`${fieldCls} pr-14`}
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

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="tap w-full h-14 bg-indigo-600 md:bg-slate-900 text-white rounded-2xl text-[16px] md:text-[15px] font-semibold flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 md:shadow-slate-900/10 hover:bg-indigo-700 md:hover:bg-slate-800 disabled:opacity-50 disabled:pointer-events-none"
              >
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <>Start preparing <ChevronRight className="h-4 w-4" /></>}
              </button>
            </div>
          </form>

          <div className="relative my-6 md:my-8 text-center">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200 md:border-slate-100"></div></div>
            <span className="relative px-3 bg-[var(--app-bg)] md:bg-white text-[13px] text-slate-400">or</span>
          </div>

          <button
            onClick={handleGoogleRegister}
            type="button"
            disabled={loading}
            className="tap w-full h-14 bg-white border border-slate-200 rounded-2xl flex items-center justify-center gap-3 hover:bg-slate-50 font-semibold text-[15px] md:text-[14px] text-slate-700 disabled:opacity-50"
          >
            <Chrome className="h-[18px] w-[18px] text-indigo-500" /> Continue with Google
          </button>

          <p className="text-[12px] text-slate-400 mt-5 md:mt-6 text-center leading-relaxed">
            By signing up, you agree to our <Link href="/terms-and-conditions" className="underline hover:text-indigo-600">Terms of Service</Link> and <Link href="/privacy-policy" className="underline hover:text-indigo-600">Privacy Policy</Link>.
          </p>
        </div>

        <p className="mt-auto md:mt-8 pt-8 md:pt-0 text-center text-slate-500 text-[15px] md:text-[14px]">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">Log in</Link>
        </p>
      </motion.div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={
      <div className="min-h-[100dvh] flex items-center justify-center bg-[var(--app-bg)]">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    }>
      <RegisterForm />
    </Suspense>
  );
}
