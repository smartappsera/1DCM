import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FullOptimizationSolution,
  AppSettings,
  CalculationProgressInfo,
  ComplexityEstimate,
  StockItem,
  DemandItem,
} from '../types/cutting';
import { normalizeLegacySettings } from '../constants/cuttingHelp';
import {
  estimateCalculationComplexity,
  SuiteItem,
  resolveIndexTargetRemnantLength,
} from '../utils/cuttingEngine';
import type { WorkerInMessage } from '../workers/cuttingWorker';
import { validateCuttingInput } from '../utils/inputValidation';
import { useI18n } from '../i18n';
import {
  formatCalculationRunDisplay,
  formatStageName,
  formatStageStepName,
} from '../utils/engineMessages';
import {
  CalculationProgressModalProps,
  CalculationRun,
  ClearUndoState,
  DuplicateNotice,
  EtaTrackerState,
} from './calculation/types';
import { getEtaOrStepDisplay } from './calculation/calculationEta';
import {
  areSettingsEqual,
  buildDeficitCalculationResult,
  buildDuplicateNoticeText,
  buildResetRunsList,
  buildTransferDeficitPayload,
  ensureBaselines,
  findExistingRunForSettings,
  mapDemandItemsForEngine,
  mapStockItemsForEngine,
  resolveModalOpenDecision,
  resolveSingleRunCompletion,
  resolveSuiteCompletion,
} from './calculation/calculationHelpers';
import { launchWorkerCalculation } from './calculation/calculationRunner';
import { useComparisonFilters } from './calculation/useComparisonFilters';
import { CalculationModalShell } from './calculation/CalculationModalShell';
import { CalculationProgressView } from './calculation/CalculationProgressView';
import { CalculationResultsView } from './calculation/CalculationResultsView';
import { DeficitResolutionModal } from './calculation/DeficitResolutionModal';

export type { CalculationRun } from './calculation/types';

