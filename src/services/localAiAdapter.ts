import {
  parseExpensePaste,
  parseScenarioPrompt,
  validateRawScenarioPatch
} from '../domain/nlScenarioParser.ts';
import type {
  NlExpensePasteOptions,
  NlExpensePasteResult,
  NlScenarioParseContext,
  NlScenarioParseResult,
  RawAiScenarioPatchInput
} from '../domain/nlParserTypes.ts';

export type LocalAiAvailability = 'available' | 'downloadable' | 'unavailable';

interface ChromeLanguageModelSession {
  prompt: (input: string, options?: { signal?: AbortSignal }) => Promise<string>;
  destroy?: () => void | Promise<void>;
}

interface ChromeLanguageModelIoSpec {
  type: 'text';
  languages: string[];
}

interface ChromeLanguageModelApi {
  availability?: (options?: {
    expectedInputs?: ChromeLanguageModelIoSpec[];
    expectedOutputs?: ChromeLanguageModelIoSpec[];
  }) => Promise<string>;
  capabilities?: () => Promise<{ available?: string }>;
  create: (options?: {
    systemPrompt?: string;
    initialPrompts?: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
    expectedInputs?: ChromeLanguageModelIoSpec[];
    expectedOutputs?: ChromeLanguageModelIoSpec[];
    temperature?: number;
    topK?: number;
  }) => Promise<ChromeLanguageModelSession>;
}

const ENGLISH_IO_OPTIONS: {
  expectedInputs: ChromeLanguageModelIoSpec[];
  expectedOutputs: ChromeLanguageModelIoSpec[];
} = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }]
};

interface GlobalWithLocalAi {
  LanguageModel?: ChromeLanguageModelApi;
  ai?: {
    languageModel?: ChromeLanguageModelApi;
  };
}

export const ON_DEVICE_AI_TIMEOUT_MS = 8000;

const SCENARIO_SYSTEM_PROMPT = [
  'You are a strict JSON-only calculator input translator for an Australian household cashflow tool.',
  'Never provide financial, tax, superannuation, or legal advice.',
  'Never calculate taxes or cashflow totals.',
  'Return ONLY a single JSON object matching this exact schema:',
  '{"scenarioName":string,"incomePatches":[{"partnerKey":"p1"|"p2","salary":number|null,"salaryPercent":number,"salarySacrificeAnnual"?:number|null,"hasHecsHelpDebt"?:boolean|null}],"expenseAdjustments":[{"label":string,"amount":number,"frequency":"weekly"|"fortnightly"|"monthly"|"annual","category":"Housing"|"Living"|"Transport"|"Personal"|"Insurance"|"Debt"|"Childcare"|"General","assignedTo":"shared"|"p1"|"p2","mode":"add"|"increase"|"decrease"|"replace"}],"savingsTargetMonthly":number|null}',
  'If the input cannot be mapped to income, expenses, or savings target, return {"incomePatches":[],"expenseAdjustments":[],"savingsTargetMonthly":null}.'
].join(' ');

function resolveLanguageModelApi(
  scope: GlobalWithLocalAi = globalThis as GlobalWithLocalAi
): ChromeLanguageModelApi | null {
  if (scope.LanguageModel && typeof scope.LanguageModel.create === 'function') {
    return scope.LanguageModel;
  }
  if (scope.ai?.languageModel && typeof scope.ai.languageModel.create === 'function') {
    return scope.ai.languageModel;
  }
  return null;
}

/**
 * Feature-detects Chrome Built-in AI (Prompt API / Gemini Nano) locally on-device.
 * Never makes any network calls; safely returns 'unavailable' on unsupported browsers.
 */
