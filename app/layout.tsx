import type { Metadata } from "next";
import { Inter, Space_Grotesk, Bricolage_Grotesque, Instrument_Serif } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

// Landing-page type: expressive headline face + an italic serif for accent words
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-landing",
  preload: false,
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: "italic",
  variable: "--font-accent",
  preload: false,
  display: "swap",
});

export const viewport = {
  width: "device-width",
  initialScale: 1,
  // Lets the app draw under the notch / home indicator; padding uses env(safe-area-inset-*)
  viewportFit: "cover",
  themeColor: "#fafafc",
  // ACCESSIBILITY: Removed maximumScale=1 — blocking pinch-to-zoom violates WCAG 1.4.4
};

import { generateSeoMetadata } from "@/lib/seo-utils";

export const metadata: Metadata = generateSeoMetadata({
  title: "AI-Powered Mock Tests for JEE & NEET",
  description: "India's most premium AI-powered mock test platform for JEE and NEET aspirants. Exam-real simulations, AI analytics, rank prediction, and intelligent revision.",
  url: "/",
});

import Analytics from "@/components/seo/Analytics";
import { PwaRegister } from "@/components/pwa/install-app";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "AbhyasCore",
    url: "https://abhyascore.com",
    logo: "https://abhyascore.com/favicon_white.png",
    description: "India's most premium AI-powered mock test platform for JEE and NEET aspirants.",
    sameAs: [
      "https://twitter.com/abhyascore",
      "https://linkedin.com/company/abhyascore"
    ]
  };

  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable} ${bricolage.variable} ${instrumentSerif.variable}`}>
      <head>
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" type="image/png" href="/favicon.png" />
        <link rel="shortcut icon" href="/favicon.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="AbhyasCore" />
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
      </head>
      <body>
        {/* ACCESSIBILITY: Skip-to-content link for keyboard navigation */}
        <a
          href="#main-content"
          className="fixed top-4 left-4 z-[9999] min-h-[44px] min-w-[44px] inline-flex items-center px-4 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-bold outline-none ring-2 ring-indigo-400 -translate-y-32 opacity-0 pointer-events-none focus:translate-y-0 focus:opacity-100 focus:pointer-events-auto transition-transform"
        >
          Skip to main content
        </a>
        <AuthProvider>
          <main id="main-content">
            {children}
          </main>
        </AuthProvider>
        <Analytics />
        <PwaRegister />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </body>
    </html>
  );
}
