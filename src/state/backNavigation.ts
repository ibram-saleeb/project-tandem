import { isAndroidTwaContext, type PlatformDetectionScope } from '../config/proBillingConfig.ts';
import type { ActiveTab } from '../domain/types.ts';

export type BackNavigationAction =
  | 'close_exit_confirm'
  | 'close_mobile_tools'
  | 'close_feedback'
  | 'close_about'
  | 'close_export'
  | 'close_assumptions'
  | 'close_partner_share'
  | 'close_onboarding'
  | 'return_to_overview'
  | 'open_exit_confirm'
  | 'allow_browser_back';

export interface BackNavigationSnapshot {
  isExitConfirmOpen: boolean;
  isMobileToolsOpen: boolean;
  isFeedbackModalOpen: boolean;
  isAboutModalOpen: boolean;
  isExportModalOpen: boolean;
  isAssumptionsModalOpen: boolean;
  hasActivePartnerShareModal: boolean;
  isManualOnboardingOpen: boolean;
  activeTab: ActiveTab;
  isStandaloneOrTwa: boolean;
}

/**
 * Detects whether the app is launched as an Android TWA or installed standalone PWA
 * where an accidental hardware/gesture Back press on the root screen would immediately close the app.
 */
export function isStandaloneOrTwaDisplayMode(options?: {
  scope?: PlatformDetectionScope;
  win?: Pick<Window, 'matchMedia'> | null;
}): boolean {
  if (isAndroidTwaContext(options?.scope)) {
    return true;
  }
  const target =
    options?.win !== undefined ? options.win : typeof window !== 'undefined' ? window : null;
  if (!target || typeof target.matchMedia !== 'function') {
    return false;
  }
  try {
    return target.matchMedia('(display-mode: standalone)').matches === true;
  } catch {
    return false;
  }
}

/**
 * Resolves the highest-priority in-app action for a browser/Android Back button press.
 */
export function resolveBackNavigationAction(
  snapshot: BackNavigationSnapshot
): BackNavigationAction {
  if (snapshot.isExitConfirmOpen) return 'close_exit_confirm';
  if (snapshot.isMobileToolsOpen) return 'close_mobile_tools';
  if (snapshot.isFeedbackModalOpen) return 'close_feedback';
  if (snapshot.isAboutModalOpen) return 'close_about';
  if (snapshot.isExportModalOpen) return 'close_export';
  if (snapshot.isAssumptionsModalOpen) return 'close_assumptions';
  if (snapshot.hasActivePartnerShareModal) return 'close_partner_share';
  if (snapshot.isManualOnboardingOpen) return 'close_onboarding';
  if (snapshot.activeTab !== 'overview') return 'return_to_overview';
  if (snapshot.isStandaloneOrTwa) return 'open_exit_confirm';
  return 'allow_browser_back';
}

/**
 * Determines whether the single history sentinel entry should be armed so the next
 * Back press can be intercepted inside the app.
 */
export function shouldArmBackGuard(
  snapshot: BackNavigationSnapshot,
  hasUserInteracted = false
): boolean {
  if (snapshot.isExitConfirmOpen) {
    return false;
  }
  if (
    snapshot.isMobileToolsOpen ||
    snapshot.isFeedbackModalOpen ||
    snapshot.isAboutModalOpen ||
    snapshot.isExportModalOpen ||
    snapshot.isAssumptionsModalOpen ||
    snapshot.hasActivePartnerShareModal ||
    snapshot.isManualOnboardingOpen ||
    snapshot.activeTab !== 'overview'
  ) {
    return true;
  }
  return snapshot.isStandaloneOrTwa && hasUserInteracted;
}
