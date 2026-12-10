import { ATO_TAX_CONFIG } from '../config/atoTaxConfig.ts';
import { annualiseAmount } from './calculator.ts';
import { calculateMortgageRateStress } from './mortgage.ts';
import { calculatePropertyPurchasePlan } from './propertyPlanner.ts';
import type {
  AssignedTo,
  AustralianState,
  Expense,
  ExpenseCategory,
  Frequency,
  Partner,
  PropertyBuyerType,
  ScenarioConfigInput,
  ScenarioIncomeOverrides
} from './types.ts';
import type {
  NlExpenseAdjustmentMode,
  NlExpensePasteOptions,
  NlExpensePasteResult,
  NlParseConfidence,
  NlParsedExpenseItem,
  NlPartnerIncomePatch,
  NlScenarioParseContext,
  NlScenarioParseResult,
  RawAiScenarioPatchInput
} from './nlParserTypes.ts';

export const MAX_NL_INPUT_LENGTH = 1500;
export const MAX_PARSED_AMOUNT = 10_000_000;
export const MAX_PARSED_ITEMS = 50;
export const MAX_SALARY_PERCENT = 200;

const VALID_FREQUENCIES: ReadonlySet<Frequency> = new Set([
  'weekly',
  'fortnightly',
  'monthly',
  'annual'
]);

const VALID_CATEGORIES: ReadonlySet<ExpenseCategory> = new Set([
  'Housing',
  'Living',
  'Transport',
  'Personal',
  'Insurance',
  'Debt',
  'Childcare',
  'General'
]);

const VALID_ASSIGNED_TO: ReadonlySet<AssignedTo> = new Set(['shared', 'p1', 'p2']);

const VALID_MODES: ReadonlySet<NlExpenseAdjustmentMode> = new Set([
  'add',
  'increase',
  'decrease',
  'replace'
]);

const CATEGORY_KEYWORDS: ReadonlyArray<{ category: ExpenseCategory; keywords: readonly string[] }> = [
  {
    category: 'Childcare',
    keywords: [
      'childcare',
      'daycare',
      'kindy',
      'kindergarten',
      'preschool',
      'oshc',
      'nanny',
      'babysitter',
      'school fees',
      'tuition',
      'after school'
    ]
  },
  {
    category: 'Housing',
    keywords: [
      'rent',
      'mortgage',
      'home loan',
      'strata',
      'body corp',
      'council rates',
      'water rates',
      'land tax',
      'housing'
    ]
  },
  {
    category: 'Insurance',
    keywords: [
      'insurance',
      'health cover',
      'private health',
      'bupa',
      'medibank',
      'hcf',
      'nib',
      'income protection',
      'ctp',
      'greenslip'
    ]
  },
  {
    category: 'Debt',
    keywords: [
      'car loan',
      'personal loan',
      'credit card',
      'afterpay',
      'zip pay',
      'debt',
      'hecs',
      'repayment',
      'loan'
    ]
  },
  {
    category: 'Transport',
    keywords: [
      'rego',
      'registration',
      'petrol',
      'fuel',
      'opal',
      'myki',
      'go card',
      'toll',
      'tolls',
      'parking',
      'car',
      'mechanic',
      'uber',
      'commute',
      'transport',
      'train',
      'bus'
    ]
  },
  {
    category: 'Living',
    keywords: [
      'groceries',
      'grocery',
      'woolies',
      'woolworths',
      'coles',
      'aldi',
      'food',
      'supermarket',
      'electricity',
      'power',
      'gas',
      'internet',
      'nbn',
      'phone',
      'mobile',
      'utilities',
      'bills',
      'streaming',
      'netflix',
      'spotify',
      'water'
    ]
  },
  {
    category: 'Personal',
    keywords: [
      'gym',
      'fitness',
      'dining',
      'eating out',
      'coffee',
      'takeaway',
      'entertainment',
      'clothes',
      'clothing',
      'medical',
      'dentist',
      'doctor',
      'vet',
      'pet',
      'dog',
      'cat',
      'travel',
      'holiday',
      'fun',
      'discretionary'
    ]
  }
];

interface ParsedAmountToken {
  amount: number;
  frequency: Frequency | null;
  wasDaily: boolean;
  wasQuarterly: boolean;
  daysPerWeek: number | null;
  rawMatch: string;
}

function stripControlChars(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (
      (code >= 0 && code <= 8) ||
      code === 11 ||
      code === 12 ||
      (code >= 14 && code <= 31) ||
      code === 127
    ) {
      out += ' ';
    } else {
      out += value[i];
    }
  }
  return out;
}

function sanitizeInput(raw: string): { text: string; truncated: boolean } {
  if (typeof raw !== 'string') return { text: '', truncated: false };
  const cleaned = stripControlChars(raw)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\r\n?/g, '\n')
    .trim();

  if (cleaned.length > MAX_NL_INPUT_LENGTH) {
    return { text: cleaned.slice(0, MAX_NL_INPUT_LENGTH), truncated: true };
  }
  return { text: cleaned, truncated: false };
}

function toStrictFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function clampAmount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_PARSED_AMOUNT, Math.max(0, Math.round(value * 100) / 100));
}

function parseNumericToken(numStr: string, hasKSuffix: boolean): number | null {
  const normalized = numStr.replace(/,/g, '');
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  const scaled = hasKSuffix ? parsed * 1000 : parsed;
  return clampAmount(scaled);
}

function normalizeFrequencyUnit(unitRaw: string | undefined): {
  frequency: Frequency | null;
  wasDaily: boolean;
  wasQuarterly: boolean;
} {
  if (!unitRaw) return { frequency: null, wasDaily: false, wasQuarterly: false };
  const unit = unitRaw.trim().toLowerCase();

  if (/^(d|day|days|daily)$/.test(unit)) {
    return { frequency: 'weekly', wasDaily: true, wasQuarterly: false };
  }
  if (/^(w|wk|wks|week|weeks|weekly)$/.test(unit)) {
    return { frequency: 'weekly', wasDaily: false, wasQuarterly: false };
  }
  if (/^(fn|f\/n|fortnight|fortnights|fortnightly)$/.test(unit)) {
    return { frequency: 'fortnightly', wasDaily: false, wasQuarterly: false };
  }
  if (/^(m|mo|mos|mth|mths|month|months|monthly)$/.test(unit)) {
    return { frequency: 'monthly', wasDaily: false, wasQuarterly: false };
  }
  if (/^(q|qtr|quarter|quarterly)$/.test(unit)) {
    return { frequency: 'annual', wasDaily: false, wasQuarterly: true };
  }
  if (/^(y|yr|yrs|year|years|yearly|annual|annually|pa|p\.a\.?)$/.test(unit)) {
    return { frequency: 'annual', wasDaily: false, wasQuarterly: false };
  }
  return { frequency: null, wasDaily: false, wasQuarterly: false };
}

function formatFrequencyShort(frequency: Frequency): string {
  switch (frequency) {
    case 'weekly':
      return '/wk';
    case 'fortnightly':
      return '/fn';
    case 'monthly':
      return '/mo';
    case 'annual':
      return '/yr';
  }
}

function formatAudCompact(amount: number): string {
  const rounded = Math.round(amount);
  return `$${rounded.toLocaleString('en-AU')}`;
}

