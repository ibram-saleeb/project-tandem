import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  APP_LOCK_STORAGE_KEY,
  clearAppLockConfig,
  disableAppLockWithPin,
  enableAppLockPin,
  enrollBiometricUnlock,
  isAppLockEnabled,
  isPlatformBiometricAvailable,
  isValidAppPin,
  readAppLockConfig,
  verifyAppLockPin,
  verifyBiometricUnlock
} from './appLock.ts';

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    }
  };
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input + '='.repeat((4 - (input.length % 4)) % 4);
  const standard = padded.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(standard);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

describe('appLock local-first PIN and biometric service', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('isValidAppPin', () => {
    it('accepts strictly 4 to 6 numeric digits including leading zeros', () => {
      expect(isValidAppPin('1234')).toBe(true);
      expect(isValidAppPin('01234')).toBe(true);
      expect(isValidAppPin('000000')).toBe(true);
      expect(isValidAppPin('999999')).toBe(true);
      expect(isValidAppPin(' 2468 ')).toBe(true);
    });

    it('rejects < 4 digits, > 6 digits, non-numeric characters, empty strings, and non-strings', () => {
      expect(isValidAppPin('')).toBe(false);
      expect(isValidAppPin('   ')).toBe(false);
      expect(isValidAppPin('1')).toBe(false);
      expect(isValidAppPin('12')).toBe(false);
      expect(isValidAppPin('123')).toBe(false);
      expect(isValidAppPin('1234567')).toBe(false);
      expect(isValidAppPin('12345678')).toBe(false);
      expect(isValidAppPin('12a4')).toBe(false);
      expect(isValidAppPin('abcd')).toBe(false);
      expect(isValidAppPin('12 34')).toBe(false);
      expect(isValidAppPin('12-34')).toBe(false);
      expect(isValidAppPin('+1234')).toBe(false);
      expect(isValidAppPin('12.34')).toBe(false);
      expect(isValidAppPin(null as unknown as string)).toBe(false);
      expect(isValidAppPin(undefined as unknown as string)).toBe(false);
      expect(isValidAppPin(1234 as unknown as string)).toBe(false);
    });
  });

  describe('enableAppLockPin & verifyAppLockPin', () => {
    it('stores a salted 32-byte PBKDF2-SHA256 hash without plaintext PIN and verifies accurately', async () => {
      const storage = createMemoryStorage();
      const result = await enableAppLockPin('2468', storage);
      expect(result).toEqual({ ok: true });
      expect(isAppLockEnabled(storage)).toBe(true);

      const rawStored = storage.getItem(APP_LOCK_STORAGE_KEY);
      expect(rawStored).toBeTruthy();
      expect(rawStored).not.toContain('2468');

      const config = readAppLockConfig(storage);
      expect(config).not.toBeNull();
      expect(config!.version).toBe(1);
      expect(config!.enabled).toBe(true);
      expect(fromBase64Url(config!.pinSalt).byteLength).toBe(16);
      expect(fromBase64Url(config!.pinHash).byteLength).toBe(32);

      expect(await verifyAppLockPin('2468', storage)).toBe(true);
      expect(await verifyAppLockPin('9999', storage)).toBe(false);
      expect(await verifyAppLockPin('246', storage)).toBe(false);
      expect(await verifyAppLockPin('24680', storage)).toBe(false);
      expect(await verifyAppLockPin('abcd', storage)).toBe(false);
    });

    it('supports 6-digit PINs with leading zeros and generates unique salts/hashes for identical PINs', async () => {
      const storageA = createMemoryStorage();
      const storageB = createMemoryStorage();

      expect((await enableAppLockPin('000000', storageA)).ok).toBe(true);
      expect((await enableAppLockPin('000000', storageB)).ok).toBe(true);

      const configA = readAppLockConfig(storageA)!;
      const configB = readAppLockConfig(storageB)!;
      expect(configA.pinSalt).not.toBe(configB.pinSalt);
      expect(configA.pinHash).not.toBe(configB.pinHash);

      expect(await verifyAppLockPin('000000', storageA)).toBe(true);
      expect(await verifyAppLockPin('000000', storageB)).toBe(true);
      expect(await verifyAppLockPin('000001', storageA)).toBe(false);
    });

    it('preserves existing biometricCredentialId when updating PIN', async () => {
      const storage = createMemoryStorage();
      await enableAppLockPin('1357', storage);
      const existing = readAppLockConfig(storage)!;
      storage.setItem(
        APP_LOCK_STORAGE_KEY,
        JSON.stringify({ ...existing, biometricCredentialId: 'AQIDBA' })
      );

      const updated = await enableAppLockPin('2468', storage);
      expect(updated.ok).toBe(true);

      const next = readAppLockConfig(storage)!;
      expect(next.biometricCredentialId).toBe('AQIDBA');
      expect(await verifyAppLockPin('2468', storage)).toBe(true);
      expect(await verifyAppLockPin('1357', storage)).toBe(false);
    });

    it('fails closed (returns false) when config is missing, corrupted, or Web Crypto is unavailable', async () => {
      const emptyStorage = createMemoryStorage();
      expect(await verifyAppLockPin('2468', emptyStorage)).toBe(false);
      expect(await verifyAppLockPin('2468', null)).toBe(false);

      const corruptedStorage = createMemoryStorage({
        [APP_LOCK_STORAGE_KEY]: '{not-valid-json'
      });
      expect(await verifyAppLockPin('2468', corruptedStorage)).toBe(false);

      const validStorage = createMemoryStorage();
      await enableAppLockPin('2468', validStorage);
      const stored = JSON.parse(validStorage.getItem(APP_LOCK_STORAGE_KEY)!);
      const tamperedHash = fromBase64Url(stored.pinHash);
      tamperedHash[0] ^= 0xff;
      validStorage.setItem(
        APP_LOCK_STORAGE_KEY,
        JSON.stringify({ ...stored, pinHash: toBase64Url(tamperedHash) })
      );
      expect(await verifyAppLockPin('2468', validStorage)).toBe(false);

      const cryptoMissingStorage = createMemoryStorage();
      await enableAppLockPin('2468', cryptoMissingStorage);
      vi.stubGlobal('crypto', {});
      expect(await verifyAppLockPin('2468', cryptoMissingStorage)).toBe(false);
    });

    it('rejects invalid PIN, unavailable Web Crypto, unavailable storage, and quota write failures cleanly', async () => {
      const storage = createMemoryStorage();
      const badPin = await enableAppLockPin('12', storage);
      expect(badPin.ok).toBe(false);
      expect(badPin.error).toMatch(/4 to 6 digits/i);
      expect(isAppLockEnabled(storage)).toBe(false);

      const noStorage = await enableAppLockPin('2468', null);
      expect(noStorage.ok).toBe(false);
      expect(noStorage.error).toMatch(/storage is unavailable/i);

      const throwingStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = {
        getItem: () => null,
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
        removeItem: () => {}
      };
      const quotaErr = await enableAppLockPin('2468', throwingStorage);
      expect(quotaErr.ok).toBe(false);
      expect(quotaErr.error).toMatch(/unable to save/i);

      vi.stubGlobal('crypto', {});
      const noCrypto = await enableAppLockPin('2468', storage);
      expect(noCrypto.ok).toBe(false);
      expect(noCrypto.error).toMatch(/Web Crypto/i);
    });
  });

  describe('disableAppLockWithPin & clearAppLockConfig', () => {
    it('rejects when App Lock is not enabled', async () => {
      const storage = createMemoryStorage();
      const res = await disableAppLockWithPin('2468', storage);
      expect(res.ok).toBe(false);
      expect(res.error).toMatch(/not enabled/i);
    });

    it('rejects wrong PIN while keeping lock enabled, and clears lock cleanly on correct PIN', async () => {
      const storage = createMemoryStorage();
      await enableAppLockPin('2468', storage);

      const wrongRes = await disableAppLockWithPin('9999', storage);
      expect(wrongRes.ok).toBe(false);
      expect(wrongRes.error).toMatch(/incorrect pin/i);
      expect(isAppLockEnabled(storage)).toBe(true);
      expect(storage.getItem(APP_LOCK_STORAGE_KEY)).not.toBeNull();

      const okRes = await disableAppLockWithPin('2468', storage);
      expect(okRes).toEqual({ ok: true });
      expect(isAppLockEnabled(storage)).toBe(false);
      expect(storage.getItem(APP_LOCK_STORAGE_KEY)).toBeNull();
    });

    it('handles storage errors safely in clearAppLockConfig', () => {
      const throwingStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {
          throw new Error('SecurityError');
        }
      };
      expect(() => clearAppLockConfig(throwingStorage)).not.toThrow();
      expect(() => clearAppLockConfig(null)).not.toThrow();
    });
  });

  describe('readAppLockConfig validation', () => {
    const validSalt = toBase64Url(new Uint8Array(16).fill(1));
    const validHash = toBase64Url(new Uint8Array(32).fill(2));

    it('rejects malformed JSON and non-object JSON payloads', () => {
      for (const raw of ['', '{bad-json', 'null', '[]', '123', '"text"']) {
        const storage = createMemoryStorage({ [APP_LOCK_STORAGE_KEY]: raw });
        expect(readAppLockConfig(storage)).toBeNull();
      }
      expect(readAppLockConfig(createMemoryStorage())).toBeNull();
      expect(readAppLockConfig(null)).toBeNull();
    });

    it('rejects invalid version, disabled flag, and wrong salt/hash types or lengths', () => {
      const invalidPayloads = [
        { version: 2, enabled: true, pinSalt: validSalt, pinHash: validHash },
        { version: '1', enabled: true, pinSalt: validSalt, pinHash: validHash },
        { version: 1, enabled: false, pinSalt: validSalt, pinHash: validHash },
        { version: 1, enabled: 'true', pinSalt: validSalt, pinHash: validHash },
        { version: 1, enabled: true, pinSalt: 123, pinHash: validHash },
        { version: 1, enabled: true, pinSalt: validSalt, pinHash: null },
        {
          version: 1,
          enabled: true,
          pinSalt: toBase64Url(new Uint8Array(15)),
          pinHash: validHash
        },
        {
          version: 1,
          enabled: true,
          pinSalt: toBase64Url(new Uint8Array(17)),
          pinHash: validHash
        },
        {
          version: 1,
          enabled: true,
          pinSalt: validSalt,
          pinHash: toBase64Url(new Uint8Array(31))
        },
        {
          version: 1,
          enabled: true,
          pinSalt: validSalt,
          pinHash: toBase64Url(new Uint8Array(33))
        },
        { version: 1, enabled: true, pinSalt: 'bad+salt!', pinHash: validHash },
        { version: 1, enabled: true, pinSalt: validSalt, pinHash: 'AAAAA' }
      ];

      for (const payload of invalidPayloads) {
        const storage = createMemoryStorage({
          [APP_LOCK_STORAGE_KEY]: JSON.stringify(payload)
        });
        expect(readAppLockConfig(storage)).toBeNull();
      }
    });

    it('rejects invalid base64url biometricCredentialId while keeping valid base64url credential IDs', () => {
      for (const badCredId of ['bad+id!', 'abc/def=', 'AAAAA', '   ', 12345]) {
        const storage = createMemoryStorage({
          [APP_LOCK_STORAGE_KEY]: JSON.stringify({
            version: 1,
            enabled: true,
            pinSalt: validSalt,
            pinHash: validHash,
            biometricCredentialId: badCredId,
            updatedAt: '2026-12-15T00:00:00.000Z'
          })
        });
        const config = readAppLockConfig(storage);
        expect(config).not.toBeNull();
        expect(config!.biometricCredentialId).toBeUndefined();
      }

      const validCredId = toBase64Url(new Uint8Array([10, 20, 30, 40]));
      const validStorage = createMemoryStorage({
        [APP_LOCK_STORAGE_KEY]: JSON.stringify({
          version: 1,
          enabled: true,
          pinSalt: validSalt,
          pinHash: validHash,
          biometricCredentialId: validCredId
        })
      });
      const parsed = readAppLockConfig(validStorage);
      expect(parsed).not.toBeNull();
      expect(parsed!.biometricCredentialId).toBe(validCredId);
      expect(typeof parsed!.updatedAt).toBe('string');
      expect(parsed!.updatedAt.length).toBeGreaterThan(0);
    });
  });

  describe('WebAuthn biometric availability, enrollment, and verification', () => {
    function mockPlatformWebAuthn({
      available = true,
      createImpl,
      getImpl
    }: {
      available?: boolean | (() => Promise<boolean>);
      createImpl?: (options?: CredentialCreationOptions) => Promise<Credential | null>;
      getImpl?: (options?: CredentialRequestOptions) => Promise<Credential | null>;
    }) {
      const isUserVerifyingPlatformAuthenticatorAvailable =
        typeof available === 'function' ? vi.fn(available) : vi.fn().mockResolvedValue(available);
      const create = vi.fn(createImpl ?? (async () => null));
      const get = vi.fn(getImpl ?? (async () => null));

      function MockPublicKeyCredential() {}
      MockPublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable =
        isUserVerifyingPlatformAuthenticatorAvailable;

      vi.stubGlobal('window', {
        location: { hostname: 'projecttandem.app' },
        PublicKeyCredential: MockPublicKeyCredential
      });
      vi.stubGlobal('navigator', {
        credentials: { create, get }
      });

      return { isUserVerifyingPlatformAuthenticatorAvailable, create, get };
    }

    it('detects platform biometric availability and handles unavailable or throwing APIs safely', async () => {
      expect(await isPlatformBiometricAvailable()).toBe(false);

      mockPlatformWebAuthn({ available: false });
      expect(await isPlatformBiometricAvailable()).toBe(false);

      mockPlatformWebAuthn({
        available: async () => {
          throw new Error('NotSupportedError');
        }
      });
      expect(await isPlatformBiometricAvailable()).toBe(false);

      mockPlatformWebAuthn({ available: true });
      expect(await isPlatformBiometricAvailable()).toBe(true);
    });

    it('requires PIN before enrolling and fails cleanly when biometrics are unavailable or cancelled', async () => {
      const storage = createMemoryStorage();
      mockPlatformWebAuthn({ available: true });

      const noPinRes = await enrollBiometricUnlock(storage);
      expect(noPinRes.ok).toBe(false);
      expect(noPinRes.error).toMatch(/4–6 digit PIN/i);

      await enableAppLockPin('2468', storage);

      mockPlatformWebAuthn({ available: false });
      const unavailableRes = await enrollBiometricUnlock(storage);
      expect(unavailableRes.ok).toBe(false);
      expect(unavailableRes.error).toMatch(/not available/i);

      mockPlatformWebAuthn({
        available: true,
        createImpl: async () => null
      });
      const nullCredRes = await enrollBiometricUnlock(storage);
      expect(nullCredRes.ok).toBe(false);
      expect(nullCredRes.error).toMatch(/cancelled/i);

      mockPlatformWebAuthn({
        available: true,
        createImpl: async () => {
          throw new DOMException('User cancelled', 'NotAllowedError');
        }
      });
      const rejectedRes = await enrollBiometricUnlock(storage);
      expect(rejectedRes.ok).toBe(false);
      expect(rejectedRes.error).toMatch(/cancelled or unavailable/i);
      expect(readAppLockConfig(storage)?.biometricCredentialId).toBeUndefined();
    });

    it('enrolls and verifies a platform biometric credential cleanly and handles assertion failures', async () => {
      const storage = createMemoryStorage();
      await enableAppLockPin('2468', storage);

      const rawIdBytes = new Uint8Array([9, 8, 7, 6, 5, 4, 3, 2]);
      const { create, get } = mockPlatformWebAuthn({
        available: true,
        createImpl: async () =>
          ({
            id: 'cred-1',
            type: 'public-key',
            rawId: rawIdBytes.buffer
          }) as unknown as PublicKeyCredential,
        getImpl: async () =>
          ({
            id: 'cred-1',
            type: 'public-key'
          }) as unknown as PublicKeyCredential
      });

      const enrollRes = await enrollBiometricUnlock(storage);
      expect(enrollRes).toEqual({ ok: true });
      expect(create).toHaveBeenCalledTimes(1);

      const storedConfig = readAppLockConfig(storage);
      expect(storedConfig?.biometricCredentialId).toBe(toBase64Url(rawIdBytes));

      const verifyOk = await verifyBiometricUnlock(storage);
      expect(verifyOk).toEqual({ ok: true });
      expect(get).toHaveBeenCalledTimes(1);
      const getArgs = get.mock.calls[0][0] as CredentialRequestOptions;
      const allowedId = new Uint8Array(
        getArgs.publicKey!.allowCredentials![0].id as ArrayBuffer
      );
      expect(allowedId).toEqual(rawIdBytes);

      // Cancelled / null assertion
      get.mockResolvedValueOnce(null);
      const verifyCancelled = await verifyBiometricUnlock(storage);
      expect(verifyCancelled.ok).toBe(false);
      expect(verifyCancelled.error).toMatch(/cancelled/i);

      // Thrown assertion error
      get.mockRejectedValueOnce(new DOMException('Aborted', 'NotAllowedError'));
      const verifyRejected = await verifyBiometricUnlock(storage);
      expect(verifyRejected.ok).toBe(false);
      expect(verifyRejected.error).toMatch(/use your PIN instead/i);

      // Unavailable hardware after enrollment
      mockPlatformWebAuthn({ available: false });
      const verifyUnavailable = await verifyBiometricUnlock(storage);
      expect(verifyUnavailable.ok).toBe(false);
      expect(verifyUnavailable.error).toMatch(/unavailable/i);

      // Corrupted / un-enrolled credential ID
      const unEnrolledStorage = createMemoryStorage();
      await enableAppLockPin('2468', unEnrolledStorage);
      mockPlatformWebAuthn({ available: true });
      const notSetup = await verifyBiometricUnlock(unEnrolledStorage);
      expect(notSetup.ok).toBe(false);
      expect(notSetup.error).toMatch(/not set up/i);
    });
  });
});
