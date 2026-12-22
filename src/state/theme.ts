export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'project_tandem_theme_v1';
export const LIGHT_THEME_COLOR = '#F6F4EF';
export const DARK_THEME_COLOR = '#111614';

function getSafeStorage<T>(explicit?: T | null): T | Storage | null {
  if (explicit !== undefined) return explicit;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Storage access blocked
  }
  return null;
}

/**
 * Validates and reads the user's persisted theme preference (`system` | `light` | `dark`).
 */
export function readThemePreference(
  storage?: Pick<Storage, 'getItem'> | null
): ThemePreference {
  const safeStorage = getSafeStorage(storage);
  if (!safeStorage) return 'system';
  try {
    const raw = safeStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') {
      return raw;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'system';
}

/**
 * Persists the user's theme preference safely to localStorage.
 */
export function writeThemePreference(
  preference: ThemePreference,
  storage?: Pick<Storage, 'setItem'> | null
): ThemePreference {
  const safeStorage = getSafeStorage(storage);
  if (safeStorage) {
    try {
      safeStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch {
      // Ignore storage quota or privacy errors
    }
  }
  return preference;
}

/**
 * Cycles theme preference in a predictable order: system -> dark -> light -> system.
 */
export function cycleThemePreference(current: ThemePreference): ThemePreference {
  if (current === 'system') return 'dark';
  if (current === 'dark') return 'light';
  return 'system';
}

/**
 * Human-readable short label for compact theme switcher buttons.
 */
export function formatThemePreferenceLabel(preference: ThemePreference): string {
  if (preference === 'dark') return 'Theme: Dark';
  if (preference === 'light') return 'Theme: Light';
  return 'Theme: Auto';
}

/**
 * Reads OS `prefers-color-scheme: dark` safely across DOM and non-DOM environments.
 */
export function getSystemPrefersDark(win?: Pick<Window, 'matchMedia'> | null): boolean {
  const target = win !== undefined ? win : typeof window !== 'undefined' ? window : null;
  if (!target || typeof target.matchMedia !== 'function') return false;
  try {
    return target.matchMedia('(prefers-color-scheme: dark)').matches === true;
  } catch {
    return false;
  }
}

/**
 * Resolves the effective light/dark palette from preference and OS setting.
 */
export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean
): ResolvedTheme {
  if (preference === 'dark') return 'dark';
  if (preference === 'light') return 'light';
  return systemPrefersDark ? 'dark' : 'light';
}

/**
 * Applies the resolved theme attributes to `<html>` and keeps `<meta name="theme-color">`
 * synchronized for Android/iOS browser chrome and TWA system bars.
 */
export function applyThemeToDocument(
  preference: ThemePreference,
  options?: {
    doc?: Document | null;
    systemPrefersDark?: boolean;
  }
): ResolvedTheme {
  const systemPrefersDark =
    options?.systemPrefersDark !== undefined ? options.systemPrefersDark : getSystemPrefersDark();
  const resolved = resolveTheme(preference, systemPrefersDark);
  const doc = options?.doc !== undefined ? options.doc : typeof document !== 'undefined' ? document : null;

  if (doc?.documentElement) {
    doc.documentElement.dataset.theme = resolved;
    doc.documentElement.dataset.themePreference = preference;
    const themeColorMeta = doc.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute(
        'content',
        resolved === 'dark' ? DARK_THEME_COLOR : LIGHT_THEME_COLOR
      );
    }
  }

  return resolved;
}