function toTitleCaseLabel(raw: string): string {
  const trimmed = raw
    .replace(/^[-•*:\s]+|[-•*:\s.,;?!]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!trimmed) return 'Expense';
  return trimmed
    .split(' ')
    .map((word) => {
      if (word.length <= 3 && word === word.toUpperCase() && /[A-Z]/.test(word)) {
        return word;
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ')
    .slice(0, 60);
}

/**
 * Infers an Australian household expense category from a free-text label.
 */
export function inferExpenseCategory(label: string): ExpenseCategory {
  const lower = (label || '').toLowerCase();
  for (const group of CATEGORY_KEYWORDS) {
    for (const kw of group.keywords) {
      const pattern = new RegExp(`\\b${escapeRegExp(kw)}\\b`, 'i');
      if (pattern.test(lower)) {
        return group.category;
      }
    }
  }
  return 'General';
}

/**
 * Extracts a dollar/number amount and optional frequency token from a text segment.
 * Prefers explicitly $-prefixed amounts over bare numbers, then frequency-tagged numbers.
 */
function extractAmountAndFrequency(segment: string): ParsedAmountToken | null {
  const pattern =
    /(?<![\d.,$])(-(?=\$|\d))?(\$\s*)?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)(?:([kK])(?![a-zA-Z]))?(?![\d.])(?!\s*%)(?:(?:\s*(?:\/|p\/)\s*|\s+(?:per|a)\s+)(p\.a\.|(?:d|day|days|daily|w|wk|wks|week|weeks|weekly|fn|f\/n|fortnight|fortnights|fortnightly|m|mo|mos|mth|mths|month|months|monthly|q|qtr|quarter|quarterly|y|yr|yrs|year|years|yearly|annual|annually|pa)(?![a-zA-Z]))|\s+(p\.a\.|(?:daily|wk|wks|weekly|fn|f\/n|fortnightly|mo|mos|mth|mths|monthly|qtr|quarterly|yr|yrs|yearly|annual|annually|pa)(?![a-zA-Z])))?/gi;

  interface CandidateMatch {
    hasDollar: boolean;
    hasFrequency: boolean;
    baseAmount: number;
    frequency: Frequency | null;
    wasDaily: boolean;
    wasQuarterly: boolean;
    rawMatch: string;
  }

  let best: CandidateMatch | null = null;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(segment)) !== null) {
    if (match[1]) continue; // Reject unary negative amounts (e.g. -$500/mo, -250/wk)
    const hasDollar = Boolean(match[2]);
    const baseAmount = parseNumericToken(match[3], Boolean(match[4]));
    if (baseAmount === null) continue;

    const unitRaw = match[5] ?? match[6];
    const { frequency, wasDaily, wasQuarterly } = normalizeFrequencyUnit(unitRaw);
    const hasFrequency = frequency !== null;

    const candidate: CandidateMatch = {
      hasDollar,
      hasFrequency,
      baseAmount,
      frequency,
      wasDaily,
      wasQuarterly,
      rawMatch: match[0]
    };

    if (!best) {
      best = candidate;
    } else if (candidate.hasDollar && !best.hasDollar) {
      best = candidate;
    } else if (candidate.hasDollar === best.hasDollar && candidate.hasFrequency && !best.hasFrequency) {
      best = candidate;
    }
  }

  if (!best) return null;

  let finalAmount = best.baseAmount;
  let daysPerWeek: number | null = null;

  if (best.wasDaily) {
    const remainder = segment.replace(best.rawMatch, ' ');
    const daysMatch =
      /\b(?:for\s+)?([1-7])\s*days?(?:(?:\s*\/\s*|\s+(?:per|a)\s+|\s+)(?:w|wk|week))?\b/i.exec(
        remainder
      );
    daysPerWeek = daysMatch ? Number(daysMatch[1]) : 5;
    finalAmount = clampAmount(best.baseAmount * daysPerWeek);
  } else if (best.wasQuarterly) {
    finalAmount = clampAmount(best.baseAmount * 4);
  }

  return {
    amount: finalAmount,
    frequency: best.frequency,
    wasDaily: best.wasDaily,
    wasQuarterly: best.wasQuarterly,
    daysPerWeek,
    rawMatch: best.rawMatch
  };
}

function splitExpenseSegments(text: string): string[] {
  const lines = text
    .split(/\n|;/)
    .map((line) => line.trim())
    .filter(Boolean);

  const segments: string[] = [];
  for (const line of lines) {
    const cleanedLine = line.replace(/^[-•*]\s*/, '').trim();
    if (!cleanedLine) continue;

    // Split on commas ONLY when not between digits (preserves "$1,200")
    const commaParts = cleanedLine.split(/,(?!\d{3}\b)/);
    for (const part of commaParts) {
      const trimmed = part.trim();
      if (trimmed) segments.push(trimmed);
    }
  }
  return segments.slice(0, MAX_PARSED_ITEMS);
}

function detectLeadingPartnerAssignment(
  label: string,
  partners: Partner[]
): { assignedTo: AssignedTo | null; strippedLabel: string } {
  const p1 = partners[0];
  const p2 = partners[1];

  const checks: Array<{ key: AssignedTo; name: string }> = [];
  if (p1?.name?.trim()) checks.push({ key: 'p1', name: p1.name.trim() });
  if (p2?.name?.trim()) checks.push({ key: 'p2', name: p2.name.trim() });
  checks.sort((a, b) => b.name.length - a.name.length);

  for (const entry of checks) {
    const leadingRe = new RegExp(`^${escapeRegExp(entry.name)}(?:'s)?\\s+(.+)$`, 'i');
    const match = leadingRe.exec(label);
    if (match && match[1].trim()) {
      return { assignedTo: entry.key, strippedLabel: match[1].trim() };
    }
  }

  return { assignedTo: null, strippedLabel: label };
}

/**
 * Parses a pasted list of household expenses into structured, validated Expense objects.
 * Example: "Rent 850/wk, groceries 320/wk, car rego 900/yr, NBN internet $89/mth"
 */
