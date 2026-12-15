import { useState, useRef, useEffect, useCallback, type ChangeEvent } from 'react';
import {
  X,
  Download,
  Upload,
  FileText,
  FileCode,
  Printer,
  CheckCircle,
  AlertCircle,
  ExternalLink,
  Link2,
  Check
} from 'lucide-react';
import {
  canShowWebStripeCheckout,
  hasProFeatureAccess,
  PRO_BILLING_CONFIG
} from '../../config/proBillingConfig.ts';
import type { ProEntitlement } from '../../state/proEntitlement.ts';
import {
  exportStateToJson,
  exportStateToCsv,
  parseStateFromJson
} from '../../services/exporter.ts';
import { createPartnerShareLink } from '../../services/partnerShare.ts';
import type { AppState, HouseholdCalculationResult } from '../../domain/types.ts';

interface ImportStatus {
  success: boolean;
  message: string;
}

export interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  appState: AppState;
  calculatedData: HouseholdCalculationResult;
  onImportState: (newState: AppState) => void;
  showWebProCheckout?: boolean;
  proEntitlement?: ProEntitlement;
}

export function ExportModal(props: ExportModalProps) {
  if (!props.isOpen) return null;
  return <ExportModalContent {...props} />;
}

function ExportModalContent({
  onClose,
  appState,
  calculatedData,
  onImportState,
  showWebProCheckout = false,
  proEntitlement
}: ExportModalProps) {
  const [importStatus, setImportStatus] = useState<ImportStatus | null>(null);
  const [sharePassphrase, setSharePassphrase] = useState('');
  const [partnerShareUrl, setPartnerShareUrl] = useState<string | null>(null);
  const [partnerShareCopied, setPartnerShareCopied] = useState(false);
  const [partnerShareError, setPartnerShareError] = useState<string | null>(null);
  const [isGeneratingShareLink, setIsGeneratingShareLink] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const shareCopyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);
  const shareRequestIdRef = useRef(0);

  const clearShareCopyTimer = useCallback(() => {
    if (shareCopyTimerRef.current) {
      clearTimeout(shareCopyTimerRef.current);
      shareCopyTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      shareRequestIdRef.current += 1;
      clearShareCopyTimer();
    };
  }, [clearShareCopyTimer]);

  const handleClose = useCallback(() => {
    shareRequestIdRef.current += 1;
    clearShareCopyTimer();
    onClose();
  }, [clearShareCopyTimer, onClose]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleClose]);

  const handleDownloadJson = () => {
    exportStateToJson(appState);
  };

  const handleDownloadCsv = () => {
    exportStateToCsv(appState, calculatedData);
  };

  const handlePrintPdf = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleCreatePartnerShareLink = async () => {
    const requestId = shareRequestIdRef.current + 1;
    shareRequestIdRef.current = requestId;
    const isActiveRequest = () =>
      isMountedRef.current && shareRequestIdRef.current === requestId;

    setIsGeneratingShareLink(true);
    setPartnerShareError(null);
    setPartnerShareCopied(false);
    try {
      const result = await createPartnerShareLink(
        appState,
        sharePassphrase.trim() ? { passphrase: sharePassphrase.trim() } : undefined
      );
      if (!isActiveRequest()) return;
      if (!result.ok || !result.url) {
        setPartnerShareUrl(null);
        setPartnerShareError(result.error || 'Unable to generate partner share link.');
        return;
      }
      setPartnerShareUrl(result.url);
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(result.url);
          if (isActiveRequest()) {
            setPartnerShareCopied(true);
            clearShareCopyTimer();
            shareCopyTimerRef.current = setTimeout(() => {
              if (isMountedRef.current) {
                setPartnerShareCopied(false);
              }
              shareCopyTimerRef.current = null;
            }, 3000);
          }
        } catch {
          // Clipboard permission may be restricted; fallback input stays selectable
        }
      }
    } finally {
      if (isMountedRef.current && shareRequestIdRef.current === requestId) {
        setIsGeneratingShareLink(false);
      }
    }
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = typeof event.target?.result === 'string' ? event.target.result : '';
      const result = parseStateFromJson(content);

      if (result.success && result.state) {
        onImportState(result.state);
        setImportStatus({
          success: true,
          message: 'Tandem state successfully imported and recalculated!'
        });
      } else {
        setImportStatus({
          success: false,
          message: result.error || 'Unable to parse backup file.'
        });
      }
    };
    reader.onerror = () => {
      setImportStatus({
        success: false,
        message: 'Unable to read the selected backup file.'
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const webCheckoutActive = canShowWebStripeCheckout({
    proCheckoutEnabled: showWebProCheckout
  });
  const isPdfPrintUnlocked = hasProFeatureAccess({
    proCheckoutEnabled: showWebProCheckout,
    isPro: Boolean(proEntitlement?.isPro)
  });

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div
        className="modal-content export-modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <Download className="icon-md text-primary" />
            <div>
              <h3 id="export-modal-title" className="modal-title">
                Backup, Export &amp; Restore
              </h3>
              <p className="modal-subtitle">
                Download your household snapshot or restore from a backup
              </p>
            </div>
          </div>
          <button type="button" className="btn-close" onClick={handleClose} aria-label="Close modal">
            <X className="icon-sm" />
          </button>
        </div>

        <div className="modal-body export-modal-body">
          {/* Export Options Grid */}
          <div className="export-grid">
            <div className="export-card">
              <div className="export-card-header">
                <FileCode className="icon-md text-info" />
                <h4>JSON State Backup</h4>
              </div>
              <p className="export-card-desc">
                Full 1-click snapshot of all partners, salaries, super settings, extra incomes,
                expenses, and scenario settings. Use this file to restore your state anytime.
              </p>
              <button type="button" className="btn btn-primary btn-block" onClick={handleDownloadJson}>
                <Download className="icon-sm" /> Download JSON Backup
              </button>
            </div>

            <div className="export-card">
              <div className="export-card-header">
                <FileText className="icon-md text-warning" />
                <h4>CSV Spreadsheet Report</h4>
              </div>
              <p className="export-card-desc">
                Formatted multi-section CSV report containing net cashflow summaries, tax details,
                and normalised expense breakdowns ready for Microsoft Excel or Google Sheets.
              </p>
              <button type="button" className="btn btn-secondary btn-block" onClick={handleDownloadCsv}>
                <Download className="icon-sm" /> Download CSV Report
              </button>
            </div>
          </div>

          <div className="export-card export-print-card">
            <div className="export-card-header">
              <Printer className="icon-md text-primary" aria-hidden="true" />
              <h4>1-Page PDF / Print Summary</h4>
              {webCheckoutActive && (
                <span className="about-pro-price-pill">
                  {proEntitlement?.isPro ? 'Lifetime Pro' : PRO_BILLING_CONFIG.priceLabel}
                </span>
              )}
            </div>
            <p className="export-card-desc">
              Clean A4 household snapshot of take-home pay, ATO tax &amp; super, expense breakdown,
              and active What-If scenario — ideal for money dates or mortgage broker meetings.
            </p>
            {isPdfPrintUnlocked ? (
              <button type="button" className="btn btn-secondary btn-block" onClick={handlePrintPdf}>
                <Printer className="icon-sm" aria-hidden="true" /> Print / Save as PDF
              </button>
            ) : (
              <a
                href={PRO_BILLING_CONFIG.stripePaymentLinkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-block"
              >
                <span>Unlock 1-Page PDF Summary ({PRO_BILLING_CONFIG.priceLabel})</span>
                <ExternalLink className="icon-sm" aria-hidden="true" />
              </a>
            )}
          </div>

          <div className="export-card">
            <div className="export-card-header">
              <Link2 className="icon-md text-primary" aria-hidden="true" />
              <h4>Share Snapshot with Partner</h4>
            </div>
            <p className="export-card-desc">
              Generate an encrypted 1-tap link to send your household setup to your partner&apos;s
              device. Add an optional passphrase for 2-factor protection (encrypted in{' '}
              <code>#share=...</code>, never sent to a server).
            </p>
            <label htmlFor="export-share-passphrase" className="sr-only">
              Optional passphrase for 2-factor partner share link
            </label>
            <input
              id="export-share-passphrase"
              type="password"
              autoComplete="off"
              maxLength={64}
              placeholder="Optional passphrase (4+ chars for 2-factor link)"
              className="input-field"
              value={sharePassphrase}
              onChange={(e) => {
                setSharePassphrase(e.target.value);
                setPartnerShareUrl(null);
                setPartnerShareCopied(false);
                setPartnerShareError(null);
                clearShareCopyTimer();
              }}
            />
            <button
              type="button"
              className="btn btn-secondary btn-block"
              disabled={isGeneratingShareLink}
              onClick={() => void handleCreatePartnerShareLink()}
            >
              {partnerShareCopied ? (
                <>
                  <Check className="icon-sm" aria-hidden="true" /> Partner Link Copied!
                </>
              ) : (
                <>
                  <Link2 className="icon-sm" aria-hidden="true" />{' '}
                  {isGeneratingShareLink ? 'Encrypting...' : 'Copy Encrypted Partner Link'}
                </>
              )}
            </button>
            {partnerShareUrl && (
              <input
                type="text"
                readOnly
                aria-label="Encrypted partner share link"
                className="input-field"
                value={partnerShareUrl}
                onFocus={(e) => e.currentTarget.select()}
              />
            )}
            {partnerShareError && (
              <div className="alert-box alert-error" role="alert">
                <AlertCircle className="icon-sm inline-icon text-deficit" aria-hidden="true" />
                <span>{partnerShareError}</span>
              </div>
            )}
          </div>

          <hr className="export-divider" />

          {/* Import / Restore Section */}
          <div className="import-section">
            <div className="import-header">
              <Upload className="icon-md text-primary" />
              <div>
                <h4>Restore From Backup (.json)</h4>
                <p className="import-desc">
                  Select a previously exported Tandem `.json` file to restore your household data.
                </p>
              </div>
            </div>

            <div className="import-action-row">
              <input
                type="file"
                ref={fileInputRef}
                accept=".json,application/json"
                onChange={handleFileUpload}
                style={{ display: 'none' }}
              />
              <button type="button" className="btn btn-outline" onClick={() => fileInputRef.current?.click()}>
                <Upload className="icon-sm" /> Choose Backup File...
              </button>
            </div>

            {importStatus && (
              <div className={`alert-box ${importStatus.success ? 'alert-success' : 'alert-error'}`}>
                {importStatus.success ? (
                  <CheckCircle className="icon-sm inline-icon text-surplus" />
                ) : (
                  <AlertCircle className="icon-sm inline-icon text-deficit" />
                )}
                <span>{importStatus.message}</span>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={handleClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
