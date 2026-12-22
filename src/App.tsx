import { useState, useMemo, useCallback, useRef, useEffect, lazy, Suspense } from 'react';
import { annualiseAmount, calculateHousehold } from './domain/calculator.ts';
import { resolveFeatureFlags, setStoredFeatureFlag } from './config/featureFlags.ts';
import {
  canShowWebStripeCheckout,
  hasProFeatureAccess,
  isAndroidTwaContext
} from './config/proBillingConfig.ts';
import {
  activateProEntitlement,
  buildCleanUrlWithoutProParam,
  detectProActivationFromSearch,
  readProEntitlement,
  type ProEntitlement
} from './state/proEntitlement.ts';
import {
  applyThemeToDocument,
  cycleThemePreference,
  readThemePreference,
  writeThemePreference,
  type ThemePreference
} from './state/theme.ts';
import {
  isStandaloneOrTwaDisplayMode,
  resolveBackNavigationAction,
  shouldArmBackGuard,
  type BackNavigationSnapshot
} from './state/backNavigation.ts';
import { resolveActiveScenario, type ScenarioSnapshotInput } from './domain/scenarios.ts';
import {
  buildCleanUrlWithoutShareHash,
  decodePartnerShareHash,
  hasPartnerShareHash,
  inspectPartnerShareHash
} from './services/partnerShare.ts';
import {
  APP_LOCK_AUTO_LOCK_MS,
  clearAppLockConfig,
  isAppLockEnabled
} from './services/appLock.ts';
import { DEFAULT_APP_STATE } from './state/defaults.ts';
import { STORAGE_KEY, LEGACY_STORAGE_KEY } from './state/schema.ts';
import type { ActiveTab, AppState, ClosedMonthRecord, ContextualInsight, Partner } from './domain/types.ts';
import type { IncomeSubView } from './features/income/IncomeSection.tsx';
import type { ScenarioToolTab } from './features/scenarios/ScenarioEngine.tsx';
import { useHouseholdStore } from './state/useHouseholdStore.ts';
import { formatMoney } from './utils/formatters.ts';

import { DesktopSidebar } from './ui/DesktopSidebar.tsx';
import { NavTabs } from './ui/NavTabs.tsx';
import { CelebrationToast, type CelebrationToastData } from './ui/CelebrationToast.tsx';
import { HeroDashboard } from './features/overview/HeroDashboard.tsx';
import { OnboardingRevealModal } from './features/onboarding/OnboardingRevealModal.tsx';
import { HouseholdSummaryPrintSheet } from './features/modals/HouseholdSummaryPrintSheet.tsx';
import { ExitConfirmModal } from './features/modals/ExitConfirmModal.tsx';

const IncomeSection = lazy(() =>
  import('./features/income/IncomeSection.tsx').then((m) => ({ default: m.IncomeSection }))
);
const ExpenseSection = lazy(() =>
  import('./features/expenses/ExpenseSection.tsx').then((m) => ({ default: m.ExpenseSection }))
);
const ScenarioEngine = lazy(() =>
  import('./features/scenarios/ScenarioEngine.tsx').then((m) => ({ default: m.ScenarioEngine }))
);
const AssumptionsModal = lazy(() =>
  import('./features/modals/AssumptionsModal.tsx').then((m) => ({ default: m.AssumptionsModal }))
);
const ExportModal = lazy(() =>
  import('./features/modals/ExportModal.tsx').then((m) => ({ default: m.ExportModal }))
);
const PartnerShareImportModal = lazy(() =>
  import('./features/modals/PartnerShareImportModal.tsx').then((m) => ({
    default: m.PartnerShareImportModal
  }))
);
const AppLockOverlay = lazy(() =>
  import('./features/modals/AppLockOverlay.tsx').then((m) => ({ default: m.AppLockOverlay }))
);
const FeedbackModal = lazy(() => import('./features/modals/FeedbackModal.tsx'));
const AboutModal = lazy(() =>
  import('./features/modals/AboutModal.tsx').then((m) => ({ default: m.AboutModal }))
);