export async function detectOnDeviceAiAvailability(
  scope: GlobalWithLocalAi = globalThis as GlobalWithLocalAi
): Promise<LocalAiAvailability> {
  const api = resolveLanguageModelApi(scope);
  if (!api) return 'unavailable';

  try {
    if (typeof api.availability === 'function') {
      const status = String(await api.availability(ENGLISH_IO_OPTIONS)).toLowerCase();
      if (status === 'available' || status === 'readily') return 'available';
      if (status === 'downloadable' || status === 'downloading' || status === 'after-download') {
        return 'downloadable';
      }
      return 'unavailable';
    }

    if (typeof api.capabilities === 'function') {
      const caps = await api.capabilities();
      const status = String(caps?.available || '').toLowerCase();
      if (status === 'readily' || status === 'available') return 'available';
      if (status === 'after-download' || status === 'downloadable') return 'downloadable';
      return 'unavailable';
    }
  } catch {
    return 'unavailable';
  }

  return 'unavailable';
}

function extractJsonObjectFromText(raw: string): RawAiScenarioPatchInput | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const fencedMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as RawAiScenarioPatchInput;
    }
    return null;
  } catch {
    return null;
  }
}

async function promptWithTimeout(
  session: ChromeLanguageModelSession,
  promptText: string,
  timeoutMs: number
): Promise<string> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller?.abort();
        reject(new Error('On-device AI prompt timed out'));
      }, timeoutMs);
    });

    const response = await Promise.race([
      session.prompt(promptText, controller ? { signal: controller.signal } : undefined),
      timeoutPromise
    ]);
    return response;
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}

/**
 * Translates a natural-language "What-If" prompt into a validated ScenarioConfigInput.
 * 1. Runs the deterministic local parser first (instant, zero latency).
 * 2. If deterministic parsing has high confidence, returns immediately.
 * 3. Otherwise, if Chrome on-device LanguageModel is available, attempts on-device JSON
 *    translation and validates the output strictly through `validateRawScenarioPatch`.
 * 4. Always falls back gracefully to the deterministic result — never throws or calls cloud APIs.
 */
export async function translateScenarioWithLocalAi(
  input: string,
  context: NlScenarioParseContext,
  options: {
    scope?: GlobalWithLocalAi;
    timeoutMs?: number;
  } = {}
): Promise<NlScenarioParseResult> {
  const deterministic = parseScenarioPrompt(input, context);
  if (deterministic.ok && deterministic.confidence === 'high') {
    return deterministic;
  }

  const scope = options.scope ?? (globalThis as GlobalWithLocalAi);
  const availability = await detectOnDeviceAiAvailability(scope);
  if (availability !== 'available') {
    return deterministic;
  }

  const api = resolveLanguageModelApi(scope);
  if (!api) return deterministic;

  let session: ChromeLanguageModelSession | null = null;
  try {
    session = await api.create({
      systemPrompt: SCENARIO_SYSTEM_PROMPT,
      ...ENGLISH_IO_OPTIONS,
      temperature: 0,
      topK: 1
    });

    const p1Name = context.partners?.[0]?.name || 'Partner 1';
    const p2Name = context.partners?.[1]?.name || 'Partner 2';
    const userPrompt = `Partners: p1="${p1Name}", p2="${p2Name}". User scenario: "${input.slice(0, 600)}"`;

    const rawResponse = await promptWithTimeout(
      session,
      userPrompt,
      options.timeoutMs ?? ON_DEVICE_AI_TIMEOUT_MS
    );

    const parsedJson = extractJsonObjectFromText(rawResponse);
    if (!parsedJson) {
      return deterministic;
    }

    const validated = validateRawScenarioPatch(parsedJson, context);
    if (validated.ok && validated.snapshot) {
      return validated;
    }

    return deterministic;
  } catch {
    return deterministic;
  } finally {
    try {
      void Promise.resolve(session?.destroy?.()).catch(() => {});
    } catch {
      // Ignore cleanup errors from browser AI session
    }
  }
}

/**
 * Local deterministic expense paste translator.
 */
export function translateExpensePasteLocal(
  input: string,
  options: NlExpensePasteOptions = {}
): NlExpensePasteResult {
  return parseExpensePaste(input, options);
}
