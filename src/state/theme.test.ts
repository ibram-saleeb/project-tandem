import { describe, expect, it, vi } from 'vitest';
import {
  applyThemeToDocument,
  cycleThemePreference,
  DARK_THEME_COLOR,
  formatThemePreferenceLabel,
  getSystemPrefersDark,
  LIGHT_THEME_COLOR,
  readThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  writeThemePreference
} from './theme.ts';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string): string | null {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    setItem(key: string, value: string): void {
      store.set(key, String(value));
    },
    dump(): Record<string, string> {
      return Object.fromEntries(store.entries());
    }
  };
}

function createThrowingStorage() {
  return {
    getItem(): string | null {
      throw new Error('SecurityError: storage denied');
    },
    setItem(): void {
      throw new Error('QuotaExceededError: storage full');
    }
  };
}

function createMockDocument(hasMetaTag = true) {
  const metaAttributes = new Map<string, string>();
  const setAttribute = vi.fn((name: string, value: string) => {
    metaAttributes.set(name, value);
  });
  const themeColorMeta = hasMetaTag ? { setAttribute } : null;
  const dataset: Record<string, string> = {};
  const querySelector = vi.fn((selector: string) =>
    selector === 'meta[name="theme-color"]' ? themeColorMeta : null
  );

  return {
    doc: {
      documentElement: { dataset },
      querySelector
    } as unknown as Document,
    dataset,
    metaAttributes,
    setAttribute,
    querySelector
  };
}

