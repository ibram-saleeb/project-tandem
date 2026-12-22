import { useEffect, useRef } from 'react';

export interface ExitConfirmModalProps {
  isOpen: boolean;
  onStay: () => void;
  onExit: () => void;
}

/**
 * Accessible confirmation prompt shown on Android TWA / standalone PWA root screen
 * before exiting on a Back gesture or hardware Back press.
 */
export function ExitConfirmModal({ isOpen, onStay, onExit }: ExitConfirmModalProps) {
  const stayBtnRef = useRef<HTMLButtonElement | null>(null);
  const exitBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    stayBtnRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onStay();
        return;
      }
      if (e.key === 'Tab') {
        const stayEl = stayBtnRef.current;
        const exitEl = exitBtnRef.current;
        if (!stayEl || !exitEl) return;
        if (e.shiftKey && document.activeElement === stayEl) {
          e.preventDefault();
          exitEl.focus();
        } else if (!e.shiftKey && document.activeElement === exitEl) {
          e.preventDefault();
          stayEl.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [isOpen, onStay]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onStay}>
      <div
        className="modal-content glass-card exit-confirm-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="exit-confirm-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="exit-confirm-title" className="exit-confirm-title">
          Leave Project Tandem?
        </h2>
        <p className="exit-confirm-desc">
          Your household numbers stay saved locally on this device.
        </p>
        <div className="exit-confirm-actions">
          <button
            ref={stayBtnRef}
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onStay}
          >
            Stay in app
          </button>
          <button
            ref={exitBtnRef}
            type="button"
            className="btn btn-outline btn-sm"
            onClick={onExit}
          >
            Exit app
          </button>
        </div>
      </div>
    </div>
  );
}
