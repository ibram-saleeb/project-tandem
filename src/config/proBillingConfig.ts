export interface ProBillingConfig {
  productName: string;
  priceLabel: string;
  currency: 'AUD';
  amountAud: number;
  stripePaymentLinkUrl: string;
  isTestMode: boolean;
  supportEmail: string;
  includedHighlights: readonly string[];
}

export const FREE_SCENARIO_LIMIT = 2;

export const PRO_BILLING_CONFIG: Readonly<ProBillingConfig> = Object.freeze({
  productName: 'Project Tandem — Lifetime Pro',
  priceLabel: 'A$19.99 one-time',
  currency: 'AUD',
  amountAud: 19.99,
  stripePaymentLinkUrl: 'https://buy.stripe.com/test_4gM6oz57m1jfeAhcjqfw401',
  isTestMode: true,
  supportEmail: 'support@projecttandem.app',
  includedHighlights: Object.freeze([
    'One-time payment — no monthly subscription',
    '1-Page Printable / PDF Household Clarity Summary',
    'On-device Natural-Language AI & en-AU voice input helpers (zero cloud tracking)',
    'Unlimited saved What-If scenarios (Free includes 2 scenarios)'
  ])
});

export interface PlatformDetectionScope {
  referrer?: string;
  userAgent?: string;
}

/**
 * Detects whether the app is running inside an Android Trusted Web Activity (TWA)
 * launched from Google Play. Google Play policy requires Google Play Billing (never Stripe)
 * inside Play-distributed Android apps.
 */
export function isAndroidTwaContext(scope?: PlatformDetectionScope): boolean {
  const referrer =
    scope?.referrer !== undefined
      ? scope.referrer
      : typeof document !== 'undefined'
        ? document.referrer || ''
        : '';

  if (referrer.toLowerCase().startsWith('android-app://')) {
    return true;
  }

  return false;
}

/**
 * Strict gate determining whether Web Stripe checkout UI may be rendered.
 * Always returns false when `proCheckoutEnabled` is false OR when running inside Android TWA.
 */
export function canShowWebStripeCheckout(options: {
  proCheckoutEnabled: boolean;
  scope?: PlatformDetectionScope;
}): boolean {
  if (!options.proCheckoutEnabled) return false;
  if (isAndroidTwaContext(options.scope)) return false;
  return true;
}

/**
 * Determines whether Pro-tier capabilities (such as 1-Page PDF Summary, On-Device Labs AI,
 * and unlimited saved scenarios) are unlocked.
 * Remains 100% unlocked whenever Web Stripe checkout is disabled OR inside Android TWA
 * (guaranteeing Google Play Billing compliance and zero paywall for Play Store testers).
 */
export function hasProFeatureAccess(options: {
  proCheckoutEnabled: boolean;
  isPro: boolean;
  scope?: PlatformDetectionScope;
}): boolean {
  if (!canShowWebStripeCheckout({ proCheckoutEnabled: options.proCheckoutEnabled, scope: options.scope })) {
    return true;
  }
  return Boolean(options.isPro);
}
