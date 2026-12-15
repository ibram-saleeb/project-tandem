import { migrateAndNormalizeAppState } from '../state/schema.ts';
import type { AppState } from '../domain/types.ts';

export const PARTNER_SHARE_HASH_PREFIX = '#share=';
export const PARTNER_SHARE_FORMAT_VERSION = 'v1';
export const MAX_SHARE_HASH_LENGTH = 24_000;
export const MAX_DECODED_SHARE_BYTES = 64_000;

export interface PartnerShareLinkResult {
  ok: boolean;
  url?: string;
  byteLength?: number;
  error?: string;
}

export interface PartnerShareDecodeResult {
  ok: boolean;
  state?: AppState;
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
 * Encrypts the current household AppState locally with an ephemeral AES-256-GCM key
 * and embeds it strictly inside the URL hash fragment (#share=v1.<key>.<iv>.<ciphertext>).
 * Hash fragments are never transmitted to HTTP servers or Cloudflare edge logs.
 */
export async function createPartnerShareLink(
  appState: AppState,
  baseUrl?: string
): Promise<PartnerShareLinkResult> {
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

    const rawKey = new Uint8Array(32);
    const iv = new Uint8Array(12);
    globalThis.crypto.getRandomValues(rawKey);
    globalThis.crypto.getRandomValues(iv);

    const cryptoKey = await subtle.importKey('raw', toArrayBuffer(rawKey), { name: 'AES-GCM' }, false, [
      'encrypt'
    ]);
    const encryptedBuffer = await subtle.encrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      cryptoKey,
      toArrayBuffer(plaintext)
    );
    const ciphertext = new Uint8Array(encryptedBuffer);

    const fragment = `${PARTNER_SHARE_HASH_PREFIX}${PARTNER_SHARE_FORMAT_VERSION}.${bytesToBase64Url(rawKey)}.${bytesToBase64Url(iv)}.${bytesToBase64Url(ciphertext)}`;
    if (fragment.length > MAX_SHARE_HASH_LENGTH) {
      return {
        ok: false,
        error: 'Encrypted share link exceeds safe URL length. Use JSON Backup instead.'
      };
    }

    const resolvedBase =
      baseUrl ||
      (typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://projecttandem.app/');
    const cleanBase = resolvedBase.split('#')[0];

    return {
      ok: true,
      url: `${cleanBase}${fragment}`,
      byteLength: plaintext.byteLength
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to encrypt household snapshot for sharing.'
    };
  }
}

/**
 * Decrypts and strictly validates a `#share=v1.<key>.<iv>.<ciphertext>` URL hash locally on-device.
 * Rejects tampered ciphertext, invalid keys/IVs, oversized payloads, and corrupt JSON safely.
 */
export async function decodePartnerShareHash(hash: string): Promise<PartnerShareDecodeResult> {
  if (!hasPartnerShareHash(hash)) {
    return { ok: false, error: 'No partner share payload found.' };
  }

  if (hash.length > MAX_SHARE_HASH_LENGTH) {
    return { ok: false, error: 'Partner share link is too large or truncated.' };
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
  if (parts.length !== 4 || parts[0] !== PARTNER_SHARE_FORMAT_VERSION) {
    return { ok: false, error: 'Unsupported or malformed partner share link format.' };
  }

  const rawKey = base64UrlToBytes(parts[1]);
  const iv = base64UrlToBytes(parts[2]);
  const ciphertext = base64UrlToBytes(parts[3]);

  if (!rawKey || rawKey.byteLength !== 32 || !iv || iv.byteLength !== 12 || !ciphertext || ciphertext.byteLength < 17) {
    return { ok: false, error: 'Invalid encryption parameters in partner share link.' };
  }

  try {
    const cryptoKey = await subtle.importKey('raw', toArrayBuffer(rawKey), { name: 'AES-GCM' }, false, [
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
      error: 'Could not decrypt partner share link. It may be incomplete or modified.'
    };
  }
}
