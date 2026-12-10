import type {
  AssignedTo,
  Expense,
  ExpenseCategory,
  Frequency,
  Partner,
  ScenarioConfigInput
} from './types.ts';

export type NlParserEngine = 'deterministic' | 'on_device_ai';

export type NlParseConfidence = 'high' | 'medium' | 'low';

export type NlExpenseAdjustmentMode = 'add' | 'increase' | 'decrease' | 'replace';

export interface NlParsedExpenseItem {
  label: string;
  amount: number;
  frequency: Frequency;
  category: ExpenseCategory;
  assignedTo: AssignedTo;
  mode: NlExpenseAdjustmentMode;
  sourceText: string;
}

export interface NlPartnerIncomePatch {
  partnerKey: 'p1' | 'p2';
  partnerName: string;
  salary: number | null;
  salaryPercent: number;
  salarySacrificeAnnual?: number | null;
  hasHecsHelpDebt?: boolean | null;
  summary: string;
}

export interface NlScenarioParseContext {
  partners: Partner[];
  expenses: Expense[];
  savingsTargetMonthly: number;
}

export interface NlScenarioParseResult {
  ok: boolean;
  engine: NlParserEngine;
  confidence: NlParseConfidence;
  scenarioName: string;
  incomePatches: NlPartnerIncomePatch[];
  expenseAdjustments: NlParsedExpenseItem[];
  savingsTargetMonthly: number | null;
  detectedChanges: string[];
  unmatchedSegments: string[];
  warnings: string[];
  snapshot: ScenarioConfigInput | null;
}

export interface NlExpensePasteOptions {
  assignedToDefault?: AssignedTo;
  partners?: Partner[];
}

export interface NlExpensePasteResult {
  ok: boolean;
  engine: NlParserEngine;
  items: NlParsedExpenseItem[];
  expenses: Expense[];
  unmatchedLines: string[];
  warnings: string[];
}

export interface RawAiScenarioPatchInput {
  scenarioName?: unknown;
  incomePatches?: unknown;
  expenseAdjustments?: unknown;
  savingsTargetMonthly?: unknown;
}