export default function App() {
  const { state: appState, actions } = useHouseholdStore();
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [incomeSubView, setIncomeSubView] = useState<IncomeSubView>('salaries');
  const [scenarioToolTab, setScenarioToolTab] = useState<ScenarioToolTab>('life');
  const [isAssumptionsModalOpen, setIsAssumptionsModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);
  const [isMobileToolsOpen, setIsMobileToolsOpen] = useState(false);
  const [isExitConfirmOpen, setIsExitConfirmOpen] = useState(false);
  const [themePreference, setThemePreference] = useState<ThemePreference>(() =>
    readThemePreference()
  );
  const [isStandaloneOrTwa] = useState<boolean>(() => isStandaloneOrTwaDisplayMode());
  const bypassBackGuardRef = useRef(false);
  const exitRequestedRef = useRef(false);
  const hasUserInteractedRef = useRef(false);
  const [pendingPartnerShareState, setPendingPartnerShareState] = useState<AppState | null>(null);
  const [pendingPassphraseShareHash, setPendingPassphraseShareHash] = useState<string | null>(null);
  const [isDecryptingPartnerShare, setIsDecryptingPartnerShare] = useState(false);
  const [partnerShareImportError, setPartnerShareImportError] = useState<string | null>(null);
  const [isAppLocked, setIsAppLocked] = useState<boolean>(() => isAppLockEnabled());
  const hiddenAtRef = useRef<number | null>(null);
  const initialPartnerShareHashRef = useRef<string | null>(
    typeof window !== 'undefined' && hasPartnerShareHash(window.location.hash)
      ? window.location.hash
      : null
  );
  const [isResolvingPartnerShare, setIsResolvingPartnerShare] = useState<boolean>(
    () => typeof window !== 'undefined' && hasPartnerShareHash(window.location.hash)
  );
  const partnerShareDecodeSeqRef = useRef(0);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(
    () => !appState.onboardingCompleted
  );
  const [initialFlags] = useState(() => resolveFeatureFlags());
  const [labsAiEnabled, setLabsAiEnabled] = useState<boolean>(initialFlags.labsAi);
  const [proBootstrap] = useState<{
    entitlement: ProEntitlement;
    justActivated: boolean;
  }>(() => {
    if (
      typeof window !== 'undefined' &&
      !isAndroidTwaContext() &&
      detectProActivationFromSearch(window.location.search)
    ) {
      return {
        entitlement: activateProEntitlement('stripe_web'),
        justActivated: true
      };
    }
    return {
      entitlement: readProEntitlement(),
      justActivated: false
    };
  });
  const proEntitlement = proBootstrap.entitlement;
  const showWebProCheckout = useMemo(
    () => canShowWebStripeCheckout({ proCheckoutEnabled: initialFlags.proCheckout }),
    [initialFlags.proCheckout]
  );
  const canUseProFeatures = useMemo(
    () =>
      hasProFeatureAccess({
        proCheckoutEnabled: initialFlags.proCheckout,
        isPro: proEntitlement.isPro
      }),
    [initialFlags.proCheckout, proEntitlement.isPro]
  );
  const effectiveLabsAiEnabled = labsAiEnabled && canUseProFeatures;
  const [celebrationToast, setCelebrationToast] = useState<CelebrationToastData | null>(() =>
    proBootstrap.justActivated
      ? {
          id: 1,
          title: 'Lifetime Pro unlocked',
          detail: 'Thank you for supporting Project Tandem on web.'
        }
      : null
  );
  const toastCounterRef = useRef(proBootstrap.justActivated ? 1 : 0);

  const handleToggleLabsAi = useCallback((nextEnabled: boolean) => {
    const updated = setStoredFeatureFlag('labsAi', nextEnabled);
    setLabsAiEnabled(updated.labsAi);
  }, []);

  const handleChangeTheme = useCallback((nextPreference: ThemePreference) => {
    writeThemePreference(nextPreference);
    setThemePreference(nextPreference);
    applyThemeToDocument(nextPreference);
  }, []);

  const handleCycleTheme = useCallback(() => {
    const next = cycleThemePreference(themePreference);
    writeThemePreference(next);
    setThemePreference(next);
    applyThemeToDocument(next);
  }, [themePreference]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    applyThemeToDocument(themePreference);
    if (themePreference !== 'system' || typeof window.matchMedia !== 'function') return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = () => {
      applyThemeToDocument('system');
    };
    mediaQuery.addEventListener?.('change', handleMediaChange);
    return () => {
      mediaQuery.removeEventListener?.('change', handleMediaChange);
    };
  }, [themePreference]);

  const showCelebration = useCallback((title: string, detail?: string) => {
    toastCounterRef.current += 1;
    setCelebrationToast({ id: toastCounterRef.current, title, detail });
  }, []);

  const dismissCelebration = useCallback(() => {
    setCelebrationToast(null);
  }, []);

  useEffect(() => {
    if (!proBootstrap.justActivated || typeof window === 'undefined') return;
    const cleanUrl = buildCleanUrlWithoutProParam(window.location.href);
    if (cleanUrl && window.history?.replaceState) {
      window.history.replaceState(null, '', cleanUrl);
    }
  }, [proBootstrap.justActivated]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibilityChange = () => {
      if (!isAppLockEnabled()) {
        hiddenAtRef.current = null;
        return;
      }
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === 'visible' && hiddenAtRef.current !== null) {
        if (Date.now() - hiddenAtRef.current >= APP_LOCK_AUTO_LOCK_MS) {
          setIsAppLocked(true);
        }
        hiddenAtRef.current = null;
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  const handleResetAppLockAndData = useCallback(() => {
    clearAppLockConfig();
    try {
      window.localStorage?.removeItem(STORAGE_KEY);
      window.localStorage?.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    actions.importState({ ...DEFAULT_APP_STATE, onboardingCompleted: false });
    setIsAboutModalOpen(false);
    setIsExportModalOpen(false);
    setIsAssumptionsModalOpen(false);
    setIsFeedbackModalOpen(false);
    setIsMobileToolsOpen(false);
    setIsExitConfirmOpen(false);
    setIsAppLocked(false);
    setIsOnboardingOpen(true);
  }, [actions]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;

    const stripAndDecodeShareHash = async (rawHash: string) => {
      if (!hasPartnerShareHash(rawHash)) {
        setIsResolvingPartnerShare(false);
        return;
      }

      if (hasPartnerShareHash(window.location.hash)) {
        const cleanUrl = buildCleanUrlWithoutShareHash(window.location.href);
        if (cleanUrl && window.history?.replaceState) {
          window.history.replaceState(null, '', cleanUrl);
        }
      }

      const inspected = inspectPartnerShareHash(rawHash);
      if (inspected.ok && inspected.requiresPassphrase) {
        initialPartnerShareHashRef.current = null;
        setPendingPartnerShareState(null);
        setPendingPassphraseShareHash(rawHash);
        setPartnerShareImportError(null);
        setIsResolvingPartnerShare(false);
        return;
      }

      const seq = partnerShareDecodeSeqRef.current + 1;
      partnerShareDecodeSeqRef.current = seq;
      setIsResolvingPartnerShare(true);

      try {
        const result = await decodePartnerShareHash(rawHash);
        if (cancelled || partnerShareDecodeSeqRef.current !== seq) return;
        initialPartnerShareHashRef.current = null;
        setPendingPassphraseShareHash(null);
        if (result.ok && result.state) {
          setPendingPartnerShareState(result.state);
          setPartnerShareImportError(null);
        } else {
          setPendingPartnerShareState(null);
          setPartnerShareImportError(result.error || 'Unable to decode partner share link.');
        }
      } catch {
        if (cancelled || partnerShareDecodeSeqRef.current !== seq) return;
        initialPartnerShareHashRef.current = null;
        setPendingPassphraseShareHash(null);
        setPendingPartnerShareState(null);
        setPartnerShareImportError('Unable to decode partner share link.');
      } finally {
        if (!cancelled && partnerShareDecodeSeqRef.current === seq) {
          setIsResolvingPartnerShare(false);
        }
      }
    };

    const initialHash = initialPartnerShareHashRef.current;
    if (initialHash) {
      void stripAndDecodeShareHash(initialHash);
    }

    const handleHashChange = () => {
      const nextHash = window.location.hash;
      if (hasPartnerShareHash(nextHash)) {
        initialPartnerShareHashRef.current = nextHash;
        void stripAndDecodeShareHash(nextHash);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => {
      cancelled = true;
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  const handleSubmitPartnerSharePassphrase = useCallback(
    async (passphrase: string) => {
      if (!pendingPassphraseShareHash) return;
      const seq = partnerShareDecodeSeqRef.current + 1;
      partnerShareDecodeSeqRef.current = seq;
      setIsDecryptingPartnerShare(true);
      setPartnerShareImportError(null);
      try {
        const result = await decodePartnerShareHash(pendingPassphraseShareHash, passphrase);
        if (partnerShareDecodeSeqRef.current !== seq) return;
        if (result.ok && result.state) {
          setPendingPartnerShareState(result.state);
          setPendingPassphraseShareHash(null);
          setPartnerShareImportError(null);
        } else {
          if (!result.requiresPassphrase) {
            setPendingPassphraseShareHash(null);
          }
          setPartnerShareImportError(result.error || 'Incorrect passphrase. Please try again.');
        }
      } catch {
        if (partnerShareDecodeSeqRef.current === seq) {
          setPartnerShareImportError('Unable to decrypt partner share link. Please try again.');
        }
      } finally {
        if (partnerShareDecodeSeqRef.current === seq) {
          setIsDecryptingPartnerShare(false);
        }
      }
    },
    [pendingPassphraseShareHash]
  );

  const handleConfirmPartnerShareImport = useCallback(() => {
    if (!pendingPartnerShareState) return;
    actions.importState({
      ...pendingPartnerShareState,
      onboardingCompleted: true
    });
    setPendingPartnerShareState(null);
    setPendingPassphraseShareHash(null);
    setPartnerShareImportError(null);
    setIsOnboardingOpen(false);
    showCelebration('Partner snapshot imported', 'Your shared household numbers are live.');
  }, [pendingPartnerShareState, actions, showCelebration]);

  const handleCancelPartnerShareImport = useCallback(() => {
    partnerShareDecodeSeqRef.current += 1;
    setPendingPartnerShareState(null);
    setPendingPassphraseShareHash(null);
    setIsDecryptingPartnerShare(false);
    setPartnerShareImportError(null);
  }, []);

  // Recalculate household calculations live on every state change
  const calculatedData = useMemo(() => {
    return calculateHousehold(appState);
  }, [appState]);

  const handleToggleScenario = useCallback(() => {
    const willEnable = !appState.scenarioMode;
    actions.toggleScenarioMode();
    if (willEnable) {
      setActiveTab('scenario');
    }
  }, [appState.scenarioMode, actions]);

  const handleAddScenario = useCallback(
    (name = 'Custom Scenario', snapshot: ScenarioSnapshotInput | null = null) => {
      actions.addScenario(name, snapshot);
      setActiveTab('scenario');
      showCelebration('Scenario locked in', `${name} is ready to compare side-by-side.`);
    },
    [actions, showCelebration]
  );

  const handleUpdatePartners = useCallback(
    (nextPartners: Partner[]) => {
      const prevSacrificeAnnual = appState.partners.reduce(
        (sum, p) => sum + annualiseAmount(p?.salarySacrificeAmount, p?.salarySacrificeFrequency),
        0
      );
      const nextSacrificeAnnual = Array.isArray(nextPartners)
        ? nextPartners.reduce(
            (sum, p) =>
              sum + annualiseAmount(p?.salarySacrificeAmount, p?.salarySacrificeFrequency),
            0
          )
        : prevSacrificeAnnual;

      actions.updatePartners(nextPartners);

      if (nextSacrificeAnnual > prevSacrificeAnnual) {
        const deltaAnnual = Math.round(nextSacrificeAnnual - prevSacrificeAnnual);
        showCelebration(
          'Super estimate updated',
          `+${formatMoney(deltaAnnual)}/yr pre-tax super modelled.`
        );
      }
    },
    [actions, appState.partners, showCelebration]
  );

  const handleNavigateTab = useCallback((tab: ActiveTab, subView?: string) => {
    if (tab === 'income') {
      setIncomeSubView(subView === 'super' ? 'super' : 'salaries');
    } else if (tab === 'scenario') {
      if (
        subView === 'mortgage' ||
        subView === 'offset' ||
        subView === 'property' ||
        subView === 'life'
      ) {
        setScenarioToolTab(subView);
      } else {
        setScenarioToolTab('life');
      }
    }
    setActiveTab(tab);
  }, []);

  const handleCloseMonth = useCallback(
    (record: ClosedMonthRecord) => {
      actions.closeMonth(record);
      if (record.hitTarget && record.savedAmount > 0) {
        showCelebration(
          'Month closed on target',
          `${formatMoney(record.savedAmount)} banked toward your household goal.`
        );
      }
    },
    [actions, showCelebration]
  );

  const handleCompleteOnboarding = useCallback(
    (payload: { partners: Partner[]; savingsTargetMonthly: number }) => {
      actions.completeOnboarding(payload);
      setIsOnboardingOpen(false);
      showCelebration('Household personalised', 'Your monthly freedom number is live.');
    },
    [actions, showCelebration]
  );

  const handleSkipOnboarding = useCallback(() => {
    actions.completeOnboarding();
    setIsOnboardingOpen(false);
  }, [actions]);

  const handleSavingsTargetChange = useCallback(
    (nextTarget: number) => {
      if (appState.scenarioMode) {
        actions.updateActiveScenario({ savingsTargetMonthly: nextTarget });
      } else {
        actions.setSavingsTarget(nextTarget);
      }
    },
    [appState.scenarioMode, actions]
  );

  const activeScenarioRaw = useMemo(() => resolveActiveScenario(appState), [appState]);

  const dashboardExpenses =
    appState.scenarioMode && Array.isArray(activeScenarioRaw?.expensesOverride)
      ? activeScenarioRaw.expensesOverride
      : appState.expenses;
  const dashboardSavingsTarget =
    appState.scenarioMode && activeScenarioRaw?.savingsTargetMonthly !== undefined
      ? activeScenarioRaw.savingsTargetMonthly
      : appState.savingsTargetMonthly;

  const handleModelStressTest = useCallback(
    (insight: ContextualInsight) => {
      const stressLabel = insight.topLabel || 'Expense';
      const rise = Math.max(0, Math.round(insight.stressRiseMonthly || 500));
      const baseIncomeOverrides =
        appState.scenarioMode && activeScenarioRaw?.incomeOverrides
          ? activeScenarioRaw.incomeOverrides
          : {
              p1: { salary: null, salaryPercent: 100 },
              p2: { salary: null, salaryPercent: 100 }
            };
      handleAddScenario(`${stressLabel} +$${rise}/mo`, {
        presetKey: 'stress_test',
        incomeOverrides: baseIncomeOverrides,
        expensesOverride: [
          ...dashboardExpenses,
          {
            id: `stress_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            label: `${stressLabel} Stress Test (+$${rise}/mo)`,
            amount: rise,
            frequency: 'monthly',
            assignedTo: 'shared',
            category: insight.topCategory || 'Housing'
          }
        ],
        savingsTargetMonthly: dashboardSavingsTarget
      });
    },
    [
      appState.scenarioMode,
      activeScenarioRaw,
      dashboardExpenses,
      dashboardSavingsTarget,
      handleAddScenario
    ]
  );

  const hasActivePartnerShareModal = Boolean(
    pendingPartnerShareState || pendingPassphraseShareHash || partnerShareImportError
  );
  const isManualOnboardingOpen =
    isOnboardingOpen &&
    appState.onboardingCompleted &&
    !isResolvingPartnerShare &&
    !hasActivePartnerShareModal;

  const backNavSnapshot: BackNavigationSnapshot = useMemo(
    () => ({
      isExitConfirmOpen,
      isMobileToolsOpen,
      isFeedbackModalOpen,
      isAboutModalOpen,
      isExportModalOpen,
      isAssumptionsModalOpen,
      hasActivePartnerShareModal,
      isManualOnboardingOpen,
      activeTab,
      isStandaloneOrTwa
    }),
    [
      isExitConfirmOpen,
      isMobileToolsOpen,
      isFeedbackModalOpen,
      isAboutModalOpen,
      isExportModalOpen,
      isAssumptionsModalOpen,
      hasActivePartnerShareModal,
      isManualOnboardingOpen,
      activeTab,
      isStandaloneOrTwa
    ]
  );

  const latestBackNavRef = useRef<BackNavigationSnapshot>(backNavSnapshot);
  useEffect(() => {
    latestBackNavRef.current = backNavSnapshot;
  }, [backNavSnapshot]);

  const armBackSentinelIfNeeded = useCallback((snapshot: BackNavigationSnapshot) => {
    if (exitRequestedRef.current) return;
    if (typeof window === 'undefined' || typeof window.history?.pushState !== 'function') return;
    if (!shouldArmBackGuard(snapshot, hasUserInteractedRef.current)) return;
    if (window.history.state?.tandemGuard === true) return;
    try {
      window.history.pushState({ tandemGuard: true }, '');
    } catch {
      // Ignore restricted history API errors
    }
  }, []);

  useEffect(() => {
    armBackSentinelIfNeeded(backNavSnapshot);
  }, [backNavSnapshot, armBackSentinelIfNeeded]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleFirstInteraction = () => {
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
      hasUserInteractedRef.current = true;
      armBackSentinelIfNeeded(latestBackNavRef.current);
    };

    const handlePopState = () => {
      if (hasPartnerShareHash(window.location.hash)) return;
      if (bypassBackGuardRef.current) {
        bypassBackGuardRef.current = false;
        return;
      }

      const currentSnapshot = latestBackNavRef.current;
      const action = resolveBackNavigationAction(currentSnapshot);
      if (action === 'allow_browser_back') {
        return;
      }

      const nextSnapshot: BackNavigationSnapshot = { ...currentSnapshot };
      switch (action) {
        case 'close_exit_confirm':
          setIsExitConfirmOpen(false);
          nextSnapshot.isExitConfirmOpen = false;
          break;
        case 'close_mobile_tools':
          setIsMobileToolsOpen(false);
          nextSnapshot.isMobileToolsOpen = false;
          break;
        case 'close_feedback':
          setIsFeedbackModalOpen(false);
          nextSnapshot.isFeedbackModalOpen = false;
          break;
        case 'close_about':
          setIsAboutModalOpen(false);
          nextSnapshot.isAboutModalOpen = false;
          break;
        case 'close_export':
          setIsExportModalOpen(false);
          nextSnapshot.isExportModalOpen = false;
          break;
        case 'close_assumptions':
          setIsAssumptionsModalOpen(false);
          nextSnapshot.isAssumptionsModalOpen = false;
          break;
        case 'close_partner_share':
          handleCancelPartnerShareImport();
          nextSnapshot.hasActivePartnerShareModal = false;
          break;
        case 'close_onboarding':
          setIsOnboardingOpen(false);
          nextSnapshot.isManualOnboardingOpen = false;
          break;
        case 'return_to_overview':
          setActiveTab('overview');
          nextSnapshot.activeTab = 'overview';
          break;
        case 'open_exit_confirm':
          setIsExitConfirmOpen(true);
          nextSnapshot.isExitConfirmOpen = true;
          break;
      }

      armBackSentinelIfNeeded(nextSnapshot);
    };

    window.addEventListener('pointerdown', handleFirstInteraction, { once: true, passive: true });
    window.addEventListener('keydown', handleFirstInteraction, { once: true });
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [armBackSentinelIfNeeded, handleCancelPartnerShareImport]);

  const handleStayInApp = useCallback(() => {
    exitRequestedRef.current = false;
    setIsExitConfirmOpen(false);
  }, []);

  const handleConfirmExitApp = useCallback(() => {
    exitRequestedRef.current = true;
    bypassBackGuardRef.current = true;
    setIsExitConfirmOpen(false);
    if (typeof window !== 'undefined' && typeof window.history?.back === 'function') {
      window.history.back();
    }
  }, []);

  if (isAppLocked) {
    return (
      <Suspense fallback={null}>
        <AppLockOverlay
          isLocked={isAppLocked}
          onUnlock={() => setIsAppLocked(false)}
          onResetLocalData={handleResetAppLockAndData}
        />
      </Suspense>
    );
  }

  return (
    <div className="app-shell">
      {/* Desktop Left Sidebar Rail */}
      <DesktopSidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        partners={appState.partners}
        onOpenOnboarding={() => setIsOnboardingOpen(true)}
        onOpenExport={() => setIsExportModalOpen(true)}
        onOpenAssumptions={() => setIsAssumptionsModalOpen(true)}
        onOpenFeedback={() => setIsFeedbackModalOpen(true)}
        onOpenAbout={() => setIsAboutModalOpen(true)}
        themePreference={themePreference}
        onCycleTheme={handleCycleTheme}
      />

      {/* Main App Content Area */}
      <main className="main-content-layout">
        {/* Overview / Month Tab */}
        {activeTab === 'overview' && (
          <HeroDashboard
            data={calculatedData}
            scenarioMode={appState.scenarioMode}
            onboardingCompleted={appState.onboardingCompleted}
            savingsTargetMonthly={dashboardSavingsTarget}
            baselineSavingsTarget={appState.savingsTargetMonthly}
            onSavingsChange={handleSavingsTargetChange}
            expenses={dashboardExpenses}
            partners={appState.partners}
            scenarios={appState.scenarios}
            closedMonths={appState.closedMonths}
            onCloseMonth={handleCloseMonth}
            onModelStressTest={handleModelStressTest}
            onNavigateTab={handleNavigateTab}
            onOpenOnboarding={() => setIsOnboardingOpen(true)}
            onSkipOnboarding={handleSkipOnboarding}
            onOpenExport={() => setIsExportModalOpen(true)}
            onOpenAssumptions={() => setIsAssumptionsModalOpen(true)}
            onOpenFeedback={() => setIsFeedbackModalOpen(true)}
            onOpenAbout={() => setIsAboutModalOpen(true)}
            themePreference={themePreference}
            onCycleTheme={handleCycleTheme}
            isToolsMenuOpen={isMobileToolsOpen}
            onToolsMenuOpenChange={setIsMobileToolsOpen}
          />
        )}

        {/* Expenses / Spending Tab */}
        {activeTab === 'expenses' && (
          <Suspense fallback={null}>
            <ExpenseSection
              expenses={appState.expenses}
              onUpdateExpenses={actions.updateExpenses}
              partners={appState.partners}
              labsAiEnabled={effectiveLabsAiEnabled}
            />
          </Suspense>
        )}

        {/* Income Tab */}
        {activeTab === 'income' && (
          <Suspense fallback={null}>
            <IncomeSection
              partners={appState.partners}
              onUpdatePartner={handleUpdatePartners}
              calculatedData={calculatedData}
              activeSubView={incomeSubView}
              onSubViewChange={setIncomeSubView}
            />
          </Suspense>
        )}

        {/* What-If Scenario Tab */}
        {activeTab === 'scenario' && (
          <Suspense fallback={null}>
            <ScenarioEngine
              scenarioMode={appState.scenarioMode}
              onToggleScenario={handleToggleScenario}
              scenarioData={{
                baseline: calculatedData.baseline,
                scenario: calculatedData.scenario,
                deltas: calculatedData.deltas,
                multiScenarios: calculatedData.multiScenarios,
                activeScenarioId: appState.activeScenarioId || calculatedData.activeScenarioId
              }}
              onUpdateScenario={actions.updateActiveScenario}
              onAddScenario={handleAddScenario}
              onDeleteScenario={actions.deleteScenario}
              onSelectScenario={actions.selectScenario}
              partners={appState.partners}
              baselineExpenses={appState.expenses}
              activeToolTab={scenarioToolTab}
              onToolTabChange={setScenarioToolTab}
              labsAiEnabled={effectiveLabsAiEnabled}
              showWebProCheckout={showWebProCheckout}
              proEntitlement={proEntitlement}
            />
          </Suspense>
        )}
      </main>

      {/* Mobile Floating 56px Frosted Navigation Pill Bar */}
      <NavTabs activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Quantified Progress Win Toast */}
      <CelebrationToast toast={celebrationToast} onDismiss={dismissCelebration} />

      {/* Modals & Tools */}
      <OnboardingRevealModal
        isOpen={
          isOnboardingOpen &&
          !isResolvingPartnerShare &&
          !pendingPartnerShareState &&
          !pendingPassphraseShareHash &&
          !partnerShareImportError
        }
        appState={appState}
        onComplete={handleCompleteOnboarding}
        onSkip={handleSkipOnboarding}
        onClose={() => setIsOnboardingOpen(false)}
      />

      <Suspense fallback={null}>
        {isExportModalOpen && (
          <ExportModal
            isOpen={isExportModalOpen}
            onClose={() => setIsExportModalOpen(false)}
            appState={appState}
            calculatedData={calculatedData}
            onImportState={actions.importState}
            showWebProCheckout={showWebProCheckout}
            proEntitlement={proEntitlement}
          />
        )}

        {hasActivePartnerShareModal && (
          <PartnerShareImportModal
            pendingState={pendingPartnerShareState}
            requiresPassphrase={Boolean(pendingPassphraseShareHash)}
            isDecrypting={isDecryptingPartnerShare}
            errorMessage={partnerShareImportError}
            onSubmitPassphrase={(pass) => void handleSubmitPartnerSharePassphrase(pass)}
            onConfirm={handleConfirmPartnerShareImport}
            onCancel={handleCancelPartnerShareImport}
          />
        )}

        {isAssumptionsModalOpen && (
          <AssumptionsModal
            isOpen={isAssumptionsModalOpen}
            onClose={() => setIsAssumptionsModalOpen(false)}
          />
        )}

        {isFeedbackModalOpen && (
          <FeedbackModal
            isOpen={isFeedbackModalOpen}
            onClose={() => setIsFeedbackModalOpen(false)}
          />
        )}

        {isAboutModalOpen && (
          <AboutModal
            isOpen={isAboutModalOpen}
            onClose={() => setIsAboutModalOpen(false)}
            onOpenFeedback={() => {
              setIsAboutModalOpen(false);
              setIsFeedbackModalOpen(true);
            }}
            labsAiEnabled={effectiveLabsAiEnabled}
            onToggleLabsAi={handleToggleLabsAi}
            showWebProCheckout={showWebProCheckout}
            proEntitlement={proEntitlement}
            onLockNow={() => setIsAppLocked(true)}
            themePreference={themePreference}
            onChangeTheme={handleChangeTheme}
          />
        )}
      </Suspense>

      <ExitConfirmModal
        isOpen={isExitConfirmOpen}
        onStay={handleStayInApp}
        onExit={handleConfirmExitApp}
      />

      {/* Dedicated 1-Page A4 Print / PDF Summary Sheet (hidden on screen) */}
      <HouseholdSummaryPrintSheet appState={appState} calculatedData={calculatedData} />
    </div>
  );
}
