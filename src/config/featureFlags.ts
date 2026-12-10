export type FeatureFlagKey = 'labsAi' | 'proCheckout';

export interface FeatureFlags {
  labsAi: boolean;
  proCheckout: boolean;
}

export const FEATURE_FLAGS_STORAGE_KEY = 'project_tandem_feature_flags_v1';

export const DEFAULT_FEATURE_FLAGS: Readonly<FeatureFlags> = Object.freeze({
  labsAi: false,
  proCheckout: false
});

export interface FeatureFlagReadOptions {
  search?: string;
  storage?: Pick<Storage, 'getItem'> | null;
}

export interface FeatureFlagWriteOptions {
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
}

function getSafeStorage(
  explicit?: Pick<Storage, 'getItem'> | null
): Pick<Storage, 'getItem'> | null {
  if (explicit !== undefined) return explicit;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Storage access blocked (private browsing / restricted iframe)
  }
  return null;
}

function getSafeWritableStorage(
  explicit?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null {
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

function parseQueryBoolean(raw: string | null): boolean | null {
  if (raw === null) return null;
  const normalized = raw.trim().toLowerCase();
  if (normalized === '1' || normalized === 'true' || normalized === 'on' || normalized === 'ai') {
    return true;
  }
  if (normalized === '0' || normalized === 'false' || normalized === 'off') {
    return false;
  }
  return null;
}

function readStoredFlags(storage: Pick<Storage, 'getItem'> | null): Partial<FeatureFlags> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(FEATURE_FLAGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const candidate = parsed as Record<string, unknown>;
    const result: Partial<FeatureFlags> = {};
    if (typeof candidate.labsAi === 'boolean') {
      result.labsAi = candidate.labsAi;
    }
    if (typeof candidate.proCheckout === 'boolean') {
      result.proCheckout = candidate.proCheckout;
    }
    return result;
  } catch {
    return {};
  }
}

/**
 * Resolves active feature flags using strict precedence:
 * 1. Explicit URL query override (?labs=ai / ?labs=1 / ?labs=0)
 * 2. Persisted localStorage preference
 * 3. Safe compile-time defaults (all Labs flags default to false)
 */
export function resolveFeatureFlags(options: FeatureFlagReadOptions = {}): FeatureFlags {
  const storage = getSafeStorage(options.storage);
  const stored = readStoredFlags(storage);

  const search =
    options.search !== undefined
      ? options.search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';

  let queryLabsAi: boolean | null = null;
  let queryProCheckout: boolean | null = null;
  if (search) {
    try {
      const params = new URLSearchParams(search);
      const labsParam = params.get('labs');
      if (labsParam !== null) {
        const tokens = labsParam
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean);
        if (tokens.includes('ai')) {
          queryLabsAi = true;
        }
        if (tokens.includes('pro')) {
          queryProCheckout = true;
        }
        if (!tokens.includes('ai') && !tokens.includes('pro')) {
          const parsedBool = parseQueryBoolean(labsParam);
          if (parsedBool !== null) {
            queryLabsAi = parsedBool;
          }
        }
      }
      const explicitAi = params.get('labsAi');
      if (explicitAi !== null) {
        const parsed = parseQueryBoolean(explicitAi);
        if (parsed !== null) {
          queryLabsAi = parsed;
        }
      }
      const explicitPro = params.get('proCheckout');
      if (explicitPro !== null) {
        const parsed = parseQueryBoolean(explicitPro);
        if (parsed !== null) {
          queryProCheckout = parsed;
        }
      }
    } catch {
      // Ignore malformed query strings
    }
  }

  return {
    labsAi: queryLabsAi ?? stored.labsAi ?? DEFAULT_FEATURE_FLAGS.labsAi,
    proCheckout: queryProCheckout ?? stored.proCheckout ?? DEFAULT_FEATURE_FLAGS.proCheckout
  };
}

/**
 * Convenience helper to check a single feature flag.
 */
export function isFeatureEnabled(
  flag: FeatureFlagKey,
  options: FeatureFlagReadOptions = {}
): boolean {
  return resolveFeatureFlags(options)[flag];
}

/**
 * Persists a single feature flag preference in localStorage and returns the updated flags.
 */
export function setStoredFeatureFlag(
  flag: FeatureFlagKey,
  enabled: boolean,
  options: FeatureFlagWriteOptions = {}
): FeatureFlags {
  const storage = getSafeWritableStorage(options.storage);
  const current = readStoredFlags(storage);
  const next: FeatureFlags = {
    ...DEFAULT_FEATURE_FLAGS,
    ...current,
    [flag]: Boolean(enabled)
  };

  if (storage) {
    try {
      storage.setItem(FEATURE_FLAGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota / privacy storage errors
    }
  }

  return next;
}

/**
 * Clears all persisted feature flag overrides from localStorage.
 */
export function clearStoredFeatureFlags(options: FeatureFlagWriteOptions = {}): void {
  const storage = getSafeWritableStorage(options.storage);
  if (!storage) return;
  try {
    storage.removeItem(FEATURE_FLAGS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
