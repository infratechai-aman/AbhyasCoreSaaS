import { useState, useCallback, useEffect } from 'react';

const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

let scriptLoadPromise: Promise<boolean> | null = null;

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  if (scriptLoadPromise) return scriptLoadPromise;

  scriptLoadPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_SCRIPT_SRC}"]`
    );

    if (existing) {
      const onLoad = () => resolve(!!window.Razorpay);
      const onError = () => {
        scriptLoadPromise = null;
        resolve(false);
      };
      existing.addEventListener('load', onLoad, { once: true });
      existing.addEventListener('error', onError, { once: true });
      // In case it already finished loading right before listener attachment
      if (window.Razorpay) resolve(true);
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve(!!window.Razorpay);
    script.onerror = () => {
      console.error('Failed to load Razorpay script.');
      scriptLoadPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return scriptLoadPromise;
}

// Loads Razorpay checkout script once
const useRazorpayScript = () => {
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.Razorpay) {
      setIsLoaded(true);
      return;
    }
    let mounted = true;
    const timer = window.setTimeout(() => loadRazorpayScript().then((ok) => {
      if (mounted && ok) setIsLoaded(true);
    }), 3500);
    return () => {
      window.clearTimeout(timer);
      mounted = false;
    };
  }, []);

  return isLoaded;
};

/* ─── Shared ─── */
interface BaseOptions {
  name: string;
  description: string;
  prefill: { name: string; email: string; contact?: string };
  onSuccess: (response: any) => void;
  onError: (response: any) => void;
  onDismiss?: () => void;
}

/* ─── Subscription ─── */
interface SubscriptionOptions extends BaseOptions {
  type: 'subscription';
  subscriptionId: string;
}

/* ─── One-time Order ─── */
interface OrderOptions extends BaseOptions {
  type: 'order';
  orderId: string;
  amount: number; // in paise
  currency?: string;
}

type RazorpayOptions = SubscriptionOptions | OrderOptions;

export function useRazorpay() {
  const isReady = useRazorpayScript();

  const ensureReady = useCallback(async (timeoutMs = 8000): Promise<boolean> => {
    if (typeof window === 'undefined') return false;
    if (window.Razorpay) return true;

    const timeoutPromise = new Promise<boolean>((resolve) =>
      setTimeout(() => resolve(!!window.Razorpay), timeoutMs)
    );
    return Promise.race([loadRazorpayScript(), timeoutPromise]);
  }, []);

  const openCheckout = useCallback((options: RazorpayOptions) => {
    if (!window.Razorpay) {
      console.warn('Razorpay SDK not loaded yet.');
      options.onError({ error: { description: 'Payment gateway is loading. Please try again in a few seconds.' } });
      return;
    }

    const baseConfig = {
      key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '',
      name: options.name,
      description: options.description,
      theme: { color: '#4f46e5' },
      prefill: options.prefill,
      handler: (response: any) => options.onSuccess(response),
      modal: {
        ondismiss: () => {
          options.onDismiss?.();
        },
      },
    };

    let rzpOptions: any;

    if (options.type === 'subscription') {
      rzpOptions = {
        ...baseConfig,
        subscription_id: options.subscriptionId,
      };
    } else {
      rzpOptions = {
        ...baseConfig,
        order_id: options.orderId,
        amount: options.amount,
        currency: options.currency || 'INR',
      };
    }

    const rzp = new window.Razorpay(rzpOptions);
    rzp.on('payment.failed', (response: any) => options.onError(response));
    rzp.open();
  }, []);

  return { isReady, ensureReady, openCheckout };
}
