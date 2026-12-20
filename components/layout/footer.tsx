import Link from "next/link";
import Image from "next/image";
import { Sparkles } from "lucide-react";

const footerLinks = {
  Platform: [
    { label: "Mock Tests", href: "/dashboard/tests" },
    { label: "Practice Mode", href: "/dashboard/practice" },
    { label: "AI Tutor", href: "/dashboard/ai-tutor" },
    { label: "Performance", href: "/dashboard/performance" },
    { label: "Leaderboard", href: "/dashboard/leaderboard" },
  ],
  Support: [
    { label: "Help Center", href: "/help-center" },
    { label: "Contact Us", href: "/contact" },
    { label: "FAQ", href: "/faq" },
    { label: "System Status", href: "/system-status" },
  ],
  Company: [
    { label: "About", href: "/about" },
    { label: "Blog", href: "/blog" },
    { label: "Careers", href: "/careers" },
    { label: "Press Kit", href: "/press-kit" },
  ],
  Legal: [
    { label: "Privacy Policy", href: "/privacy-policy" },
    { label: "Terms of Service", href: "/terms-and-conditions" },
    { label: "Refund Policy", href: "/refund-and-cancellation" },
  ],
};

export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-white/8 bg-[#030712] px-4 py-16 text-white lg:px-8">
      {/* Subtle glow */}
      <div className="absolute -bottom-40 left-1/2 h-[400px] w-[600px] -translate-x-1/2 rounded-full bg-[#7c3aed] opacity-20 blur-[100px]" />

      <div className="relative mx-auto max-w-[1400px]">
        {/* Top row */}
        <div className="grid gap-12 lg:grid-cols-[1.4fr_2fr]">
          {/* Brand column */}
          <div>
            <Link href="/" className="flex items-center gap-3">
              <div className="bg-white p-3 rounded-2xl">
                <Image src="/logo.png" alt="AbhyasCore Logo" width={112} height={70} className="h-[70px] w-auto object-contain" />
              </div>
            </Link>
            <p className="mt-6 max-w-sm text-sm leading-7 text-slate-400">
              India&apos;s most premium AI-powered mock test platform. Exam-real simulations, AI analytics, and rank prediction — all in one place.
            </p>
            <div className="mt-6 flex gap-4">
              {[
                { label: "X", href: "https://x.com/abhyascore" },
                { label: "In", href: "https://linkedin.com/company/abhyascore" },
                { label: "YT", href: "https://youtube.com/@abhyascore" },
                { label: "IG", href: "https://instagram.com/abhyascore" },
              ].map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`AbhyasCore on ${social.label}`}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/8 bg-white/5 text-xs font-bold text-slate-400 transition-all hover:border-indigo-400/30 hover:bg-indigo-500/10 hover:text-white"
                >
                  {social.label}
                </a>
              ))}
            </div>
          </div>

          {/* Links grid */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {Object.entries(footerLinks).map(([category, links]) => (
              <div key={category}>
                <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-300/80">{category}</div>
                <ul className="mt-4 space-y-0.5">
                  {links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        prefetch={false}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center text-sm text-slate-400 transition-colors hover:text-white"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Divider */}
        <div className="mt-14 border-t border-white/6 pt-8">
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <p className="text-xs text-slate-500">
              © {new Date().getFullYear()} AbhyasCore. All rights reserved.
            </p>
            <p className="text-xs text-slate-500">
              Built with ❤️ for JEE & NEET aspirants across India
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
