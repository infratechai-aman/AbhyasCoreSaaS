const REF_STORAGE_KEY = "abhyas_ref_code";
const REFERRED_FLAG_KEY = "abhyas_referred";
const REF_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

interface StoredReferral {
  code: string;
  savedAt: number;
}

export function getStoredReferralCode(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(REF_STORAGE_KEY);
    if (!raw) return null;
    const parsed: StoredReferral = JSON.parse(raw);
    if (!parsed?.code || typeof parsed.savedAt !== "number") {
      localStorage.removeItem(REF_STORAGE_KEY);
      return null;
    }
    if (Date.now() - parsed.savedAt > REF_TTL_MS) {
      localStorage.removeItem(REF_STORAGE_KEY);
      return null;
    }
    return parsed.code;
  } catch {
    return null;
  }
}

export function persistReferralCode(code: string | null | undefined): string | null {
  if (typeof window === "undefined") return null;
  const trimmed = typeof code === "string" ? code.trim() : "";
  if (!trimmed) return getStoredReferralCode();
  try {
    const payload: StoredReferral = { code: trimmed, savedAt: Date.now() };
    localStorage.setItem(REF_STORAGE_KEY, JSON.stringify(payload));
    sessionStorage.setItem(REFERRED_FLAG_KEY, "1");
  } catch {}
  return trimmed;
}

export function captureReferralFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const urlRef = params.get("ref");
    if (urlRef && urlRef.trim()) {
      return persistReferralCode(urlRef);
    }
  } catch {}
  return getStoredReferralCode();
}

export function clearStoredReferralCode(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(REF_STORAGE_KEY);
  } catch {}
}
