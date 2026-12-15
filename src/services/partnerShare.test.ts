import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppState } from '../domain/types.ts';
import { migrateAndNormalizeAppState } from '../state/schema.ts';
import {
  MAX_DECODED_SHARE_BYTES,
  MAX_SHARE_HASH_LENGTH,
  MAX_SHARE_PASSPHRASE_LENGTH,
  MIN_SHARE_PASSPHRASE_LENGTH,
  PARTNER_SHARE_FORMAT_VERSION,
  PARTNER_SHARE_HASH_PREFIX,
  PARTNER_SHARE_PASSPHRASE_VERSION,
  buildCleanUrlWithoutShareHash,
  createPartnerShareLink,
  decodePartnerShareHash,
  hasPartnerShareHash,
  inspectPartnerShareHash
} from './partnerShare.ts';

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

async function encryptRawBytesToShareHash(rawBytes: Uint8Array): Promise<string> {
  const rawKey = new Uint8Array(32);
  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(rawKey);
  globalThis.crypto.getRandomValues(iv);

  const key = await globalThis.crypto.subtle.importKey('raw', rawKey, { name: 'AES-GCM' }, false, [
    'encrypt'
  ]);
  const encrypted = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    Uint8Array.from(rawBytes)
  );

  return `${PARTNER_SHARE_HASH_PREFIX}${PARTNER_SHARE_FORMAT_VERSION}.${toBase64Url(rawKey)}.${toBase64Url(iv)}.${toBase64Url(new Uint8Array(encrypted))}`;
}

async function encryptJsonStringToShareHash(jsonText: string): Promise<string> {
  return encryptRawBytesToShareHash(new TextEncoder().encode(jsonText));
}

function buildSampleAppState(): AppState {
  return migrateAndNormalizeAppState({
    schemaVersion: 2,
    onboardingCompleted: true,
    savingsTargetMonthly: 2450,
    scenarioMode: true,
    activeScenarioId: 'scen-custom',
    partners: [
      {
        id: 'p1',
        name: 'Jordan',
        initials: 'JO',
        salary: 142000,
        salaryFrequency: 'annual',
        superMode: 'rate',
        superRate: 12,
        superFixedAmount: 0,
        superFixedFrequency: 'annual',
        hasHecsHelpDebt: false,
        salarySacrificeAmount: 500,
        salarySacrificeFrequency: 'monthly',
        taxDeductionsAnnual: 1500,
        extraIncomes: [{ id: 'ex1', label: 'Side Consulting', amount: 650, frequency: 'monthly' }]
      },
      {
        id: 'p2',
        name: 'Taylor',
        initials: 'TA',
        salary: 98000,
        salaryFrequency: 'annual',
        superMode: 'fixed',
        superRate: 12,
        superFixedAmount: 13500,
        superFixedFrequency: 'annual',
        hasHecsHelpDebt: true,
        salarySacrificeAmount: 0,
        salarySacrificeFrequency: 'monthly',
        taxDeductionsAnnual: 400,
        extraIncomes: []
      }
    ],
    expenses: [
      {
        id: 'exp-1',
        label: 'Home Loan',
        amount: 4100,
        frequency: 'monthly',
        assignedTo: 'shared',
        category: 'Housing'
      },
      {
        id: 'exp-2',
        label: 'Groceries',
        amount: 320,
        frequency: 'weekly',
        assignedTo: 'shared',
        category: 'Living'
      }
    ],
    scenarios: [
      {
        id: 'scen-1',
        name: 'Parental Leave',
        presetKey: 'parental_leave',
        incomeOverrides: {
          p1: { salary: null, salaryPercent: 100 },
          p2: { salary: 49000, salaryPercent: 50 }
        },
        expensesOverride: null,
        savingsTargetMonthly: 1800
      },
      {
        id: 'scen-custom',
        name: 'Rate Hike +1%',
        presetKey: 'custom',
        incomeOverrides: {
          p1: { salary: null, salaryPercent: 100 },
          p2: { salary: null, salaryPercent: 100 }
        },
        expensesOverride: [
          {
            id: 'exp-1',
            label: 'Home Loan (+1%)',
            amount: 4550,
            frequency: 'monthly',
            assignedTo: 'shared',
            category: 'Housing'
          }
        ],
        savingsTargetMonthly: 2000
      }
    ],
    closedMonths: [
      {
        monthKey: '2026-11',
        closedAt: '2026-11-30T09:00:00.000Z',
        netCashflowMonthly: 2800,
        savingsTargetMonthly: 2450,
        savedAmount: 2450,
        hitTarget: true
      }
    ]
  });
}

