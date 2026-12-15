import { useState, useEffect, type FormEvent } from 'react';
import { X, Link2, ShieldCheck, AlertCircle, Lock } from 'lucide-react';
import type { AppState } from '../../domain/types.ts';

export interface PartnerShareImportModalProps {
  pendingState: AppState | null;
  requiresPassphrase?: boolean;
  isDecrypting?: boolean;
  errorMessage: string | null;
  onSubmitPassphrase?: (passphrase: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible review-before-import confirmation modal for encrypted #share=... partner links.
 * Supports both 1-tap `v1` links and 2-factor passphrase-protected `v2` links.
 * Never overwrites local household data without explicit user confirmation.
 */
export function PartnerShareImportModal(props: PartnerShareImportModalProps) {
  const hasValidPendingState = Boolean(props.pendingState && !props.errorMessage);
  const isPassphrasePrompt = Boolean(props.requiresPassphrase && !props.pendingState);
  const isOpen = hasValidPendingState || isPassphrasePrompt || Boolean(props.errorMessage);
  if (!isOpen) return null;
  return <PartnerShareImportModalContent {...props} />;
}

function PartnerShareImportModalContent({
  pendingState,
  requiresPassphrase = false,
  isDecrypting = false,
  errorMessage,
  onSubmitPassphrase,
  onConfirm,
  onCancel
}: PartnerShareImportModalProps) {
  const [passphrase, setPassphrase] = useState('');
  const hasValidPendingState = Boolean(pendingState && !errorMessage);
  const isPassphrasePrompt = Boolean(requiresPassphrase && !pendingState);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPassphrase('');
        onCancel();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  const handleClose = () => {
    setPassphrase('');
    onCancel();
  };

  const handlePassphraseSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!passphrase.trim() || !onSubmitPassphrase) return;
    onSubmitPassphrase(passphrase.trim());
  };

  const partnerNames = pendingState?.partners
    ?.map((p) => p?.name?.trim())
    .filter(Boolean)
    .join(' & ');
  const partnerCount = pendingState?.partners?.length ?? 0;
  const expenseCount = pendingState?.expenses?.length ?? 0;
  const scenarioCount = pendingState?.scenarios?.length ?? 0;

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div
        className="modal-content export-modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="partner-share-import-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-group">
            {isPassphrasePrompt ? (
              <Lock className="icon-md text-primary" aria-hidden="true" />
            ) : (
              <Link2 className="icon-md text-primary" aria-hidden="true" />
            )}
            <div>
              <h3 id="partner-share-import-title" className="modal-title">
                {hasValidPendingState
                  ? 'Import Partner Snapshot?'
                  : isPassphrasePrompt
                    ? 'Enter Partner Passphrase'
                    : 'Partner Share Link Error'}
              </h3>
              <p className="modal-subtitle">
                {hasValidPendingState
                  ? 'Decrypted locally on your device — review before replacing your numbers.'
                  : isPassphrasePrompt
                    ? 'This 2-factor partner snapshot is protected with a shared passphrase.'
                    : 'This encrypted partner snapshot could not be loaded.'}
              </p>
            </div>
          </div>
          <button type="button" className="btn-close" onClick={handleClose} aria-label="Close modal">
            <X className="icon-sm" aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body export-modal-body">
          {isPassphrasePrompt ? (
            <form className="about-lock-form" onSubmit={handlePassphraseSubmit}>
              <label htmlFor="partner-share-passphrase-input" className="sr-only">
                Partner share passphrase
              </label>
              <input
                id="partner-share-passphrase-input"
                type="password"
                autoComplete="off"
                placeholder="Enter passphrase from your partner"
                className="input-field"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                autoFocus
              />
              {errorMessage && (
                <div className="alert-box alert-error" role="alert">
                  <AlertCircle className="icon-sm inline-icon text-deficit" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}
              <button
                type="submit"
                className="btn btn-primary btn-block"
                disabled={isDecrypting || !passphrase.trim()}
              >
                {isDecrypting ? 'Decrypting...' : 'Unlock Snapshot'}
              </button>
            </form>
          ) : errorMessage ? (
            <div className="alert-box alert-error" role="alert">
              <AlertCircle className="icon-sm inline-icon text-deficit" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          ) : (
            <div className="export-card">
              <div className="export-card-header">
                <ShieldCheck className="icon-md text-primary" aria-hidden="true" />
                <h4>{partnerNames || 'Household Snapshot'}</h4>
              </div>
              <p className="export-card-desc">
                Includes{' '}
                <strong>
                  {partnerCount} {partnerCount === 1 ? 'partner' : 'partners'}
                </strong>
                ,{' '}
                <strong>
                  {expenseCount} {expenseCount === 1 ? 'expense' : 'expenses'}
                </strong>
                , and{' '}
                <strong>
                  {scenarioCount} saved {scenarioCount === 1 ? 'scenario' : 'scenarios'}
                </strong>
                .
              </p>
              <p className="export-card-desc">
                Importing will replace the household numbers stored locally on this device. Your
                partner&apos;s snapshot stays 100% on-device.
              </p>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={handleClose}>
            {hasValidPendingState || isPassphrasePrompt ? 'Cancel' : 'Close'}
          </button>
          {hasValidPendingState && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setPassphrase('');
                onConfirm();
              }}
            >
              Import Partner Snapshot
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
