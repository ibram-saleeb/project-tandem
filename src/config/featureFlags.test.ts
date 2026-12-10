import { describe, expect, it } from 'vitest';
import {
  clearStoredFeatureFlags,
  DEFAULT_FEATURE_FLAGS,
  FEATURE_FLAGS_STORAGE_KEY,
  isFeatureEnabled,
  resolveFeatureFlags,
  setStoredFeatureFlag
} from './featureFlags.ts';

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

describe('featureFlags', () => {
  describe('defaults', () => {
    it('defaults labsAi and proCheckout to false when no storage or query params are provided', () => {
      expect(DEFAULT_FEATURE_FLAGS.labsAi).toBe(false);
      expect(DEFAULT_FEATURE_FLAGS.proCheckout).toBe(false);
      expect(Object.isFrozen(DEFAULT_FEATURE_FLAGS)).toBe(true);

      const flags = resolveFeatureFlags({ search: '', storage: null });
      expect(flags).toEqual({ labsAi: false, proCheckout: false });
      expect(isFeatureEnabled('labsAi', { search: '', storage: null })).toBe(false);
      expect(isFeatureEnabled('proCheckout', { search: '', storage: null })).toBe(false);
    });
  });

  describe('URL query overrides', () => {
    it.each([
      ['?labs=ai', true],
      ['?labs=1', true],
      ['?labs=true', true],
      ['?labs=on', true],
      ['?labs=0', false],
      ['?labs=off', false],
      ['?labs=false', false],
      ['?labs=foo,ai', true],
      ['?labs=foo, AI ,bar', true],
      ['?labsAi=true', true],
      ['?labsAi=1', true],
      ['?labsAi=false', false],
      ['?labsAi=0', false],
      ['?labs=ai&labsAi=false', false],
      ['?labs=0&labsAi=true', true]
    ])('resolves %s to labsAi=%s', (search, expected) => {
      const flags = resolveFeatureFlags({ search, storage: null });
      expect(flags.labsAi).toBe(expected);
      expect(isFeatureEnabled('labsAi', { search, storage: null })).toBe(expected);
    });

    it('ignores unrecognized query values and falls back to storage/defaults', () => {
      const storage = createMemoryStorage({
        [FEATURE_FLAGS_STORAGE_KEY]: JSON.stringify({ labsAi: true })
      });

      expect(resolveFeatureFlags({ search: '?labs=unknown', storage }).labsAi).toBe(true);
      expect(resolveFeatureFlags({ search: '?labs=unknown', storage: null }).labsAi).toBe(false);
      expect(resolveFeatureFlags({ search: '?labsAi=maybe', storage }).labsAi).toBe(true);
    });

    it.each([
      ['?labs=pro', { labsAi: false, proCheckout: true }],
      ['?labs=ai,pro', { labsAi: true, proCheckout: true }],
      ['?labs=pro, AI ', { labsAi: true, proCheckout: true }],
      ['?proCheckout=1', { labsAi: false, proCheckout: true }],
      ['?proCheckout=true', { labsAi: false, proCheckout: true }],
      ['?proCheckout=on', { labsAi: false, proCheckout: true }],
      ['?proCheckout=0', { labsAi: false, proCheckout: false }],
      ['?proCheckout=false', { labsAi: false, proCheckout: false }],
      ['?proCheckout=off', { labsAi: false, proCheckout: false }],
      ['?labs=pro&proCheckout=0', { labsAi: false, proCheckout: false }],
      ['?labs=0&proCheckout=1', { labsAi: false, proCheckout: true }]
    ])('resolves %s to %o', (search, expected) => {
      const flags = resolveFeatureFlags({ search, storage: null });
      expect(flags).toEqual(expected);
      expect(isFeatureEnabled('proCheckout', { search, storage: null })).toBe(expected.proCheckout);
    });

    it('gives URL query overrides strict precedence over localStorage', () => {
      const enabledStorage = createMemoryStorage({
        [FEATURE_FLAGS_STORAGE_KEY]: JSON.stringify({ labsAi: true, proCheckout: true })
      });
      expect(resolveFeatureFlags({ search: '?labs=0', storage: enabledStorage }).labsAi).toBe(false);
      expect(resolveFeatureFlags({ search: '?labs=off', storage: enabledStorage }).labsAi).toBe(false);
      expect(resolveFeatureFlags({ search: '?labsAi=false', storage: enabledStorage }).labsAi).toBe(false);
      expect(resolveFeatureFlags({ search: '?proCheckout=0', storage: enabledStorage }).proCheckout).toBe(false);
      expect(resolveFeatureFlags({ search: '?proCheckout=false', storage: enabledStorage }).proCheckout).toBe(false);

      const disabledStorage = createMemoryStorage({
        [FEATURE_FLAGS_STORAGE_KEY]: JSON.stringify({ labsAi: false, proCheckout: false })
      });
      expect(resolveFeatureFlags({ search: '?labs=ai', storage: disabledStorage }).labsAi).toBe(true);
      expect(resolveFeatureFlags({ search: '?labs=1', storage: disabledStorage }).labsAi).toBe(true);
      expect(resolveFeatureFlags({ search: '?labs=foo,ai', storage: disabledStorage }).labsAi).toBe(true);
      expect(resolveFeatureFlags({ search: '?labs=pro', storage: disabledStorage }).proCheckout).toBe(true);
      expect(resolveFeatureFlags({ search: '?proCheckout=1', storage: disabledStorage }).proCheckout).toBe(true);
    });
  });

  describe('storage persistence & resilience', () => {
    it('persists and clears feature flags via setStoredFeatureFlag and clearStoredFeatureFlags', () => {
      const storage = createMemoryStorage();

      const enabled = setStoredFeatureFlag('labsAi', true, { storage });
      expect(enabled).toEqual({ labsAi: true, proCheckout: false });
      expect(storage.getItem(FEATURE_FLAGS_STORAGE_KEY)).toBe(
        JSON.stringify({ labsAi: true, proCheckout: false })
      );
      expect(resolveFeatureFlags({ search: '', storage })).toEqual({
        labsAi: true,
        proCheckout: false
      });

      const bothEnabled = setStoredFeatureFlag('proCheckout', true, { storage });
      expect(bothEnabled).toEqual({ labsAi: true, proCheckout: true });
      expect(resolveFeatureFlags({ search: '', storage })).toEqual({
        labsAi: true,
        proCheckout: true
      });

      const disabled = setStoredFeatureFlag('labsAi', false, { storage });
      expect(disabled).toEqual({ labsAi: false, proCheckout: true });
      expect(resolveFeatureFlags({ search: '', storage })).toEqual({
        labsAi: false,
        proCheckout: true
      });

      setStoredFeatureFlag('labsAi', true, { storage });
      clearStoredFeatureFlags({ storage });
      expect(storage.getItem(FEATURE_FLAGS_STORAGE_KEY)).toBeNull();
      expect(resolveFeatureFlags({ search: '', storage })).toEqual({
        labsAi: false,
        proCheckout: false
      });
    });

    it('recovers cleanly from malformed or non-boolean JSON in localStorage', () => {
      const badJson = createMemoryStorage({
        [FEATURE_FLAGS_STORAGE_KEY]: '{not valid json'
      });
      expect(resolveFeatureFlags({ search: '', storage: badJson })).toEqual({
        labsAi: false,
        proCheckout: false
      });

      const nullJson = createMemoryStorage({
        [FEATURE_FLAGS_STORAGE_KEY]: 'null'
      });
      expect(resolveFeatureFlags({ search: '', storage: nullJson })).toEqual({
        labsAi: false,
        proCheckout: false
      });

      const wrongType = createMemoryStorage({
        [FEATURE_FLAGS_STORAGE_KEY]: JSON.stringify({ labsAi: 'true', proCheckout: '1' })
      });
      expect(resolveFeatureFlags({ search: '', storage: wrongType })).toEqual({
        labsAi: false,
        proCheckout: false
      });
    });

    it('handles throwing localStorage (private browsing / quota errors) without crashing', () => {
      const throwingStorage = createThrowingStorage();

      expect(() => resolveFeatureFlags({ search: '', storage: throwingStorage })).not.toThrow();
      expect(resolveFeatureFlags({ search: '', storage: throwingStorage })).toEqual({
        labsAi: false,
        proCheckout: false
      });
      expect(resolveFeatureFlags({ search: '?labs=ai', storage: throwingStorage })).toEqual({
        labsAi: true,
        proCheckout: false
      });
      expect(resolveFeatureFlags({ search: '?labs=pro', storage: throwingStorage })).toEqual({
        labsAi: false,
        proCheckout: true
      });

      expect(() => setStoredFeatureFlag('labsAi', true, { storage: throwingStorage })).not.toThrow();
      expect(setStoredFeatureFlag('labsAi', true, { storage: throwingStorage })).toEqual({
        labsAi: true,
        proCheckout: false
      });

      expect(() => clearStoredFeatureFlags({ storage: throwingStorage })).not.toThrow();
    });

    it('handles null storage gracefully on write and clear', () => {
      expect(setStoredFeatureFlag('labsAi', true, { storage: null })).toEqual({
        labsAi: true,
        proCheckout: false
      });
      expect(setStoredFeatureFlag('proCheckout', true, { storage: null })).toEqual({
        labsAi: false,
        proCheckout: true
      });
      expect(() => clearStoredFeatureFlags({ storage: null })).not.toThrow();
    });
  });
});
