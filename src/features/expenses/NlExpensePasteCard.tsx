import { useState, useMemo, useRef, useEffect, type FormEvent } from 'react';
import { Sparkles, Check, X, AlertCircle, Trash2, Mic, MicOff } from 'lucide-react';
import { annualiseAmount, deannualiseToMonthly } from '../../domain/calculator.ts';
import { EXPENSE_CATEGORIES } from '../../domain/categories.ts';
import { translateExpensePasteLocal } from '../../services/localAiAdapter.ts';
import { formatMoney } from '../../utils/formatters.ts';
import {
  isVoiceInputSupported,
  startVoiceDictation,
  type VoiceDictationSession
} from '../../utils/voiceInput.ts';
import type { Expense, ExpenseCategory, Frequency, Partner } from '../../domain/types.ts';

export interface NlExpensePasteCardProps {
  partners: Partner[];
  onAddExpenses: (newExpenses: Expense[]) => void;
}

const EXAMPLE_PASTE = 'Rent $850/wk, groceries $320/wk, car rego $900/yr, NBN internet $89/mth';

export function NlExpensePasteCard({ partners, onAddExpenses }: NlExpensePasteCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [draftExpenses, setDraftExpenses] = useState<Expense[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [unmatchedLines, setUnmatchedLines] = useState<string[]>([]);
  const [hasParsed, setHasParsed] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const voiceSessionRef = useRef<VoiceDictationSession | null>(null);
  const pasteTextRef = useRef(pasteText);
  const voiceSupported = useMemo(() => isVoiceInputSupported(), []);

  useEffect(() => {
    pasteTextRef.current = pasteText;
  }, [pasteText]);

  useEffect(() => {
    return () => {
      voiceSessionRef.current?.abort();
      voiceSessionRef.current = null;
    };
  }, []);

  const runParse = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setDraftExpenses([]);
      setWarnings([]);
      setUnmatchedLines([]);
      setHasParsed(false);
      return;
    }

    const result = translateExpensePasteLocal(trimmed, { partners });
    setDraftExpenses(result.expenses);
    setWarnings(result.warnings);
    setUnmatchedLines(result.unmatchedLines);
    setHasParsed(true);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    runParse(pasteText);
  };

  const handleUseExample = () => {
    setPasteText(EXAMPLE_PASTE);
    runParse(EXAMPLE_PASTE);
  };

  const handleUpdateDraftCategory = (id: string, category: ExpenseCategory) => {
    setDraftExpenses((prev) => prev.map((item) => (item.id === id ? { ...item, category } : item)));
  };

  const handleUpdateDraftFrequency = (id: string, frequency: Frequency) => {
    setDraftExpenses((prev) =>
      prev.map((item) => (item.id === id ? { ...item, frequency } : item))
    );
  };

  const handleRemoveDraft = (id: string) => {
    setDraftExpenses((prev) => prev.filter((item) => item.id !== id));
  };

  const handleConfirmAdd = () => {
    if (draftExpenses.length === 0) return;
    voiceSessionRef.current?.abort();
    voiceSessionRef.current = null;
    setIsListening(false);
    setVoiceError(null);
    const stamped = draftExpenses.map((exp, idx) => ({
      ...exp,
      id: `exp_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`
    }));
    onAddExpenses(stamped);
    setPasteText('');
    setDraftExpenses([]);
    setWarnings([]);
    setUnmatchedLines([]);
    setHasParsed(false);
    setIsOpen(false);
  };

  const handleToggleVoice = () => {
    if (isListening) {
      voiceSessionRef.current?.stop();
      voiceSessionRef.current = null;
      setIsListening(false);
      return;
    }

    setVoiceError(null);
    const session = startVoiceDictation({
      lang: 'en-AU',
      onResult: (transcript) => {
        const current = pasteTextRef.current.trim();
        const nextText = current ? `${current}\n${transcript}` : transcript;
        setPasteText(nextText);
        runParse(nextText);
      },
      onError: (message) => {
        setVoiceError(message);
      },
      onEnd: () => {
        voiceSessionRef.current = null;
        setIsListening(false);
      }
    });

    if (session) {
      voiceSessionRef.current = session;
      setIsListening(true);
    }
  };

  const handleClose = () => {
    voiceSessionRef.current?.abort();
    voiceSessionRef.current = null;
    setIsListening(false);
    setVoiceError(null);
    setIsOpen(false);
    setPasteText('');
    setDraftExpenses([]);
    setWarnings([]);
    setUnmatchedLines([]);
    setHasParsed(false);
  };

  if (!isOpen) {
    return (
      <div className="nl-paste-trigger-row">
        <button
          type="button"
          className="btn btn-secondary btn-sm nl-paste-trigger-btn"
          onClick={() => setIsOpen(true)}
        >
          <Sparkles size={14} className="text-emerald" aria-hidden="true" />
          <span>Quick Paste Expenses</span>
          <span className="nl-labs-badge">Labs</span>
        </button>
      </div>
    );
  }

  return (
    <section className="nl-paste-card" aria-label="Quick expense paste helper">
      <div className="nl-paste-header">
        <div className="nl-card-title-row">
          <Sparkles size={16} className="text-emerald" aria-hidden="true" />
          <h3 className="nl-card-title">Quick Paste Expenses</h3>
          <span className="nl-labs-badge">Labs · On-Device</span>
        </div>
        <button
          type="button"
          className="nl-paste-close-btn"
          aria-label="Close quick paste helper"
          onClick={handleClose}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <p className="nl-card-subtitle">
        Paste a rough list (one per line or comma-separated) and review each item before adding.
      </p>

      <form className="nl-paste-form" onSubmit={handleSubmit}>
        <label htmlFor="nl-expense-paste-textarea" className="sr-only">
          Paste household expenses
        </label>
        <textarea
          id="nl-expense-paste-textarea"
          className="nl-paste-textarea"
          rows={3}
          placeholder={EXAMPLE_PASTE}
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          maxLength={1500}
        />
        <div className="nl-paste-form-actions">
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={!pasteText.trim()}
          >
            Parse List
          </button>
          <button
            type="button"
            className="nl-example-chip"
            onClick={handleUseExample}
          >
            Try example
          </button>
          {voiceSupported && (
            <button
              type="button"
              className={`nl-mic-btn ${isListening ? 'listening' : ''}`}
              aria-label={isListening ? 'Stop voice input' : 'Speak expenses'}
              aria-pressed={isListening}
              onClick={handleToggleVoice}
            >
              {isListening ? (
                <MicOff size={15} aria-hidden="true" />
              ) : (
                <Mic size={15} aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </form>

      {voiceError && (
        <p className="nl-voice-error" role="status">
          {voiceError}
        </p>
      )}

      {hasParsed && draftExpenses.length > 0 && (
        <div className="nl-paste-preview" role="region" aria-label="Parsed expenses preview">
          <div className="nl-paste-list">
            {draftExpenses.map((exp) => {
              const monthlyEq = deannualiseToMonthly(annualiseAmount(exp.amount, exp.frequency));
              return (
                <div key={exp.id} className="nl-paste-row">
                  <div className="nl-paste-row-main">
                    <span className="nl-paste-row-label">{exp.label}</span>
                    <span className="nl-paste-row-amt">
                      {formatMoney(exp.amount)} ({formatMoney(monthlyEq)}/mo)
                    </span>
                  </div>
                  <div className="nl-paste-row-controls">
                    <select
                      aria-label={`Category for ${exp.label}`}
                      className="nl-paste-select"
                      value={exp.category}
                      onChange={(e) =>
                        handleUpdateDraftCategory(exp.id, e.target.value as ExpenseCategory)
                      }
                    >
                      {EXPENSE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={`Frequency for ${exp.label}`}
                      className="nl-paste-select"
                      value={exp.frequency}
                      onChange={(e) =>
                        handleUpdateDraftFrequency(exp.id, e.target.value as Frequency)
                      }
                    >
                      <option value="weekly">/wk</option>
                      <option value="fortnightly">/fn</option>
                      <option value="monthly">/mo</option>
                      <option value="annual">/yr</option>
                    </select>
                    <button
                      type="button"
                      className="nl-paste-remove-btn"
                      aria-label={`Remove ${exp.label}`}
                      onClick={() => handleRemoveDraft(exp.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {warnings.length > 0 && (
            <ul className="nl-warning-list">
              {warnings.map((warning, idx) => (
                <li key={`${warning}-${idx}`} className="nl-warning-item">
                  <AlertCircle size={13} aria-hidden="true" />
                  <span>{warning}</span>
                </li>
              ))}
            </ul>
          )}

          {unmatchedLines.length > 0 && (
            <p className="nl-unmatched-note">
              Skipped unrecognised lines: {unmatchedLines.join(', ')}
            </p>
          )}

          <div className="nl-preview-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={handleConfirmAdd}>
              <Check size={14} aria-hidden="true" />
              <span>
                Add {draftExpenses.length} {draftExpenses.length === 1 ? 'Expense' : 'Expenses'}
              </span>
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleClose}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {hasParsed && draftExpenses.length === 0 && (
        <div className="nl-empty-feedback" role="status">
          <AlertCircle size={15} aria-hidden="true" />
          <span>
            No expenses detected. Try format like &ldquo;Rent $850/wk, groceries $320/wk&rdquo;.
          </span>
        </div>
      )}

      <p className="compliance-estimate-note" role="note">
        Parsed 100% locally on your device — review items before adding to your household budget.
      </p>
    </section>
  );
}
