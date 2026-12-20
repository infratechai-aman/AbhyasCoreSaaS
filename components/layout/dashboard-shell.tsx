"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useDragControls, type PanInfo } from "framer-motion";
import {
  LayoutDashboard,
  Settings,
  HelpCircle,
  LogOut,
  Bell,
  Target,
  BrainCircuit,
  Trophy,
  Sparkles,
  Database,
  Archive,
  Lock,
  X,
  Gamepad2,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Crown,
  Home,
  type LucideIcon,
  NotebookPen,
} from "lucide-react";
import { OnboardingModal } from "@/components/layout/onboarding-modal";
import { InstallAppBanner } from "@/components/pwa/install-app";
import { usePremium } from "@/lib/hooks/usePremium";

const pageTitles: Record<string, string> = {
  "/dashboard": "Dashboard Overview",
  "/dashboard/practice": "Practice Hub",
  "/dashboard/practice-mode": "Practice Mode",
  "/dashboard/games": "Brain Games Arcade",
  "/dashboard/formula-blitz": "Formula Blitz Arena",
  "/dashboard/flashcard-drive": "Flashcard Formula Drive",
  "/dashboard/tests": "Test Library",
  "/dashboard/notes": "Chapter Notes",
  "/dashboard/mock-tests": "Mock Tests",
  "/dashboard/custom-test": "Custom Test",
  "/dashboard/daily-target": "Daily Target",
  "/dashboard/all-india-challenge": "All India Challenge",
  "/dashboard/pyq-archive": "PYQ Archive",
  "/dashboard/leaderboard": "Leaderboard",
  "/dashboard/performance": "Performance Analytics",
  "/dashboard/repository": "Examination Repository",
  "/dashboard/ai-tutor": "AI Tutor",
  "/dashboard/settings": "Account Settings",
  "/dashboard/help-support": "Help & Support",
};

/** Shorter titles for the phone app bar, where space is tight */
const mobileTitles: Record<string, string> = {
  "/dashboard/practice": "Practice",
  "/dashboard/games": "Arcade",
  "/dashboard/formula-blitz": "Formula Blitz",
  "/dashboard/flashcard-drive": "Flashcards",
  "/dashboard/tests": "Tests",
  "/dashboard/performance": "Performance",
  "/dashboard/repository": "Repository",
  "/dashboard/settings": "Settings",
  "/dashboard/all-india-challenge": "All India Challenge",
};

type NavItem = { name: string; href: string; icon: LucideIcon; proOnly?: boolean };

const navItems: NavItem[] = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Market Practice", href: "/dashboard/practice", icon: Sparkles, proOnly: true },
  { name: "Brain Games", href: "/dashboard/games", icon: Gamepad2 },
  { name: "Test Library", href: "/dashboard/tests", icon: Database },
  { name: "Notes", href: "/dashboard/notes", icon: NotebookPen },
  { name: "Performance", href: "/dashboard/performance", icon: Trophy },
  { name: "Leaderboard", href: "/dashboard/leaderboard", icon: Target },
  { name: "Repository", href: "/dashboard/repository", icon: Archive, proOnly: true },
  { name: "AI Tutor", href: "/dashboard/ai-tutor", icon: BrainCircuit },
];

const bottomNavItems: NavItem[] = [
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
  { name: "Help & Support", href: "/dashboard/help-support", icon: HelpCircle },
];

/** Phone tab bar: four destinations + "More" sheet */
const tabItems: (NavItem & { short: string; match: string[] })[] = [
  { name: "Overview", short: "Home", href: "/dashboard", icon: Home, match: ["/dashboard"] },
  {
    name: "Test Library",
    short: "Tests",
    href: "/dashboard/tests",
    icon: Database,
    match: ["/dashboard/tests", "/dashboard/mock-tests", "/dashboard/custom-test"],
  },
  {
    name: "Market Practice",
    short: "Practice",
    href: "/dashboard/practice",
    icon: Sparkles,
    proOnly: true,
    match: ["/dashboard/practice", "/dashboard/practice-mode", "/dashboard/daily-target", "/dashboard/pyq-archive", "/dashboard/all-india-challenge"],
  },
  {
    name: "Brain Games",
    short: "Arcade",
    href: "/dashboard/games",
    icon: Gamepad2,
    match: ["/dashboard/games", "/dashboard/formula-blitz", "/dashboard/flashcard-drive"],
  },
];

