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
  Target,
  Chrome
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

  return (
    <div className="min-h-screen bg-[#fafafc] flex items-center justify-center p-4 selection:bg-indigo-100 font-sans">
      {/* Background Orbs */}
      <div className="fixed inset-0 overflow-hidden -z-10">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-500/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-cyan-500/10 rounded-full blur-[120px]" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-[480px]"
      >
        {/* Logo */}
        <div className="flex flex-col items-center mb-8 text-center px-4">
          <Link href="/" className="flex flex-col items-center gap-3 mb-4">
            <Image src="/logo.png" alt="AbhyasCore Logo" width={280} height={176} className="h-44 w-auto object-contain" priority />
          </Link>
          <h1 className="text-xl font-bold text-slate-800 tracking-tight">Create Your Account</h1>
          <p className="text-slate-500 text-sm mt-1">Join 50,000+ aspirants preparing smarter with AI</p>
          {activeRef && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3.5 py-1.5 text-[12px] font-bold text-emerald-700">
              <Sparkles className="w-3.5 h-3.5" />
              Referral &ldquo;{activeRef}&rdquo; applied — Pro Yearly at ₹{PRICING.YEARLY_REFERRAL}/yr
            </div>
          )}
        </div>

        {/* Card */}
        <div className="bg-white rounded-[32px] border border-slate-200/60 p-8 shadow-[0_20px_50px_rgba(0,0,0,0.04)] backdrop-blur-xl">
          <form onSubmit={handleRegister} className="space-y-4">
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="register-name" className="text-[11px] font-bold uppercase tracking-[0.15em] text-slate-400 block mb-2 px-1">Full Name</label>
                <div className="relative group">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                  <input 
                    id="register-name"
                    type="text" 
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aman T."
                    required
                    className="w-full h-12 pl-11 pr-4 bg-slate-50 border border-slate-200 rounded-2xl text-[14px] outline-none focus:border-indigo-500 focus:bg-white transition-all"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="register-exam" className="text-[11px] font-bold uppercase tracking-[0.15em] text-slate-400 block mb-2 px-1">Target Exam</label>
                <div className="relative group">
                  <Target className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                  <select 
                    id="register-exam"
                    value={targetExam}
                    onChange={(e) => setTargetExam(e.target.value)}
                    className="w-full h-12 pl-11 pr-4 bg-slate-50 border border-slate-200 rounded-2xl text-[14px] outline-none appearance-none focus:border-indigo-500 cursor-pointer"
                  >
                    <option value="JEE">JEE Mains</option>
                    <option value="NEET">NEET UG</option>
                    <option value="Advanced">JEE Advanced</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="register-email" className="text-[11px] font-bold uppercase tracking-[0.15em] text-slate-400 block mb-2 px-1">Email Address</label>
              <div className="relative group">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                <input 
                  id="register-email"
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="aman@example.com"
                  required
                  className="w-full h-12 pl-11 pr-4 bg-slate-50 border border-slate-200 rounded-2xl text-[14px] outline-none focus:border-indigo-500 focus:bg-white transition-all"
                />
              </div>
            </div>

            <div>
              <label htmlFor="register-password" className="text-[11px] font-bold uppercase tracking-[0.15em] text-slate-400 block mb-2 px-1">Create Password</label>
              <div className="relative group">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                <input 
                  id="register-password"
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={8}
                  className="w-full h-12 pl-11 pr-4 bg-slate-50 border border-slate-200 rounded-2xl text-[14px] outline-none focus:border-indigo-500 focus:bg-white transition-all"
                />
              </div>
            </div>

            <div className="pt-2">
              <button 
                type="submit" 
                disabled={loading}
                className="w-full h-14 bg-slate-900 text-white rounded-2xl font-bold flex items-center justify-center gap-2 shadow-xl shadow-slate-900/10 hover:bg-slate-800 transition-all hover:scale-[1.01] active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none"
              >
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <>Start Preparing <ChevronRight className="h-4 w-4" /></>}
              </button>
            </div>
          </form>

          <div className="relative my-8 text-center">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-100"></div></div>
            <span className="relative px-4 bg-white text-[11px] font-bold uppercase tracking-[0.2em] text-slate-300">or continue with</span>
          </div>

          <button 
                onClick={handleGoogleRegister}
                type="button" 
                className="w-full h-14 border border-slate-200 rounded-2xl flex items-center justify-center gap-3 hover:bg-slate-50 transition-colors font-bold text-[13px] text-slate-700"
              >
               <Chrome className="h-4 w-4 text-indigo-500" /> Continue with Google
             </button>

          <p className="text-[11px] text-slate-400 mt-6 text-center leading-relaxed">
            By signing up, you agree to our <Link href="/terms-and-conditions" className="underline hover:text-indigo-600 transition-colors">Terms of Service</Link> and <Link href="/privacy-policy" className="underline hover:text-indigo-600 transition-colors">Privacy Policy</Link>.
          </p>
        </div>

        <p className="text-center mt-8 text-slate-500 text-[14px]">
          Already an aspirant?{" "}
          <Link href="/login" className="font-bold text-indigo-600 hover:text-indigo-700 underline underline-offset-4">Log In Instead</Link>
        </p>
      </motion.div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-[#fafafc]">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    }>
      <RegisterForm />
    </Suspense>
  );
}