describe('theme state helper', () => {
  describe('readThemePreference', () => {
    it.each(['system', 'light', 'dark'] as const)(
      'reads valid persisted preference "%s"',
      (pref) => {
        const storage = createMemoryStorage({ [THEME_STORAGE_KEY]: pref });
        expect(readThemePreference(storage)).toBe(pref);
      }
    );

    it('defaults to "system" when key is missing or storage is null', () => {
      expect(readThemePreference(createMemoryStorage())).toBe('system');
      expect(readThemePreference(null)).toBe('system');
    });

    it.each(['', 'auto', 'DARK', 'Light', 'sepia', 'null', '{"theme":"dark"}'])(
      'defaults to "system" for invalid persisted value %j',
      (raw) => {
        const storage = createMemoryStorage({ [THEME_STORAGE_KEY]: raw });
        expect(readThemePreference(storage)).toBe('system');
      }
    );

    it('defaults to "system" when storage.getItem throws', () => {
      expect(readThemePreference(createThrowingStorage())).toBe('system');
    });
  });

  describe('writeThemePreference', () => {
    it('writes preference under THEME_STORAGE_KEY and returns it', () => {
      const storage = createMemoryStorage();
      expect(writeThemePreference('dark', storage)).toBe('dark');
      expect(storage.dump()).toEqual({ [THEME_STORAGE_KEY]: 'dark' });

      expect(writeThemePreference('light', storage)).toBe('light');
      expect(storage.dump()).toEqual({ [THEME_STORAGE_KEY]: 'light' });

      expect(writeThemePreference('system', storage)).toBe('system');
      expect(storage.dump()).toEqual({ [THEME_STORAGE_KEY]: 'system' });
    });

    it('returns preference safely when storage is null or throws on setItem', () => {
      expect(writeThemePreference('dark', null)).toBe('dark');
      expect(writeThemePreference('light', createThrowingStorage())).toBe('light');
    });
  });

  describe('cycleThemePreference', () => {
    it('cycles strictly system -> dark -> light -> system', () => {
      expect(cycleThemePreference('system')).toBe('dark');
      expect(cycleThemePreference('dark')).toBe('light');
      expect(cycleThemePreference('light')).toBe('system');
    });
  });

  describe('formatThemePreferenceLabel', () => {
    it('returns expected compact labels for all preferences', () => {
      expect(formatThemePreferenceLabel('system')).toBe('Theme: Auto');
      expect(formatThemePreferenceLabel('dark')).toBe('Theme: Dark');
      expect(formatThemePreferenceLabel('light')).toBe('Theme: Light');
    });
  });

  describe('getSystemPrefersDark', () => {
    it('returns true only when matchMedia("(prefers-color-scheme: dark)").matches is strictly true', () => {
      const matchMediaDark = vi.fn(() => ({ matches: true }) as MediaQueryList);
      expect(getSystemPrefersDark({ matchMedia: matchMediaDark })).toBe(true);
      expect(matchMediaDark).toHaveBeenCalledWith('(prefers-color-scheme: dark)');

      const matchMediaLight = vi.fn(() => ({ matches: false }) as MediaQueryList);
      expect(getSystemPrefersDark({ matchMedia: matchMediaLight })).toBe(false);

      const matchMediaTruthyNonBool = vi.fn(
        () => ({ matches: 1 as unknown as boolean }) as MediaQueryList
      );
      expect(getSystemPrefersDark({ matchMedia: matchMediaTruthyNonBool })).toBe(false);
    });

    it('returns false safely when window is null, matchMedia is missing, or throws', () => {
      expect(getSystemPrefersDark(null)).toBe(false);
      expect(getSystemPrefersDark({} as Pick<Window, 'matchMedia'>)).toBe(false);
      expect(
        getSystemPrefersDark({
          matchMedia: () => {
            throw new Error('matchMedia unavailable');
          }
        })
      ).toBe(false);
    });
  });

  describe('resolveTheme', () => {
    it('honors explicit light/dark overrides regardless of OS preference', () => {
      expect(resolveTheme('dark', false)).toBe('dark');
      expect(resolveTheme('dark', true)).toBe('dark');
      expect(resolveTheme('light', true)).toBe('light');
      expect(resolveTheme('light', false)).toBe('light');
    });

    it('resolves system preference from OS dark-mode flag', () => {
      expect(resolveTheme('system', true)).toBe('dark');
      expect(resolveTheme('system', false)).toBe('light');
    });
  });

  describe('applyThemeToDocument', () => {
    it('sets dataset.theme, dataset.themePreference, and dark meta theme-color (#111614)', () => {
      const mock = createMockDocument(true);
      const resolved = applyThemeToDocument('dark', {
        doc: mock.doc,
        systemPrefersDark: false
      });

      expect(resolved).toBe('dark');
      expect(mock.dataset.theme).toBe('dark');
      expect(mock.dataset.themePreference).toBe('dark');
      expect(mock.querySelector).toHaveBeenCalledWith('meta[name="theme-color"]');
      expect(mock.setAttribute).toHaveBeenCalledWith('content', DARK_THEME_COLOR);
      expect(mock.metaAttributes.get('content')).toBe('#111614');
    });

    it('sets dataset attributes and light meta theme-color (#F6F4EF)', () => {
      const mock = createMockDocument(true);
      const resolved = applyThemeToDocument('light', {
        doc: mock.doc,
        systemPrefersDark: true
      });

      expect(resolved).toBe('light');
      expect(mock.dataset.theme).toBe('light');
      expect(mock.dataset.themePreference).toBe('light');
      expect(mock.metaAttributes.get('content')).toBe(LIGHT_THEME_COLOR);
      expect(mock.metaAttributes.get('content')).toBe('#F6F4EF');
    });

    it('resolves "system" preference via explicit systemPrefersDark while preserving dataset.themePreference="system"', () => {
      const darkMock = createMockDocument(true);
      expect(
        applyThemeToDocument('system', { doc: darkMock.doc, systemPrefersDark: true })
      ).toBe('dark');
      expect(darkMock.dataset.theme).toBe('dark');
      expect(darkMock.dataset.themePreference).toBe('system');
      expect(darkMock.metaAttributes.get('content')).toBe('#111614');

      const lightMock = createMockDocument(true);
      expect(
        applyThemeToDocument('system', { doc: lightMock.doc, systemPrefersDark: false })
      ).toBe('light');
      expect(lightMock.dataset.theme).toBe('light');
      expect(lightMock.dataset.themePreference).toBe('system');
      expect(lightMock.metaAttributes.get('content')).toBe('#F6F4EF');
    });

    it('handles missing meta[name="theme-color"] tag and null document without throwing', () => {
      const noMetaMock = createMockDocument(false);
      expect(
        applyThemeToDocument('dark', { doc: noMetaMock.doc, systemPrefersDark: false })
      ).toBe('dark');
      expect(noMetaMock.dataset.theme).toBe('dark');
      expect(noMetaMock.dataset.themePreference).toBe('dark');
      expect(noMetaMock.setAttribute).not.toHaveBeenCalled();

      expect(applyThemeToDocument('dark', { doc: null, systemPrefersDark: false })).toBe('dark');
      expect(applyThemeToDocument('system', { doc: null })).toBe('light');
    });
  });
});
