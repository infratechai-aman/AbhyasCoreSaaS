"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useEffect, useRef, useState } from "react";
import { 
  BookOpen, 
  LayoutDashboard, 
  Settings, 
  HelpCircle, 
  LogOut, 
  Bell,
  Target,
  BrainCircuit,
  Trophy,
  PenTool,
  Sparkles,
  Database,
  Archive,
  Lock,
  Menu,
  X,
  Gamepad2
} from "lucide-react";
import { OnboardingModal } from "@/components/layout/onboarding-modal";
import { usePremium } from "@/lib/hooks/usePremium";

const pageTitles: Record<string, string> = {
  "/dashboard": "Dashboard Overview",
  "/dashboard/practice": "Practice Hub",
  "/dashboard/games": "Brain Games Arcade",
  "/dashboard/formula-blitz": "Formula Blitz Arena",
  "/dashboard/flashcard-drive": "Flashcard Formula Drive",
  "/dashboard/tests": "Test Library",
  "/dashboard/leaderboard": "Leaderboard",
  "/dashboard/performance": "Performance Analytics",
  "/dashboard/repository": "Examination Repository",
  "/dashboard/settings": "Account Settings",
  "/dashboard/help-support": "Help & Support"
};

const navItems = [
  { name: 'Overview', href: '/dashboard', icon: LayoutDashboard, proOnly: false },
  { name: 'Market Practice', href: '/dashboard/practice', icon: Sparkles, proOnly: true },
  { name: 'Brain Games', href: '/dashboard/games', icon: Gamepad2, proOnly: false },
  { name: 'Test Library', href: '/dashboard/tests', icon: Database, proOnly: false },
  { name: 'Performance', href: '/dashboard/performance', icon: Trophy, proOnly: false },
  { name: 'Leaderboard', href: '/dashboard/leaderboard', icon: Target, proOnly: false },
  { name: 'Repository', href: '/dashboard/repository', icon: Archive, proOnly: true },
  { name: 'AI Tutor', href: '/dashboard/ai-tutor', icon: BrainCircuit, proOnly: false },
];

const bottomNavItems = [
  { name: 'Settings', href: '/dashboard/settings', icon: Settings },
  { name: 'Help & Support', href: '/dashboard/help-support', icon: HelpCircle },
];

