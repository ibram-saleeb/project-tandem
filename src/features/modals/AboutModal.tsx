import { useState, useEffect, useRef, useCallback, type FormEvent } from 'react';
import {
  Sparkles,
  Check,
  ShieldCheck,
  Share2,
  ExternalLink,
  X,
  MessageSquarePlus,
  Lock,
  Fingerprint,
  AlertCircle
} from 'lucide-react';
import { ATO_TAX_CONFIG } from '../../config/atoTaxConfig.ts';
import {
  PRO_BILLING_CONFIG,
  canShowWebStripeCheckout,
  hasProFeatureAccess
} from '../../config/proBillingConfig.ts';
import type { ProEntitlement } from '../../state/proEntitlement.ts';
import type { ThemePreference } from '../../state/theme.ts';
import {
  APP_LOCK_STORAGE_KEY,
  disableAppLockWithPin,
  enableAppLockPin,
  enrollBiometricUnlock,
  isPlatformBiometricAvailable,
  readAppLockConfig
} from '../../services/appLock.ts';
import {
  detectOnDeviceAiAvailability,
  type LocalAiAvailability
} from '../../services/localAiAdapter.ts';

export interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenFeedback: () => void;
  labsAiEnabled?: boolean;
  onToggleLabsAi?: (enabled: boolean) => void;
  showWebProCheckout?: boolean;
  proEntitlement?: ProEntitlement;
  onLockNow?: () => void;
  themePreference?: ThemePreference;
  onChangeTheme?: (preference: ThemePreference) => void;
}

const APP_URL = 'https://projecttandem.app';
const GITHUB_REPO_URL = 'https://github.com/ibram-saleeb/project-tandem';

/**
 * Accessible Free & Local-First launch modal displaying included capabilities, privacy guarantee, and sharing actions.
 */
export function AboutModal(props: AboutModalProps) {
  if (!props.isOpen) return null;
  return <AboutModalContent {...props} />;
}

