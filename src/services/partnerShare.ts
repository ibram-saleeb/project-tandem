import { migrateAndNormalizeAppState } from '../state/schema.ts';
import type { AppState } from '../domain/types.ts';

export const PARTNER_SHARE_HASH_PREFIX = '#share=';
export const PARTNER_SHARE_FORMAT_VERSION = 'v1';
export const PARTNER_SHARE_PASSPHRASE_VERSION = 'v2';
export const PARTNER_SHARE_PBKDF2_ITERATIONS = 120_000;
export const MIN_SHARE_PASSPHRASE_LENGTH = 4;
export const MAX_SHARE_PASSPHRASE_LENGTH = 64;
export const MAX_SHARE_HASH_LENGTH = 24_000;
export const MAX_DECODED_SHARE_BYTES = 64_000;

export interface PartnerShareLinkOptions {
  baseUrl?: string;
  passphrase?: string;
}

export interface PartnerShareLinkResult {
  ok: boolean;
  url?: string;
  byteLength?: number;
  passphraseProtected?: boolean;
  error?: string;
}

export interface PartnerShareInspectResult {
  ok: boolean;
  version?: 'v1' | 'v2';
  requiresPassphrase: boolean;
  error?: string;
}

export interface PartnerShareDecodeResult {
  ok: boolean;
  state?: AppState;
  requiresPassphrase?: boolean;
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
  if (!input || input.length % 4 === 1 || !/^[A-Za-z0-9_-]+$/.test(input)) return null;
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

function getSubtleCrypto(): SubtleCrypto | null {
  if (typeof globalThis === 'undefined' || !globalThis.crypto?.subtle) {
    return null;
  }
  return globalThis.crypto.subtle;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function derivePassphraseAesKey(
  subtle: SubtleCrypto,
  passphrase: string,
  salt: Uint8Array,
  usage: 'encrypt' | 'decrypt'
): Promise<CryptoKey> {
  const keyMaterial = await subtle.importKey(
    'raw',
    toArrayBuffer(new TextEncoder().encode(passphrase)),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations: PARTNER_SHARE_PBKDF2_ITERATIONS,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    [usage]
  );
}

/**
 * Inspects a `#share=...` hash to determine whether it is a 1-tap `v1` link
 * or a 2-factor passphrase-protected `v2` link.
 */
export function inspectPartnerShareHash(hash: string): PartnerShareInspectResult {
  if (!hasPartnerShareHash(hash)) {
    return { ok: false, requiresPassphrase: false, error: 'No partner share payload found.' };
  }
  if (hash.length > MAX_SHARE_HASH_LENGTH) {
    return {
      ok: false,
      requiresPassphrase: false,
      error: 'Partner share link is too large or truncated.'
    };
  }
  const payload = hash.slice(PARTNER_SHARE_HASH_PREFIX.length);
  const parts = payload.split('.');
  if (parts.length !== 4) {
    return {
      ok: false,
      requiresPassphrase: false,
      error: 'Unsupported or malformed partner share link format.'
    };
  }
  if (
    parts[0] !== PARTNER_SHARE_FORMAT_VERSION &&
    parts[0] !== PARTNER_SHARE_PASSPHRASE_VERSION
  ) {
    return {
      ok: false,
      requiresPassphrase: false,
      error: 'Unsupported or malformed partner share link format.'
    };
  }
  const version = parts[0];
  const isPassphraseVersion = version === PARTNER_SHARE_PASSPHRASE_VERSION;
  const expectedFirstPartLength = isPassphraseVersion ? 16 : 32;
  const keyOrSalt = base64UrlToBytes(parts[1]);
  const iv = base64UrlToBytes(parts[2]);
  const ciphertext = base64UrlToBytes(parts[3]);

  if (
    !keyOrSalt ||
    keyOrSalt.byteLength !== expectedFirstPartLength ||
    !iv ||
    iv.byteLength !== 12 ||
    !ciphertext ||
    ciphertext.byteLength < 17
  ) {
    return {
      ok: false,
      requiresPassphrase: false,
      error: 'Invalid encryption parameters in partner share link.'
    };
  }
  return {
    ok: true,
    version,
    requiresPassphrase: isPassphraseVersion
  };
}

/**
 * Returns true if the URL hash contains a Partner Share snapshot payload (#share=...).
 */
export function hasPartnerShareHash(hash: string): boolean {
  return typeof hash === 'string' && hash.startsWith(PARTNER_SHARE_HASH_PREFIX) && hash.length > PARTNER_SHARE_HASH_PREFIX.length;
}

/**
 * Builds a clean relative URL with the `#share=...` hash removed while preserving pathname and query string.
 */
export function buildCleanUrlWithoutShareHash(href: string): string | null {
  try {
    const url = new URL(href);
    if (!hasPartnerShareHash(url.hash)) return null;
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

/**
 * Encrypts the current household AppState locally with AES-256-GCM inside the URL hash fragment:
 * - Without passphrase (`v1`): `#share=v1.<key>.<iv>.<ciphertext>` (1-tap link)
 * - With passphrase (`v2`): `#share=v2.<salt>.<iv>.<ciphertext>` (2-factor PBKDF2-derived key; no key in URL)
 * Hash fragments are never transmitted to HTTP servers or Cloudflare edge logs.
 */
export async function createPartnerShareLink(
  appState: AppState,
  baseUrlOrOptions?: string | PartnerShareLinkOptions
): Promise<PartnerShareLinkResult> {
  const options: PartnerShareLinkOptions =
    typeof baseUrlOrOptions === 'string'
      ? { baseUrl: baseUrlOrOptions }
      : baseUrlOrOptions || {};
  const trimmedPassphrase =
    typeof options.passphrase === 'string' ? options.passphrase.trim() : '';

  if (
    trimmedPassphrase.length > 0 &&
    (trimmedPassphrase.length < MIN_SHARE_PASSPHRASE_LENGTH ||
      trimmedPassphrase.length > MAX_SHARE_PASSPHRASE_LENGTH)
  ) {
    return {
      ok: false,
      error: `Passphrase must be ${MIN_SHARE_PASSPHRASE_LENGTH} to ${MAX_SHARE_PASSPHRASE_LENGTH} characters (or leave blank for a 1-tap link).`
    };
  }

  const subtle = getSubtleCrypto();
  if (!subtle || typeof globalThis.crypto?.getRandomValues !== 'function') {
    return {
      ok: false,
      error: 'Browser encryption (Web Crypto API) is unavailable in this context.'
    };
  }

  try {
    const normalized = migrateAndNormalizeAppState(appState);
    const jsonString = JSON.stringify(normalized);
    const plaintext = new TextEncoder().encode(jsonString);

    if (plaintext.byteLength > MAX_DECODED_SHARE_BYTES) {
      return {
        ok: false,
        error: 'Household snapshot is too large for a share link. Use JSON Backup instead.'
      };
    }

    const iv = new Uint8Array(12);
    globalThis.crypto.getRandomValues(iv);

    let fragment: string;
    const passphraseProtected = trimmedPassphrase.length > 0;

    if (passphraseProtected) {
      const salt = new Uint8Array(16);
      globalThis.crypto.getRandomValues(salt);
      const cryptoKey = await derivePassphraseAesKey(subtle, trimmedPassphrase, salt, 'encrypt');
      const encryptedBuffer = await subtle.encrypt(
        { name: 'AES-GCM', iv: toArrayBuffer(iv) },
        cryptoKey,
        toArrayBuffer(plaintext)
      );
      const ciphertext = new Uint8Array(encryptedBuffer);
      fragment = `${PARTNER_SHARE_HASH_PREFIX}${PARTNER_SHARE_PASSPHRASE_VERSION}.${bytesToBase64Url(salt)}.${bytesToBase64Url(iv)}.${bytesToBase64Url(ciphertext)}`;
    } else {
      const rawKey = new Uint8Array(32);
      globalThis.crypto.getRandomValues(rawKey);
      const cryptoKey = await subtle.importKey('raw', toArrayBuffer(rawKey), { name: 'AES-GCM' }, false, [
        'encrypt'
      ]);
      const encryptedBuffer = await subtle.encrypt(
        { name: 'AES-GCM', iv: toArrayBuffer(iv) },
        cryptoKey,
        toArrayBuffer(plaintext)
      );
      const ciphertext = new Uint8Array(encryptedBuffer);
      fragment = `${PARTNER_SHARE_HASH_PREFIX}${PARTNER_SHARE_FORMAT_VERSION}.${bytesToBase64Url(rawKey)}.${bytesToBase64Url(iv)}.${bytesToBase64Url(ciphertext)}`;
    }

    if (fragment.length > MAX_SHARE_HASH_LENGTH) {
      return {
        ok: false,
        error: 'Encrypted share link exceeds safe URL length. Use JSON Backup instead.'
      };
    }

    const resolvedBase =
      options.baseUrl ||
      (typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://projecttandem.app/');
    const cleanBase = resolvedBase.split('#')[0];

    return {
      ok: true,
      url: `${cleanBase}${fragment}`,
      byteLength: plaintext.byteLength,
      passphraseProtected
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to encrypt household snapshot for sharing.'
    };
  }
}

/**
 * Decrypts and strictly validates a `#share=v1...` or `#share=v2...` URL hash locally on-device.
 * Rejects tampered ciphertext, invalid keys/salts/IVs, wrong passphrases, oversized payloads, and corrupt JSON.
 */
export async function decodePartnerShareHash(
  hash: string,
  passphrase?: string
): Promise<PartnerShareDecodeResult> {
  const inspected = inspectPartnerShareHash(hash);
  if (!inspected.ok || !inspected.version) {
    return { ok: false, error: inspected.error || 'Unsupported or malformed partner share link format.' };
  }

  const subtle = getSubtleCrypto();
  if (!subtle) {
    return {
      ok: false,
      error: 'Browser decryption (Web Crypto API) is unavailable in this context.'
    };
  }

  const payload = hash.slice(PARTNER_SHARE_HASH_PREFIX.length);
  const parts = payload.split('.');
  const keyOrSalt = base64UrlToBytes(parts[1]);
  const iv = base64UrlToBytes(parts[2]);
  const ciphertext = base64UrlToBytes(parts[3]);

  const isPassphraseVersion = inspected.version === PARTNER_SHARE_PASSPHRASE_VERSION;
  const expectedFirstPartLength = isPassphraseVersion ? 16 : 32;

  if (
    !keyOrSalt ||
    keyOrSalt.byteLength !== expectedFirstPartLength ||
    !iv ||
    iv.byteLength !== 12 ||
    !ciphertext ||
    ciphertext.byteLength < 17
  ) {
    return { ok: false, error: 'Invalid encryption parameters in partner share link.' };
  }

  if (isPassphraseVersion) {
    const trimmed = typeof passphrase === 'string' ? passphrase.trim() : '';
    if (!trimmed) {
      return {
        ok: false,
        requiresPassphrase: true,
        error: 'Enter the passphrase from your partner to decrypt this snapshot.'
      };
    }
  }

  try {
    const cryptoKey = isPassphraseVersion
      ? await derivePassphraseAesKey(subtle, (passphrase || '').trim(), keyOrSalt, 'decrypt')
      : await subtle.importKey('raw', toArrayBuffer(keyOrSalt), { name: 'AES-GCM' }, false, [
          'decrypt'
        ]);
    const decryptedBuffer = await subtle.decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      cryptoKey,
      toArrayBuffer(ciphertext)
    );

    if (decryptedBuffer.byteLength > MAX_DECODED_SHARE_BYTES) {
      return { ok: false, error: 'Decoded snapshot exceeds maximum safe size.' };
    }

    const decodedJson = new TextDecoder('utf-8', { fatal: true }).decode(decryptedBuffer);
    const parsed: unknown = JSON.parse(decodedJson, (key, value) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        return undefined;
      }
      return value;
    });
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Partner share payload is not a valid household snapshot.' };
    }

    const candidate = parsed as Record<string, unknown>;
    if (
      !Array.isArray(candidate.partners) ||
      candidate.partners.length === 0 ||
      !candidate.partners.some((p) => Boolean(p) && typeof p === 'object' && !Array.isArray(p))
    ) {
      return { ok: false, error: 'Partner share snapshot is missing partner income details.' };
    }
    if (candidate.expenses !== undefined && !Array.isArray(candidate.expenses)) {
      return { ok: false, error: 'Partner share snapshot has invalid expenses format.' };
    }

    const normalized = migrateAndNormalizeAppState(candidate);
    return { ok: true, state: normalized };
  } catch {
    return {
      ok: false,
      ...(isPassphraseVersion ? { requiresPassphrase: true } : {}),
      error: isPassphraseVersion
        ? 'Incorrect passphrase or incomplete partner share link. Please try again.'
        : 'Could not decrypt partner share link. It may be incomplete or modified.'
    };
  }
}
