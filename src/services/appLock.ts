export const APP_LOCK_STORAGE_KEY = 'project_tandem_app_lock_v1';
export const APP_LOCK_PBKDF2_ITERATIONS = 120_000;
export const APP_LOCK_AUTO_LOCK_MS = 5 * 60 * 1000; // 5 minutes hidden

export interface AppLockConfig {
  version: 1;
  enabled: boolean;
  pinSalt: string;
  pinHash: string;
  biometricCredentialId?: string;
  updatedAt: string;
}

export interface AppLockActionResult {
  ok: boolean;
  error?: string;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array | null {
  if (!input || !/^[A-Za-z0-9_-]+$/.test(input) || input.length % 4 === 1) return null;
  const padded = input + '='.repeat((4 - (input.length % 4)) % 4);
  const standard = padded.replace(/-/g, '+').replace(/_/g, '/');
  try {
    const binary = atob(standard);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false;
  let diff = 0;
  for (let i = 0; i < a.byteLength; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function getSafeStorage(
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
 * Validates that a PIN is strictly 4 to 6 numeric digits.
 */
export function isValidAppPin(pin: string): boolean {
  return typeof pin === 'string' && /^\d{4,6}$/.test(pin.trim());
}

/**
 * Derives a 256-bit PBKDF2-SHA256 hash of a PIN with a 16-byte salt locally on-device.
 */
async function derivePinHashBytes(pin: string, salt: Uint8Array): Promise<Uint8Array> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API unavailable');
  }
  const encodedPin = new TextEncoder().encode(pin.trim());
  const keyMaterial = await subtle.importKey('raw', toArrayBuffer(encodedPin), 'PBKDF2', false, [
    'deriveBits'
  ]);
  const derivedBits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations: APP_LOCK_PBKDF2_ITERATIONS,
      hash: 'SHA-256'
    },
    keyMaterial,
    256
  );
  return new Uint8Array(derivedBits);
}

/**
 * Reads local App Lock configuration safely from localStorage.
 */
export function readAppLockConfig(
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
): AppLockConfig | null {
  const safeStorage = getSafeStorage(storage);
  if (!safeStorage) return null;
  try {
    const raw = safeStorage.getItem(APP_LOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const candidate = parsed as Record<string, unknown>;
    if (
      candidate.version !== 1 ||
      candidate.enabled !== true ||
      typeof candidate.pinSalt !== 'string' ||
      typeof candidate.pinHash !== 'string'
    ) {
      return null;
    }
    const saltBytes = base64UrlToBytes(candidate.pinSalt);
    const hashBytes = base64UrlToBytes(candidate.pinHash);
    if (!saltBytes || saltBytes.byteLength !== 16 || !hashBytes || hashBytes.byteLength !== 32) {
      return null;
    }
    const biometricCredentialId =
      typeof candidate.biometricCredentialId === 'string'
        ? candidate.biometricCredentialId.trim()
        : '';
    const biometricCredBytes = biometricCredentialId
      ? base64UrlToBytes(biometricCredentialId)
      : null;

    return {
      version: 1,
      enabled: true,
      pinSalt: candidate.pinSalt,
      pinHash: candidate.pinHash,
      ...(biometricCredBytes && biometricCredBytes.byteLength > 0
        ? { biometricCredentialId }
        : {}),
      updatedAt:
        typeof candidate.updatedAt === 'string' && candidate.updatedAt.trim()
          ? candidate.updatedAt
          : new Date().toISOString()
    };
  } catch {
    return null;
  }
}

export function isAppLockEnabled(
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
): boolean {
  return readAppLockConfig(storage) !== null;
}

/**
 * Enables local App Lock with a salted PBKDF2-SHA256 hashed 4–6 digit PIN.
 */
export async function enableAppLockPin(
  pin: string,
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
): Promise<AppLockActionResult> {
  if (!isValidAppPin(pin)) {
    return { ok: false, error: 'PIN must be 4 to 6 digits.' };
  }
  if (!globalThis.crypto?.subtle || typeof globalThis.crypto?.getRandomValues !== 'function') {
    return { ok: false, error: 'Browser encryption (Web Crypto API) is unavailable.' };
  }
  const safeStorage = getSafeStorage(storage);
  if (!safeStorage) {
    return { ok: false, error: 'Local storage is unavailable in this browser context.' };
  }

  try {
    const existing = readAppLockConfig(safeStorage);
    const salt = new Uint8Array(16);
    globalThis.crypto.getRandomValues(salt);
    const hashBytes = await derivePinHashBytes(pin, salt);

    const nextConfig: AppLockConfig = {
      version: 1,
      enabled: true,
      pinSalt: bytesToBase64Url(salt),
      pinHash: bytesToBase64Url(hashBytes),
      ...(existing?.biometricCredentialId
        ? { biometricCredentialId: existing.biometricCredentialId }
        : {}),
      updatedAt: new Date().toISOString()
    };
    safeStorage.setItem(APP_LOCK_STORAGE_KEY, JSON.stringify(nextConfig));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Unable to save App Lock PIN on this device.' };
  }
}

/**
 * Verifies a user-entered PIN against the stored PBKDF2-SHA256 hash using constant-time comparison.
 */
export async function verifyAppLockPin(
  pin: string,
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
): Promise<boolean> {
  if (!isValidAppPin(pin)) return false;
  const config = readAppLockConfig(storage);
  if (!config) return false;

  const saltBytes = base64UrlToBytes(config.pinSalt);
  const expectedHash = base64UrlToBytes(config.pinHash);
  if (!saltBytes || !expectedHash) return false;

  try {
    const actualHash = await derivePinHashBytes(pin, saltBytes);
    return timingSafeEqualBytes(actualHash, expectedHash);
  } catch {
    return false;
  }
}

/**
 * Disables App Lock after verifying the current PIN.
 */
export async function disableAppLockWithPin(
  pin: string,
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
): Promise<AppLockActionResult> {
  const config = readAppLockConfig(storage);
  if (!config) {
    return { ok: false, error: 'App Lock is not enabled on this device.' };
  }
  const verified = await verifyAppLockPin(pin, storage);
  if (!verified) {
    return { ok: false, error: 'Incorrect PIN. Enter your current PIN to disable App Lock.' };
  }
  clearAppLockConfig(storage);
  return { ok: true };
}

/**
 * Clears App Lock configuration (used when disabling after PIN verification or during full local reset).
 */
export function clearAppLockConfig(
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
): void {
  const safeStorage = getSafeStorage(storage);
  if (!safeStorage) return;
  try {
    safeStorage.removeItem(APP_LOCK_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Detects whether the current device supports a local platform biometric authenticator
 * (Face ID, Touch ID, Android Fingerprint, or Windows Hello) via WebAuthn.
 */
export async function isPlatformBiometricAvailable(): Promise<boolean> {
  try {
    if (
      typeof window === 'undefined' ||
      typeof window.PublicKeyCredential !== 'function' ||
      typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function' ||
      !navigator.credentials
    ) {
      return false;
    }
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/**
 * Registers a local-only platform passkey/biometric credential for 1-tap unlock (zero server required).
 */
export async function enrollBiometricUnlock(
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
): Promise<AppLockActionResult> {
  const safeStorage = getSafeStorage(storage);
  const config = readAppLockConfig(safeStorage);
  if (!config || !safeStorage) {
    return { ok: false, error: 'Set a 4–6 digit PIN before enabling biometric unlock.' };
  }
  const available = await isPlatformBiometricAvailable();
  if (!available) {
    return { ok: false, error: 'Device biometrics are not available in this browser.' };
  }

  try {
    const challenge = new Uint8Array(32);
    const userId = new Uint8Array(16);
    globalThis.crypto.getRandomValues(challenge);
    globalThis.crypto.getRandomValues(userId);
    const rpId = typeof window !== 'undefined' ? window.location?.hostname || undefined : undefined;

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: toArrayBuffer(challenge),
        rp: {
          name: 'Project Tandem',
          ...(rpId ? { id: rpId } : {})
        },
        user: {
          id: toArrayBuffer(userId),
          name: 'household@local',
          displayName: 'Project Tandem Local Unlock'
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 }
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required'
        },
        timeout: 60_000,
        attestation: 'none'
      }
    })) as PublicKeyCredential | null;

    if (!credential || !credential.rawId) {
      return { ok: false, error: 'Biometric setup was cancelled.' };
    }

    const credentialId = bytesToBase64Url(new Uint8Array(credential.rawId));
    const nextConfig: AppLockConfig = {
      ...config,
      biometricCredentialId: credentialId,
      updatedAt: new Date().toISOString()
    };
    safeStorage.setItem(APP_LOCK_STORAGE_KEY, JSON.stringify(nextConfig));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Biometric setup was cancelled or unavailable.' };
  }
}

/**
 * Verifies local device biometrics (Face ID / Fingerprint / Windows Hello) via WebAuthn assertion.
 */
export async function verifyBiometricUnlock(
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
): Promise<AppLockActionResult> {
  const config = readAppLockConfig(storage);
  if (!config?.biometricCredentialId) {
    return { ok: false, error: 'Biometric unlock is not set up on this device.' };
  }
  const credIdBytes = base64UrlToBytes(config.biometricCredentialId);
  if (!credIdBytes) {
    return { ok: false, error: 'Stored biometric credential is invalid.' };
  }
  const available = await isPlatformBiometricAvailable();
  if (!available) {
    return { ok: false, error: 'Device biometrics are unavailable. Use your PIN instead.' };
  }

  try {
    const challenge = new Uint8Array(32);
    globalThis.crypto.getRandomValues(challenge);
    const rpId = typeof window !== 'undefined' ? window.location?.hostname || undefined : undefined;
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: toArrayBuffer(challenge),
        ...(rpId ? { rpId } : {}),
        allowCredentials: [
          {
            type: 'public-key',
            id: toArrayBuffer(credIdBytes)
          }
        ],
        userVerification: 'required',
        timeout: 60_000
      }
    });
    if (!assertion) {
      return { ok: false, error: 'Biometric unlock was cancelled.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Biometric unlock failed or was cancelled. Use your PIN instead.' };
  }
}