function AboutModalContent({
  onClose,
  onOpenFeedback,
  labsAiEnabled = false,
  onToggleLabsAi,
  showWebProCheckout = false,
  proEntitlement,
  onLockNow,
  themePreference = 'system',
  onChangeTheme
}: AboutModalProps) {
  const [isCopied, setIsCopied] = useState(false);
  const [aiAvailability, setAiAvailability] = useState<LocalAiAvailability>('unavailable');
  const [appLockEnabledState, setAppLockEnabledState] = useState(() => Boolean(readAppLockConfig()));
  const [biometricEnrolled, setBiometricEnrolled] = useState(() =>
    Boolean(readAppLockConfig()?.biometricCredentialId)
  );
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [lockPinInput, setLockPinInput] = useState('');
  const [lockPinConfirm, setLockPinConfirm] = useState('');
  const [disablePinInput, setDisablePinInput] = useState('');
  const [lockFeedback, setLockFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [isLockBusy, setIsLockBusy] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  const clearCopyTimer = useCallback(() => {
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  }, []);

  const handleClose = useCallback(() => {
    clearCopyTimer();
    setIsCopied(false);
    setLockPinInput('');
    setLockPinConfirm('');
    setDisablePinInput('');
    setLockFeedback(null);
    onClose();
  }, [clearCopyTimer, onClose]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearCopyTimer();
    };
  }, [clearCopyTimer]);

  useEffect(() => {
    let cancelled = false;
    void detectOnDeviceAiAvailability().then((status) => {
      if (!cancelled) {
        setAiAvailability(status);
      }
    });
    void isPlatformBiometricAvailable().then((available) => {
      if (!cancelled) {
        setBiometricAvailable(available);
      }
    });
    const handleStorageSync = (e: StorageEvent) => {
      if (e.key !== null && e.key !== APP_LOCK_STORAGE_KEY) return;
      const latestConfig = readAppLockConfig();
      setAppLockEnabledState(Boolean(latestConfig));
      setBiometricEnrolled(Boolean(latestConfig?.biometricCredentialId));
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('storage', handleStorageSync);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener('storage', handleStorageSync);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleClose]);

  const copyAppLink = () => {
    navigator.clipboard?.writeText(APP_URL)?.catch(() => {});
    setIsCopied(true);
    clearCopyTimer();
    copyTimerRef.current = setTimeout(() => {
      setIsCopied(false);
      copyTimerRef.current = null;
    }, 2500);
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Project Tandem',
          text: 'Free local-first Australian dual-income cashflow & what-if planner',
          url: APP_URL
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }
    if (!isMountedRef.current) return;
    copyAppLink();
  };

  const effectiveShowWebProCheckout = canShowWebStripeCheckout({
    proCheckoutEnabled: showWebProCheckout
  });
  const canUseProFeatures = hasProFeatureAccess({
    proCheckoutEnabled: showWebProCheckout,
    isPro: Boolean(proEntitlement?.isPro)
  });

  const handleEnableAppLock = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLockFeedback(null);
    if (lockPinInput !== lockPinConfirm) {
      setLockFeedback({ ok: false, message: 'PINs do not match.' });
      return;
    }
    setIsLockBusy(true);
    try {
      const result = await enableAppLockPin(lockPinInput);
      if (!isMountedRef.current) return;
      if (result.ok) {
        setAppLockEnabledState(true);
        setLockPinInput('');
        setLockPinConfirm('');
        setLockFeedback({ ok: true, message: 'Local App Lock enabled on this device.' });
      } else {
        setLockFeedback({ ok: false, message: result.error || 'Unable to enable App Lock.' });
      }
    } finally {
      if (isMountedRef.current) setIsLockBusy(false);
    }
  };

  const handleEnrollBiometrics = async () => {
    setLockFeedback(null);
    setIsLockBusy(true);
    try {
      const result = await enrollBiometricUnlock();
      if (!isMountedRef.current) return;
      if (result.ok) {
        setBiometricEnrolled(true);
        setLockFeedback({ ok: true, message: 'Face ID / Biometrics unlock added.' });
      } else {
        setLockFeedback({ ok: false, message: result.error || 'Biometric setup unavailable.' });
      }
    } finally {
      if (isMountedRef.current) setIsLockBusy(false);
    }
  };

  const handleDisableAppLock = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLockFeedback(null);
    setIsLockBusy(true);
    try {
      const result = await disableAppLockWithPin(disablePinInput);
      if (!isMountedRef.current) return;
      if (result.ok) {
        setAppLockEnabledState(false);
        setBiometricEnrolled(false);
        setDisablePinInput('');
        setLockFeedback({ ok: true, message: 'App Lock disabled.' });
      } else {
        setLockFeedback({ ok: false, message: result.error || 'Incorrect PIN.' });
      }
    } finally {
      if (isMountedRef.current) setIsLockBusy(false);
    }
  };

  const capFormatted = ATO_TAX_CONFIG.superConcessionalCapAnnual.toLocaleString('en-AU');

  const includedFeatures = [
    {
      title: 'FY 2026–27 ATO Engine',
      desc: 'Resident tax brackets, 2% Medicare levy & marginal HECS/HELP tiers.'
    },
    {
      title: 'Super Salary Sacrifice Estimator',
      desc: `Model pre-tax super against the $${capFormatted}/yr concessional cap.`
    },
    {
      title: 'Live What-If, Mortgage & Property Planner',
      desc: 'Model FY 2026–27 stamp duty across all 8 states, rate hikes & parental leave.'
    },
    {
      title: 'Private Local Storage & Backups',
      desc: 'Export/restore CSV & JSON locally; installable offline PWA.'
    }
  ];

  return (
    <div className="modal-backdrop about-backdrop" onClick={handleClose}>
      <div
        className="modal-content glass-card about-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="btn-icon about-close-btn"
          onClick={handleClose}
          aria-label="Close modal"
        >
          <X size={20} aria-hidden="true" />
        </button>

        <div className="about-header">
          <div className="about-icon-badge">
            <Sparkles className="about-sparkle-icon" size={28} aria-hidden="true" />
          </div>
          <span className="about-tag">100% FREE · LOCAL-FIRST</span>
          <h2 id="about-modal-title" className="about-title">
            Project Tandem
          </h2>
          <p className="about-subtitle">
            Shared household financial clarity for Australian couples. Free forever, with zero
            accounts, zero bank logins, and zero tracking.
          </p>
        </div>

        <div className="about-body">
          <div className="about-share-card">
            <div className="about-share-row">
              <div>
                <strong className="about-feature-title">Share with your partner</strong>
                <p className="about-feature-desc">
                  Runs directly on each device with zero server accounts.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm about-share-btn"
                onClick={() => void handleShare()}
              >
                {isCopied ? <Check size={15} aria-hidden="true" /> : <Share2 size={15} aria-hidden="true" />}
                <span>{isCopied ? 'Link Copied!' : 'Share Project Tandem'}</span>
              </button>
            </div>

            <div className="about-external-links">
              <a
                href="/privacy.html"
                target="_blank"
                rel="noopener noreferrer"
                className="link-external about-link"
              >
                Privacy Policy <ExternalLink className="icon-xs inline-icon" aria-hidden="true" />
              </a>
              <a
                href="/terms.html"
                target="_blank"
                rel="noopener noreferrer"
                className="link-external about-link"
              >
                Terms of Service <ExternalLink className="icon-xs inline-icon" aria-hidden="true" />
              </a>
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="link-external about-link"
              >
                Open Source on GitHub <ExternalLink className="icon-xs inline-icon" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="about-features-section">
            <h3 className="about-features-heading">Included in Project Tandem:</h3>
            <div className="about-features-grid">
              {includedFeatures.map((feat) => (
                <div key={feat.title} className="about-feature-item">
                  <div className="about-feature-check">
                    <Check size={14} aria-hidden="true" />
                  </div>
                  <div>
                    <strong className="about-feature-title">{feat.title}</strong>
                    <p className="about-feature-desc">{feat.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {effectiveShowWebProCheckout && (
            <div className="about-pro-card" role="region" aria-label="Lifetime Pro web upgrade">
              <div className="about-pro-header">
                <div className="about-labs-title-row">
                  <strong className="about-feature-title">{PRO_BILLING_CONFIG.productName}</strong>
                  <span className="about-pro-price-pill">
                    {proEntitlement?.isPro ? 'Unlocked' : PRO_BILLING_CONFIG.priceLabel}
                  </span>
                  {PRO_BILLING_CONFIG.isTestMode && !proEntitlement?.isPro && (
                    <span className="nl-labs-badge">Stripe Test Mode</span>
                  )}
                </div>
              </div>

              {proEntitlement?.isPro ? (
                <p className="about-pro-active-note">
                  Lifetime Pro is active on this device. Switching devices or cleared browser
                  storage? Email <strong>{PRO_BILLING_CONFIG.supportEmail}</strong> with your
                  Stripe receipt for a free re-activation link.
                </p>
              ) : (
                <>
                  <ul className="about-pro-list">
                    {PRO_BILLING_CONFIG.includedHighlights.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <a
                    href={PRO_BILLING_CONFIG.stripePaymentLinkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary btn-sm about-pro-cta"
                  >
                    <span>Unlock Lifetime Pro ({PRO_BILLING_CONFIG.priceLabel})</span>
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                  <p className="about-pro-active-note">
                    Core ATO calculator, 2 saved scenarios, Property Planner &amp; JSON/CSV backups
                    stay free forever. Need to restore Pro on another device? Email{' '}
                    <strong>{PRO_BILLING_CONFIG.supportEmail}</strong> with your Stripe receipt. By
                    upgrading, you agree to the{' '}
                    <a
                      href="/terms.html"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="link-external"
                    >
                      Terms of Service
                    </a>{' '}
                    and{' '}
                    <a
                      href="/privacy.html"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="link-external"
                    >
                      Privacy Policy
                    </a>
                    .
                  </p>
                </>
              )}
            </div>
          )}

          {onToggleLabsAi && (
            <div className="about-labs-card" role="region" aria-label="Labs preview settings">
              <div className="about-labs-row">
                <div>
                  <div className="about-labs-title-row">
                    <strong className="about-feature-title">Natural-Language Input Helper</strong>
                    <span className="nl-labs-badge">
                      {effectiveShowWebProCheckout && !canUseProFeatures
                        ? 'Lifetime Pro'
                        : 'Labs · On-Device'}
                    </span>
                  </div>
                  <p className="about-feature-desc">
                    Describe what-if scenarios or paste expense lists in plain English.{' '}
                    {aiAvailability === 'available'
                      ? 'Uses Chrome On-Device AI + local parser (zero cloud data).'
                      : 'Uses the built-in local parser (zero cloud data).'}
                  </p>
                </div>
                {effectiveShowWebProCheckout && !canUseProFeatures ? (
                  <a
                    href={PRO_BILLING_CONFIG.stripePaymentLinkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary btn-sm about-pro-cta"
                    aria-label={`Unlock Natural-Language Input Helper with Lifetime Pro (${PRO_BILLING_CONFIG.priceLabel})`}
                  >
                    <span>Unlock</span>
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                ) : (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={labsAiEnabled}
                    aria-label="Enable Natural-Language Input Helper (Labs)"
                    className={`about-labs-toggle ${labsAiEnabled ? 'active' : ''}`}
                    onClick={() => onToggleLabsAi(!labsAiEnabled)}
                  >
                    <span className="about-labs-toggle-thumb" />
                  </button>
                )}
              </div>
            </div>
          )}

          {onChangeTheme && (
            <div className="about-labs-card" role="region" aria-label="Appearance theme settings">
              <div className="about-labs-row">
                <div>
                  <strong className="about-feature-title">Appearance</strong>
                  <p className="about-feature-desc">
                    Match your device theme or pick Light or Dark mode.
                  </p>
                </div>
                <div className="theme-segmented-control" role="group" aria-label="Theme mode">
                  {(['system', 'light', 'dark'] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      className={`theme-segment-btn ${themePreference === option ? 'active' : ''}`}
                      aria-pressed={themePreference === option}
                      onClick={() => onChangeTheme(option)}
                    >
                      {option === 'system' ? 'System' : option === 'light' ? 'Light' : 'Dark'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="about-labs-card" role="region" aria-label="Local App Lock settings">
            <div className="about-labs-title-row">
              <Lock size={15} className="text-primary" aria-hidden="true" />
              <strong className="about-feature-title">App Lock (PIN &amp; Biometrics)</strong>
              <span className="nl-labs-badge">
                {appLockEnabledState ? 'Active' : 'Optional · Local-First'}
              </span>
            </div>
            <p className="about-feature-desc">
              Protect your financial numbers on a shared device with a 4–6 digit local PIN
              {biometricAvailable ? ' and Face ID / Fingerprint' : ''}. Zero accounts or servers.
            </p>

            {!appLockEnabledState ? (
              <form className="about-lock-form" onSubmit={(e) => void handleEnableAppLock(e)}>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  autoComplete="off"
                  aria-label="New 4 to 6 digit App Lock PIN"
                  placeholder="Create 4–6 digit PIN"
                  className="input-field"
                  value={lockPinInput}
                  onChange={(e) => setLockPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                />
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  autoComplete="off"
                  aria-label="Confirm App Lock PIN"
                  placeholder="Confirm PIN"
                  className="input-field"
                  value={lockPinConfirm}
                  onChange={(e) => setLockPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 6))}
                />
                <button
                  type="submit"
                  className="btn btn-secondary btn-sm"
                  disabled={isLockBusy || lockPinInput.length < 4 || lockPinConfirm.length < 4}
                >
                  {isLockBusy ? 'Saving...' : 'Enable App Lock'}
                </button>
              </form>
            ) : (
              <div className="about-lock-form">
                <div className="about-lock-actions">
                  {onLockNow && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        handleClose();
                        onLockNow();
                      }}
                    >
                      <Lock size={14} aria-hidden="true" />
                      <span>Lock Now</span>
                    </button>
                  )}
                  {biometricAvailable && !biometricEnrolled && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={isLockBusy}
                      onClick={() => void handleEnrollBiometrics()}
                    >
                      <Fingerprint size={14} aria-hidden="true" />
                      <span>Add Face ID / Biometrics</span>
                    </button>
                  )}
                </div>

                <form className="about-lock-form" onSubmit={(e) => void handleDisableAppLock(e)}>
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    autoComplete="off"
                    aria-label="Current PIN to disable App Lock"
                    placeholder="Enter current PIN to disable"
                    className="input-field"
                    value={disablePinInput}
                    onChange={(e) =>
                      setDisablePinInput(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                  />
                  <button
                    type="submit"
                    className="btn btn-ghost btn-sm"
                    disabled={isLockBusy || disablePinInput.length < 4}
                  >
                    Disable App Lock
                  </button>
                </form>
              </div>
            )}

            {lockFeedback && (
              <div
                className={`alert-box ${lockFeedback.ok ? 'alert-success' : 'alert-error'}`}
                role={lockFeedback.ok ? 'status' : 'alert'}
              >
                {lockFeedback.ok ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <AlertCircle size={14} aria-hidden="true" />
                )}
                <span>{lockFeedback.message}</span>
              </div>
            )}
          </div>

          <div className="about-safety-note">
            <ShieldCheck size={18} className="text-emerald" aria-hidden="true" />
            <span>
              All salaries, expenses, and scenarios stay 100% on your device, never uploaded to a
              server.
            </span>
          </div>

          <div className="about-footer-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                clearCopyTimer();
                setIsCopied(false);
                onOpenFeedback();
              }}
            >
              <MessageSquarePlus size={16} aria-hidden="true" />
              <span>Vote on Next Features</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={handleClose}>
              Back to App
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
