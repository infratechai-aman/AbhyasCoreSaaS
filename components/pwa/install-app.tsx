"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { Download, MoreVertical, PlusSquare, Share, Smartphone, X, CheckCircle2, ExternalLink } from "lucide-react";
import { initPwa, rememberDismiss, usePwaInstall, wasDismissedRecently, type InstallPlatform } from "@/lib/pwa";

/** Mounted once in the root layout: registers the service worker and captures the install prompt. */
export function PwaRegister() {
  useEffect(() => {
    initPwa();
  }, []);
  return null;
}

/* ───────────────────────── Step lists ───────────────────────── */

function Step({ n, icon, children }: { n: number; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[13px] font-bold text-white">
        {n}
      </span>
      <div className="flex-1 pt-[3px] text-[15px] leading-snug text-slate-700">{children}</div>
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600"
        aria-hidden="true"
      >
        {icon}
      </span>
    </li>
  );
}

function ManualSteps({ platform }: { platform: InstallPlatform }) {
  if (platform === "ios") {
    return (
      <ol className="space-y-4">
        <Step n={1} icon={<Share className="h-[18px] w-[18px]" />}>
          Tap the <b>Share</b> button in Safari&apos;s toolbar
        </Step>
        <Step n={2} icon={<PlusSquare className="h-[18px] w-[18px]" />}>
          Scroll down and tap <b>Add to Home Screen</b>
        </Step>
        <Step n={3} icon={<CheckCircle2 className="h-[18px] w-[18px]" />}>
          Tap <b>Add</b>. AbhyasCore opens full-screen from your home screen
        </Step>
      </ol>
    );
  }
  if (platform === "in-app") {
    return (
      <ol className="space-y-4">
        <Step n={1} icon={<MoreVertical className="h-[18px] w-[18px]" />}>
          Tap the <b>⋯</b> or <b>⋮</b> menu of this app&apos;s browser
        </Step>
        <Step n={2} icon={<ExternalLink className="h-[18px] w-[18px]" />}>
          Choose <b>Open in browser</b> (Chrome or Safari)
        </Step>
        <Step n={3} icon={<Download className="h-[18px] w-[18px]" />}>
          Log in there and tap <b>Install app</b>
        </Step>
      </ol>
    );
  }
  // Android/desktop browsers that did not offer the one-tap prompt (Firefox, some Samsung versions).
  return (
    <ol className="space-y-4">
      <Step n={1} icon={<MoreVertical className="h-[18px] w-[18px]" />}>
        Open your browser&apos;s <b>⋮</b> menu
      </Step>
      <Step n={2} icon={<Download className="h-[18px] w-[18px]" />}>
        Tap <b>Install app</b> or <b>Add to Home screen</b>
      </Step>
      <Step n={3} icon={<CheckCircle2 className="h-[18px] w-[18px]" />}>
        Confirm. AbhyasCore appears with your other apps
      </Step>
    </ol>
  );
}

/* ───────────────────────── Steps sheet ───────────────────────── */

