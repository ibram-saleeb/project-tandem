import { describe, expect, it } from 'vitest';
import {
  activateProEntitlement,
  buildCleanUrlWithoutProParam,
  clearProEntitlement,
  DEFAULT_PRO_ENTITLEMENT,
  detectProActivationFromSearch,
  PRO_ENTITLEMENT_STORAGE_KEY,
  readProEntitlement
} from './proEntitlement.ts';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string): string | null {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    setItem(key: string, value: string): void {
      store.set(key, String(value));
    },
    removeItem(key: string): void {
      store.delete(key);
    }
  };
}

function createThrowingStorage() {
  return {
    getItem(): string | null {
      throw new Error('SecurityError: storage denied');
    },
    setItem(): void {
      throw new Error('QuotaExceededError: storage denied');
    },
    removeItem(): void {
      throw new Error('SecurityError: storage denied');
    }
  };
}

describe('proEntitlement', () => {
  describe('readProEntitlement', () => {
    it('returns default inactive entitlement when storage is empty or null', () => {
      expect(Object.isFrozen(DEFAULT_PRO_ENTITLEMENT)).toBe(true);
      expect(readProEntitlement(null)).toEqual({
        isPro: false,
        activatedAt: null,
        source: null
      });

      const emptyStorage = createMemoryStorage();
      expect(readProEntitlement(emptyStorage)).toEqual({
        isPro: false,
        activatedAt: null,
        source: null
      });
    });

    it('reads valid persisted stripe_web and manual entitlements', () => {
      const stripeStorage = createMemoryStorage({
        [PRO_ENTITLEMENT_STORAGE_KEY]: JSON.stringify({
          isPro: true,
          activatedAt: '2026-07-01T10:00:00.000Z',
          source: 'stripe_web'
        })
      });
      expect(readProEntitlement(stripeStorage)).toEqual({
        isPro: true,
        activatedAt: '2026-07-01T10:00:00.000Z',
        source: 'stripe_web'
      });

      const manualStorage = createMemoryStorage({
        [PRO_ENTITLEMENT_STORAGE_KEY]: JSON.stringify({
          isPro: true,
          activatedAt: '2026-07-02T12:30:00.000Z',
          source: 'manual'
        })
      });
      expect(readProEntitlement(manualStorage)).toEqual({
        isPro: true,
        activatedAt: '2026-07-02T12:30:00.000Z',
        source: 'manual'
      });
    });

    it('normalizes unknown source and blank activatedAt when isPro is true', () => {
      const storage = createMemoryStorage({
        [PRO_ENTITLEMENT_STORAGE_KEY]: JSON.stringify({
          isPro: true,
          activatedAt: '   ',
          source: 'unknown_provider'
        })
      });
      expect(readProEntitlement(storage)).toEqual({
        isPro: true,
        activatedAt: null,
        source: 'stripe_web'
      });
    });

    it('recovers cleanly from corrupted, null, or non-boolean JSON in storage', () => {
      const badJson = createMemoryStorage({
        [PRO_ENTITLEMENT_STORAGE_KEY]: '{not valid json'
      });
      expect(readProEntitlement(badJson)).toEqual(DEFAULT_PRO_ENTITLEMENT);

      const nullJson = createMemoryStorage({
        [PRO_ENTITLEMENT_STORAGE_KEY]: 'null'
      });
      expect(readProEntitlement(nullJson)).toEqual(DEFAULT_PRO_ENTITLEMENT);

      const falseFlag = createMemoryStorage({
        [PRO_ENTITLEMENT_STORAGE_KEY]: JSON.stringify({
          isPro: false,
          activatedAt: '2026-07-01T00:00:00.000Z',
          source: 'stripe_web'
        })
      });
      expect(readProEntitlement(falseFlag)).toEqual(DEFAULT_PRO_ENTITLEMENT);

      const wrongType = createMemoryStorage({
        [PRO_ENTITLEMENT_STORAGE_KEY]: JSON.stringify({
          isPro: 'true',
          activatedAt: '2026-07-01T00:00:00.000Z',
          source: 'stripe_web'
        })
      });
      expect(readProEntitlement(wrongType)).toEqual(DEFAULT_PRO_ENTITLEMENT);
    });

    it('handles throwing storage without crashing', () => {
      const throwingStorage = createThrowingStorage();
      expect(() => readProEntitlement(throwingStorage)).not.toThrow();
      expect(readProEntitlement(throwingStorage)).toEqual(DEFAULT_PRO_ENTITLEMENT);
    });
  });

  describe('activateProEntitlement & clearProEntitlement', () => {
    it('persists activation and clears it cleanly', () => {
      const storage = createMemoryStorage();
      const fixedDate = new Date('2026-08-15T04:20:00.000Z');

      const activated = activateProEntitlement('stripe_web', {
        storage,
        now: fixedDate
      });
      expect(activated).toEqual({
        isPro: true,
        activatedAt: '2026-08-15T04:20:00.000Z',
        source: 'stripe_web'
      });
      expect(readProEntitlement(storage)).toEqual(activated);

      const manual = activateProEntitlement('manual', {
        storage,
        now: new Date('invalid-date')
      });
      expect(manual.isPro).toBe(true);
      expect(manual.source).toBe('manual');
      expect(typeof manual.activatedAt).toBe('string');
      expect(Number.isNaN(Date.parse(manual.activatedAt ?? ''))).toBe(false);

      clearProEntitlement(storage);
      expect(storage.getItem(PRO_ENTITLEMENT_STORAGE_KEY)).toBeNull();
      expect(readProEntitlement(storage)).toEqual(DEFAULT_PRO_ENTITLEMENT);
    });

    it('handles throwing and null storage gracefully on write and clear', () => {
      const throwingStorage = createThrowingStorage();
      const fixedDate = new Date('2026-08-15T04:20:00.000Z');

      expect(() =>
        activateProEntitlement('stripe_web', { storage: throwingStorage, now: fixedDate })
      ).not.toThrow();
      expect(
        activateProEntitlement('stripe_web', { storage: throwingStorage, now: fixedDate })
      ).toEqual({
        isPro: true,
        activatedAt: '2026-08-15T04:20:00.000Z',
        source: 'stripe_web'
      });

      expect(() => clearProEntitlement(throwingStorage)).not.toThrow();
      expect(() => clearProEntitlement(null)).not.toThrow();
    });
  });

  describe('detectProActivationFromSearch', () => {
    it.each([
      ['?pro=activated', true],
      ['?labs=pro&pro=activated', true],
      ['?pro=ACTIVATED', true],
      ['?foo=1&pro=%20activated%20', true],
      ['?pro=other', false],
      ['?pro=', false],
      ['?labs=pro', false],
      ['', false]
    ])('detects activation for search "%s" -> %s', (search, expected) => {
      expect(detectProActivationFromSearch(search)).toBe(expected);
    });
  });

  describe('buildCleanUrlWithoutProParam', () => {
    it('strips pro param while preserving other query params and hash', () => {
      expect(
        buildCleanUrlWithoutProParam(
          'https://projecttandem.app/?labs=pro&pro=activated&tab=overview#summary'
        )
      ).toBe('/?labs=pro&tab=overview#summary');

      expect(
        buildCleanUrlWithoutProParam('https://projecttandem.app/app?pro=activated#top')
      ).toBe('/app#top');

      expect(
        buildCleanUrlWithoutProParam('https://projecttandem.app/?pro=activated')
      ).toBe('/');
    });

    it('returns null when pro param is absent or href is invalid', () => {
      expect(buildCleanUrlWithoutProParam('https://projecttandem.app/?labs=pro#top')).toBeNull();
      expect(buildCleanUrlWithoutProParam('https://projecttandem.app/')).toBeNull();
      expect(buildCleanUrlWithoutProParam('not-a-valid-url')).toBeNull();
    });
  });
});
