"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * Install-as-app support.
 *
 * - Android / desktop Chromium fire `beforeinstallprompt`; we keep the event so a button
 *   can show the browser's own install dialog later.
 * - iOS has no install API: the only path is Share -> "Add to Home Screen", so the UI shows steps.
 * - In-app browsers (Instagram, Facebook, WhatsApp webviews…) cannot install at all.
 *
 * The listener is attached by <PwaRegister /> in the root layout, so the event is not missed
 * when it fires on the landing or login page before the user reaches the dashboard.
 */

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export type InstallPlatform = "android" | "ios" | "desktop" | "in-app" | "unknown";

const DISMISS_KEY = "abhyas_install_dismissed_at";
const DISMISS_DAYS = 14;

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedNow = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Called once from the root layout. Registers the service worker and captures the prompt. */
export function initPwa() {
  if (typeof window === "undefined" || (window as any).__abhyasPwaInit) return;
  (window as any).__abhyasPwaInit = true;

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // we show our own button instead of the mini-infobar
    deferredPrompt = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    installedNow = true;
    emit();
  });

  if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
    const register = () =>
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        /* installability degrades gracefully; nothing else depends on the worker */
      });
    // This runs from a useEffect, usually after `load` has already fired.
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: fullscreen)").matches ||
    (navigator as any).standalone === true
  );
}

export function detectPlatform(ua: string, maxTouchPoints = 0, platform = ""): InstallPlatform {
  if (/FBAN|FBAV|Instagram|Line\/|Snapchat|LinkedInApp|Twitter|; wv\)|WhatsApp/i.test(ua)) return "in-app";
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (platform === "MacIntel" && maxTouchPoints > 1);
  if (isIOS) return "ios";
  if (/Android/i.test(ua)) return "android";
  if (/Windows|Macintosh|Linux|CrOS/i.test(ua)) return "desktop";
  return "unknown";
}

export function wasDismissedRecently(now = Date.now()): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return at > 0 && now - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

export function rememberDismiss() {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    /* private mode */
  }
}

export function usePwaInstall() {
  const canPrompt = useSyncExternalStore(
    subscribe,
    () => deferredPrompt !== null,
    () => false
  );
  const justInstalled = useSyncExternalStore(subscribe, () => installedNow, () => false);
  const [platform, setPlatform] = useState<InstallPlatform>("unknown");
  const [standalone, setStandalone] = useState(false);

  useEffect(() => {
    setPlatform(detectPlatform(navigator.userAgent, navigator.maxTouchPoints, navigator.platform));
    const updateDisplay = () => setStandalone(isStandalone());
    const standaloneQuery = window.matchMedia("(display-mode: standalone)");
    updateDisplay();
    standaloneQuery.addEventListener?.("change", updateDisplay);
    window.addEventListener("pageshow", updateDisplay);
    return () => {
      standaloneQuery.removeEventListener?.("change", updateDisplay);
      window.removeEventListener("pageshow", updateDisplay);
    };
  }, []);

  const promptInstall = async (): Promise<"accepted" | "dismissed" | "unavailable"> => {
    if (isStandalone() || installedNow || !deferredPrompt) return "unavailable";
    const ev = deferredPrompt;
    deferredPrompt = null; // an event can only be prompted once
    emit();
    try {
      await ev.prompt();
      const { outcome } = await ev.userChoice;
      if (outcome === "accepted") {
        installedNow = true;
        emit();
      }
      return outcome;
    } catch {
      return "unavailable";
    }
  };

  return {
    platform,
    installed: standalone || justInstalled,
    canPrompt,
    promptInstall,
  };
}