const moreGroups: { label: string; items: (NavItem & { hint: string; tint: string })[] }[] = [
  {
    label: "Learn",
    items: [
      { name: "Notes", href: "/dashboard/notes", icon: NotebookPen, hint: "Chapter notes, formulas, flashcards", tint: "bg-violet-50 text-violet-600" },
      { name: "AI Tutor", href: "/dashboard/ai-tutor", icon: BrainCircuit, hint: "Ask any doubt, step by step", tint: "bg-indigo-50 text-indigo-600" },
      { name: "Performance", href: "/dashboard/performance", icon: Trophy, hint: "Scores, accuracy and trends", tint: "bg-emerald-50 text-emerald-600" },
      { name: "Leaderboard", href: "/dashboard/leaderboard", icon: Target, hint: "Where you stand", tint: "bg-amber-50 text-amber-600" },
      { name: "Repository", href: "/dashboard/repository", icon: Archive, proOnly: true, hint: "Every exam you have taken", tint: "bg-violet-50 text-violet-600" },
    ],
  },
  {
    label: "Account",
    items: [
      { name: "Settings", href: "/dashboard/settings", icon: Settings, hint: "Profile, plan and billing", tint: "bg-slate-100 text-slate-600" },
      { name: "Help & Support", href: "/dashboard/help-support", icon: HelpCircle, hint: "FAQs and contact", tint: "bg-slate-100 text-slate-600" },
    ],
  },
];

const moreHrefs = moreGroups.flatMap((g) => g.items.map((i) => i.href));

