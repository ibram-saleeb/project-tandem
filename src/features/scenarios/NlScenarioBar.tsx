import { useState, useMemo, useRef, useEffect, type FormEvent } from 'react';
import { Sparkles, Check, X, AlertCircle, Mic, MicOff } from 'lucide-react';
import { calculateHousehold } from '../../domain/calculator.ts';
import { addScenarioToState } from '../../domain/scenarios.ts';
import { translateScenarioWithLocalAi } from '../../services/localAiAdapter.ts';
import { formatMoney } from '../../utils/formatters.ts';
import {
  isVoiceInputSupported,
  startVoiceDictation,
  type VoiceDictationSession
} from '../../utils/voiceInput.ts';
import type { NlScenarioParseResult } from '../../domain/nlParserTypes.ts';
import type { ScenarioSnapshotInput } from '../../domain/scenarios.ts';
import type { Expense, Partner } from '../../domain/types.ts';

export interface NlScenarioBarProps {
  partners: Partner[];
  baselineExpenses: Expense[];
  savingsTargetMonthly: number;
  onApplyScenario: (name: string, snapshot: ScenarioSnapshotInput) => void;
}

export function NlScenarioBar({
  partners,
  baselineExpenses,
  savingsTargetMonthly,
  onApplyScenario
}: NlScenarioBarProps) {
  const [promptText, setPromptText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [preview, setPreview] = useState<NlScenarioParseResult | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const parseRequestIdRef = useRef(0);
  const voiceSessionRef = useRef<VoiceDictationSession | null>(null);
  const voiceSupported = useMemo(() => isVoiceInputSupported(), []);

  useEffect(() => {
    return () => {
      parseRequestIdRef.current += 1;
      voiceSessionRef.current?.abort();
      voiceSessionRef.current = null;
    };
  }, []);

  const p1Name = partners?.[0]?.name || 'Alex';

  const examplePrompts = useMemo(
    () => [
      `What if ${p1Name} drops to 3 days a week and childcare costs $140/day for 3 days?`,
      'Interest rates jump 1.5% on our $750k mortgage',
      'Buy a $950k house in NSW with 15% deposit',
      `${p1Name} salary sacrifices $10k to super and pays off HECS`
    ],
    [p1Name]
  );

  // Compute exact deterministic ATO delta for the previewed snapshot (zero AI math)
  const previewDeltaMonthly = useMemo(() => {
    if (!preview?.ok || !preview.snapshot) return null;
    const baseState = {
      schemaVersion: 3,
      partners,
      expenses: baselineExpenses,
      savingsTargetMonthly,
      scenarioMode: false,
      activeScenarioId: null,
      scenarios: [],
      closedMonths: [],
      onboardingCompleted: true
    };
    const nextState = addScenarioToState(baseState, preview.scenarioName, preview.snapshot);
    const calculated = calculateHousehold(nextState);
    return calculated.deltas?.netCashflowMonthly ?? null;
  }, [preview, partners, baselineExpenses, savingsTargetMonthly]);

  const runParse = async (textToParse: string) => {
    const requestId = ++parseRequestIdRef.current;
    const trimmed = textToParse.trim();
    if (!trimmed) {
      setIsParsing(false);
      setPreview(null);
      setHasSubmitted(false);
      return;
    }

    setIsParsing(true);
    setHasSubmitted(true);
    try {
      const result = await translateScenarioWithLocalAi(trimmed, {
        partners,
        expenses: baselineExpenses,
        savingsTargetMonthly
      });
      if (requestId !== parseRequestIdRef.current) return;
      setPreview(result);
    } finally {
      if (requestId === parseRequestIdRef.current) {
        setIsParsing(false);
      }
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void runParse(promptText);
  };

  const handleSelectExample = (example: string) => {
    setPromptText(example);
    void runParse(example);
  };

  const handleApply = () => {
    if (!preview?.ok || !preview.snapshot) return;
    parseRequestIdRef.current += 1;
    voiceSessionRef.current?.abort();
    voiceSessionRef.current = null;
    setIsListening(false);
    setVoiceError(null);
    onApplyScenario(preview.scenarioName, preview.snapshot);
    setIsParsing(false);
    setPromptText('');
    setPreview(null);
    setHasSubmitted(false);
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
        setPromptText(transcript);
        void runParse(transcript);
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

  const handleClear = () => {
    parseRequestIdRef.current += 1;
    voiceSessionRef.current?.abort();
    voiceSessionRef.current = null;
    setIsListening(false);
    setVoiceError(null);
    setIsParsing(false);
    setPromptText('');
    setPreview(null);
    setHasSubmitted(false);
  };

  return (
    <section className="nl-scenario-card" aria-label="Natural-language scenario helper">
      <div className="nl-card-header">
        <div className="nl-card-title-row">
          <Sparkles size={16} className="text-emerald" aria-hidden="true" />
          <h3 className="nl-card-title">Describe a What-If Scenario</h3>
          <span className="nl-labs-badge">Labs · On-Device</span>
        </div>
        <p className="nl-card-subtitle">
          Type a plain-English change to translate it into calculator inputs — all math runs through
          Tandem&apos;s deterministic ATO engine.
        </p>
      </div>

      <form className="nl-scenario-form" onSubmit={handleSubmit}>
        <label htmlFor="nl-scenario-input" className="sr-only">
          Describe a what-if household scenario
        </label>
        <input
          id="nl-scenario-input"
          type="text"
          className="nl-scenario-input"
          placeholder={`e.g. What if ${p1Name} drops to 3 days a week and childcare is $140/day for 3 days?`}
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          maxLength={600}
        />
        {voiceSupported && (
          <button
            type="button"
            className={`nl-mic-btn ${isListening ? 'listening' : ''}`}
            aria-label={isListening ? 'Stop voice input' : 'Speak scenario'}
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
        <button
          type="submit"
          className="btn btn-primary btn-sm nl-submit-btn"
          disabled={isParsing || !promptText.trim()}
        >
          {isParsing ? 'Parsing...' : 'Preview'}
        </button>
      </form>

      {voiceError && (
        <p className="nl-voice-error" role="status">
          {voiceError}
        </p>
      )}

      <div className="nl-example-chips" role="group" aria-label="Example scenario prompts">
        {examplePrompts.map((example) => (
          <button
            key={example}
            type="button"
            className="nl-example-chip"
            onClick={() => handleSelectExample(example)}
          >
            {example}
          </button>
        ))}
      </div>

      {hasSubmitted && preview && preview.ok && preview.snapshot && (
        <div className="nl-preview-box" role="region" aria-label="Scenario preview">
          <div className="nl-preview-top">
            <div>
              <div className="nl-preview-name">{preview.scenarioName}</div>
              <div className="nl-preview-engine">
                {preview.engine === 'on_device_ai'
                  ? 'Translated via Chrome On-Device AI'
                  : 'Translated locally on your device'}
              </div>
            </div>
            {previewDeltaMonthly !== null && (
              <div
                className={`nl-preview-delta ${previewDeltaMonthly >= 0 ? 'positive' : 'negative'}`}
              >
                {previewDeltaMonthly >= 0 ? '+' : '−'}
                {formatMoney(Math.abs(previewDeltaMonthly))}/mo
              </div>
            )}
          </div>

          <div className="nl-detected-chips">
            {preview.detectedChanges.map((change, idx) => (
              <span key={`${change}-${idx}`} className="nl-detected-chip">
                {change}
              </span>
            ))}
          </div>

          {preview.warnings.length > 0 && (
            <ul className="nl-warning-list">
              {preview.warnings.map((warning, idx) => (
                <li key={`${warning}-${idx}`} className="nl-warning-item">
                  <AlertCircle size={13} aria-hidden="true" />
                  <span>{warning}</span>
                </li>
              ))}
            </ul>
          )}

          {preview.unmatchedSegments.length > 0 && (
            <p className="nl-unmatched-note">
              Ignored unrecognised text: &ldquo;{preview.unmatchedSegments.join(', ')}&rdquo;
            </p>
          )}

          <div className="nl-preview-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={handleApply}>
              <Check size={14} aria-hidden="true" />
              <span>Add Scenario</span>
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleClear}>
              <X size={14} aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
        </div>
      )}

      {hasSubmitted && preview && !preview.ok && (
        <div className="nl-empty-feedback" role="status">
          <AlertCircle size={15} aria-hidden="true" />
          <span>
            No income, expense, or savings changes detected. Try mentioning a partner name, days per
            week, raise, or dollar expense (e.g. &ldquo;rent goes up $100/wk&rdquo;).
          </span>
        </div>
      )}

      <p className="compliance-estimate-note" role="note">
        Calculator input helper only — runs 100% locally on your device, not financial or tax advice.
      </p>
    </section>
  );
}
