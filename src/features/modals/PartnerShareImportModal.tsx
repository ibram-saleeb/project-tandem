import { useEffect } from 'react';
import { X, Link2, ShieldCheck, AlertCircle } from 'lucide-react';
import type { AppState } from '../../domain/types.ts';

export interface PartnerShareImportModalProps {
  pendingState: AppState | null;
  errorMessage: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible review-before-import confirmation modal for encrypted #share=... partner links.
 * Never overwrites local household data without explicit user confirmation.
 */
export function PartnerShareImportModal({
  pendingState,
  errorMessage,
  onConfirm,
  onCancel
}: PartnerShareImportModalProps) {
  const hasValidPendingState = Boolean(pendingState && !errorMessage);
  const isOpen = Boolean(pendingState || errorMessage);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const partnerCount = pendingState?.partners?.length ?? 0;
  const partnerNames = pendingState?.partners
    ?.map((p) => p?.name?.trim())
    .filter(Boolean)
    .join(' & ');
  const expenseCount = pendingState?.expenses?.length ?? 0;
  const scenarioCount = pendingState?.scenarios?.length ?? 0;

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div
        className="modal-content export-modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="partner-share-import-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <Link2 className="icon-md text-primary" aria-hidden="true" />
            <div>
              <h3 id="partner-share-import-title" className="modal-title">
                {hasValidPendingState ? 'Import Partner Snapshot?' : 'Partner Share Link Error'}
              </h3>
              <p className="modal-subtitle">
                {hasValidPendingState
                  ? 'Decrypted locally on your device — review before replacing your numbers.'
                  : 'This encrypted partner snapshot could not be loaded.'}
              </p>
            </div>
          </div>
          <button type="button" className="btn-close" onClick={onCancel} aria-label="Close modal">
            <X className="icon-sm" aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body export-modal-body">
          {errorMessage || !hasValidPendingState ? (
            <div className="alert-box alert-error" role="alert">
              <AlertCircle className="icon-sm inline-icon text-deficit" aria-hidden="true" />
              <span>{errorMessage || 'Unable to decode partner share link.'}</span>
            </div>
          ) : (
            <>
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
            </>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            {hasValidPendingState ? 'Cancel' : 'Close'}
          </button>
          {hasValidPendingState && (
            <button type="button" className="btn btn-primary" onClick={onConfirm}>
              Import Partner Snapshot
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