describe('partnerShare encrypted URL link service', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('hasPartnerShareHash & buildCleanUrlWithoutShareHash', () => {
    it('detects valid #share= hashes and rejects empty or unrelated hashes', () => {
      expect(hasPartnerShareHash('#share=v1.abc.def.ghi')).toBe(true);
      expect(hasPartnerShareHash('#share=x')).toBe(true);

      expect(hasPartnerShareHash('')).toBe(false);
      expect(hasPartnerShareHash('#')).toBe(false);
      expect(hasPartnerShareHash('#share=')).toBe(false);
      expect(hasPartnerShareHash('#other=123')).toBe(false);
      expect(hasPartnerShareHash('share=v1.abc.def.ghi')).toBe(false);
      expect(hasPartnerShareHash(null as unknown as string)).toBe(false);
    });

    it('strips #share=... while preserving pathname and query parameters such as ?labs=ai', () => {
      expect(
        buildCleanUrlWithoutShareHash('https://projecttandem.app/?labs=ai#share=v1.key.iv.cipher')
      ).toBe('/?labs=ai');
      expect(
        buildCleanUrlWithoutShareHash(
          'https://projecttandem.app/planner/overview?labs=pro&mode=1#share=v1.key.iv.cipher'
        )
      ).toBe('/planner/overview?labs=pro&mode=1');
      expect(buildCleanUrlWithoutShareHash('https://projecttandem.app/#share=v1.key.iv.cipher')).toBe(
        '/'
      );
    });

    it('returns null when URL has no #share= hash or URL is malformed', () => {
      expect(buildCleanUrlWithoutShareHash('https://projecttandem.app/?labs=ai')).toBeNull();
      expect(buildCleanUrlWithoutShareHash('https://projecttandem.app/#other=hash')).toBeNull();
      expect(buildCleanUrlWithoutShareHash('https://projecttandem.app/#share=')).toBeNull();
      expect(buildCleanUrlWithoutShareHash('not-a-valid-url')).toBeNull();
    });
  });

  describe('createPartnerShareLink -> decodePartnerShareHash round-trip', () => {
    it('round-trips partners, expenses, savingsTargetMonthly, scenarios, and closedMonths accurately', async () => {
      const source = buildSampleAppState();
      const linkResult = await createPartnerShareLink(
        source,
        'https://projecttandem.app/?labs=ai#ignored-old-hash'
      );

      expect(linkResult.ok).toBe(true);
      expect(linkResult.url).toBeDefined();
      expect(linkResult.byteLength).toBe(new TextEncoder().encode(JSON.stringify(source)).byteLength);

      const parsedUrl = new URL(linkResult.url!);
      expect(parsedUrl.origin).toBe('https://projecttandem.app');
      expect(parsedUrl.search).toBe('?labs=ai');
      expect(parsedUrl.hash.startsWith('#share=v1.')).toBe(true);

      const decoded = await decodePartnerShareHash(parsedUrl.hash);
      expect(decoded.ok).toBe(true);
      expect(decoded.state).toEqual(source);
      expect(decoded.state!.partners[0].name).toBe('Jordan');
      expect(decoded.state!.partners[0].salary).toBe(142000);
      expect(decoded.state!.partners[1].name).toBe('Taylor');
      expect(decoded.state!.partners[1].superMode).toBe('fixed');
      expect(decoded.state!.expenses).toHaveLength(2);
      expect(decoded.state!.savingsTargetMonthly).toBe(2450);
      expect(decoded.state!.scenarios).toHaveLength(2);
      expect(decoded.state!.activeScenarioId).toBe('scen-custom');
    });

    it('uses window.location origin + pathname when baseUrl is omitted in browser contexts', async () => {
      vi.stubGlobal('window', {
        location: {
          origin: 'https://tandem.example',
          pathname: '/app/'
        }
      });

      const source = buildSampleAppState();
      const result = await createPartnerShareLink(source);
      expect(result.ok).toBe(true);
      expect(result.url!.startsWith('https://tandem.example/app/#share=v1.')).toBe(true);
    });

    it('produces unique non-deterministic key, IV, and ciphertext on repeated calls', async () => {
      const source = buildSampleAppState();
      const first = await createPartnerShareLink(source, 'https://projecttandem.app/');
      const second = await createPartnerShareLink(source, 'https://projecttandem.app/');

      expect(first.ok).toBe(true);
      expect(second.ok).toBe(true);
      expect(first.url).not.toBe(second.url);

      const firstParts = new URL(first.url!).hash.slice(PARTNER_SHARE_HASH_PREFIX.length).split('.');
      const secondParts = new URL(second.url!).hash
        .slice(PARTNER_SHARE_HASH_PREFIX.length)
        .split('.');

      expect(firstParts).toHaveLength(4);
      expect(secondParts).toHaveLength(4);
      expect(firstParts[0]).toBe('v1');
      expect(secondParts[0]).toBe('v1');
      // Ephemeral key, IV, and ciphertext must all differ between calls
      expect(firstParts[1]).not.toBe(secondParts[1]);
      expect(firstParts[2]).not.toBe(secondParts[2]);
      expect(firstParts[3]).not.toBe(secondParts[3]);

      const decodedA = await decodePartnerShareHash(new URL(first.url!).hash);
      const decodedB = await decodePartnerShareHash(new URL(second.url!).hash);
      expect(decodedA.ok).toBe(true);
      expect(decodedB.ok).toBe(true);
      expect(decodedA.state).toEqual(decodedB.state);
    });
  });

  describe('security & corruption rejection', () => {
    it('rejects tampered ciphertext byte via AES-GCM authentication tag failure', async () => {
      const link = await createPartnerShareLink(buildSampleAppState());
      const hash = new URL(link.url!).hash;
      const parts = hash.slice(PARTNER_SHARE_HASH_PREFIX.length).split('.');
      const ct = fromBase64Url(parts[3]);
      ct[0] ^= 0xff;
      const tampered = `${PARTNER_SHARE_HASH_PREFIX}${parts[0]}.${parts[1]}.${parts[2]}.${toBase64Url(ct)}`;

      const res = await decodePartnerShareHash(tampered);
      expect(res.ok).toBe(false);
      expect(res.error).toMatch(/decrypt/i);
    });

    it('rejects tampered IV byte', async () => {
      const link = await createPartnerShareLink(buildSampleAppState());
      const hash = new URL(link.url!).hash;
      const parts = hash.slice(PARTNER_SHARE_HASH_PREFIX.length).split('.');
      const iv = fromBase64Url(parts[2]);
      iv[0] ^= 0x01;
      const tampered = `${PARTNER_SHARE_HASH_PREFIX}${parts[0]}.${parts[1]}.${toBase64Url(iv)}.${parts[3]}`;

      const res = await decodePartnerShareHash(tampered);
      expect(res.ok).toBe(false);
      expect(res.error).toMatch(/decrypt/i);
    });

    it('rejects tampered key byte', async () => {
      const link = await createPartnerShareLink(buildSampleAppState());
      const hash = new URL(link.url!).hash;
      const parts = hash.slice(PARTNER_SHARE_HASH_PREFIX.length).split('.');
      const key = fromBase64Url(parts[1]);
      key[0] ^= 0x01;
      const tampered = `${PARTNER_SHARE_HASH_PREFIX}${parts[0]}.${toBase64Url(key)}.${parts[2]}.${parts[3]}`;

      const res = await decodePartnerShareHash(tampered);
      expect(res.ok).toBe(false);
      expect(res.error).toMatch(/decrypt/i);
    });

    it('rejects truncated ciphertext / GCM tag (< 17 bytes) and invalid key/IV byte lengths', async () => {
      const validKey = toBase64Url(new Uint8Array(32));
      const validIv = toBase64Url(new Uint8Array(12));

      const shortCiphertext = toBase64Url(new Uint8Array(16)); // < 17 bytes
      const truncatedRes = await decodePartnerShareHash(
        `${PARTNER_SHARE_HASH_PREFIX}v1.${validKey}.${validIv}.${shortCiphertext}`
      );
      expect(truncatedRes.ok).toBe(false);
      expect(truncatedRes.error).toBe('Invalid encryption parameters in partner share link.');

      const shortKey = toBase64Url(new Uint8Array(31));
      const badKeyRes = await decodePartnerShareHash(
        `${PARTNER_SHARE_HASH_PREFIX}v1.${shortKey}.${validIv}.${toBase64Url(new Uint8Array(32))}`
      );
      expect(badKeyRes.ok).toBe(false);
      expect(badKeyRes.error).toBe('Invalid encryption parameters in partner share link.');

      const shortIv = toBase64Url(new Uint8Array(11));
      const badIvRes = await decodePartnerShareHash(
        `${PARTNER_SHARE_HASH_PREFIX}v1.${validKey}.${shortIv}.${toBase64Url(new Uint8Array(32))}`
      );
      expect(badIvRes.ok).toBe(false);
      expect(badIvRes.error).toBe('Invalid encryption parameters in partner share link.');
    });

    it('rejects invalid base64url lengths (len % 4 === 1) and illegal base64url characters', async () => {
      const validKey = toBase64Url(new Uint8Array(32));
      const validIv = toBase64Url(new Uint8Array(12));
      const validCt = toBase64Url(new Uint8Array(24));

      // length % 4 === 1 (e.g., 5 chars)
      const mod1Res = await decodePartnerShareHash(
        `${PARTNER_SHARE_HASH_PREFIX}v1.AAAAA.${validIv}.${validCt}`
      );
      expect(mod1Res.ok).toBe(false);
      expect(mod1Res.error).toBe('Invalid encryption parameters in partner share link.');

      // illegal characters (+, /, =, !)
      for (const badSegment of ['abc+defg', 'abc/defg', 'abc=defg', 'abc!defg']) {
        const illegalRes = await decodePartnerShareHash(
          `${PARTNER_SHARE_HASH_PREFIX}v1.${validKey}.${validIv}.${badSegment}`
        );
        expect(illegalRes.ok).toBe(false);
        expect(illegalRes.error).toBe('Invalid encryption parameters in partner share link.');
      }

      // also reject invalid base64url in key or IV
      const badKeyChar = await decodePartnerShareHash(
        `${PARTNER_SHARE_HASH_PREFIX}v1.${validKey.slice(0, -1)}!.${validIv}.${validCt}`
      );
      expect(badKeyChar.ok).toBe(false);
    });

    it('rejects unsupported format version and wrong segment count', async () => {
      const validKey = toBase64Url(new Uint8Array(32));
      const validIv = toBase64Url(new Uint8Array(12));
      const validCt = toBase64Url(new Uint8Array(24));

      const v3Res = await decodePartnerShareHash(
        `${PARTNER_SHARE_HASH_PREFIX}v3.${validKey}.${validIv}.${validCt}`
      );
      expect(v3Res.ok).toBe(false);
      expect(v3Res.error).toBe('Unsupported or malformed partner share link format.');

      const threeSegs = await decodePartnerShareHash(
        `${PARTNER_SHARE_HASH_PREFIX}v1.${validKey}.${validIv}`
      );
      expect(threeSegs.ok).toBe(false);
      expect(threeSegs.error).toBe('Unsupported or malformed partner share link format.');

      const fiveSegs = await decodePartnerShareHash(
        `${PARTNER_SHARE_HASH_PREFIX}v1.${validKey}.${validIv}.${validCt}.extra`
      );
      expect(fiveSegs.ok).toBe(false);
      expect(fiveSegs.error).toBe('Unsupported or malformed partner share link format.');

      const emptyHashRes = await decodePartnerShareHash('#other');
      expect(emptyHashRes.ok).toBe(false);
      expect(emptyHashRes.error).toBe('No partner share payload found.');
    });

    it('rejects oversized hash (> MAX_SHARE_HASH_LENGTH) and oversized plaintext (> MAX_DECODED_SHARE_BYTES)', async () => {
      // 1. Oversized hash directly on decode
      const oversizedHash = `${PARTNER_SHARE_HASH_PREFIX}${'A'.repeat(MAX_SHARE_HASH_LENGTH + 1)}`;
      const oversizedHashRes = await decodePartnerShareHash(oversizedHash);
      expect(oversizedHashRes.ok).toBe(false);
      expect(oversizedHashRes.error).toBe('Partner share link is too large or truncated.');

      // 2. Oversized plaintext (> MAX_DECODED_SHARE_BYTES) rejected on create
      const stateTooLargeBytes = buildSampleAppState();
      stateTooLargeBytes.expenses = Array.from({ length: 650 }, (_, idx) => ({
        id: `big_${idx}`,
        label: `Expense ${idx} ${'x'.repeat(80)}`,
        amount: 100,
        frequency: 'monthly',
        assignedTo: 'shared',
        category: 'General'
      }));
      const createBytesRes = await createPartnerShareLink(stateTooLargeBytes);
      expect(createBytesRes.ok).toBe(false);
      expect(createBytesRes.error).toContain('too large');

      // 3. Fragment exceeding MAX_SHARE_HASH_LENGTH even when plaintext <= MAX_DECODED_SHARE_BYTES
      const stateTooLargeUrl = buildSampleAppState();
      stateTooLargeUrl.expenses = Array.from({ length: 220 }, (_, idx) => ({
        id: `med_${idx}`,
        label: `Expense ${idx} ${'y'.repeat(60)}`,
        amount: 50,
        frequency: 'monthly',
        assignedTo: 'shared',
        category: 'General'
      }));
      const createUrlRes = await createPartnerShareLink(stateTooLargeUrl);
      expect(createUrlRes.ok).toBe(false);
      expect(createUrlRes.error).toContain('exceeds safe URL length');

      // 4. Defense-in-depth decryptedBuffer.byteLength > MAX_DECODED_SHARE_BYTES check in decode
      const validLink = await createPartnerShareLink(buildSampleAppState());
      const validHash = new URL(validLink.url!).hash;
      vi.spyOn(globalThis.crypto.subtle, 'decrypt').mockResolvedValueOnce(
        new ArrayBuffer(MAX_DECODED_SHARE_BYTES + 1)
      );
      const oversizedDecodedRes = await decodePartnerShareHash(validHash);
      expect(oversizedDecodedRes.ok).toBe(false);
      expect(oversizedDecodedRes.error).toBe('Decoded snapshot exceeds maximum safe size.');
    });

    it('strips prototype pollution keys (__proto__, constructor, prototype) cleanly on decode', async () => {
      const maliciousJson = JSON.stringify({
        partners: [
          {
            id: 'p1',
            name: 'Jordan',
            salary: 110000
          }
        ],
        expenses: [{ id: 'x1', label: 'Rent', amount: 2500, frequency: 'monthly' }],
        savingsTargetMonthly: 1800
      }).replace(
        '"partners":',
        '"__proto__":{"pollutedFromRoot":true},"constructor":{"prototype":{"pollutedCtor":true}},"prototype":{"pollutedProto":true},"partners":'
      );

      // Also inject nested constructor key inside the partner object
      const nestedMaliciousJson = maliciousJson.replace(
        '"name":"Jordan"',
        '"name":"Jordan","constructor":{"nestedPolluted":true},"__proto__":{"nestedProto":true}'
      );

      const hash = await encryptJsonStringToShareHash(nestedMaliciousJson);
      const res = await decodePartnerShareHash(hash);

      expect(res.ok).toBe(true);
      expect(res.state).toBeDefined();
      expect(res.state!.partners[0].name).toBe('Jordan');
      expect(res.state!.savingsTargetMonthly).toBe(1800);

      // Verify Object.prototype was never polluted and own dangerous keys were stripped
      const cleanObj: Record<string, unknown> = {};
      expect(cleanObj.pollutedFromRoot).toBeUndefined();
      expect(cleanObj.pollutedCtor).toBeUndefined();
      expect(cleanObj.pollutedProto).toBeUndefined();
      expect(cleanObj.nestedPolluted).toBeUndefined();
      expect(cleanObj.nestedProto).toBeUndefined();
      expect(Object.hasOwn(res.state!, 'constructor')).toBe(false);
      expect(Object.hasOwn(res.state!, 'prototype')).toBe(false);
      expect(Object.hasOwn(res.state!.partners[0], 'constructor')).toBe(false);
    });

    it('rejects non-array expenses, empty/non-object partners, non-object root payloads, and invalid UTF-8', async () => {
      const badExpensesHash = await encryptJsonStringToShareHash(
        JSON.stringify({
          partners: [{ id: 'p1', name: 'Alex', salary: 100000 }],
          expenses: { notAnArray: true }
        })
      );
      const badExpensesRes = await decodePartnerShareHash(badExpensesHash);
      expect(badExpensesRes.ok).toBe(false);
      expect(badExpensesRes.error).toBe('Partner share snapshot has invalid expenses format.');

      const nullExpensesHash = await encryptJsonStringToShareHash(
        JSON.stringify({
          partners: [{ id: 'p1', name: 'Alex', salary: 100000 }],
          expenses: null
        })
      );
      const nullExpensesRes = await decodePartnerShareHash(nullExpensesHash);
      expect(nullExpensesRes.ok).toBe(false);
      expect(nullExpensesRes.error).toBe('Partner share snapshot has invalid expenses format.');

      for (const badPartnersPayload of [
        { partners: [], expenses: [] },
        { partners: [null], expenses: [] },
        { partners: [['nested-array']], expenses: [] },
        { partners: 'Alex', expenses: [] },
        { expenses: [] }
      ]) {
        const hash = await encryptJsonStringToShareHash(JSON.stringify(badPartnersPayload));
        const res = await decodePartnerShareHash(hash);
        expect(res.ok).toBe(false);
        expect(res.error).toBe('Partner share snapshot is missing partner income details.');
      }

      for (const nonObjectRoot of ['[]', '"string"', '123', 'null']) {
        const hash = await encryptJsonStringToShareHash(nonObjectRoot);
        const res = await decodePartnerShareHash(hash);
        expect(res.ok).toBe(false);
        expect(res.error).toBe('Partner share payload is not a valid household snapshot.');
      }

      // Invalid UTF-8 byte sequence encrypted validly -> fatal TextDecoder rejects cleanly
      const invalidUtf8Hash = await encryptRawBytesToShareHash(new Uint8Array([0xff, 0xfe, 0xfd]));
      const utf8Res = await decodePartnerShareHash(invalidUtf8Hash);
      expect(utf8Res.ok).toBe(false);
      expect(utf8Res.error).toMatch(/decrypt/i);
    });

    it('fails gracefully when Web Crypto API is unavailable', async () => {
      vi.stubGlobal('crypto', {});

      const createRes = await createPartnerShareLink(buildSampleAppState());
      expect(createRes.ok).toBe(false);
      expect(createRes.error).toMatch(/Web Crypto/i);

      const validKey = toBase64Url(new Uint8Array(32));
      const validIv = toBase64Url(new Uint8Array(12));
      const validCt = toBase64Url(new Uint8Array(24));
      const decodeRes = await decodePartnerShareHash(
        `${PARTNER_SHARE_HASH_PREFIX}v1.${validKey}.${validIv}.${validCt}`
      );
      expect(decodeRes.ok).toBe(false);
      expect(decodeRes.error).toMatch(/Web Crypto/i);
    });
  });

  describe('v2 2-factor passphrase-protected partner share links', () => {
    it('round-trips v2 passphrase link via inspectPartnerShareHash and decodePartnerShareHash', async () => {
      const source = buildSampleAppState();
      const linkResult = await createPartnerShareLink(source, {
        baseUrl: 'https://projecttandem.app/?labs=ai',
        passphrase: 'our-secret'
      });

      expect(linkResult.ok).toBe(true);
      expect(linkResult.passphraseProtected).toBe(true);
      expect(linkResult.url).toBeDefined();

      const parsedUrl = new URL(linkResult.url!);
      expect(parsedUrl.origin).toBe('https://projecttandem.app');
      expect(parsedUrl.search).toBe('?labs=ai');
      expect(parsedUrl.hash.startsWith(`#share=${PARTNER_SHARE_PASSPHRASE_VERSION}.`)).toBe(true);

      const parts = parsedUrl.hash.slice(PARTNER_SHARE_HASH_PREFIX.length).split('.');
      expect(parts).toHaveLength(4);
      expect(parts[0]).toBe('v2');
      expect(fromBase64Url(parts[1]).byteLength).toBe(16);
      expect(fromBase64Url(parts[2]).byteLength).toBe(12);
      expect(fromBase64Url(parts[3]).byteLength).toBeGreaterThanOrEqual(17);

      const inspected = inspectPartnerShareHash(parsedUrl.hash);
      expect(inspected).toEqual({
        ok: true,
        version: 'v2',
        requiresPassphrase: true
      });

      // Contrast with v1 link inspection
      const v1Link = await createPartnerShareLink(source, 'https://projecttandem.app/');
      expect(v1Link.passphraseProtected).toBe(false);
      expect(inspectPartnerShareHash(new URL(v1Link.url!).hash)).toEqual({
        ok: true,
        version: 'v1',
        requiresPassphrase: false
      });

      const decoded = await decodePartnerShareHash(parsedUrl.hash, 'our-secret');
      expect(decoded.ok).toBe(true);
      expect(decoded.state).toEqual(source);

      // Leading/trailing whitespace is trimmed consistently
      const decodedTrimmed = await decodePartnerShareHash(parsedUrl.hash, '  our-secret  ');
      expect(decodedTrimmed.ok).toBe(true);
      expect(decodedTrimmed.state).toEqual(source);
    });

    it('produces unique salt, IV, and ciphertext on repeated v2 creations', async () => {
      const source = buildSampleAppState();
      const first = await createPartnerShareLink(source, { passphrase: 'our-secret' });
      const second = await createPartnerShareLink(source, { passphrase: 'our-secret' });

      expect(first.ok).toBe(true);
      expect(second.ok).toBe(true);
      expect(first.url).not.toBe(second.url);

      const firstParts = new URL(first.url!).hash.slice(PARTNER_SHARE_HASH_PREFIX.length).split('.');
      const secondParts = new URL(second.url!).hash.slice(PARTNER_SHARE_HASH_PREFIX.length).split('.');
      expect(firstParts[1]).not.toBe(secondParts[1]);
      expect(firstParts[2]).not.toBe(secondParts[2]);
      expect(firstParts[3]).not.toBe(secondParts[3]);
    });

    it('rejects missing, blank, or wrong passphrase cleanly with requiresPassphrase: true', async () => {
      const linkResult = await createPartnerShareLink(buildSampleAppState(), {
        passphrase: 'our-secret'
      });
      const v2Hash = new URL(linkResult.url!).hash;

      const missingRes = await decodePartnerShareHash(v2Hash);
      expect(missingRes.ok).toBe(false);
      expect(missingRes.requiresPassphrase).toBe(true);
      expect(missingRes.error).toMatch(/passphrase/i);

      const blankRes = await decodePartnerShareHash(v2Hash, '   ');
      expect(blankRes.ok).toBe(false);
      expect(blankRes.requiresPassphrase).toBe(true);
      expect(blankRes.error).toMatch(/passphrase/i);

      const wrongRes = await decodePartnerShareHash(v2Hash, 'wrong-secret');
      expect(wrongRes.ok).toBe(false);
      expect(wrongRes.requiresPassphrase).toBe(true);
      expect(wrongRes.error).toMatch(/incorrect passphrase/i);
    });

    it('rejects passphrases shorter than 4 chars or longer than 64 chars and allows exact boundaries', async () => {
      const source = buildSampleAppState();

      for (const shortPass of ['a', 'ab', 'abc', '  abc  ']) {
        const res = await createPartnerShareLink(source, { passphrase: shortPass });
        expect(res.ok).toBe(false);
        expect(res.error).toContain(
          `${MIN_SHARE_PASSPHRASE_LENGTH} to ${MAX_SHARE_PASSPHRASE_LENGTH} characters`
        );
      }

      const tooLong = 'x'.repeat(MAX_SHARE_PASSPHRASE_LENGTH + 1);
      const longRes = await createPartnerShareLink(source, { passphrase: tooLong });
      expect(longRes.ok).toBe(false);
      expect(longRes.error).toContain(
        `${MIN_SHARE_PASSPHRASE_LENGTH} to ${MAX_SHARE_PASSPHRASE_LENGTH} characters`
      );

      // Exact min (4 chars) and max (64 chars) boundaries succeed
      const minBoundary = await createPartnerShareLink(source, {
        passphrase: 'a'.repeat(MIN_SHARE_PASSPHRASE_LENGTH)
      });
      expect(minBoundary.ok).toBe(true);
      expect(minBoundary.passphraseProtected).toBe(true);

      const maxBoundary = await createPartnerShareLink(source, {
        passphrase: 'z'.repeat(MAX_SHARE_PASSPHRASE_LENGTH)
      });
      expect(maxBoundary.ok).toBe(true);
      expect(maxBoundary.passphraseProtected).toBe(true);
      const decodedMax = await decodePartnerShareHash(
        new URL(maxBoundary.url!).hash,
        'z'.repeat(MAX_SHARE_PASSPHRASE_LENGTH)
      );
      expect(decodedMax.ok).toBe(true);
    });

    it('rejects malformed v2 hashes immediately in inspectPartnerShareHash without prompting for passphrase', async () => {
      const validSalt = toBase64Url(new Uint8Array(16).fill(5));
      const validIv = toBase64Url(new Uint8Array(12).fill(6));
      const validCt = toBase64Url(new Uint8Array(24).fill(7));

      const malformedV2Hashes = [
        // Wrong salt lengths (15, 17, or 32 bytes)
        `${PARTNER_SHARE_HASH_PREFIX}v2.${toBase64Url(new Uint8Array(15))}.${validIv}.${validCt}`,
        `${PARTNER_SHARE_HASH_PREFIX}v2.${toBase64Url(new Uint8Array(17))}.${validIv}.${validCt}`,
        `${PARTNER_SHARE_HASH_PREFIX}v2.${toBase64Url(new Uint8Array(32))}.${validIv}.${validCt}`,
        // Wrong IV lengths (11, 13 bytes)
        `${PARTNER_SHARE_HASH_PREFIX}v2.${validSalt}.${toBase64Url(new Uint8Array(11))}.${validCt}`,
        `${PARTNER_SHARE_HASH_PREFIX}v2.${validSalt}.${toBase64Url(new Uint8Array(13))}.${validCt}`,
        // Invalid base64url in salt, IV, and ciphertext
        `${PARTNER_SHARE_HASH_PREFIX}v2.bad+salt!here123456.${validIv}.${validCt}`,
        `${PARTNER_SHARE_HASH_PREFIX}v2.AAAAA.${validIv}.${validCt}`,
        `${PARTNER_SHARE_HASH_PREFIX}v2.${validSalt}.bad/iv=123456.${validCt}`,
        `${PARTNER_SHARE_HASH_PREFIX}v2.${validSalt}.${validIv}.bad+cipher!`,
        // Truncated ciphertext (< 17 bytes)
        `${PARTNER_SHARE_HASH_PREFIX}v2.${validSalt}.${validIv}.${toBase64Url(new Uint8Array(16))}`,
        // Wrong segment count
        `${PARTNER_SHARE_HASH_PREFIX}v2.${validSalt}.${validIv}`,
        `${PARTNER_SHARE_HASH_PREFIX}v2.${validSalt}.${validIv}.${validCt}.extra`,
        // Oversized v2 hash
        `${PARTNER_SHARE_HASH_PREFIX}v2.${validSalt}.${validIv}.${'A'.repeat(MAX_SHARE_HASH_LENGTH)}`
      ];

      for (const badHash of malformedV2Hashes) {
        const inspected = inspectPartnerShareHash(badHash);
        expect(inspected.ok).toBe(false);
        expect(inspected.requiresPassphrase).toBe(false);

        const decoded = await decodePartnerShareHash(badHash, 'our-secret');
        expect(decoded.ok).toBe(false);
        expect(decoded.requiresPassphrase).toBeUndefined();
      }
    });
  });
});