function StepsSheet({ open, platform, onClose }: { open: boolean; platform: InstallPlatform; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const title =
    platform === "ios" ? "Add AbhyasCore to your Home Screen" : platform === "in-app" ? "Open in your browser first" : "Install AbhyasCore";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-end justify-center md:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button type="button" aria-label="Close" className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-steps-title"
            className="relative max-h-[calc(100dvh-var(--safe-top)-12px)] overflow-y-auto overscroll-contain w-full max-w-md rounded-t-[28px] bg-white px-6 pt-3 shadow-[0_-12px_40px_rgba(15,23,42,0.18)] md:rounded-[28px] md:pt-6"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 24px)" }}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-200 md:hidden" aria-hidden="true" />
            <div className="mb-5 flex items-center gap-3">
              <Image src="/icons/icon-192.png" alt="" width={48} height={48} className="rounded-[14px] border border-slate-100" />
              <h2 id="install-steps-title" className="flex-1 font-display text-[18px] font-bold leading-tight text-slate-900">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-11 w-11 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ManualSteps platform={platform} />
            {platform === "ios" && (
              <p className="mt-5 rounded-xl bg-slate-50 px-4 py-3 text-[13px] leading-relaxed text-slate-500">
                On iPhone the Share button is at the bottom of Safari; on iPad it is at the top right. In Chrome on iPhone it is
                in the address bar.
              </p>
            )}
            <button
              type="button"
              onClick={onClose}
              className="mt-6 h-12 w-full rounded-2xl bg-slate-900 text-[15px] font-bold text-white"
            >
              Got it
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ───────────────────────── Shared install action ───────────────────────── */

function useInstallAction() {
  const pwa = usePwaInstall();
  const [stepsOpen, setStepsOpen] = useState(false);
  const install = async () => {
    if (pwa.installed) return;
    if (pwa.canPrompt && await pwa.promptInstall() !== "unavailable") return;
    setStepsOpen(true);
  };
  // Something to offer: a one-tap prompt, or manual steps on iOS / in-app browsers / mobile browsers.
  const supported = pwa.canPrompt || pwa.platform === "ios" || pwa.platform === "in-app" || pwa.platform === "android";
  return { ...pwa, install, stepsOpen, setStepsOpen, supported };
}

/* ───────────────────────── Banner (after login) ───────────────────────── */

export function InstallAppBanner() {
  const a = useInstallAction();
  const [visible, setVisible] = useState(false);
  const { installed, supported, setStepsOpen } = a;

  useEffect(() => {
    if (installed) setStepsOpen(false);
    if (installed || !supported || wasDismissedRecently()) {
      setVisible(false);
      return;
    }
    const t = setTimeout(() => setVisible(true), 2500); // let the dashboard settle first
    return () => clearTimeout(t);
  }, [installed, supported, setStepsOpen]);

  if (installed) return null;

  const dismiss = () => {
    rememberDismiss();
    setVisible(false);
  };

  return (
    <>
      <AnimatePresence>
        {visible && (
          <motion.aside
            aria-label="Install the AbhyasCore app"
            className="fixed left-3 right-3 z-[60] md:left-auto md:right-6 md:w-[380px]"
            style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + var(--tabbar-h, 64px) + 22px)" }}
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
          >
            <div className="flex items-center gap-3 rounded-[22px] border border-slate-200/70 bg-white/95 p-3 pr-2 shadow-[0_12px_32px_rgba(15,23,42,0.14)] backdrop-blur">
              <Image src="/icons/icon-192.png" alt="" width={44} height={44} className="shrink-0 rounded-[12px] border border-slate-100" />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold leading-tight text-slate-900">Get the AbhyasCore app</p>
                <p className="mt-0.5 text-[12px] leading-snug text-slate-500">
                  {a.platform === "in-app" ? "Open in Chrome or Safari to install" : "Full-screen, one tap from your home screen"}
                </p>
              </div>
              <button
                type="button"
                onClick={a.install}
                className="h-11 shrink-0 rounded-xl bg-indigo-600 px-4 text-[14px] font-bold text-white shadow-sm active:scale-[0.97]"
              >
                {a.canPrompt ? "Install" : a.platform === "in-app" ? "How?" : "Add"}
              </button>
              <button
                type="button"
                onClick={dismiss}
                aria-label="Not now"
                className="flex h-11 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="h-[18px] w-[18px]" />
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
      <StepsSheet open={a.stepsOpen} platform={a.platform} onClose={() => a.setStepsOpen(false)} />
    </>
  );
}

/* ───────────────────────── Settings card ───────────────────────── */

export function InstallAppSettingsCard() {
  const a = useInstallAction();
  return (
    <div className="rounded-[24px] border border-slate-200/60 bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
      <div className="flex items-start gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <Smartphone className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-bold text-slate-900">Install app</h3>
          <p className="mt-1 text-[13px] leading-relaxed text-slate-500">
            {a.installed
              ? "AbhyasCore is installed on this device. Open it from your home screen."
              : "Add AbhyasCore to your home screen. It opens full-screen like a regular app, on Android and iPhone."}
          </p>
          {!a.installed && (
            <button
              type="button"
              onClick={a.install}
              className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-indigo-600 px-5 text-[14px] font-bold text-white"
            >
              <Download className="h-4 w-4" />
              {a.canPrompt ? "Install app" : "Show me how"}
            </button>
          )}
          {a.installed && (
            <p className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-emerald-600">
              <CheckCircle2 className="h-4 w-4" /> Installed
            </p>
          )}
        </div>
      </div>
      <StepsSheet open={a.stepsOpen} platform={a.platform === "unknown" || a.platform === "desktop" ? "android" : a.platform} onClose={() => a.setStepsOpen(false)} />
    </div>
  );
}
