import { describe, expect, it } from 'vitest';
import {
  canShowWebStripeCheckout,
  DEFAULT_STRIPE_PAYMENT_LINK_URL,
  DEFAULT_STRIPE_TEST_PAYMENT_LINK_URL,
  FREE_SCENARIO_LIMIT,
  hasProFeatureAccess,
  isAndroidTwaContext,
  isStripeTestPaymentLinkUrl,
  isValidStripePaymentLinkUrl,
  PRO_BILLING_CONFIG,
  resolveProBillingConfig
} from './proBillingConfig.ts';

describe('proBillingConfig', () => {
  describe('PRO_BILLING_CONFIG invariants', () => {
    it('defines immutable AUD one-time Lifetime Pro billing metadata', () => {
      expect(Object.isFrozen(PRO_BILLING_CONFIG)).toBe(true);
      expect(Object.isFrozen(PRO_BILLING_CONFIG.includedHighlights)).toBe(true);
      expect(PRO_BILLING_CONFIG.productName).toBe('Project Tandem — Lifetime Pro');
      expect(PRO_BILLING_CONFIG.priceLabel).toBe('A$19.99 one-time');
      expect(PRO_BILLING_CONFIG.currency).toBe('AUD');
      expect(PRO_BILLING_CONFIG.amountAud).toBe(19.99);
      expect(PRO_BILLING_CONFIG.stripePaymentLinkUrl).toBe(
        DEFAULT_STRIPE_PAYMENT_LINK_URL
      );
      expect(PRO_BILLING_CONFIG.isTestMode).toBe(false);
      expect(PRO_BILLING_CONFIG.supportEmail).toBe('support@projecttandem.app');
      expect(PRO_BILLING_CONFIG.includedHighlights.length).toBeGreaterThanOrEqual(4);
      expect(FREE_SCENARIO_LIMIT).toBe(2);
    });
  });

  describe('isAndroidTwaContext', () => {
    it.each([
      'android-app://app.pages.project_tandem.twa',
      'ANDROID-APP://APP.PAGES.PROJECT_TANDEM.TWA',
      'Android-App://com.android.vending'
    ])('returns true for Android TWA referrer %s', (referrer) => {
      expect(isAndroidTwaContext({ referrer })).toBe(true);
    });

    it.each([
      '',
      'https://projecttandem.app/',
      'https://google.com.au',
      'http://localhost:5173/',
      'https://projecttandem.app/?ref=android-app://spoofed'
    ])('returns false for non-TWA referrer %s', (referrer) => {
      expect(isAndroidTwaContext({ referrer })).toBe(false);
    });

    it('returns false safely when scope is omitted in non-DOM environment', () => {
      expect(isAndroidTwaContext()).toBe(false);
    });
  });

  describe('canShowWebStripeCheckout', () => {
    it('returns false when proCheckoutEnabled is false on web or Android TWA', () => {
      expect(
        canShowWebStripeCheckout({
          proCheckoutEnabled: false,
          scope: { referrer: '' }
        })
      ).toBe(false);

      expect(
        canShowWebStripeCheckout({
          proCheckoutEnabled: false,
          scope: { referrer: 'https://projecttandem.app/' }
        })
      ).toBe(false);

      expect(
        canShowWebStripeCheckout({
          proCheckoutEnabled: false,
          scope: { referrer: 'android-app://app.pages.project_tandem.twa' }
        })
      ).toBe(false);
    });

    it('strictly returns false inside Android TWA even when proCheckoutEnabled is true', () => {
      expect(
        canShowWebStripeCheckout({
          proCheckoutEnabled: true,
          scope: { referrer: 'android-app://app.pages.project_tandem.twa' }
        })
      ).toBe(false);

      expect(
        canShowWebStripeCheckout({
          proCheckoutEnabled: true,
          scope: { referrer: 'ANDROID-APP://APP.PAGES.PROJECT_TANDEM.TWA' }
        })
      ).toBe(false);
    });

    it('returns true only when proCheckoutEnabled is true on standard web', () => {
      expect(
        canShowWebStripeCheckout({
          proCheckoutEnabled: true,
          scope: { referrer: '' }
        })
      ).toBe(true);

      expect(
        canShowWebStripeCheckout({
          proCheckoutEnabled: true,
          scope: { referrer: 'https://projecttandem.app/' }
        })
      ).toBe(true);
    });
  });

  describe('hasProFeatureAccess', () => {
    it('returns true by default when proCheckoutEnabled is false regardless of isPro', () => {
      expect(
        hasProFeatureAccess({
          proCheckoutEnabled: false,
          isPro: false,
          scope: { referrer: '' }
        })
      ).toBe(true);

      expect(
        hasProFeatureAccess({
          proCheckoutEnabled: false,
          isPro: true,
          scope: { referrer: 'https://projecttandem.app/' }
        })
      ).toBe(true);
    });

    it('returns true inside Android TWA even when proCheckoutEnabled is true and isPro is false', () => {
      expect(
        hasProFeatureAccess({
          proCheckoutEnabled: true,
          isPro: false,
          scope: { referrer: 'android-app://app.pages.project_tandem.twa' }
        })
      ).toBe(true);

      expect(
        hasProFeatureAccess({
          proCheckoutEnabled: true,
          isPro: false,
          scope: { referrer: 'ANDROID-APP://APP.PAGES.PROJECT_TANDEM.TWA' }
        })
      ).toBe(true);
    });

    it('returns false on standard web when proCheckoutEnabled is true and isPro is false', () => {
      expect(
        hasProFeatureAccess({
          proCheckoutEnabled: true,
          isPro: false,
          scope: { referrer: '' }
        })
      ).toBe(false);

      expect(
        hasProFeatureAccess({
          proCheckoutEnabled: true,
          isPro: false,
          scope: { referrer: 'https://projecttandem.app/' }
        })
      ).toBe(false);
    });

    it('returns true on standard web when proCheckoutEnabled is true and isPro is true', () => {
      expect(
        hasProFeatureAccess({
          proCheckoutEnabled: true,
          isPro: true,
          scope: { referrer: '' }
        })
      ).toBe(true);

      expect(
        hasProFeatureAccess({
          proCheckoutEnabled: true,
          isPro: true,
          scope: { referrer: 'https://projecttandem.app/' }
        })
      ).toBe(true);
    });
  });

  describe('isValidStripePaymentLinkUrl', () => {
    it.each([
      DEFAULT_STRIPE_PAYMENT_LINK_URL,
      'https://buy.stripe.com/test_4gM6oz57m1jfeAhcjqfw401',
      'https://buy.stripe.com/9AbCdE123456',
      'https://BUY.STRIPE.COM/live_Ab12-Cd_34',
      'https://buy.stripe.com:443/abcdef',
      '  https://buy.stripe.com/test_abcdef?prefilled_email=a%40b.com  ',
      'https://buy.stripe.com/123456'
    ])('accepts valid Stripe Payment Link %j', (url) => {
      expect(isValidStripePaymentLinkUrl(url)).toBe(true);
    });

    it.each([
      'http://buy.stripe.com/9AbCdE123456',
      'https://evil.com/9AbCdE123456',
      'https://buy.stripe.com.evil.com/9AbCdE123456',
      'https://evil-buy.stripe.com/9AbCdE123456',
      'https://stripe.com/9AbCdE123456',
      'https://user:pass@buy.stripe.com/9AbCdE123456',
      'https://user@buy.stripe.com/9AbCdE123456',
      'https://buy.stripe.com:8443/9AbCdE123456',
      'https://buy.stripe.com/abc12',
      'https://buy.stripe.com/test_12345',
      'https://buy.stripe.com/9AbCdE123456/',
      'https://buy.stripe.com/extra/9AbCdE123456',
      'javascript:alert(1)',
      '',
      '   ',
      null,
      undefined,
      12345,
      { href: 'https://buy.stripe.com/9AbCdE123456' }
    ])('rejects invalid Stripe Payment Link %j', (url) => {
      expect(isValidStripePaymentLinkUrl(url)).toBe(false);
    });
  });

  describe('isStripeTestPaymentLinkUrl', () => {
    it('identifies /test_* URLs case-insensitively and fails safe on invalid URLs', () => {
      expect(isStripeTestPaymentLinkUrl(DEFAULT_STRIPE_TEST_PAYMENT_LINK_URL)).toBe(true);
      expect(isStripeTestPaymentLinkUrl('https://buy.stripe.com/TEST_abcdef')).toBe(true);
      expect(isStripeTestPaymentLinkUrl('  https://buy.stripe.com/test_123456  ')).toBe(true);
      expect(isStripeTestPaymentLinkUrl('not-a-url')).toBe(true);
      expect(isStripeTestPaymentLinkUrl('')).toBe(true);
    });

    it('returns false for valid live Stripe Payment Links', () => {
      expect(isStripeTestPaymentLinkUrl(DEFAULT_STRIPE_PAYMENT_LINK_URL)).toBe(false);
      expect(isStripeTestPaymentLinkUrl('https://buy.stripe.com/9AbCdE123456')).toBe(false);
      expect(isStripeTestPaymentLinkUrl('https://buy.stripe.com/live_9AbCdE123456')).toBe(false);
    });
  });

  describe('resolveProBillingConfig', () => {
    it('flips isTestMode to false when provided a valid live Stripe Payment Link URL', () => {
      const liveUrl = 'https://buy.stripe.com/liveProd987654';
      const resolved = resolveProBillingConfig(`  ${liveUrl}  `);
      expect(Object.isFrozen(resolved)).toBe(true);
      expect(Object.isFrozen(resolved.includedHighlights)).toBe(true);
      expect(resolved.stripePaymentLinkUrl).toBe(liveUrl);
      expect(resolved.isTestMode).toBe(false);
    });

    it('keeps isTestMode true for valid test override URLs', () => {
      const customTestUrl = 'https://buy.stripe.com/test_custom987654';
      const resolved = resolveProBillingConfig(customTestUrl);
      expect(resolved.stripePaymentLinkUrl).toBe(customTestUrl);
      expect(resolved.isTestMode).toBe(true);
    });

    it.each([
      '',
      '   ',
      'http://buy.stripe.com/liveProd987654',
      'https://evil.example/liveProd987654',
      'https://buy.stripe.com:8443/liveProd987654',
      'https://user:pass@buy.stripe.com/liveProd987654',
      'https://buy.stripe.com/short'
    ])('falls back safely to default live link when override is invalid: %j', (overrideUrl) => {
      const resolved = resolveProBillingConfig(overrideUrl);
      expect(resolved.stripePaymentLinkUrl).toBe(DEFAULT_STRIPE_PAYMENT_LINK_URL);
      expect(resolved.isTestMode).toBe(false);
    });
  });
});