export const CalculationProgressModal: React.FC<CalculationProgressModalProps> = ({
  isOpen,
  onClose,
  solution,
  settings,
  lastSolvedSettings,
  inputSignature,
  savedRuns,
  onSaveRuns,
  onExecuteCalculation,
  onApplySolutionAndSettings,
  onGoToResults,
  isSettingsOpen = true,
  calcTriggerNonce,
  stockItems,
  demandItems,
  onValidationFailed,
}) => {
  const { t, locale } = useI18n();
  const [phase, setPhase] = useState<'calculating' | 'done'>('calculating');
  const [activeSubTab, setActiveSubTab] = useState<'summary' | 'details' | 'remnants'>('summary');
  const [modalSettings, setModalSettings] = useState<AppSettings>(settings);
  const [runs, setRuns] = useState<CalculationRun[]>([]);
  const [activeRunId, setActiveRunId] = useState<string>('');
  const [highlightedRunId, setHighlightedRunId] = useState<string | null>(null);
  const [duplicateNotice, setDuplicateNotice] = useState<DuplicateNotice | null>(null);
  const [showDuplicateToast, setShowDuplicateToast] = useState<boolean>(false);
  const [clearUndoState, setClearUndoState] = useState<ClearUndoState | null>(null);
  const [isStopping, setIsStopping] = useState<boolean>(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [statusPhaseKind, setStatusPhaseKind] = useState<
    'initializing' | 'initializingPreparing'
  >('initializing');

  // Live worker execution states
  const [runningGoal, setRunningGoal] = useState<AppSettings['optimizationGoal']>(
    settings.optimizationGoal
  );
  const [progressInfo, setProgressInfo] = useState<CalculationProgressInfo | null>(null);
  const [maxObservedCards, setMaxObservedCards] = useState<number>(0);
  const [elapsedTimeMs, setElapsedTimeMs] = useState<number>(0);
  const workerRef = useRef<Worker | null>(null);
  const passWorkerPoolRef = useRef<Worker[]>([]);
  const progressInfoRef = useRef<CalculationProgressInfo | null>(null);
  const etaTrackerRef = useRef<EtaTrackerState>({
    phaseKey: 'init',
    phaseStartTsMs: 0,
    suiteStartTsMs: 0,
    samples: [],
    etaHistory: [],
    lastDisplayedEtaSec: null,
  });
  const stopwatchIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const latestSolutionRef = useRef<FullOptimizationSolution | null>(null);
  const runsRef = useRef<CalculationRun[]>([]);
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearUndoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isStoppingRef = useRef<boolean>(false);
  const currentStocksRef = useRef<StockItem[]>([]);
  const currentDemandsRef = useRef<DemandItem[]>([]);

  // Deficit modal state (Point 9)
  const [deficitModalRun, setDeficitModalRun] = useState<CalculationRun | null>(null);
  const [deficitStandardSize, setDeficitStandardSize] = useState<12000 | 6000 | 'both'>(12000);
  const [deficitStrategy, setDeficitStrategy] = useState<string>('variants');

  const handleRunDeficitCalculation = () => {
    if (!deficitModalRun) return;
    const unplaced = deficitModalRun.solution.unplacedDemand || [];
    if (unplaced.length === 0) return;

    const result = buildDeficitCalculationResult({
      deficitModalRun,
      deficitStandardSize,
      deficitStrategy,
      runs,
      inputSignature,
      t,
    });

    if (result.validationFailed) {
      onValidationFailed?.(result.validationFailed);
      return;
    }

    const updated = [...runs, result.newRun];
    setRuns(updated);
    setActiveRunId(result.newRun.id);
    if (onSaveRuns) onSaveRuns(updated);
    if (onApplySolutionAndSettings) onApplySolutionAndSettings(result.sol, result.deficitSettings);
    setDeficitModalRun(null);
  };

  const handleTransferDeficitToDemand = () => {
    if (!deficitModalRun) return;
    const unplaced = deficitModalRun.solution.unplacedDemand || [];
    if (unplaced.length === 0) return;

    const deficitData = buildTransferDeficitPayload({
      deficitModalRun,
      demandItems,
      t,
      locale,
    });

    try {
      localStorage.setItem('pending_deficit_payload', JSON.stringify(deficitData));
      window.open(window.location.origin + window.location.pathname + '#deficit_task', '_blank');
    } catch (e) {
      console.warn('Popup or localStorage prevented opening new tab:', e);
      window.open(window.location.href.split('#')[0] + '#deficit_task', '_blank');
    }
    setDeficitModalRun(null);
  };

  const {
    sortField,
    sortDirection,
    filterStatus,
    setFilterStatus,
    filterStrategy,
    setFilterStrategy,
    filterStandardSize,
    setFilterStandardSize,
    searchQuery,
    setSearchQuery,
    visibleColumns,
    setVisibleColumns,
    visibleColSet,
    comparisonDisplayMode,
    setComparisonDisplayMode,
    isColumnsMenuOpen,
    setIsColumnsMenuOpen,
    columnsMenuRef,
    toggleVisibleColumn,
    handleSortToggle,
    resetFilters,
  } = useComparisonFilters();

  // Pre-flight calculation complexity and volume assessment
  const complexityEstimate = useMemo<ComplexityEstimate | null>(() => {
    if (!demandItems || demandItems.length === 0) return null;
    const stocks = mapStockItemsForEngine(stockItems);
    const demands = mapDemandItemsForEngine(demandItems);
    return estimateCalculationComplexity(stocks, demands, settings);
  }, [stockItems, demandItems, settings]);

  const mappedStockItems = useMemo<StockItem[]>(
    () => mapStockItemsForEngine(stockItems),
    [stockItems]
  );

  const liveTargetRemnantMinLength = resolveIndexTargetRemnantLength(settings);

  // Cleanup persistent workers strictly on unmount or page unload
  useEffect(() => {
    const terminatePersistentWorkers = () => {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
      if (passWorkerPoolRef.current.length > 0) {
        for (const hw of passWorkerPoolRef.current) {
          hw.terminate();
        }
        passWorkerPoolRef.current = [];
      }
    };

    window.addEventListener('beforeunload', terminatePersistentWorkers);
    return () => {
      window.removeEventListener('beforeunload', terminatePersistentWorkers);
      terminatePersistentWorkers();
      if (stopwatchIntervalRef.current) {
        clearInterval(stopwatchIntervalRef.current);
        stopwatchIntervalRef.current = null;
      }
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = null;
      }
      if (warningTimerRef.current) {
        clearTimeout(warningTimerRef.current);
        warningTimerRef.current = null;
      }
      if (clearUndoTimerRef.current) {
        clearTimeout(clearUndoTimerRef.current);
        clearUndoTimerRef.current = null;
      }
    };
  }, []);

  const modalInputValidation = useMemo(
    () => validateCuttingInput(stockItems || [], demandItems || []),
    [stockItems, demandItems]
  );

  const ensureValidBeforeRun = (): boolean => {
    const validation = validateCuttingInput(stockItems || [], demandItems || []);
    if (!validation.canCalculate || validation.errors.length > 0) {
      onValidationFailed?.(validation);
      onClose();
      return false;
    }
    return true;
  };

  /**
   * High-performance worker-based calculation runner with live telemetry
   */
  const startOptimizationRun = (
    rawSettingsToRun: AppSettings,
    existingRunsList: CalculationRun[],
    onFinished?: (sol: FullOptimizationSolution) => void
  ) => {
    if (!ensureValidBeforeRun()) {
      setPhase('done');
      return;
    }
    const settingsToRun = normalizeLegacySettings(rawSettingsToRun, demandItems || []);
    setRunningGoal(settingsToRun.optimizationGoal);
    setPhase('calculating');
    setProgressPercent(0);
    setStatusPhaseKind('initializingPreparing');
    setDuplicateNotice(null);
    setShowDuplicateToast(false);
    setElapsedTimeMs(0);
    setProgressInfo(null);
    progressInfoRef.current = null;
    setMaxObservedCards(0);
    latestSolutionRef.current = null;
    if (clearUndoTimerRef.current) {
      clearTimeout(clearUndoTimerRef.current);
      clearUndoTimerRef.current = null;
    }
    setClearUndoState(null);

    if (stopwatchIntervalRef.current) {
      clearInterval(stopwatchIntervalRef.current);
      stopwatchIntervalRef.current = null;
    }

    const startPerfTime = performance.now();
    etaTrackerRef.current = {
      phaseKey: 'init',
      phaseStartTsMs: startPerfTime,
      suiteStartTsMs: startPerfTime,
      samples: [],
      etaHistory: [],
      lastDisplayedEtaSec: null,
    };
    stopwatchIntervalRef.current = setInterval(() => {
      setElapsedTimeMs(performance.now() - startPerfTime);
    }, 40);

    // Prepare Stock & Demand items for Worker & Baselines
    const stocks = mapStockItemsForEngine(stockItems);
    const demands = mapDemandItemsForEngine(demandItems);

    currentStocksRef.current = stocks;
    currentDemandsRef.current = demands;
    isStoppingRef.current = false;

    // Point 5: Generate Baselines (Эталон-12 и Эталон-6) as references
    const baseRuns = ensureBaselines(existingRunsList, stocks, demands, settingsToRun, t, inputSignature);
    setRuns(baseRuns);
    runsRef.current = baseRuns;

    const finishRun = (sol: FullOptimizationSolution) => {
      if (stopwatchIntervalRef.current) {
        clearInterval(stopwatchIntervalRef.current);
        stopwatchIntervalRef.current = null;
      }

      const isStopped = isStoppingRef.current || Boolean(sol.abortedInfo);
      const currentBase = runsRef.current && runsRef.current.length > 0 ? runsRef.current : baseRuns;
      const outcome = resolveSingleRunCompletion({
        sol,
        currentBase,
        settingsToRun,
        inputSignature,
        isStopped,
        t,
        locale,
      });

      if (outcome.kind === 'matched') {
        setRuns(outcome.updatedRuns);
        runsRef.current = outcome.updatedRuns;
        if (onSaveRuns) onSaveRuns(outcome.updatedRuns);
        setProgressPercent(100);
        triggerDuplicateHighlight(outcome.highlightRunId, outcome.notice);
        setPhase('done');
        setIsStopping(false);
        isStoppingRef.current = false;
        return;
      }

      setRuns(outcome.updatedRuns);
      runsRef.current = outcome.updatedRuns;
      setActiveRunId(outcome.newRun.id);
      if (onSaveRuns) onSaveRuns(outcome.updatedRuns);
      if (onApplySolutionAndSettings) onApplySolutionAndSettings(sol, settingsToRun);
      setProgressPercent(100);
      setDuplicateNotice(null);
      setShowDuplicateToast(false);
      setPhase('done');
      setIsStopping(false);
      isStoppingRef.current = false;
      if (onFinished) onFinished(sol);
    };

    const finishSuite = (
      suite: SuiteItem[],
      bestSol: FullOptimizationSolution
    ) => {
      if (stopwatchIntervalRef.current) {
        clearInterval(stopwatchIntervalRef.current);
        stopwatchIntervalRef.current = null;
      }

      const currentBase = runsRef.current && runsRef.current.length > 0 ? runsRef.current : baseRuns;
      const outcome = resolveSuiteCompletion({
        suite,
        bestSol,
        currentBase,
        settingsToRun,
        inputSignature,
        t,
        locale,
      });

      setRuns(outcome.workingList);
      runsRef.current = outcome.workingList;
      if (onSaveRuns) onSaveRuns(outcome.workingList);

      if (outcome.kind === 'allMatched') {
        setProgressPercent(100);
        triggerDuplicateHighlight(outcome.highlightRunId, outcome.notice);
        setPhase('done');
        setIsStopping(false);
        isStoppingRef.current = false;
        return;
      }

      if (outcome.bestNewRun) {
        setActiveRunId(outcome.bestNewRun.id);
        if (onApplySolutionAndSettings) {
          onApplySolutionAndSettings(outcome.bestNewRun.solution, outcome.bestNewRun.settings);
        }
      }

      setProgressPercent(100);
      if (outcome.highlight) {
        triggerDuplicateHighlight(outcome.highlight.runId, outcome.highlight.notice);
      } else {
        setDuplicateNotice(null);
        setShowDuplicateToast(false);
      }
      setPhase('done');
      setIsStopping(false);
      isStoppingRef.current = false;
      if (onFinished && outcome.bestNewRun) onFinished(outcome.bestNewRun.solution);
    };

    launchWorkerCalculation({
      workerRef,
      passWorkerPoolRef,
      etaTrackerRef,
      isStoppingRef,
      latestSolutionRef,
      stocks,
      demands,
      settingsToRun,
      onExecuteCalculation,
      onProgress: (payload) => {
        progressInfoRef.current = payload;
        setProgressInfo(payload);
        setProgressPercent(payload.percent);
        if (payload.uniqueCardsCount && payload.uniqueCardsCount > 0) {
          setMaxObservedCards((prev) => Math.max(prev, payload.uniqueCardsCount || 0));
        }
      },
      onSuiteDone: finishSuite,
      onDone: finishRun,
      onSyncFallbackDone: () => setPhase('done'),
      t,
    });
  };

  /**
   * Soft stop: stop issuing new chunks, await in-flight helpers, merge finished results, complete Stage 3
   */
  const handleStopAndApply = () => {
    if (isStopping) return;
    setIsStopping(true);
    isStoppingRef.current = true;

    if (workerRef.current) {
      const abortMsg: WorkerInMessage = { type: 'ABORT' };
      workerRef.current.postMessage(abortMsg);
    }
  };

  // Reset or run initial calculation on open, preserving prior results when settings and input conditions match
  useEffect(() => {
    if (!isOpen) {
      setPhase('calculating');
      setProgressPercent(10);
      setHighlightedRunId(null);
      setDuplicateNotice(null);
      setShowDuplicateToast(false);
      setStatusPhaseKind('initializing');
      setClearUndoState(null);
      if (clearUndoTimerRef.current) {
        clearTimeout(clearUndoTimerRef.current);
        clearUndoTimerRef.current = null;
      }
      setIsStopping(false);
      if (stopwatchIntervalRef.current) {
        clearInterval(stopwatchIntervalRef.current);
        stopwatchIntervalRef.current = null;
      }
      return;
    }

    const normalizedSettings = normalizeLegacySettings(settings, demandItems || []);
    setModalSettings(normalizedSettings);
    setHighlightedRunId(null);
    setDuplicateNotice(null);
    setShowDuplicateToast(false);
    setIsStopping(false);

    // Explicit calculation trigger check: user pressed "Рассчитать раскрой" (calcTriggerNonce was incremented)
    const isExplicitCalcTrigger =
      calcTriggerNonce !== undefined &&
      calcTriggerNonce > 0 &&
      calcTriggerNonce !== lastNonceRef.current;

    if (isExplicitCalcTrigger) {
      lastNonceRef.current = calcTriggerNonce;
    }

    const decision = resolveModalOpenDecision({
      normalizedSettings,
      savedRuns,
      solution,
      lastSolvedSettings,
      stockItems,
      demandItems,
      inputSignature,
      isExplicitCalcTrigger,
      t,
    });

    if (decision.kind === 'showExisting') {
      setRuns(decision.existingRuns);
      runsRef.current = decision.existingRuns;
      setActiveRunId((prev) =>
        prev && decision.existingRuns.some((r) => r.id === prev)
          ? prev
          : decision.defaultActiveRunId
      );
      setProgressPercent(100);
      setDuplicateNotice(null);
      setShowDuplicateToast(false);
      setPhase('done');
      return;
    }

    if (decision.kind === 'matchedExisting') {
      setRuns(decision.existingRuns);
      runsRef.current = decision.existingRuns;
      setActiveRunId((prev) =>
        prev && decision.existingRuns.some((r) => r.id === prev) ? prev : decision.matchRunId
      );
      setProgressPercent(100);
      triggerDuplicateHighlight(decision.matchRunId, decision.notice);
      setPhase('done');
      return;
    }

    // Start optimization run (either new settings/inputs or no runs yet)
    startOptimizationRun(normalizedSettings, decision.existingRuns);
  }, [isOpen, inputSignature]);

  const triggerDuplicateHighlight = (runId: string, notice: DuplicateNotice) => {
    setHighlightedRunId(runId);
    setDuplicateNotice(notice);
    setShowDuplicateToast(true);
    setActiveSubTab('summary');

    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);

    requestAnimationFrame(() => {
      setTimeout(() => {
        rowRefs.current[runId]?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 40);
    });

    highlightTimerRef.current = setTimeout(() => {
      setHighlightedRunId(null);
    }, 1800);
    warningTimerRef.current = setTimeout(() => {
      setShowDuplicateToast(false);
    }, 4500);
  };

  // Active run and solution
  const activeRun = useMemo(() => {
    return runs.find((r) => r.id === activeRunId) || runs[runs.length - 1] || null;
  }, [runs, activeRunId]);

  const activeSolution = activeRun ? activeRun.solution : solution;

  const canCompareDelta = runs.length >= 2;
  const effectiveDisplayMode: 'absolute' | 'delta' = canCompareDelta
    ? comparisonDisplayMode
    : 'absolute';

  // Recalculate avoiding blocked calculations and respecting all parameters
  const executeRecalculateWithSettings = (settingsToUse: AppSettings) => {
    if (!ensureValidBeforeRun()) return;
    const normalizedSettingsToUse = normalizeLegacySettings(settingsToUse, demandItems || []);
    // Check if an identical run exists in the current session (excluding baseline run #0)
    const existingRun = findExistingRunForSettings(runs, normalizedSettingsToUse, inputSignature);

    if (existingRun) {
      const isExactPrimary = areSettingsEqual(existingRun.settings, normalizedSettingsToUse);
      triggerDuplicateHighlight(
        existingRun.id,
        isExactPrimary
          ? { kind: 'unchanged' }
          : { kind: 'matchedExisting', run: existingRun }
      );
      return;
    }

    // Execute recalculation (new run added to comparison list)
    setDuplicateNotice(null);
    setShowDuplicateToast(false);
    startOptimizationRun(normalizedSettingsToUse, runs);
  };

  // Listen to calcTriggerNonce from App when user clicks "Рассчитать раскрой" in sidebar
  const lastNonceRef = useRef<number | undefined>(calcTriggerNonce);
  useEffect(() => {
    if (!isOpen || phase !== 'done') return;
    if (calcTriggerNonce !== undefined && calcTriggerNonce !== lastNonceRef.current) {
      lastNonceRef.current = calcTriggerNonce;
      executeRecalculateWithSettings(settings);
    }
  }, [calcTriggerNonce, isOpen, phase, settings]);

  const handleClearRuns = () => {
    if (!activeRun || runs.length <= 1) return;
    const snapshot: ClearUndoState = {
      previousRuns: runs,
      previousActiveRunId: activeRunId,
      keptRun: activeRun,
    };
    const reset = buildResetRunsList(runs, activeRun, t);
    setRuns(reset);
    runsRef.current = reset;
    setActiveRunId(activeRun.id);
    if (onSaveRuns) onSaveRuns(reset);
    setDuplicateNotice(null);
    setShowDuplicateToast(false);

    if (clearUndoTimerRef.current) clearTimeout(clearUndoTimerRef.current);
    setClearUndoState(snapshot);
    clearUndoTimerRef.current = setTimeout(() => {
      setClearUndoState(null);
      clearUndoTimerRef.current = null;
    }, 5500);
  };

  const handleUndoClearRuns = () => {
    if (!clearUndoState) return;
    if (clearUndoTimerRef.current) {
      clearTimeout(clearUndoTimerRef.current);
      clearUndoTimerRef.current = null;
    }
    setRuns(clearUndoState.previousRuns);
    runsRef.current = clearUndoState.previousRuns;
    setActiveRunId(clearUndoState.previousActiveRunId);
    if (onSaveRuns) onSaveRuns(clearUndoState.previousRuns);
    setClearUndoState(null);
  };

  const handleSelectRun = (run: CalculationRun) => {
    const normalized = normalizeLegacySettings(run.settings, demandItems || []);
    setActiveRunId(run.id);
    setModalSettings(normalized);
    if (onApplySolutionAndSettings) {
      onApplySolutionAndSettings(run.solution, normalized);
    }
  };

  const handleConfirmAndGo = () => {
    if (activeRun && onApplySolutionAndSettings) {
      onApplySolutionAndSettings(
        activeRun.solution,
        normalizeLegacySettings(activeRun.settings, demandItems || [])
      );
    }
    onClose();
    onGoToResults();
  };


  if (!isOpen) return null;

  const leftOffsetClass = isSettingsOpen
    ? 'left-0 sm:left-[340px]'
    : 'left-0 sm:left-12';

  const duplicateNoticeText = buildDuplicateNoticeText(duplicateNotice, t, locale);

  const liveStatusHeadline = isStopping
    ? t('engine.status.stopping')
    : progressInfo
    ? formatStageName(progressInfo, t, locale)
    : statusPhaseKind === 'initializingPreparing'
    ? t('engine.status.initializingPreparing')
    : t('engine.status.initializing');

  const liveStepName = progressInfo ? formatStageStepName(progressInfo, t, locale) : undefined;
  const activeRunDisplay = activeRun ? formatCalculationRunDisplay(activeRun, t, locale) : null;
  const etaDisplay = getEtaOrStepDisplay(
    progressInfo,
    runningGoal,
    etaTrackerRef.current,
    t,
    locale
  );

  return (
    <>
      <CalculationModalShell
        leftOffsetClass={leftOffsetClass}
        onClose={onClose}
        showDuplicateToast={showDuplicateToast}
        duplicateNoticeText={duplicateNoticeText}
        onDismissDuplicateToast={() => setShowDuplicateToast(false)}
        clearUndoState={clearUndoState}
        onUndoClearRuns={handleUndoClearRuns}
        phase={phase}
        activeRun={activeRun}
        activeRunDisplay={activeRunDisplay}
        runsCount={runs.length}
        onConfirmAndGo={handleConfirmAndGo}
      >
        {phase === 'calculating' ? (
          <CalculationProgressView
            complexityEstimate={complexityEstimate}
            elapsedTimeMs={elapsedTimeMs}
            progressInfo={progressInfo}
            etaDisplay={etaDisplay}
            liveStatusHeadline={liveStatusHeadline}
            progressPercent={progressPercent}
            liveStepName={liveStepName}
            runningGoal={runningGoal}
            maxObservedCards={maxObservedCards}
            isStopping={isStopping}
            onStopAndApply={handleStopAndApply}
          />
        ) : (
          <CalculationResultsView
            activeSubTab={activeSubTab}
            onChangeSubTab={setActiveSubTab}
            runs={runs}
            activeRun={activeRun}
            activeRunId={activeRunId}
            activeSolution={activeSolution}
            activeRunDisplay={activeRunDisplay}
            modalSettings={modalSettings}
            duplicateNoticeText={duplicateNoticeText}
            onDismissDuplicateNotice={() => {
              setDuplicateNotice(null);
              setShowDuplicateToast(false);
            }}
            onClearRuns={handleClearRuns}
            filterStatus={filterStatus}
            onFilterStatusChange={setFilterStatus}
            filterStandardSize={filterStandardSize}
            onFilterStandardSizeChange={setFilterStandardSize}
            filterStrategy={filterStrategy}
            onFilterStrategyChange={setFilterStrategy}
            canCompareDelta={canCompareDelta}
            effectiveDisplayMode={effectiveDisplayMode}
            onDisplayModeChange={setComparisonDisplayMode}
            columnsMenuRef={columnsMenuRef}
            isColumnsMenuOpen={isColumnsMenuOpen}
            onToggleColumnsMenu={() => setIsColumnsMenuOpen((prev) => !prev)}
            visibleColumns={visibleColumns}
            visibleColSet={visibleColSet}
            onSetVisibleColumns={setVisibleColumns}
            onToggleVisibleColumn={toggleVisibleColumn}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            onResetFilters={resetFilters}
            highlightedRunId={highlightedRunId}
            mappedStockItems={mappedStockItems}
            liveTargetRemnantMinLength={liveTargetRemnantMinLength}
            sortField={sortField}
            sortDirection={sortDirection}
            onSortToggle={handleSortToggle}
            rowRefs={rowRefs}
            onSelectRun={handleSelectRun}
            onOpenDeficitModal={setDeficitModalRun}
            modalInputValidation={modalInputValidation}
            onRunInitialCalculation={() => executeRecalculateWithSettings(modalSettings)}
          />
        )}
      </CalculationModalShell>

      {/* Point 9: Раскрой дефицита позиций в новом окне с новыми настройками и новым списком ЕСТЬ */}
      {deficitModalRun && (
        <DeficitResolutionModal
          deficitModalRun={deficitModalRun}
          deficitStandardSize={deficitStandardSize}
          deficitStrategy={deficitStrategy}
          onChangeStandardSize={setDeficitStandardSize}
          onChangeStrategy={setDeficitStrategy}
          onRunDeficitCalculation={handleRunDeficitCalculation}
          onTransferDeficitToDemand={handleTransferDeficitToDemand}
          onClose={() => setDeficitModalRun(null)}
        />
      )}
    </>
  );
};