export function DashboardShell({
  children,
  quickTestHandler
}: {
  children: React.ReactNode;
  quickTestHandler?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, userData, loading, logout } = useAuth();
  const { isPro, isTrial, trialDaysRemaining, plan } = usePremium();
  const hasRedirected = useRef(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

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

  if (loading || !user) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#fafafc]">
        <div className="w-10 h-10 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
      </div>
    );
  }

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === href;
    return pathname.startsWith(href);
  };

  const pageTitle = pageTitles[pathname] || "Dashboard";

  return (
    <div className="min-h-screen bg-[#fafafc] text-slate-800 font-sans flex flex-col md:flex-row overflow-hidden pb-[60px] md:pb-0">
      <OnboardingModal />
      {/* Sidebar - Desktop Only */}
      <aside className="hidden md:flex w-[260px] bg-[#1e1e2f] shrink-0 flex-col items-stretch h-screen text-slate-300">
        <div className="p-6 pb-4">
          <div className="flex items-center gap-2 cursor-default">
            <Image src="/logo.png" alt="AbhyasCore" width={112} height={56} className="h-14 w-auto object-contain" />
            <div>
              <div className="font-display font-bold text-[16px] text-white tracking-tight -mb-1">AbhyasCore<span className="text-indigo-400">AI</span></div>
              <div className="text-[9px] font-bold tracking-[0.15em] text-slate-400 uppercase mt-0.5">
                {isPro ? (isTrial ? `Trial • ${trialDaysRemaining}d left` : plan) : 'Free Tier'}
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
          <style>{`nav::-webkit-scrollbar { display: none; }`}</style>
        {/* Main Sidebar Links */}
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            const isLocked = item.proOnly && !isPro;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-[13px] font-medium transition-all ${
                  active 
                    ? "bg-indigo-600/10 text-indigo-400 border border-indigo-500/20 shadow-[0_4px_12px_rgba(0,0,0,0.1)]" 
                    : "text-slate-400 hover:text-white hover:bg-white/5 border border-transparent"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-indigo-400" : "text-slate-500"}`} />
                <span className="flex-1">{item.name}</span>
                {item.href === '/dashboard/games' && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/30">
                    6
                  </span>
                )}
                {isLocked && (
                  <Lock className="h-3 w-3 text-slate-600" />
                )}
              </Link>
            );
          })}

          <div className="pt-8 pb-4">
            <div className="px-4 text-[10px] font-bold tracking-[0.2em] text-slate-500 uppercase mb-4">System</div>
            {bottomNavItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl text-[13px] font-medium transition-all ${
                    active 
                      ? "bg-white/10 text-white border border-white/10" 
                      : "text-slate-500 hover:text-white hover:bg-white/5 border border-transparent"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.name}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Bottom - System Status + Sign Out */}
        <div className="p-4 mt-auto">
          <div className="rounded-xl border border-white/5 bg-white/5 p-4 relative mb-2">
            <div className="flex items-center gap-2 mb-2">
              <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
              <span className="text-[11px] font-semibold text-slate-200">System Status</span>
            </div>
            <p className="text-[10px] leading-relaxed text-slate-400">
              Rank Predictor v3.0 is active for {userData?.targetExam || 'JEE & NEET'}.
            </p>
          </div>

          <button onClick={handleLogout} className="flex w-full items-center gap-3 px-3 py-2.5 text-[13px] font-medium text-red-400 hover:text-red-300 transition-colors">
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-[calc(100vh-60px)] md:h-screen overflow-hidden bg-transparent">
        <header className="h-[64px] md:h-[72px] bg-white border-b border-slate-200 flex items-center justify-between px-4 md:px-8 shrink-0 relative z-30">
          <h1 className="text-[16px] md:text-[18px] font-bold text-slate-900 truncate mr-2">{pageTitle}</h1>
          
          <div className="flex items-center gap-6">
            <button title="Notifications coming soon" className="text-slate-400 hover:text-slate-600 transition-colors relative">
              <Bell className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="text-right flex-col pt-0.5 hidden sm:flex">
                <span className="text-[13px] font-bold text-slate-900 leading-none">{userData?.name || "Aspirant"}</span>
                <span className="text-[9px] font-bold tracking-[0.1em] text-indigo-600 uppercase mt-1 leading-none">
                  {isPro ? (isTrial ? `Trial • ${trialDaysRemaining}d` : plan) : 'Free'}
                </span>
              </div>
              <div className="h-8 w-8 md:h-9 md:w-9 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-[12px] md:text-[13px] shadow-[0_2px_8px_rgba(79,70,229,0.25)] ml-1 shrink-0">
                {(userData?.name || "A").charAt(0).toUpperCase()}
              </div>
            </div>

            {quickTestHandler && (
              <button onClick={quickTestHandler} className="hidden md:flex items-center justify-center h-9 px-5 rounded-lg bg-indigo-600 text-white text-[13px] font-semibold shadow-[0_2px_8px_rgba(79,70,229,0.25)] hover:bg-indigo-700 transition-all hover:scale-[1.02]">
                Quick Test
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto relative z-10 custom-scrollbar scroll-smooth">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-[60px] bg-white border-t border-slate-200 flex items-center justify-around z-50 px-1 shadow-[0_-4px_24px_rgba(0,0,0,0.03)] pb-[env(safe-area-inset-bottom)]">
        {navItems.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          
          let shortName = item.name;
          if (item.name === "Market Practice") shortName = "Practice";
          if (item.name === "Brain Games") shortName = "Games";
          if (item.name === "Test Library") shortName = "Tests";
          if (item.name === "Performance") shortName = "Stats";
          
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center w-full h-full gap-1 transition-colors ${
                active ? "text-indigo-600" : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <Icon className={`h-[22px] w-[22px] ${active ? "stroke-[2.5]" : "stroke-2"}`} />
              <span className={`text-[10px] tracking-wide ${active ? "font-bold" : "font-medium"}`}>
                {shortName}
              </span>
            </Link>
          );
        })}

        <button
          onClick={() => setIsMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center w-full h-full gap-1 transition-colors text-slate-400 hover:text-slate-600"
        >
          <Menu className={`h-[22px] w-[22px] stroke-2 ${isMobileMenuOpen ? "text-indigo-600" : ""}`} />
          <span className={`text-[10px] tracking-wide font-medium ${isMobileMenuOpen ? "text-indigo-600 font-bold" : ""}`}>
            Menu
          </span>
        </button>
      </nav>

      {/* Mobile Drawer */}
      {isMobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-[60] flex flex-col justify-end">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setIsMobileMenuOpen(false)} />
          <div className="relative bg-white rounded-t-[32px] p-6 pb-10 shadow-2xl animate-in slide-in-from-bottom-full duration-300">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-display font-bold text-slate-900 text-[20px]">More Options</h3>
              <button onClick={() => setIsMobileMenuOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="grid grid-cols-4 gap-4">
               {navItems.slice(4).concat(bottomNavItems as any).map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="flex flex-col items-center justify-start gap-2 p-3 pt-4 rounded-[20px] border border-slate-100 bg-slate-50/50 hover:bg-slate-100 transition-colors h-[84px]"
                    >
                      <Icon className="w-6 h-6 text-indigo-500" />
                      <span className="text-[10px] font-bold text-slate-600 text-center leading-tight">{item.name}</span>
                    </Link>
                  );
               })}
            </div>
            
            <button onClick={handleLogout} className="mt-8 w-full flex items-center justify-center gap-2 py-3.5 rounded-xl border border-rose-100 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-[14px] transition-colors">
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
