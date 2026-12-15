import { useState, useEffect, useRef, type FormEvent } from 'react';
import { Lock, Fingerprint, AlertCircle, RotateCcw } from 'lucide-react';
import {
  isPlatformBiometricAvailable,
  readAppLockConfig,
  verifyAppLockPin,
  verifyBiometricUnlock
} from '../../services/appLock.ts';

export interface AppLockOverlayProps {
  isLocked: boolean;
  onUnlock: () => void;
  onResetLocalData: () => void;
}

/**
 * Full-screen local-first Privacy Lock overlay (4–6 digit PIN + optional Face ID / Biometrics).
 * Hides household financial numbers behind a calm Editorial Warm Paper surface until unlocked.
 */
export function AppLockOverlay(props: AppLockOverlayProps) {
  if (!props.isLocked) return null;
  return <AppLockOverlayContent {...props} />;
}

function AppLockOverlayContent({
  onUnlock,
  onResetLocalData
}: AppLockOverlayProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [biometricHardwareAvailable, setBiometricHardwareAvailable] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const isMountedRef = useRef(true);
  const hasBiometricCredential = Boolean(readAppLockConfig()?.biometricCredentialId);
  const canUseBiometrics = hasBiometricCredential && biometricHardwareAvailable;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!hasBiometricCredential) return;
    let cancelled = false;
    void isPlatformBiometricAvailable().then((available) => {
      if (!cancelled) {
        setBiometricHardwareAvailable(available);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [hasBiometricCredential]);

  const handlePinSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setIsVerifying(true);
    try {
      const ok = await verifyAppLockPin(pin);
      if (!isMountedRef.current) return;
      if (ok) {
        setPin('');
        setShowResetConfirm(false);
        onUnlock();
      } else {
        setError('Incorrect PIN. Please try again.');
        setPin('');
      }
    } finally {
      if (isMountedRef.current) {
        setIsVerifying(false);
      }
    }
  };

  const handleBiometricUnlock = async () => {
    setError(null);
    setIsVerifying(true);
    try {
      const result = await verifyBiometricUnlock();
      if (!isMountedRef.current) return;
      if (result.ok) {
        setPin('');
        setShowResetConfirm(false);
        onUnlock();
      } else {
        setError(result.error || 'Biometric unlock failed. Use your PIN instead.');
      }
    } finally {
      if (isMountedRef.current) {
        setIsVerifying(false);
      }
    }
  };

  return (
    <div
      className="app-lock-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-lock-title"
    >
      <div className="app-lock-card">
        <div className="about-icon-badge">
          <Lock size={24} className="text-primary" aria-hidden="true" />
        </div>
        <h2 id="app-lock-title" className="about-title">
          Project Tandem Locked
        </h2>
        <p className="about-subtitle">
          Enter your local PIN{canUseBiometrics ? ' or use device biometrics' : ''} to view your
          household numbers.
        </p>

        <form className="about-lock-form" onSubmit={(e) => void handlePinSubmit(e)}>
          <label htmlFor="app-lock-pin-input" className="sr-only">
            Enter 4 to 6 digit PIN
          </label>
          <input
            id="app-lock-pin-input"
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            autoComplete="off"
            placeholder="4–6 digit PIN"
            className="input-field app-lock-pin-input"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            autoFocus
          />
          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={isVerifying || pin.length < 4}
          >
            {isVerifying ? 'Checking...' : 'Unlock'}
          </button>
        </form>

        {canUseBiometrics && (
          <button
            type="button"
            className="btn btn-secondary btn-block"
            disabled={isVerifying}
            onClick={() => void handleBiometricUnlock()}
          >
            <Fingerprint size={16} aria-hidden="true" />
            <span>Unlock with Face ID / Biometrics</span>
          </button>
        )}

        {error && (
          <div className="alert-box alert-error" role="alert">
            <AlertCircle className="icon-sm inline-icon text-deficit" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {!showResetConfirm ? (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setError(null);
              setShowResetConfirm(true);
            }}
          >
            Forgot PIN?
          </button>
        ) : (
          <div className="app-lock-reset-box">
            <p className="export-card-desc">
              Because Project Tandem has zero server accounts, resetting your PIN clears the local
              household data stored in this browser.
            </p>
            <div className="about-lock-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowResetConfirm(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setPin('');
                  setError(null);
                  setShowResetConfirm(false);
                  onResetLocalData();
                }}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Reset App Lock &amp; Data</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
