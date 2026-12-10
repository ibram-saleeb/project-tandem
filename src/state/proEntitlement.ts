export type ProActivationSource = 'stripe_web' | 'manual';

export interface ProEntitlement {
  isPro: boolean;
  activatedAt: string | null;
  source: ProActivationSource | null;
}

export const PRO_ENTITLEMENT_STORAGE_KEY = 'project_tandem_pro_v1';

export const DEFAULT_PRO_ENTITLEMENT: Readonly<ProEntitlement> = Object.freeze({
  isPro: false,
  activatedAt: null,
  source: null
});

function getSafeStorage(
  explicit?: Pick<Storage, 'getItem'> | null
): Pick<Storage, 'getItem'> | null {
  if (explicit !== undefined) return explicit;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Storage unavailable (private mode / restricted context)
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
    // Storage unavailable
  }
  return null;
}

/**
 * Reads local-first Lifetime Pro entitlement state safely from localStorage.
 */
export function readProEntitlement(
  storage?: Pick<Storage, 'getItem'> | null
): ProEntitlement {
  const safeStorage = getSafeStorage(storage);
  if (!safeStorage) return { ...DEFAULT_PRO_ENTITLEMENT };

  try {
    const raw = safeStorage.getItem(PRO_ENTITLEMENT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PRO_ENTITLEMENT };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_PRO_ENTITLEMENT };
    const candidate = parsed as Record<string, unknown>;
    const isPro = candidate.isPro === true;
    if (!isPro) return { ...DEFAULT_PRO_ENTITLEMENT };

    const activatedAt =
      typeof candidate.activatedAt === 'string' && candidate.activatedAt.trim()
        ? candidate.activatedAt
        : null;
    const source: ProActivationSource | null =
      candidate.source === 'stripe_web' || candidate.source === 'manual'
        ? candidate.source
        : 'stripe_web';

    return {
      isPro: true,
      activatedAt,
      source
    };
  } catch {
    return { ...DEFAULT_PRO_ENTITLEMENT };
  }
}

/**
 * Persists Lifetime Pro activation locally on-device (zero server accounts required).
 */
export function activateProEntitlement(
  source: ProActivationSource = 'stripe_web',
  options: {
    storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
    now?: Date;
  } = {}
): ProEntitlement {
  const now = options.now instanceof Date && Number.isFinite(options.now.getTime())
    ? options.now
    : new Date();

  const next: ProEntitlement = {
    isPro: true,
    activatedAt: now.toISOString(),
    source
  };

  const safeStorage = getSafeWritableStorage(options.storage);
  if (safeStorage) {
    try {
      safeStorage.setItem(PRO_ENTITLEMENT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }

  return next;
}

/**
 * Clears local Lifetime Pro entitlement state.
 */
export function clearProEntitlement(
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
): void {
  const safeStorage = getSafeWritableStorage(storage);
  if (!safeStorage) return;
  try {
    safeStorage.removeItem(PRO_ENTITLEMENT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Returns true if the URL query string indicates a completed Stripe Web redirect (?pro=activated).
 */
export function detectProActivationFromSearch(search: string): boolean {
  if (!search) return false;
  try {
    const params = new URLSearchParams(search);
    return (params.get('pro') || '').trim().toLowerCase() === 'activated';
  } catch {
    return false;
  }
}

/**
 * Removes the transient `pro=activated` query parameter while preserving any other params/hash.
 */
export function buildCleanUrlWithoutProParam(href: string): string | null {
  try {
    const url = new URL(href);
    if (!url.searchParams.has('pro')) return null;
    url.searchParams.delete('pro');
    const searchStr = url.searchParams.toString();
    return `${url.pathname}${searchStr ? `?${searchStr}` : ''}${url.hash}`;
  } catch {
    return null;
  }
}
