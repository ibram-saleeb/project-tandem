import { describe, expect, it, vi } from 'vitest';
import {
  isStandaloneOrTwaDisplayMode,
  resolveBackNavigationAction,
  shouldArmBackGuard,
  type BackNavigationSnapshot
} from './backNavigation.ts';

function createBaseSnapshot(
  overrides: Partial<BackNavigationSnapshot> = {}
): BackNavigationSnapshot {
  return {
    isExitConfirmOpen: false,
    isMobileToolsOpen: false,
    isFeedbackModalOpen: false,
    isAboutModalOpen: false,
    isExportModalOpen: false,
    isAssumptionsModalOpen: false,
    hasActivePartnerShareModal: false,
    isManualOnboardingOpen: false,
    activeTab: 'overview',
    isStandaloneOrTwa: false,
    ...overrides
  };
}

describe('backNavigation state helper', () => {
  describe('isStandaloneOrTwaDisplayMode', () => {
    it('returns true for Android TWA referrers even when matchMedia is unavailable or false', () => {
      expect(
        isStandaloneOrTwaDisplayMode({
          scope: { referrer: 'android-app://app.pages.project_tandem.twa' },
          win: null
        })
      ).toBe(true);

      expect(
        isStandaloneOrTwaDisplayMode({
          scope: { referrer: 'ANDROID-APP://APP.PAGES.PROJECT_TANDEM.TWA' },
          win: { matchMedia: () => ({ matches: false }) as MediaQueryList }
        })
      ).toBe(true);
    });

    it('returns true when (display-mode: standalone) matches on web', () => {
      const matchMedia = vi.fn(() => ({ matches: true }) as MediaQueryList);
      expect(
        isStandaloneOrTwaDisplayMode({
          scope: { referrer: 'https://projecttandem.app/' },
          win: { matchMedia }
        })
      ).toBe(true);
      expect(matchMedia).toHaveBeenCalledWith('(display-mode: standalone)');
    });

    it('returns false when non-TWA and standalone media query does not match, is missing, or throws', () => {
      expect(
        isStandaloneOrTwaDisplayMode({
          scope: { referrer: 'https://projecttandem.app/' },
          win: { matchMedia: () => ({ matches: false }) as MediaQueryList }
        })
      ).toBe(false);

      expect(
        isStandaloneOrTwaDisplayMode({
          scope: { referrer: '' },
          win: { matchMedia: () => ({ matches: 1 as unknown as boolean }) as MediaQueryList }
        })
      ).toBe(false);

      expect(
        isStandaloneOrTwaDisplayMode({
          scope: { referrer: '' },
          win: null
        })
      ).toBe(false);

      expect(
        isStandaloneOrTwaDisplayMode({
          scope: { referrer: '' },
          win: {} as Pick<Window, 'matchMedia'>
        })
      ).toBe(false);

      expect(
        isStandaloneOrTwaDisplayMode({
          scope: { referrer: '' },
          win: {
            matchMedia: () => {
              throw new Error('SecurityError');
            }
          }
        })
      ).toBe(false);
    });
  });

  describe('resolveBackNavigationAction (all 11 priority branches)', () => {
    it('resolves every branch in strict priority order when lower-priority flags are also set', () => {
      expect(
        resolveBackNavigationAction(
          createBaseSnapshot({
            isExitConfirmOpen: true,
            isMobileToolsOpen: true,
            isFeedbackModalOpen: true,
            isAboutModalOpen: true,
            isExportModalOpen: true,
            isAssumptionsModalOpen: true,
            hasActivePartnerShareModal: true,
            isManualOnboardingOpen: true,
            activeTab: 'scenario',
            isStandaloneOrTwa: true
          })
        )
      ).toBe('close_exit_confirm');

      expect(
        resolveBackNavigationAction(
          createBaseSnapshot({
            isMobileToolsOpen: true,
            isFeedbackModalOpen: true,
            isAboutModalOpen: true,
            isExportModalOpen: true,
            isAssumptionsModalOpen: true,
            hasActivePartnerShareModal: true,
            isManualOnboardingOpen: true,
            activeTab: 'scenario',
            isStandaloneOrTwa: true
          })
        )
      ).toBe('close_mobile_tools');

      expect(
        resolveBackNavigationAction(
          createBaseSnapshot({
            isFeedbackModalOpen: true,
            isAboutModalOpen: true,
            isExportModalOpen: true,
            isAssumptionsModalOpen: true,
            hasActivePartnerShareModal: true,
            isManualOnboardingOpen: true,
            activeTab: 'scenario',
            isStandaloneOrTwa: true
          })
        )
      ).toBe('close_feedback');

      expect(
        resolveBackNavigationAction(
          createBaseSnapshot({
            isAboutModalOpen: true,
            isExportModalOpen: true,
            isAssumptionsModalOpen: true,
            hasActivePartnerShareModal: true,
            isManualOnboardingOpen: true,
            activeTab: 'scenario',
            isStandaloneOrTwa: true
          })
        )
      ).toBe('close_about');

      expect(
        resolveBackNavigationAction(
          createBaseSnapshot({
            isExportModalOpen: true,
            isAssumptionsModalOpen: true,
            hasActivePartnerShareModal: true,
            isManualOnboardingOpen: true,
            activeTab: 'scenario',
            isStandaloneOrTwa: true
          })
        )
      ).toBe('close_export');

      expect(
        resolveBackNavigationAction(
          createBaseSnapshot({
            isAssumptionsModalOpen: true,
            hasActivePartnerShareModal: true,
            isManualOnboardingOpen: true,
            activeTab: 'scenario',
            isStandaloneOrTwa: true
          })
        )
      ).toBe('close_assumptions');

      expect(
        resolveBackNavigationAction(
          createBaseSnapshot({
            hasActivePartnerShareModal: true,
            isManualOnboardingOpen: true,
            activeTab: 'scenario',
            isStandaloneOrTwa: true
          })
        )
      ).toBe('close_partner_share');

      expect(
        resolveBackNavigationAction(
          createBaseSnapshot({
            isManualOnboardingOpen: true,
            activeTab: 'scenario',
            isStandaloneOrTwa: true
          })
        )
      ).toBe('close_onboarding');

      expect(
        resolveBackNavigationAction(
          createBaseSnapshot({
            activeTab: 'income',
            isStandaloneOrTwa: true
          })
        )
      ).toBe('return_to_overview');

      expect(
        resolveBackNavigationAction(
          createBaseSnapshot({
            activeTab: 'expenses',
            isStandaloneOrTwa: false
          })
        )
      ).toBe('return_to_overview');

      expect(
        resolveBackNavigationAction(
          createBaseSnapshot({
            activeTab: 'scenario',
            isStandaloneOrTwa: false
          })
        )
      ).toBe('return_to_overview');

      expect(
        resolveBackNavigationAction(
          createBaseSnapshot({
            activeTab: 'overview',
            isStandaloneOrTwa: true
          })
        )
      ).toBe('open_exit_confirm');

      expect(resolveBackNavigationAction(createBaseSnapshot())).toBe('allow_browser_back');
    });
  });

  describe('shouldArmBackGuard', () => {
    it('returns false whenever isExitConfirmOpen is true (prevents sentinel re-arming during exit prompt)', () => {
      expect(
        shouldArmBackGuard(createBaseSnapshot({ isExitConfirmOpen: true }), false)
      ).toBe(false);
      expect(
        shouldArmBackGuard(
          createBaseSnapshot({
            isExitConfirmOpen: true,
            isAboutModalOpen: true,
            activeTab: 'scenario',
            isStandaloneOrTwa: true
          }),
          true
        )
      ).toBe(false);
    });

    it.each([
      { isMobileToolsOpen: true },
      { isFeedbackModalOpen: true },
      { isAboutModalOpen: true },
      { isExportModalOpen: true },
      { isAssumptionsModalOpen: true },
      { hasActivePartnerShareModal: true },
      { isManualOnboardingOpen: true },
      { activeTab: 'income' as const },
      { activeTab: 'expenses' as const },
      { activeTab: 'scenario' as const }
    ])('returns true for overlay/non-overview state %j even before user interaction', (patch) => {
      expect(shouldArmBackGuard(createBaseSnapshot(patch), false)).toBe(true);
      expect(shouldArmBackGuard(createBaseSnapshot(patch), true)).toBe(true);
    });

    it('requires hasUserInteracted=true on overview root when running as standalone/TWA', () => {
      const twaRoot = createBaseSnapshot({ isStandaloneOrTwa: true, activeTab: 'overview' });
      expect(shouldArmBackGuard(twaRoot)).toBe(false);
      expect(shouldArmBackGuard(twaRoot, false)).toBe(false);
      expect(shouldArmBackGuard(twaRoot, true)).toBe(true);
    });

    it('returns false on standard web browser overview root even after user interaction', () => {
      const webRoot = createBaseSnapshot({ isStandaloneOrTwa: false, activeTab: 'overview' });
      expect(shouldArmBackGuard(webRoot, false)).toBe(false);
      expect(shouldArmBackGuard(webRoot, true)).toBe(false);
    });
  });
});
