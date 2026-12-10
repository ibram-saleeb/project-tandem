import { describe, expect, it } from 'vitest';
import {
  canShowWebStripeCheckout,
  FREE_SCENARIO_LIMIT,
  hasProFeatureAccess,
  isAndroidTwaContext,
  PRO_BILLING_CONFIG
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
        'https://buy.stripe.com/test_4gM6oz57m1jfeAhcjqfw401'
      );
      expect(PRO_BILLING_CONFIG.isTestMode).toBe(true);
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
});