export function DashboardShell({
  children,
  quickTestHandler,
}: {
  children: React.ReactNode;
  quickTestHandler?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, userData, loading, logout } = useAuth();
  const { isPro, isTrial, trialDaysRemaining, plan } = usePremium();
  const hasRedirected = useRef(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const sheetDrag = useDragControls();

  useEffect(() => {
    if (hasRedirected.current) return;
    if (!loading && !user) {
      hasRedirected.current = true;
      router.push("/login");
    } else if (!loading && user && !user.emailVerified && !userData?.isPromo) {
      hasRedirected.current = true;
      router.push("/verify-email");
    }
  }, [user, loading, router, userData]);

  // Hairline under the phone app bar only once content scrolls beneath it
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Lock page scroll + close on Escape while the sheet is open
  useEffect(() => {
    if (!isMoreOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setIsMoreOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [isMoreOpen]);

  useEffect(() => setIsMoreOpen(false), [pathname]);

  const handleLogout = useCallback(async () => {
    await logout();
    router.push("/");
  }, [logout, router]);

  if (loading || !user) {
    return (
      <div className="h-[100dvh] w-full flex items-center justify-center bg-[var(--app-bg)]">
        <div className="w-9 h-9 border-[3px] border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
      </div>
    );
  }

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === href;
    return pathname.startsWith(href);
  };

  const isHome = pathname === "/dashboard";
  const readingNotes = pathname.startsWith("/dashboard/notes/");
  const pageTitle = pageTitles[pathname] || (readingNotes ? "Chapter Notes" : "Dashboard");
  const mobileTitle = mobileTitles[pathname] || pageTitle;
  const planLabel = isPro ? (isTrial ? `Trial · ${trialDaysRemaining}d left` : plan) : "Free plan";
  const firstName = (userData?.name || "Aspirant").split(" ")[0];
  const initial = (userData?.name || "A").charAt(0).toUpperCase();
  const moreActive = moreHrefs.some((h) => pathname.startsWith(h));

  const goBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else router.push("/dashboard");
  };

  const onSheetDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 120 || info.velocity.y > 600) setIsMoreOpen(false);
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--app-bg)] text-slate-800 font-sans md:flex md:h-[100dvh] md:overflow-hidden md:bg-[#fafafc]">
      <OnboardingModal />
      {!readingNotes && <InstallAppBanner />}

      {/* ───────────── Sidebar · desktop ───────────── */}
      <aside className="hidden md:flex w-[260px] bg-[#1e1e2f] shrink-0 flex-col h-[100dvh] text-slate-300">
        <div className="px-5 pt-6 pb-4">
          <Link href="/dashboard" className="flex items-center gap-2 rounded-xl">
            <Image src="/logo.png" alt="AbhyasCore" width={112} height={56} className="h-12 w-auto object-contain" />
            <div>
              <div className="font-display font-bold text-[16px] text-white tracking-tight leading-none">
                AbhyasCore<span className="text-indigo-400">AI</span>
              </div>
              <div className="text-[11px] font-medium text-slate-400 mt-1">{planLabel}</div>
            </div>
          </Link>
        </div>

        <nav aria-label="Main" className="flex-1 px-3 py-4 overflow-y-auto scrollbar-hide">
          <div className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              const isLocked = item.proOnly && !isPro;
              return (
                <Link
                  key={item.href}
                  href={item.href} prefetch={item.href === "/dashboard/tests" || item.href === "/dashboard" ? null : false}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex items-center gap-3 h-10 px-3 rounded-lg text-[13px] font-medium transition-colors ${
                    active ? "bg-white/[0.07] text-white" : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
                  }`}
                >
                  {active && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-indigo-400" />}
                  <Icon className={`h-4 w-4 shrink-0 ${active ? "text-indigo-300" : "text-slate-500"}`} />
                  <span className="flex-1 truncate">{item.name}</span>
                  {item.href === "/dashboard/games" && (
                    <span className="text-[11px] font-medium text-slate-500 tabular">6</span>
                  )}
                  {isLocked && <Lock className="h-3 w-3 text-slate-600" aria-label="Pro feature" />}
                </Link>
              );
            })}
          </div>

          <div className="mt-6">
            <div className="px-3 mb-2 text-[11px] font-medium text-slate-500">System</div>
            <div className="space-y-0.5">
              {bottomNavItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href} prefetch={item.href === "/dashboard/tests" || item.href === "/dashboard" ? null : false}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 h-10 px-3 rounded-lg text-[13px] font-medium transition-colors ${
                      active ? "bg-white/[0.07] text-white" : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-slate-500" />
                    {item.name}
                  </Link>
                );
              })}
            </div>
          </div>
        </nav>

        <div className="p-3 mt-auto">
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-4 mb-2">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span className="text-[12px] font-medium text-slate-200">Rank Predictor v3.0</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Active for {userData?.targetExam || "JEE & NEET"}.
            </p>
          </div>

          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 h-10 px-3 rounded-lg text-[13px] font-medium text-rose-300/90 hover:text-rose-200 hover:bg-white/[0.04] transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* ───────────── Main column ───────────── */}
      <div className="flex-1 flex flex-col min-w-0 md:h-[100dvh] md:overflow-hidden">
        {/* App bar · phone */}
        <header
          className={`md:hidden sticky top-0 z-40 app-bar pt-safe transition-shadow duration-200 ${
            scrolled ? "shadow-[0_1px_0_rgba(15,23,42,0.08)]" : ""
          }`}
        >
          <div className="h-14 flex items-center gap-2 px-4">
            {isHome ? (
              <Link href="/dashboard/settings" className="tap flex items-center gap-3 min-w-0 flex-1 rounded-xl -ml-1 pl-1 py-1">
                <span className="h-9 w-9 shrink-0 rounded-full bg-indigo-600 text-white flex items-center justify-center font-semibold text-[14px]">
                  {initial}
                </span>
                <span className="min-w-0">
                  <span className="block text-[12px] text-slate-500 leading-tight">Hi, {firstName}</span>
                  <span className="block text-[15px] font-semibold text-slate-900 leading-tight truncate">
                    {userData?.targetExam ? `${userData.targetExam} prep` : "Your prep"}
                  </span>
                </span>
              </Link>
            ) : (
              <>
                <button
                  onClick={goBack}
                  aria-label="Go back"
                  className="tap -ml-2 h-11 w-11 shrink-0 rounded-full flex items-center justify-center text-slate-700 active:bg-slate-900/5"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <p className="flex-1 min-w-0 truncate text-[17px] font-semibold text-slate-900 tracking-tight">{mobileTitle}</p>
              </>
            )}

            <div className="flex items-center gap-1 shrink-0">
              {quickTestHandler && !isHome && (
                <button
                  onClick={quickTestHandler}
                  className="tap min-h-[44px] px-3.5 rounded-full bg-indigo-600 text-white text-[13px] font-semibold active:bg-indigo-700"
                >
                  Quick test
                </button>
              )}
              <button
                aria-label="Notifications (coming soon)"
                title="Notifications coming soon"
                className="tap h-11 w-11 rounded-full flex items-center justify-center text-slate-500 active:bg-slate-900/5"
              >
                <Bell className="h-[20px] w-[20px]" />
              </button>
            </div>
          </div>
        </header>

        {/* Header · desktop */}
        <header className="hidden md:flex h-[72px] bg-white border-b border-slate-200/80 items-center justify-between px-8 shrink-0 relative z-30">
          <p className="text-[18px] font-semibold text-slate-900 truncate mr-2 tracking-tight">{pageTitle}</p>

          <div className="flex items-center gap-5">
            <button
              aria-label="Notifications (coming soon)"
              title="Notifications coming soon"
              className="h-11 w-11 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <Bell className="h-5 w-5" />
            </button>

            <Link href="/dashboard/settings" className="flex items-center gap-3 rounded-full">
              <div className="text-right hidden sm:flex flex-col">
                <span className="text-[13px] font-semibold text-slate-900 leading-none">{userData?.name || "Aspirant"}</span>
                <span className="text-[11px] font-medium text-indigo-600 mt-1 leading-none">{planLabel}</span>
              </div>
              <div className="h-9 w-9 rounded-full bg-indigo-600 text-white flex items-center justify-center font-semibold text-[13px] shrink-0">
                {initial}
              </div>
            </Link>

            {quickTestHandler && (
              <button
                onClick={quickTestHandler}
                className="tap flex items-center justify-center h-9 px-5 rounded-lg bg-indigo-600 text-white text-[13px] font-semibold hover:bg-indigo-700"
              >
                Quick Test
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 relative pb-tabbar md:pb-0 md:overflow-y-auto custom-scrollbar">
          <div key={pathname} className="animate-page-in md:h-full">
            {children}
          </div>
        </main>
      </div>

      {/* ───────────── Tab bar · phone ───────────── */}
      <nav
        aria-label="Main"
        className="md:hidden fixed z-50 left-3 right-3 tab-bar rounded-[22px]"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 10px)" }}
      >
        <ul className="grid grid-cols-5 h-[var(--tabbar-h)] px-1">
          {tabItems.map((item) => {
            const Icon = item.icon;
            const active = item.href === "/dashboard" ? pathname === "/dashboard" : item.match.some((m) => pathname.startsWith(m));
            const locked = item.proOnly && !isPro;
            return (
              <li key={item.href} className="flex">
                <Link
                  href={item.href} prefetch={item.href === "/dashboard/tests" || item.href === "/dashboard" ? null : false}
                  aria-current={active ? "page" : undefined}
                  className="tap relative flex-1 flex flex-col items-center justify-center gap-1"
                >
                  <span
                    className={`relative flex items-center justify-center h-8 w-14 rounded-full transition-colors duration-200 ${
                      active ? "bg-indigo-50 text-indigo-600" : "text-slate-400"
                    }`}
                  >
                    <Icon className="h-[21px] w-[21px]" strokeWidth={active ? 2.3 : 1.9} />
                    {locked && (
                      <span className="absolute -top-0.5 right-2.5 h-3.5 w-3.5 rounded-full bg-white flex items-center justify-center shadow-sm">
                        <Lock className="h-2 w-2 text-slate-500" />
                      </span>
                    )}
                  </span>
                  <span className={`text-[11px] leading-none ${active ? "font-semibold text-indigo-600" : "font-medium text-slate-500"}`}>
                    {item.short}
                  </span>
                </Link>
              </li>
            );
          })}
          <li className="flex">
            <button
              onClick={() => setIsMoreOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={isMoreOpen}
              className="tap relative flex-1 flex flex-col items-center justify-center gap-1"
            >
              <span
                className={`flex items-center justify-center h-8 w-14 rounded-full transition-colors duration-200 ${
                  moreActive || isMoreOpen ? "bg-indigo-50 text-indigo-600" : "text-slate-400"
                }`}
              >
                <LayoutGrid className="h-[21px] w-[21px]" strokeWidth={moreActive ? 2.3 : 1.9} />
              </span>
              <span className={`text-[11px] leading-none ${moreActive || isMoreOpen ? "font-semibold text-indigo-600" : "font-medium text-slate-500"}`}>
                More
              </span>
            </button>
          </li>
        </ul>
      </nav>

      {/* ───────────── "More" bottom sheet · phone ───────────── */}
      <AnimatePresence>
        {isMoreOpen && (
          <div className="md:hidden fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="More">
            <motion.div
              className="absolute inset-0 bg-slate-950/40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setIsMoreOpen(false)}
            />
            <motion.div
              className="absolute inset-x-0 bottom-0 max-h-[88dvh] flex flex-col bg-[var(--app-bg)] rounded-t-[28px] shadow-[0_-12px_40px_rgba(15,23,42,0.18)]"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "tween", ease: [0.22, 1, 0.36, 1], duration: 0.34 }}
              drag="y"
              dragControls={sheetDrag}
              dragListener={false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              onDragEnd={onSheetDragEnd}
            >
              <div
                className="touch-none cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => sheetDrag.start(e)}
              >
                <div className="pt-2.5 pb-1 flex justify-center">
                  <span className="h-1.5 w-10 rounded-full bg-slate-300" />
                </div>

                <div className="flex items-center justify-between px-5 pt-2 pb-3">
                <h2 className="text-[20px] font-semibold text-slate-900 tracking-tight">More</h2>
                <button
                  onClick={() => setIsMoreOpen(false)}
                  aria-label="Close"
                  className="tap h-9 w-9 rounded-full bg-slate-200/70 text-slate-600 flex items-center justify-center"
                >
                  <X className="h-[18px] w-[18px]" />
                </button>
                </div>
              </div>

              <div className="overflow-y-auto overscroll-contain scrollbar-hide px-4 pb-safe">
                {/* Profile card */}
                <Link
                  href="/dashboard/settings"
                  className="tap flex items-center gap-3 rounded-2xl bg-white p-4 border border-slate-200/70"
                >
                  <span className="h-12 w-12 shrink-0 rounded-full bg-indigo-600 text-white flex items-center justify-center font-semibold text-[18px]">
                    {initial}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[16px] font-semibold text-slate-900 truncate">{userData?.name || "Aspirant"}</span>
                    <span className="block text-[13px] text-slate-500 truncate">{userData?.email || user.email}</span>
                  </span>
                  <span
                    className={`shrink-0 inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[12px] font-semibold ${
                      isPro ? "bg-indigo-50 text-indigo-700" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {isPro && <Crown className="h-3 w-3" />}
                    {isPro ? (isTrial ? "Trial" : "Pro") : "Free"}
                  </span>
                </Link>

                {!isPro && (
                  <Link
                    href="/dashboard?checkout=Pro%20Monthly&direct=1"
                    className="tap mt-3 flex items-center gap-3 rounded-2xl bg-[#1e1e2f] p-4 text-white"
                  >
                    <span className="h-10 w-10 shrink-0 rounded-xl bg-white/10 flex items-center justify-center">
                      <Crown className="h-5 w-5 text-amber-300" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[15px] font-semibold">Upgrade to Pro</span>
                      <span className="block text-[12px] text-slate-300">Unlimited mocks, Practice and Repository</span>
                    </span>
                    <ChevronRight className="h-5 w-5 text-slate-400" />
                  </Link>
                )}

                {moreGroups.map((group) => (
                  <section key={group.label} className="mt-6">
                    <h3 className="px-1 mb-2 text-[13px] font-medium text-slate-500">{group.label}</h3>
                    <ul className="rounded-2xl bg-white border border-slate-200/70 overflow-hidden divide-y divide-slate-100">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const locked = item.proOnly && !isPro;
                        const active = pathname.startsWith(item.href);
                        return (
                          <li key={item.href}>
                            <Link
                              href={item.href} prefetch={item.href === "/dashboard/tests" || item.href === "/dashboard" ? null : false}
                              onClick={() => setIsMoreOpen(false)}
                              aria-current={active ? "page" : undefined}
                              className="flex items-center gap-3 px-4 min-h-[60px] active:bg-slate-50 transition-colors"
                            >
                              <span className={`h-9 w-9 shrink-0 rounded-[10px] flex items-center justify-center ${item.tint}`}>
                                <Icon className="h-[18px] w-[18px]" />
                              </span>
                              <span className="flex-1 min-w-0 py-2.5">
                                <span className={`block text-[15px] font-medium ${active ? "text-indigo-600" : "text-slate-900"}`}>{item.name}</span>
                                <span className="block text-[12px] text-slate-500 truncate">{item.hint}</span>
                              </span>
                              {locked ? (
                                <Lock className="h-4 w-4 text-slate-400" aria-label="Pro feature" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-slate-300" />
                              )}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}

                <button
                  onClick={handleLogout}
                  className="tap mt-6 mb-6 w-full flex items-center justify-center gap-2 h-12 rounded-2xl bg-white border border-slate-200/70 text-rose-600 font-semibold text-[15px] active:bg-rose-50"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
