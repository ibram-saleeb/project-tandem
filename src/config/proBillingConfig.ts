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

export const DEFAULT_STRIPE_TEST_PAYMENT_LINK_URL =
  'https://buy.stripe.com/test_4gM6oz57m1jfeAhcjqfw401';

export const DEFAULT_STRIPE_PAYMENT_LINK_URL =
  'https://buy.stripe.com/3cI00icDL3ZIdeB4Pt3sI02';

const STRIPE_PAYMENT_LINK_PATH_RE = /^\/(?:test_|(?!test_))[A-Za-z0-9_-]{6,}$/i;

/**
 * Validates that a Stripe Payment Link uses HTTPS on buy.stripe.com without credentials
 * or unexpected path structures.
 */
export function isValidStripePaymentLinkUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.hostname.toLowerCase() !== 'buy.stripe.com') return false;
    if (parsed.port) return false;
    if (parsed.username || parsed.password) return false;
    return STRIPE_PAYMENT_LINK_PATH_RE.test(parsed.pathname);
  } catch {
    return false;
  }
}

/**
 * Returns true when a validated Stripe Payment Link points at a /test_* URL.
 */
export function isStripeTestPaymentLinkUrl(url: string): boolean {
  try {
    return new URL(url.trim()).pathname.toLowerCase().startsWith('/test_');
  } catch {
    return true;
  }
}

/**
 * Resolves immutable Lifetime Pro billing configuration, accepting an explicit override
 * or build-time `VITE_STRIPE_PAYMENT_LINK_URL` when valid, and falling back safely to
 * the live Stripe Payment Link otherwise. `isTestMode` is derived automatically from the resolved URL.
 */
export function resolveProBillingConfig(envOverrideUrl?: string): Readonly<ProBillingConfig> {
  const rawEnvUrl =
    envOverrideUrl !== undefined
      ? envOverrideUrl
      : typeof import.meta !== 'undefined'
        ? (import.meta.env?.VITE_STRIPE_PAYMENT_LINK_URL ?? '')
        : '';
  const candidate = String(rawEnvUrl).trim();
  const resolvedUrl = isValidStripePaymentLinkUrl(candidate)
    ? candidate
    : DEFAULT_STRIPE_PAYMENT_LINK_URL;

  return Object.freeze({
    productName: 'Project Tandem — Lifetime Pro',
    priceLabel: 'A$19.99 one-time',
    currency: 'AUD',
    amountAud: 19.99,
    stripePaymentLinkUrl: resolvedUrl,
    isTestMode: isStripeTestPaymentLinkUrl(resolvedUrl),
    supportEmail: 'support@projecttandem.app',
    includedHighlights: Object.freeze([
      'One-time payment — no monthly subscription',
      '1-Page Printable / PDF Household Clarity Summary',
      'On-device Natural-Language AI & en-AU voice input helpers (zero cloud tracking)',
      'Unlimited saved What-If scenarios (Free includes 2 scenarios)'
    ])
  });
}

export const PRO_BILLING_CONFIG: Readonly<ProBillingConfig> = resolveProBillingConfig();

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
