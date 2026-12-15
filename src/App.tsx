import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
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
import { resolveActiveScenario, type ScenarioSnapshotInput } from './domain/scenarios.ts';
import {
  buildCleanUrlWithoutShareHash,
  decodePartnerShareHash,
  hasPartnerShareHash
} from './services/partnerShare.ts';
import type { ActiveTab, AppState, ClosedMonthRecord, ContextualInsight, Partner } from './domain/types.ts';
import { useHouseholdStore } from './state/useHouseholdStore.ts';
import { formatMoney } from './utils/formatters.ts';

import { DesktopSidebar } from './ui/DesktopSidebar.tsx';
import { NavTabs } from './ui/NavTabs.tsx';
import { CelebrationToast, type CelebrationToastData } from './ui/CelebrationToast.tsx';
import { HeroDashboard } from './features/overview/HeroDashboard.tsx';
import { OnboardingRevealModal } from './features/onboarding/OnboardingRevealModal.tsx';
import { IncomeSection, type IncomeSubView } from './features/income/IncomeSection.tsx';
import { ExpenseSection } from './features/expenses/ExpenseSection.tsx';
import { ScenarioEngine, type ScenarioToolTab } from './features/scenarios/ScenarioEngine.tsx';
import { AssumptionsModal } from './features/modals/AssumptionsModal.tsx';
import { ExportModal } from './features/modals/ExportModal.tsx';
import { PartnerShareImportModal } from './features/modals/PartnerShareImportModal.tsx';
import { HouseholdSummaryPrintSheet } from './features/modals/HouseholdSummaryPrintSheet.tsx';
import FeedbackModal from './features/modals/FeedbackModal.tsx';
import { AboutModal } from './features/modals/AboutModal.tsx';

export default function App() {
  const { state: appState, actions } = useHouseholdStore();
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [incomeSubView, setIncomeSubView] = useState<IncomeSubView>('salaries');
  const [scenarioToolTab, setScenarioToolTab] = useState<ScenarioToolTab>('life');
  const [isAssumptionsModalOpen, setIsAssumptionsModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);
  const [pendingPartnerShareState, setPendingPartnerShareState] = useState<AppState | null>(null);
  const [partnerShareImportError, setPartnerShareImportError] = useState<string | null>(null);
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

      const seq = partnerShareDecodeSeqRef.current + 1;
      partnerShareDecodeSeqRef.current = seq;
      setIsResolvingPartnerShare(true);

      try {
        const result = await decodePartnerShareHash(rawHash);
        if (cancelled || partnerShareDecodeSeqRef.current !== seq) return;
        initialPartnerShareHashRef.current = null;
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

  const handleConfirmPartnerShareImport = useCallback(() => {
    if (!pendingPartnerShareState) return;
    actions.importState({
      ...pendingPartnerShareState,
      onboardingCompleted: true
    });
    setPendingPartnerShareState(null);
    setPartnerShareImportError(null);
    setIsOnboardingOpen(false);
    showCelebration('Partner snapshot imported', 'Your shared household numbers are live.');
  }, [pendingPartnerShareState, actions, showCelebration]);

  const handleCancelPartnerShareImport = useCallback(() => {
    setPendingPartnerShareState(null);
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
          />
        )}

        {/* Expenses / Spending Tab */}
        {activeTab === 'expenses' && (
          <ExpenseSection
            expenses={appState.expenses}
            onUpdateExpenses={actions.updateExpenses}
            partners={appState.partners}
            labsAiEnabled={effectiveLabsAiEnabled}
          />
        )}

        {/* Income Tab */}
        {activeTab === 'income' && (
          <IncomeSection
            partners={appState.partners}
            onUpdatePartner={handleUpdatePartners}
            calculatedData={calculatedData}
            activeSubView={incomeSubView}
            onSubViewChange={setIncomeSubView}
          />
        )}

        {/* What-If Scenario Tab */}
        {activeTab === 'scenario' && (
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
          !partnerShareImportError
        }
        appState={appState}
        onComplete={handleCompleteOnboarding}
        onSkip={handleSkipOnboarding}
        onClose={() => setIsOnboardingOpen(false)}
      />

      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        appState={appState}
        calculatedData={calculatedData}
        onImportState={actions.importState}
        showWebProCheckout={showWebProCheckout}
        proEntitlement={proEntitlement}
      />

      <PartnerShareImportModal
        pendingState={pendingPartnerShareState}
        errorMessage={partnerShareImportError}
        onConfirm={handleConfirmPartnerShareImport}
        onCancel={handleCancelPartnerShareImport}
      />

      <AssumptionsModal
        isOpen={isAssumptionsModalOpen}
        onClose={() => setIsAssumptionsModalOpen(false)}
      />

      <FeedbackModal
        isOpen={isFeedbackModalOpen}
        onClose={() => setIsFeedbackModalOpen(false)}
      />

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
      />

      {/* Dedicated 1-Page A4 Print / PDF Summary Sheet (hidden on screen) */}
      <HouseholdSummaryPrintSheet appState={appState} calculatedData={calculatedData} />
    </div>
  );
}