export function parseExpensePaste(
  rawInput: string,
  options: NlExpensePasteOptions = {}
): NlExpensePasteResult {
  const { text, truncated } = sanitizeInput(rawInput);
  const warnings: string[] = [];
  if (truncated) {
    warnings.push(`Input truncated to ${MAX_NL_INPUT_LENGTH} characters.`);
  }

  if (!text) {
    return {
      ok: false,
      engine: 'deterministic',
      items: [],
      expenses: [],
      unmatchedLines: [],
      warnings
    };
  }

  const defaultAssigned: AssignedTo = VALID_ASSIGNED_TO.has(options.assignedToDefault ?? 'shared')
    ? (options.assignedToDefault ?? 'shared')
    : 'shared';
  const partners = Array.isArray(options.partners) ? options.partners : [];

  const segments = splitExpenseSegments(text);
  const items: NlParsedExpenseItem[] = [];
  const unmatchedLines: string[] = [];

  for (const segment of segments) {
    const token = extractAmountAndFrequency(segment);
    if (!token || token.amount <= 0) {
      unmatchedLines.push(segment);
      continue;
    }

    let rawLabel = segment
      .replace(token.rawMatch, ' ')
      .replace(/\b(?:for\s+)?[1-7]\s*days?(?:(?:\s*\/\s*|\s+(?:per|a)\s+|\s+)(?:w|wk|week))?\b/gi, ' ')
      .replace(/\b(?:costs?|is|at|of|about|around)\b/gi, ' ')
      .replace(/[:=-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    let assignedTo: AssignedTo = defaultAssigned;
    if (rawLabel && partners.length > 0) {
      const detected = detectLeadingPartnerAssignment(rawLabel, partners);
      if (detected.assignedTo) {
        assignedTo = detected.assignedTo;
        rawLabel = detected.strippedLabel;
      }
    }

    const label = toTitleCaseLabel(rawLabel);
    const frequency: Frequency = token.frequency ?? 'monthly';
    const category = inferExpenseCategory(label);

    if (!token.frequency) {
      warnings.push(`Assumed monthly frequency for "${label}" (${formatAudCompact(token.amount)}/mo).`);
    }
    if (token.wasDaily && token.daysPerWeek !== null) {
      const dailyRate = Math.round(token.amount / token.daysPerWeek);
      warnings.push(
        `Converted "${label}" daily rate (${formatAudCompact(dailyRate)}/day × ${token.daysPerWeek} days = ${formatAudCompact(token.amount)}/wk).`
      );
    }
    if (token.wasQuarterly) {
      warnings.push(
        `Converted "${label}" quarterly amount to annual (${formatAudCompact(token.amount)}/yr).`
      );
    }

    items.push({
      label,
      amount: token.amount,
      frequency,
      category,
      assignedTo,
      mode: 'add',
      sourceText: segment
    });
  }

  const expenses: Expense[] = items.map((item, idx) => ({
    id: `nl-exp-${idx + 1}-${item.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20)}`,
    label: item.label,
    amount: item.amount,
    frequency: item.frequency,
    assignedTo: item.assignedTo,
    category: item.category
  }));

  return {
    ok: items.length > 0,
    engine: 'deterministic',
    items,
    expenses,
    unmatchedLines,
    warnings
  };
}

function splitScenarioClauses(text: string): string[] {
  const cleaned = text
    .replace(/^(?:what\s+if|suppose|imagine|scenario\s*:|test\s*:)\s+/i, '')
    .replace(/\?+$/g, '')
    .trim();

  if (!cleaned) return [];

  const rawParts = cleaned.split(
    /\s*(?:\n|;|\band\b|\bplus\b|\bwhile\b|\balso\b|,(?!\d{3}\b))\s*/i
  );

  return rawParts
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, MAX_PARSED_ITEMS);
}

function resolvePartnerKeys(
  clause: string,
  partners: Partner[],
  fallbackKeys?: Array<'p1' | 'p2'> | null
): { keys: Array<'p1' | 'p2'>; defaulted: boolean; explicit: boolean } {
  const lower = clause.toLowerCase();

  if (/\b(?:both|we\s+both|both\s+of\s+us|both\s+partners)\b/i.test(lower)) {
    return {
      keys: partners.length >= 2 ? ['p1', 'p2'] : ['p1'],
      defaulted: false,
      explicit: true
    };
  }

  const matched: Array<'p1' | 'p2'> = [];
  const namedEntries: Array<{ key: 'p1' | 'p2'; name: string }> = [];
  const p1Name = partners[0]?.name?.trim();
  const p2Name = partners[1]?.name?.trim();

  if (p1Name) namedEntries.push({ key: 'p1', name: p1Name });
  if (p2Name) namedEntries.push({ key: 'p2', name: p2Name });
  namedEntries.sort((a, b) => b.name.length - a.name.length);

  let remainingClause = clause;
  for (const entry of namedEntries) {
    const nameRe = new RegExp(`(?<![a-zA-Z0-9])${escapeRegExp(entry.name)}(?![a-zA-Z0-9])`, 'i');
    if (nameRe.test(remainingClause)) {
      matched.push(entry.key);
      remainingClause = remainingClause.replace(nameRe, ' ');
    }
  }

  if (/\b(?:p1|partner\s*1|first\s+partner)\b/i.test(lower) && !matched.includes('p1')) {
    matched.push('p1');
  }
  if (/\b(?:p2|partner\s*2|second\s+partner)\b/i.test(lower) && !matched.includes('p2')) {
    matched.push('p2');
  }

  if (matched.length > 0) {
    return { keys: matched, defaulted: false, explicit: true };
  }

  if (fallbackKeys && fallbackKeys.length > 0) {
    return { keys: [...fallbackKeys], defaulted: false, explicit: false };
  }

  return { keys: ['p1'], defaulted: true, explicit: false };
}

function getPartnerAnnualSalary(partner: Partner | undefined): number {
  if (!partner) return 0;
  return annualiseAmount(partner.salary, partner.salaryFrequency);
}

function getPartnerByKey(partners: Partner[], key: 'p1' | 'p2'): Partner | undefined {
  return key === 'p1' ? partners[0] : partners[1];
}

function parseIncomeClause(
  clause: string,
  partners: Partner[],
  warnings: string[],
  fallbackKeys?: Array<'p1' | 'p2'> | null
): NlPartnerIncomePatch[] | null {
  const lower = clause.toLowerCase();

  // Guard: ignore clauses that are clearly about expenses (e.g. "$140/day childcare for 3 days")
  const hasDollarAmount = /\$\s*\d|\b\d+(?:\.\d+)?\s*k\b/i.test(clause);
  const looksLikeExpense =
    /\b(?:childcare|daycare|rent|mortgage|groceries|rego|insurance|utilities|bills|gym|loan|internet|petrol|fuel|dining|school|repayments?|interest\s+rates?)\b/i.test(
      lower
    );
  const looksLikeSavings = /\b(?:savings?\s+(?:target|goal)|save\s+\$?\d)\b/i.test(lower);
  if (looksLikeExpense || looksLikeSavings) {
    return null;
  }

  const { keys, defaulted } = resolvePartnerKeys(clause, partners, fallbackKeys);

  // 1. Unpaid parental leave / half pay / stops working / sabbatical / 0 income
  if (
    /\b(?:unpaid\s+(?:leave|parental\s+leave|mat(?:ernity)?\s+leave)|half\s+pay|stops?\s+working|quits?|resigns?|zero\s+income|no\s+income|sabbatical|career\s+break|parental\s+leave|maternity\s+leave|paternity\s+leave)\b/i.test(
      lower
    )
  ) {
    const isHalfPay = /\b(?:half\s+pay|50%)\b/i.test(lower);
    const pct = isHalfPay ? 50 : 0;
    const label = isHalfPay ? '50% pay (leave)' : '0% income (leave)';
    if (defaulted && partners[0]?.name) {
      warnings.push(`No partner named in "${clause}"; applied to ${partners[0].name}.`);
    }
    return keys.map((key) => {
      const partner = getPartnerByKey(partners, key);
      const name = partner?.name || (key === 'p1' ? 'Partner 1' : 'Partner 2');
      return {
        partnerKey: key,
        partnerName: name,
        salary: null,
        salaryPercent: pct,
        summary: `${name}: ${label}`
      };
    });
  }

  // 2. Days per week (e.g., "drops to 3 days a week", "works 4 days/wk")
  const daysMatch =
    /\b(?:to\s+|works?\s+|working\s+|drops?\s+to\s+|goes?\s+to\s+|cuts?\s+to\s+)?([1-5](?:\.5)?)\s*days?(?:(?:\s*\/\s*|\s+(?:per|a)\s+|\s+)(?:w|wk|week))?\b/i.exec(
      clause
    );
  if (daysMatch && !hasDollarAmount) {
    const days = Number(daysMatch[1]);
    if (Number.isFinite(days) && days >= 0.5 && days <= 5) {
      const pct = Math.round((days / 5) * 100);
      if (defaulted && partners[0]?.name) {
        warnings.push(`No partner named in "${clause}"; applied to ${partners[0].name}.`);
      }
      return keys.map((key) => {
        const partner = getPartnerByKey(partners, key);
        const name = partner?.name || (key === 'p1' ? 'Partner 1' : 'Partner 2');
        return {
          partnerKey: key,
          partnerName: name,
          salary: null,
          salaryPercent: pct,
          summary: `${name}: ${pct}% FTE (${days} days/wk)`
        };
      });
    }
  }

  // 3. Explicit FTE (e.g., "0.6 FTE", "0.8fte")
  const fteMatch = /\b(0?\.\d+|1(?:\.0)?)\s*fte\b/i.exec(clause);
  if (fteMatch) {
    const fte = Number(fteMatch[1]);
    if (Number.isFinite(fte) && fte >= 0 && fte <= 2) {
      const pct = Math.round(fte * 100);
      if (defaulted && partners[0]?.name) {
        warnings.push(`No partner named in "${clause}"; applied to ${partners[0].name}.`);
      }
      return keys.map((key) => {
        const partner = getPartnerByKey(partners, key);
        const name = partner?.name || (key === 'p1' ? 'Partner 1' : 'Partner 2');
        return {
          partnerKey: key,
          partnerName: name,
          salary: null,
          salaryPercent: pct,
          summary: `${name}: ${pct}% FTE`
        };
      });
    }
  }

  // 4. Part-time / full-time shorthand
  if (/\b(?:part[\s-]?time)\b/i.test(lower) && !hasDollarAmount) {
    if (defaulted && partners[0]?.name) {
      warnings.push(`No partner named in "${clause}"; applied to ${partners[0].name}.`);
    }
    warnings.push('Assumed 60% FTE (3 days/week) for "part-time".');
    return keys.map((key) => {
      const partner = getPartnerByKey(partners, key);
      const name = partner?.name || (key === 'p1' ? 'Partner 1' : 'Partner 2');
      return {
        partnerKey: key,
        partnerName: name,
        salary: null,
        salaryPercent: 60,
        summary: `${name}: 60% FTE (part-time)`
      };
    });
  }

  if (/\b(?:full[\s-]?time)\b/i.test(lower) && !hasDollarAmount) {
    if (defaulted && partners[0]?.name) {
      warnings.push(`No partner named in "${clause}"; applied to ${partners[0].name}.`);
    }
    return keys.map((key) => {
      const partner = getPartnerByKey(partners, key);
      const name = partner?.name || (key === 'p1' ? 'Partner 1' : 'Partner 2');
      return {
        partnerKey: key,
        partnerName: name,
        salary: null,
        salaryPercent: 100,
        summary: `${name}: 100% FTE (full-time)`
      };
    });
  }

  // 5. Percentage pay rise or pay cut (e.g., "10% raise", "5% pay cut")
  const pctChangeMatch =
    /\b(\d{1,3}(?:\.\d+)?)\s*%\s*(raise|pay\s*rise|increase|boost|bump|promotion|pay\s*cut|cut|drop|reduction|decrease)\b/i.exec(
      clause
    ) ||
    /\b(raise|pay\s*rise|increase|pay\s*cut|cut|drop|reduction|decrease)\s+(?:of\s+|by\s+)?(\d{1,3}(?:\.\d+)?)\s*%/i.exec(
      clause
    );
  if (pctChangeMatch) {
    const firstIsNum = /^\d/.test(pctChangeMatch[1]);
    const pctVal = Number(firstIsNum ? pctChangeMatch[1] : pctChangeMatch[2]);
    const verb = (firstIsNum ? pctChangeMatch[2] : pctChangeMatch[1]).toLowerCase();
    const isCut = /cut|drop|reduction|decrease/.test(verb);
    if (Number.isFinite(pctVal) && pctVal > 0 && pctVal <= 100) {
      const targetPct = Math.min(MAX_SALARY_PERCENT, Math.max(0, Math.round(isCut ? 100 - pctVal : 100 + pctVal)));
      if (defaulted && partners[0]?.name) {
        warnings.push(`No partner named in "${clause}"; applied to ${partners[0].name}.`);
      }
      return keys.map((key) => {
        const partner = getPartnerByKey(partners, key);
        const name = partner?.name || (key === 'p1' ? 'Partner 1' : 'Partner 2');
        return {
          partnerKey: key,
          partnerName: name,
          salary: null,
          salaryPercent: targetPct,
          summary: `${name}: ${isCut ? '-' : '+'}${pctVal}% salary (${targetPct}%)`
        };
      });
    }
  }

  // 6. Dollar raise / pay cut (e.g., "gets a $15k raise", "pay cut of $10,000")
  const isRaiseVerb = /\b(?:raise|pay\s*rise|pay\s*increase|salary\s+increase|bump|promotion|more\s+per\s+year)\b/i.test(
    lower
  );
  const isCutVerb = /\b(?:pay\s*cut|salary\s+cut|salary\s+drop|less\s+per\s+year|pay\s+reduction)\b/i.test(
    lower
  );
  if (isRaiseVerb || isCutVerb) {
    const token = extractAmountAndFrequency(clause);
    if (token && token.amount > 0) {
      const deltaAnnual = annualiseAmount(token.amount, token.frequency ?? 'annual');
      if (defaulted && partners[0]?.name) {
        warnings.push(`No partner named in "${clause}"; applied to ${partners[0].name}.`);
      }
      return keys.map((key) => {
        const partner = getPartnerByKey(partners, key);
        const name = partner?.name || (key === 'p1' ? 'Partner 1' : 'Partner 2');
        const baseAnnual = getPartnerAnnualSalary(partner);
        const nextAnnual = clampAmount(isCutVerb ? Math.max(0, baseAnnual - deltaAnnual) : baseAnnual + deltaAnnual);
        return {
          partnerKey: key,
          partnerName: name,
          salary: nextAnnual,
          salaryPercent: 100,
          summary: `${name}: ${isCutVerb ? '-' : '+'}${formatAudCompact(deltaAnnual)}/yr (${formatAudCompact(nextAnnual)}/yr)`
        };
      });
    }
  }

  // 7. Explicit absolute salary (e.g., "Alex earns $140k", "Sam salary $120,000", "new job at $135k")
  if (/\b(?:earns?|salary|income|makes?|paid|new\s+job|offer\s+of|job\s+at)\b/i.test(lower)) {
    const token = extractAmountAndFrequency(clause);
    if (token && token.amount > 0) {
      const annualSalary = clampAmount(annualiseAmount(token.amount, token.frequency ?? 'annual'));
      if (defaulted && partners[0]?.name) {
        warnings.push(`No partner named in "${clause}"; applied to ${partners[0].name}.`);
      }
      return keys.map((key) => {
        const partner = getPartnerByKey(partners, key);
        const name = partner?.name || (key === 'p1' ? 'Partner 1' : 'Partner 2');
        return {
          partnerKey: key,
          partnerName: name,
          salary: annualSalary,
          salaryPercent: 100,
          summary: `${name}: ${formatAudCompact(annualSalary)}/yr salary`
        };
      });
    }
  }

  return null;
}

function parseSavingsTargetClause(clause: string): number | null {
  const lower = clause.toLowerCase();
  if (!/\b(?:savings?\s+(?:target|goal)|save\s+(?:\$?\d|about|around)|target\s+saving)\b/i.test(lower)) {
    return null;
  }
  const token = extractAmountAndFrequency(clause);
  if (!token || token.amount <= 0) return null;

  const freq = token.frequency ?? 'monthly';
  const monthly = annualiseAmount(token.amount, freq) / 12;
  return clampAmount(monthly);
}

function parseExpenseClause(
  clause: string,
  partners: Partner[],
  warnings: string[]
): NlParsedExpenseItem | null {
  const token = extractAmountAndFrequency(clause);
  if (!token || token.amount <= 0) return null;

  const lower = clause.toLowerCase();
  let mode: NlExpenseAdjustmentMode = 'add';

  if (/\b(?:goes?\s+up|increases?|rises?|jumps?|higher|up\s+by|more\s+for)\b/i.test(lower)) {
    mode = 'increase';
  } else if (/\b(?:goes?\s+down|decreases?|drops?\s+by|cuts?|reduces?|saves?\s+on|down\s+by|cheaper\s+by)\b/i.test(lower)) {
    mode = 'decrease';
  } else if (/\b(?:becomes?|changes?\s+to|sets?\s+to|replaces?\s+with)\b/i.test(lower)) {
    mode = 'replace';
  }

  let rawLabel = clause
    .replace(token.rawMatch, ' ')
    .replace(/\b(?:for\s+)?[1-7]\s*days?(?:(?:\s*\/\s*|\s+(?:per|a)\s+|\s+)(?:w|wk|week))?\b/gi, ' ')
    .replace(
      /\b(?:add|new|extra|costs?|costing|goes?\s+up|increases?|rises?|jumps?|higher|goes?\s+down|decreases?|drops?|cuts?|reduces?|cheaper|becomes?|changes?\s+to|sets?\s+to|replaces?|with|by|to|of|at|is|are|for|we|our|my|the|a|an)\b/gi,
      ' '
    )
    .replace(/[:=-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  let assignedTo: AssignedTo = 'shared';
  if (rawLabel && partners.length > 0) {
    const detected = detectLeadingPartnerAssignment(rawLabel, partners);
    if (detected.assignedTo) {
      assignedTo = detected.assignedTo;
      rawLabel = detected.strippedLabel;
    }
  }

  const label = toTitleCaseLabel(rawLabel);
  const frequency: Frequency = token.frequency ?? 'monthly';
  const category = inferExpenseCategory(label);

  if (!token.frequency) {
    warnings.push(`Assumed monthly frequency for "${label}" (${formatAudCompact(token.amount)}/mo).`);
  }
  if (token.wasDaily && token.daysPerWeek !== null) {
    const dailyRate = Math.round(token.amount / token.daysPerWeek);
    warnings.push(
      `Converted "${label}" daily rate (${formatAudCompact(dailyRate)}/day × ${token.daysPerWeek} days = ${formatAudCompact(token.amount)}/wk).`
    );
  }
  if (token.wasQuarterly) {
    warnings.push(
      `Converted "${label}" quarterly amount to annual (${formatAudCompact(token.amount)}/yr).`
    );
  }

  return {
    label,
    amount: token.amount,
    frequency,
    category,
    assignedTo,
    mode,
    sourceText: clause
  };
}

function findMatchingExpenseIndex(expenses: Expense[], item: NlParsedExpenseItem): number {
  const needle = item.label.trim().toLowerCase();
  if (!needle) return -1;

  const exactIdx = expenses.findIndex((e) => e.label.trim().toLowerCase() === needle);
  if (exactIdx !== -1) return exactIdx;

  const partialIdx = expenses.findIndex((e) => {
    const existingLabel = e.label.trim().toLowerCase();
    if (!existingLabel) return false;
    return existingLabel.includes(needle) || needle.includes(existingLabel);
  });
  if (partialIdx !== -1) return partialIdx;

  if (item.category !== 'General') {
    const catIdx = expenses.findIndex((e) => e.category === item.category);
    if (catIdx !== -1) return catIdx;
  }

  return -1;
}

function convertAmountBetweenFrequencies(
  amount: number,
  fromFrequency: Frequency | string,
  toFrequency: Frequency | string
): number {
  const annual = annualiseAmount(amount, fromFrequency);
  switch (toFrequency) {
    case 'weekly':
      return clampAmount(annual / 52);
    case 'fortnightly':
      return clampAmount(annual / 26);
    case 'monthly':
      return clampAmount(annual / 12);
    case 'annual':
    default:
      return clampAmount(annual);
  }
}

function applyExpenseAdjustmentsToList(
  baseExpenses: Expense[],
  adjustments: NlParsedExpenseItem[]
): Expense[] {
  const cloned: Expense[] = baseExpenses.map((e) => ({ ...e }));

  adjustments.forEach((adj, idx) => {
    if (adj.mode === 'add') {
      cloned.push({
        id: `nl-scen-exp-${idx + 1}-${adj.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20)}`,
        label: adj.label,
        amount: adj.amount,
        frequency: adj.frequency,
        assignedTo: adj.assignedTo,
        category: adj.category
      });
      return;
    }

    const matchIdx = findMatchingExpenseIndex(cloned, adj);
    if (matchIdx === -1) {
      if (adj.mode !== 'decrease') {
        cloned.push({
          id: `nl-scen-exp-${idx + 1}-${adj.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20)}`,
          label: adj.label,
          amount: adj.amount,
          frequency: adj.frequency,
          assignedTo: adj.assignedTo,
          category: adj.category
        });
      }
      return;
    }

    const existing = cloned[matchIdx];
    const deltaInExistingFreq = convertAmountBetweenFrequencies(
      adj.amount,
      adj.frequency,
      existing.frequency
    );

    const existingAmount = Number.isFinite(existing.amount) ? Math.max(0, existing.amount) : 0;

    if (adj.mode === 'increase') {
      cloned[matchIdx] = {
        ...existing,
        amount: clampAmount(existingAmount + deltaInExistingFreq)
      };
    } else if (adj.mode === 'decrease') {
      cloned[matchIdx] = {
        ...existing,
        amount: clampAmount(Math.max(0, existingAmount - deltaInExistingFreq))
      };
    } else if (adj.mode === 'replace') {
      cloned[matchIdx] = {
        ...existing,
        amount: adj.amount,
        frequency: adj.frequency
      };
    }
  });

  return cloned;
}

function buildExpenseSummaryChip(item: NlParsedExpenseItem): string {
  const amt = `${formatAudCompact(item.amount)}${formatFrequencyShort(item.frequency)}`;
  switch (item.mode) {
    case 'increase':
      return `Increase ${item.label}: +${amt}`;
    case 'decrease':
      return `Reduce ${item.label}: -${amt}`;
    case 'replace':
      return `Set ${item.label}: ${amt}`;
    case 'add':
    default:
      return `Add ${item.label}: ${amt}`;
  }
}

function buildScenarioName(detectedChanges: string[]): string {
  if (detectedChanges.length === 0) return 'Custom Scenario';
  const joined = detectedChanges.slice(0, 2).join(' + ');
  return joined.length > 56 ? `${joined.slice(0, 53)}...` : joined;
}

function buildSnapshotFromPatches(
  context: NlScenarioParseContext,
  scenarioName: string,
  incomePatches: NlPartnerIncomePatch[],
  expenseAdjustments: NlParsedExpenseItem[],
  savingsTargetMonthly: number | null
): ScenarioConfigInput {
  const incomeOverrides: ScenarioIncomeOverrides = {
    p1: { salary: null, salaryPercent: 100 },
    p2: { salary: null, salaryPercent: 100 }
  };

  for (const patch of incomePatches) {
    incomeOverrides[patch.partnerKey] = {
      salary: patch.salary,
      salaryPercent: patch.salaryPercent,
      ...(patch.salarySacrificeAnnual !== undefined
        ? { salarySacrificeAnnual: patch.salarySacrificeAnnual }
        : {}),
      ...(patch.hasHecsHelpDebt !== undefined
        ? { hasHecsHelpDebt: patch.hasHecsHelpDebt }
        : {})
    };
  }

  const expensesOverride =
    expenseAdjustments.length > 0
      ? applyExpenseAdjustmentsToList(context.expenses, expenseAdjustments)
      : null;

  return {
    name: scenarioName,
    presetKey: 'nl-custom',
    incomeOverrides,
    expensesOverride,
    savingsTargetMonthly: savingsTargetMonthly ?? context.savingsTargetMonthly
  };
}

function mergePartnerIncomePatch(
  map: Map<'p1' | 'p2', NlPartnerIncomePatch>,
  incoming: NlPartnerIncomePatch
): void {
  const existing = map.get(incoming.partnerKey);
  if (!existing) {
    map.set(incoming.partnerKey, incoming);
    return;
  }

  const mergedSalary = incoming.salary !== null ? incoming.salary : existing.salary;
  const mergedPercent =
    incoming.salary !== null
      ? 100
      : incoming.salaryPercent !== 100
        ? incoming.salaryPercent
        : existing.salaryPercent;

  map.set(incoming.partnerKey, {
    partnerKey: existing.partnerKey,
    partnerName: existing.partnerName,
    salary: mergedSalary,
    salaryPercent: mergedPercent,
    salarySacrificeAnnual:
      incoming.salarySacrificeAnnual !== undefined
        ? incoming.salarySacrificeAnnual
        : existing.salarySacrificeAnnual,
    hasHecsHelpDebt:
      incoming.hasHecsHelpDebt !== undefined ? incoming.hasHecsHelpDebt : existing.hasHecsHelpDebt,
    summary: `${existing.summary} · ${incoming.summary.replace(
      new RegExp(`^${escapeRegExp(existing.partnerName)}:\\s*`, 'i'),
      ''
    )}`
  });
}

function isSuperSacrificeClause(clause: string): boolean {
  return /\b(?:salary\s+sacrific(?:e|es|ing|ed)|sal\s*sac|pre-?tax\s+super|extra\s+super|into\s+super|to\s+super|super\s+sacrific(?:e|es|ing|ed)|super\s+contribution)\b/i.test(
    clause
  );
}

function parseSuperSacrificeClause(
  clause: string,
  partners: Partner[],
  warnings: string[],
  fallbackKeys?: Array<'p1' | 'p2'> | null
): NlPartnerIncomePatch[] | null {
  if (!isSuperSacrificeClause(clause)) return null;
  // Reject unary negative amounts (e.g., "-$10k", "-500/mo") while allowing separator hyphens (" - $500")
  if (/(?<![\d.,$a-zA-Z])-(?=\$|\d)/.test(clause)) return null;

  const lower = clause.toLowerCase();
  const { keys, defaulted } = resolvePartnerKeys(clause, partners, fallbackKeys);

  const isZero =
    /\b(?:stop|stops|stopped|remove|removes|removed|no|zero|clear|clears|cleared|pause|pauses|paused|cancel|cancels|cancelled|canceled|end|ends|ended)\s+(?:salary\s+sacrific(?:e|es|ing|ed)|sal\s*sac|pre-?tax\s+super|extra\s+super|super\s+sacrific(?:e|es|ing|ed)|super\s+contributions?)\b/i.test(
      lower
    ) ||
    /\b(?:salary\s+sacrific(?:e|es|ing)|sal\s*sac|pre-?tax\s+super|super\s+sacrific(?:e|es|ing)|super\s+contributions?|super)\s+(?:to\s+|at\s+)?\$?\s*0(?:\.0+)?\b/i.test(
      lower
    ) ||
    /(?<![\d.,$-])\$?\s*0(?:\.0+)?\s+(?:into|to)\s+super\b/i.test(lower);

  let annualAmount: number | null = null;
  if (isZero) {
    annualAmount = 0;
  } else {
    const token = extractAmountAndFrequency(clause);
    if (!token || token.amount <= 0) return null;
    annualAmount = clampAmount(annualiseAmount(token.amount, token.frequency ?? 'annual'));
  }

  if (defaulted && partners[0]?.name) {
    warnings.push(`No partner named in "${clause}"; applied to ${partners[0].name}.`);
  }

  if (annualAmount > ATO_TAX_CONFIG.superConcessionalCapAnnual) {
    warnings.push(
      `Salary sacrifice of ${formatAudCompact(annualAmount)}/yr exceeds the ${ATO_TAX_CONFIG.financialYearLabel} ${formatAudCompact(ATO_TAX_CONFIG.superConcessionalCapAnnual)} concessional super cap (excluding employer SG).`
    );
  }

  return keys.map((key) => {
    const partner = getPartnerByKey(partners, key);
    const name = partner?.name || (key === 'p1' ? 'Partner 1' : 'Partner 2');
    return {
      partnerKey: key,
      partnerName: name,
      salary: null,
      salaryPercent: 100,
      salarySacrificeAnnual: annualAmount,
      summary:
        annualAmount === 0
          ? `${name}: $0/yr salary sacrifice`
          : `${name}: ${formatAudCompact(annualAmount)}/yr super sacrifice`
    };
  });
}

function isHecsToggleClause(clause: string): boolean {
  return /\b(?:hecs|help\s+debt|hecs\s*\/\s*help|student\s+debt|study\s+loan)\b/i.test(clause);
}

function parseHecsToggleClause(
  clause: string,
  partners: Partner[],
  warnings: string[],
  fallbackKeys?: Array<'p1' | 'p2'> | null
): NlPartnerIncomePatch[] | null {
  if (!isHecsToggleClause(clause)) return null;
  const lower = clause.toLowerCase();

  // Do not hijack explicit dollar or frequency expense clauses (e.g., "HECS voluntary repayment $500/mo" or "500/mo")
  const clauseWithoutPartnerTokens = clause.replace(/\b(?:partner\s*[12]|p[12])\b/gi, ' ');
  const hasExplicitExpenseAmount =
    /\$\s*\d|\b\d+(?:\.\d+)?\s*k\b/i.test(clause) ||
    /(?<![a-zA-Z\d])\d[\d,]*(?:\.\d+)?\s*(?:\/\s*|p\/\s*|per\s+|a\s+)(?:d|day|days|daily|w|wk|wks|week|weeks|weekly|fn|f\/n|fortnight|fortnights|fortnightly|m|mo|mos|mth|mths|month|months|monthly|q|qtr|quarter|quarterly|y|yr|yrs|year|years|yearly|annual|annually|pa|p\.a\.?)\b/i.test(
      clauseWithoutPartnerTokens
    );
  if (hasExplicitExpenseAmount) {
    return null;
  }

  const turnsOff =
    /\b(?:pay(?:s|ed|ing)?\s+off|paid\s+off|clear(?:s|ed|ing)?|no\s+(?:more\s+|longer\s+(?:has|have|on)\s+)?|without|remove(?:s|d)?|finish(?:es|ed)?|zero|turn(?:s)?\s+off|disable(?:s|d)?|(?:doesn['']?t|does\s+not|don['']?t|do\s+not|not)\s+(?:have|has)|(?:is|are)\s+off)\b/i.test(
      lower
    );
  const turnsOn =
    /\b(?:has|have|with|add(?:s|ed)?|turn(?:s)?\s+on|enable(?:s|d)?|starts?|includes?|with\s+a)\b/i.test(
      lower
    );

  if (!turnsOff && !turnsOn) return null;

  const hasHecsHelpDebt = !turnsOff;
  const { keys, defaulted } = resolvePartnerKeys(clause, partners, fallbackKeys);
  if (defaulted && partners[0]?.name) {
    warnings.push(`No partner named in "${clause}"; applied to ${partners[0].name}.`);
  }

  return keys.map((key) => {
    const partner = getPartnerByKey(partners, key);
    const name = partner?.name || (key === 'p1' ? 'Partner 1' : 'Partner 2');
    return {
      partnerKey: key,
      partnerName: name,
      salary: null,
      salaryPercent: 100,
      hasHecsHelpDebt,
      summary: hasHecsHelpDebt ? `${name}: HECS/HELP enabled` : `${name}: HECS/HELP paid off`
    };
  });
}

function parseCompactAudAmount(clause: string): number | null {
  const mMatch = /(?<![a-zA-Z0-9.,$-])(?:\$\s*)?(\d{1,3}(?:\.\d{1,2})?)\s*[mM](?![a-zA-Z])/.exec(
    clause
  );
  if (mMatch) {
    const val = Number(mMatch[1]) * 1_000_000;
    if (Number.isFinite(val) && val > 0) return clampAmount(val);
  }
  const kMatch = /(?<![a-zA-Z0-9.,$-])(?:\$\s*)?(\d{1,4}(?:\.\d{1,2})?)\s*[kK](?![a-zA-Z])/.exec(
    clause
  );
  if (kMatch) {
    const val = Number(kMatch[1]) * 1000;
    if (Number.isFinite(val) && val > 0) return clampAmount(val);
  }
  const fullMatch = /(?<![-\d.,$])\$\s*(\d{1,3}(?:,\d{3})+|\d{5,8})(?:\.\d{1,2})?/.exec(clause);
  if (fullMatch) {
    const val = Number(fullMatch[1].replace(/,/g, ''));
    if (Number.isFinite(val) && val > 0) return clampAmount(val);
  }
  return null;
}

function isMortgageRateClause(clause: string): boolean {
  return /\b(?:interest\s+rates?|mortgage\s+rates?|home\s+loan\s+rates?|rate\s+hike|rates?\s+(?:rise|jump|go\s+up|increase|hike))\b/i.test(
    clause
  );
}

function parseMortgageRateHikeClause(
  clause: string,
  warnings: string[]
): NlParsedExpenseItem | null {
  if (!isMortgageRateClause(clause)) return null;
  const lower = clause.toLowerCase();

  // Guard: do not misparse rate cuts/drops as rate hikes
  if (
    /\b(?:drop|drops|dropped|fall|falls|fell|cut|cuts|decrease|decreases|decreased|lower|go\s+down|goes\s+down|reduce|reduces|reduced)\b/i.test(
      lower
    )
  ) {
    return null;
  }

  const pctMatch = /(?<![-\d.])(?:\+\s*)?(\d{1,2}(?:\.\d{1,2})?)\s*%/.exec(clause);
  if (!pctMatch) return null;

  const hikePercent = Number(pctMatch[1]);
  if (!Number.isFinite(hikePercent) || hikePercent <= 0 || hikePercent > 10) return null;

  const explicitBalance = parseCompactAudAmount(clause);
  const loanBalance = explicitBalance && explicitBalance >= 10_000 ? explicitBalance : 650_000;

  const stress = calculateMortgageRateStress({
    loanBalance,
    currentRatePercent: 6.25,
    rateHikePercent: hikePercent,
    remainingYears: 25
  });
  const monthlyShock = Math.round(stress.monthlyIncrease);
  if (monthlyShock <= 0) return null;

  if (!explicitBalance || explicitBalance < 10_000) {
    warnings.push(
      `Assumed $650,000 mortgage balance at 6.25% (25 yrs) for +${hikePercent.toFixed(2)}% rate hike.`
    );
  } else {
    warnings.push(
      `Calculated +${hikePercent.toFixed(2)}% rate hike on ${formatAudCompact(loanBalance)} loan (6.25% base, 25 yrs).`
    );
  }

  return {
    label: `Mortgage Rate Hike (+${hikePercent.toFixed(2)}%)`,
    amount: monthlyShock,
    frequency: 'monthly',
    category: 'Housing',
    assignedTo: 'shared',
    mode: 'add',
    sourceText: clause
  };
}

const AU_STATE_PATTERN = /\b(NSW|VIC|QLD|WA|SA|TAS|ACT|NT)\b/i;

function parsePropertyPurchaseClause(
  clause: string,
  context: NlScenarioParseContext,
  warnings: string[]
): NlParsedExpenseItem | null {
  const lower = clause.toLowerCase();
  const mentionsProperty =
    /\b(?:buy(?:ing)?|purchase|purchasing|first\s+home|investment\s+property)\b/i.test(lower) &&
    /\b(?:house|home|property|apartment|unit|townhouse|place|flat)\b/i.test(lower);
  if (!mentionsProperty) return null;

  const propertyPrice = parseCompactAudAmount(clause);
  if (!propertyPrice || propertyPrice < 100_000) return null;

  const stateMatch = AU_STATE_PATTERN.exec(clause);
  const state = (stateMatch ? stateMatch[1].toUpperCase() : 'NSW') as AustralianState;

  const depMatch = /(?<![-\d.])(\d{1,2})\s*%\s*(?:deposit|dep|down)\b/i.exec(clause);
  const depositPercent = depMatch ? Math.min(80, Math.max(5, Number(depMatch[1]))) : 20;

  let buyerType: PropertyBuyerType = 'owner_occupier';
  if (/\b(?:first\s+home|fhb)\b/i.test(lower)) {
    buyerType = 'first_home';
  } else if (/\b(?:investment|investor)\b/i.test(lower)) {
    buyerType = 'investor';
  }

  const plan = calculatePropertyPurchasePlan({
    state,
    buyerType,
    propertyType: 'established',
    propertyPrice,
    depositPercent,
    cashSaved: 0,
    interestRatePercent: 6.25,
    loanTermYears: 30,
    upfrontPurchaseCosts: 4000,
    useFirstHomeGuarantee: buyerType === 'first_home' && depositPercent < 20,
    baselineNetCashflowMonthly: 0,
    savingsTargetMonthly: context.savingsTargetMonthly,
    baselineExpenses: context.expenses
  });

  const monthlyRepayment = Math.round(plan.monthlyRepayment);
  if (monthlyRepayment <= 0) return null;

  if (!stateMatch) {
    warnings.push(`Assumed NSW stamp duty rules for ${formatAudCompact(propertyPrice)} property.`);
  }
  if (!depMatch) {
    warnings.push('Assumed 20% deposit at 6.25% P&I over 30 years.');
  }

  const priceLabel =
    propertyPrice >= 1_000_000
      ? `$${(propertyPrice / 1_000_000).toFixed(2).replace(/\.00$/, '')}m`
      : `$${Math.round(propertyPrice / 1000)}k`;

  warnings.push(
    `Estimated ${state} stamp duty: ${formatAudCompact(plan.stampDuty.dutyPayable)} · Total upfront cash needed: ${formatAudCompact(plan.totalUpfrontCashNeeded)} (6.25%, 30 yrs).`
  );

  return {
    label:
      buyerType === 'investor'
        ? `Investment Mortgage (${state} ${priceLabel})`
        : `Property Mortgage (${state} ${priceLabel})`,
    amount: monthlyRepayment,
    frequency: 'monthly',
    category: 'Housing',
    assignedTo: 'shared',
    mode: buyerType === 'investor' ? 'add' : 'replace',
    sourceText: clause
  };
}

/**
 * Deterministic local-first Natural-Language-to-JSON translator for "What-If" scenarios.
 * Never performs advisory reasoning; produces a validated ScenarioConfigInput consumed by
 * Tandem's deterministic ATO calculation engine.
 */
export function parseScenarioPrompt(
  rawInput: string,
  context: NlScenarioParseContext
): NlScenarioParseResult {
  const { text, truncated } = sanitizeInput(rawInput);
  const warnings: string[] = [];
  if (truncated) {
    warnings.push(`Input truncated to ${MAX_NL_INPUT_LENGTH} characters.`);
  }

  const partners = Array.isArray(context.partners) ? context.partners : [];
  const expenses = Array.isArray(context.expenses) ? context.expenses : [];
  const safeContext: NlScenarioParseContext = {
    partners,
    expenses,
    savingsTargetMonthly: clampAmount(context.savingsTargetMonthly)
  };

  if (!text) {
    return {
      ok: false,
      engine: 'deterministic',
      confidence: 'low',
      scenarioName: 'Custom Scenario',
      incomePatches: [],
      expenseAdjustments: [],
      savingsTargetMonthly: null,
      detectedChanges: [],
      unmatchedSegments: [],
      warnings,
      snapshot: null
    };
  }

  const clauses = splitScenarioClauses(text);
  const incomePatchMap = new Map<'p1' | 'p2', NlPartnerIncomePatch>();
  const expenseAdjustments: NlParsedExpenseItem[] = [];
  let savingsTargetMonthly: number | null = null;
  let lastPartnerKeys: Array<'p1' | 'p2'> | null = null;
  const unmatchedSegments: string[] = [];

  for (const clause of clauses) {
    const savingsVal = parseSavingsTargetClause(clause);
    if (savingsVal !== null) {
      savingsTargetMonthly = savingsVal;
      continue;
    }

    if (isMortgageRateClause(clause)) {
      const rateHikeMatch = parseMortgageRateHikeClause(clause, warnings);
      if (rateHikeMatch) {
        expenseAdjustments.push(rateHikeMatch);
      } else {
        unmatchedSegments.push(clause);
      }
      continue;
    }

    const propertyMatch = parsePropertyPurchaseClause(clause, safeContext, warnings);
    if (propertyMatch) {
      expenseAdjustments.push(propertyMatch);
      continue;
    }

    if (isSuperSacrificeClause(clause)) {
      const superMatches = parseSuperSacrificeClause(clause, partners, warnings, lastPartnerKeys);
      if (superMatches && superMatches.length > 0) {
        const clausePartners = resolvePartnerKeys(clause, partners);
        if (clausePartners.explicit) lastPartnerKeys = clausePartners.keys;
        for (const patch of superMatches) {
          mergePartnerIncomePatch(incomePatchMap, patch);
        }
      } else {
        unmatchedSegments.push(clause);
      }
      continue;
    }

    if (isHecsToggleClause(clause)) {
      const hecsMatches = parseHecsToggleClause(clause, partners, warnings, lastPartnerKeys);
      if (hecsMatches && hecsMatches.length > 0) {
        const clausePartners = resolvePartnerKeys(clause, partners);
        if (clausePartners.explicit) lastPartnerKeys = clausePartners.keys;
        for (const patch of hecsMatches) {
          mergePartnerIncomePatch(incomePatchMap, patch);
        }
        continue;
      }
    }

    const incomeMatches = parseIncomeClause(clause, partners, warnings, lastPartnerKeys);
    if (incomeMatches && incomeMatches.length > 0) {
      const clausePartners = resolvePartnerKeys(clause, partners);
      if (clausePartners.explicit) lastPartnerKeys = clausePartners.keys;
      for (const patch of incomeMatches) {
        mergePartnerIncomePatch(incomePatchMap, patch);
      }
      continue;
    }

    const expenseMatch = parseExpenseClause(clause, partners, warnings);
    if (expenseMatch) {
      expenseAdjustments.push(expenseMatch);
      continue;
    }

    unmatchedSegments.push(clause);
  }

  const incomePatches = Array.from(incomePatchMap.values());
  const detectedChanges: string[] = [
    ...incomePatches.map((p) => p.summary),
    ...expenseAdjustments.map(buildExpenseSummaryChip)
  ];
  if (savingsTargetMonthly !== null) {
    detectedChanges.push(`Savings target: ${formatAudCompact(savingsTargetMonthly)}/mo`);
  }

  const ok = detectedChanges.length > 0;
  const confidence: NlParseConfidence = !ok
    ? 'low'
    : unmatchedSegments.length === 0 && warnings.length === 0
      ? 'high'
      : 'medium';

  const scenarioName = buildScenarioName(detectedChanges);
  const snapshot = ok
    ? buildSnapshotFromPatches(
        safeContext,
        scenarioName,
        incomePatches,
        expenseAdjustments,
        savingsTargetMonthly
      )
    : null;

  return {
    ok,
    engine: 'deterministic',
    confidence,
    scenarioName,
    incomePatches,
    expenseAdjustments,
    savingsTargetMonthly,
    detectedChanges,
    unmatchedSegments,
    warnings,
    snapshot
  };
}

/**
 * Strict schema validator & sanitizer for untrusted JSON patches (e.g. from on-device AI).
 * Guarantees zero NaN/Infinity/negative values, valid enums only, and zero unknown fields.
 */
export function validateRawScenarioPatch(
  raw: RawAiScenarioPatchInput | null | undefined,
  context: NlScenarioParseContext
): NlScenarioParseResult {
  const warnings: string[] = [];
  const partners = Array.isArray(context.partners) ? context.partners : [];
  const expenses = Array.isArray(context.expenses) ? context.expenses : [];
  const safeContext: NlScenarioParseContext = {
    partners,
    expenses,
    savingsTargetMonthly: clampAmount(context.savingsTargetMonthly)
  };

  if (!raw || typeof raw !== 'object') {
    return {
      ok: false,
      engine: 'on_device_ai',
      confidence: 'low',
      scenarioName: 'Custom Scenario',
      incomePatches: [],
      expenseAdjustments: [],
      savingsTargetMonthly: null,
      detectedChanges: [],
      unmatchedSegments: [],
      warnings: ['Invalid patch payload.'],
      snapshot: null
    };
  }

  const incomePatchMap = new Map<'p1' | 'p2', NlPartnerIncomePatch>();
  if (Array.isArray(raw.incomePatches)) {
    for (const entry of raw.incomePatches.slice(0, MAX_PARSED_ITEMS)) {
      if (!entry || typeof entry !== 'object') continue;
      const candidate = entry as Record<string, unknown>;
      const partnerKey = candidate.partnerKey === 'p2' ? 'p2' : candidate.partnerKey === 'p1' ? 'p1' : null;
      if (!partnerKey) continue;

      const partner = getPartnerByKey(partners, partnerKey);
      const partnerName = partner?.name || (partnerKey === 'p1' ? 'Partner 1' : 'Partner 2');

      const parsedSalary = toStrictFiniteNumber(candidate.salary);
      const salary = parsedSalary !== null && parsedSalary >= 0 ? clampAmount(parsedSalary) : null;

      const parsedPct = toStrictFiniteNumber(candidate.salaryPercent);
      const salaryPercent =
        parsedPct !== null
          ? Math.min(MAX_SALARY_PERCENT, Math.max(0, Math.round(parsedPct)))
          : 100;

      const parsedSacrifice = toStrictFiniteNumber(candidate.salarySacrificeAnnual);
      const salarySacrificeAnnual =
        parsedSacrifice !== null && parsedSacrifice >= 0 ? clampAmount(parsedSacrifice) : undefined;
      const hasHecsHelpDebt =
        typeof candidate.hasHecsHelpDebt === 'boolean' ? candidate.hasHecsHelpDebt : undefined;

      if (
        salarySacrificeAnnual !== undefined &&
        salarySacrificeAnnual > ATO_TAX_CONFIG.superConcessionalCapAnnual
      ) {
        warnings.push(
          `Salary sacrifice of ${formatAudCompact(salarySacrificeAnnual)}/yr exceeds the ${ATO_TAX_CONFIG.financialYearLabel} ${formatAudCompact(ATO_TAX_CONFIG.superConcessionalCapAnnual)} concessional super cap (excluding employer SG).`
        );
      }

      const summaryParts: string[] = [];
      if (salary !== null) {
        summaryParts.push(`${formatAudCompact(salary)}/yr salary`);
      } else if (salaryPercent !== 100 || (salarySacrificeAnnual === undefined && hasHecsHelpDebt === undefined)) {
        summaryParts.push(`${salaryPercent}% FTE`);
      }
      if (salarySacrificeAnnual !== undefined) {
        summaryParts.push(`${formatAudCompact(salarySacrificeAnnual)}/yr super sacrifice`);
      }
      if (hasHecsHelpDebt !== undefined) {
        summaryParts.push(hasHecsHelpDebt ? 'HECS/HELP enabled' : 'HECS/HELP paid off');
      }

      const summary = `${partnerName}: ${summaryParts.join(' · ')}`;

      incomePatchMap.set(partnerKey, {
        partnerKey,
        partnerName,
        salary,
        salaryPercent,
        ...(salarySacrificeAnnual !== undefined ? { salarySacrificeAnnual } : {}),
        ...(hasHecsHelpDebt !== undefined ? { hasHecsHelpDebt } : {}),
        summary
      });
    }
  }
  const incomePatches = Array.from(incomePatchMap.values());

  const expenseAdjustments: NlParsedExpenseItem[] = [];
  if (Array.isArray(raw.expenseAdjustments)) {
    for (const entry of raw.expenseAdjustments.slice(0, MAX_PARSED_ITEMS)) {
      if (!entry || typeof entry !== 'object') continue;
      const candidate = entry as Record<string, unknown>;
      const amountNum = toStrictFiniteNumber(candidate.amount);
      if (amountNum === null || amountNum <= 0) continue;

      const label = toTitleCaseLabel(typeof candidate.label === 'string' ? candidate.label : 'Expense');
      const frequency: Frequency = VALID_FREQUENCIES.has(candidate.frequency as Frequency)
        ? (candidate.frequency as Frequency)
        : 'monthly';
      const category: ExpenseCategory = VALID_CATEGORIES.has(candidate.category as ExpenseCategory)
        ? (candidate.category as ExpenseCategory)
        : inferExpenseCategory(label);
      const assignedTo: AssignedTo = VALID_ASSIGNED_TO.has(candidate.assignedTo as AssignedTo)
        ? (candidate.assignedTo as AssignedTo)
        : 'shared';
      const mode: NlExpenseAdjustmentMode = VALID_MODES.has(candidate.mode as NlExpenseAdjustmentMode)
        ? (candidate.mode as NlExpenseAdjustmentMode)
        : 'add';

      expenseAdjustments.push({
        label,
        amount: clampAmount(amountNum),
        frequency,
        category,
        assignedTo,
        mode,
        sourceText: typeof candidate.sourceText === 'string' ? candidate.sourceText.slice(0, 120) : label
      });
    }
  }

  let savingsTargetMonthly: number | null = null;
  const parsedSavings = toStrictFiniteNumber(raw.savingsTargetMonthly);
  if (parsedSavings !== null && parsedSavings >= 0) {
    savingsTargetMonthly = clampAmount(parsedSavings);
  }

  const detectedChanges: string[] = [
    ...incomePatches.map((p) => p.summary),
    ...expenseAdjustments.map(buildExpenseSummaryChip)
  ];
  if (savingsTargetMonthly !== null) {
    detectedChanges.push(`Savings target: ${formatAudCompact(savingsTargetMonthly)}/mo`);
  }

  const ok = detectedChanges.length > 0;
  const rawName = typeof raw.scenarioName === 'string' ? raw.scenarioName.trim().slice(0, 60) : '';
  const scenarioName = rawName || buildScenarioName(detectedChanges);

  const snapshot = ok
    ? buildSnapshotFromPatches(
        safeContext,
        scenarioName,
        incomePatches,
        expenseAdjustments,
        savingsTargetMonthly
      )
    : null;

  return {
    ok,
    engine: 'on_device_ai',
    confidence: ok ? 'high' : 'low',
    scenarioName,
    incomePatches,
    expenseAdjustments,
    savingsTargetMonthly,
    detectedChanges,
    unmatchedSegments: [],
    warnings,
    snapshot
  };
}
