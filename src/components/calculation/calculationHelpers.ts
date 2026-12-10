import {
  AppSettings,
  DemandItem,
  FullOptimizationSolution,
  StockItem,
} from '../../types/cutting';
import {
  clampBatchSizeN,
  clampFillControlThreshold,
  normalizeLegacySettings,
  normalizeOptimizationGoal,
} from '../../constants/cuttingHelp';
import {
  SuiteItem,
  getDefaultDemandColor,
  solveLinearCutting,
  solveNaiveSequentialCutting,
} from '../../utils/cuttingEngine';
import {
  formatCalculationRunDisplay,
  formatSettingsSummaryLabel,
  formatSuiteItem,
  normalizeCalculationRun,
} from '../../utils/engineMessages';
import { CuttingInputValidationResult, validateCuttingInput } from '../../utils/inputValidation';
import { I18nContextValue, Locale } from '../../i18n';
import { DynamicRowItem } from '../DynamicInputBlock';
import { buildSolutionSignature } from './solutionSignature';
import {
  CalculationRun,
  CutRemnantSummaryItem,
  DuplicateNotice,
} from './types';

type TranslateFn = I18nContextValue['t'];

export const mapStockItemsForEngine = (stockItems?: DynamicRowItem[]): StockItem[] =>
  (stockItems || [])
    .filter((s) => s.isActive !== false && s.length > 0)
    .map((s) => ({
      id: s.id,
      orderIndex: s.orderIndex,
      length: s.length,
      quantity: s.quantity,
      isActive: s.isActive !== false,
      isStandard: s.isStandard || s.length === 6000 || s.length === 12000 || s.length === 11700,
      isStandardUnlimited:
        s.isStandardUnlimited ||
        ((s.length === 6000 || s.length === 12000 || s.length === 11700) && s.quantity <= 0),
      mark: s.mark,
      notes: s.notes,
    }));

export const mapDemandItemsForEngine = (demandItems?: DynamicRowItem[]): DemandItem[] =>
  (demandItems || [])
    .filter((d) => d.length > 0 && d.quantity > 0)
    .map((d) => ({
      id: d.id,
      orderIndex: d.orderIndex,
      length: d.length,
      quantity: d.quantity,
      mark: d.mark,
      notes: d.notes,
    }));

export const areSettingsEqual = (a: AppSettings, b: AppSettings): boolean => {
  return (
    a.bladeWidth === b.bladeWidth &&
    a.edgeTrim === b.edgeTrim &&
    a.reusableRemnantMin === b.reusableRemnantMin &&
    (a.reusableRemnantMode ?? 'manual') === (b.reusableRemnantMode ?? 'manual') &&
    (a.shapeRemnantsInSearch ?? false) === (b.shapeRemnantsInSearch ?? false) &&
    (a.shapeRemnantsThresholdPct ?? 50) === (b.shapeRemnantsThresholdPct ?? 50) &&
    (a.cutAngle45 ?? false) === (b.cutAngle45 ?? false) &&
    (a.dualProfileCut ?? false) === (b.dualProfileCut ?? false) &&
    clampBatchSizeN(a.batchSizeN) === clampBatchSizeN(b.batchSizeN) &&
    (a.prioritizeRemnants ?? false) === (b.prioritizeRemnants ?? false) &&
    (a.remnantMinFillPct ?? a.targetRemnantKIM ?? 75) ===
      (b.remnantMinFillPct ?? b.targetRemnantKIM ?? 75) &&
    (a.fillControlEnabled ?? false) === (b.fillControlEnabled ?? false) &&
    clampFillControlThreshold(a.fillControlThreshold) ===
      clampFillControlThreshold(b.fillControlThreshold) &&
    (a.groupSolutions ?? true) === (b.groupSolutions ?? true) &&
    (a.showGraphics ?? true) === (b.showGraphics ?? true) &&
    a.searchSpeed === b.searchSpeed &&
    (a.multiThreadEnabled ?? false) === (b.multiThreadEnabled ?? false) &&
    (a.exactSolverEnabled ?? false) === (b.exactSolverEnabled ?? false) &&
    normalizeOptimizationGoal(a.optimizationGoal) ===
      normalizeOptimizationGoal(b.optimizationGoal) &&
    (a.material ?? '') === (b.material ?? '') &&
    (a.orderNumber ?? '') === (b.orderNumber ?? '') &&
    (a.orderComment ?? '') === (b.orderComment ?? '') &&
    (a.isMaterialLocked ?? false) === (b.isMaterialLocked ?? false) &&
    (a.materialLockSource ?? null) === (b.materialLockSource ?? null)
  );
};

// Ensure Baseline Runs (Эталон-12 и Эталон-6) exist as references for 12m and 6m stocks
export const ensureBaselines = (
  baseRunsList: CalculationRun[],
  stocks: StockItem[],
  demands: DemandItem[],
  settingsToRun: AppSettings,
  t: TranslateFn,
  inputSig?: string
): CalculationRun[] => {
  const updated = [...baseRunsList].filter((r) => r.id !== 'run_baseline_0');
  const hasEta12 = updated.some(
    (r) => r.id === 'run_baseline_12' || (r.isBaseline && r.standardSize === 12000)
  );
  const hasEta6 = updated.some(
    (r) => r.id === 'run_baseline_6' || (r.isBaseline && r.standardSize === 6000)
  );

  if (!hasEta12 && demands.length > 0 && stocks.length > 0) {
    try {
      const sol12 = solveNaiveSequentialCutting(stocks, demands, settingsToRun, 12000);
      const eta12: CalculationRun = {
        id: 'run_baseline_12',
        index: -1,
        title: t('engine.run.titles.baseline12'),
        titleCode: 'baseline12',
        badge: t('engine.run.badges.baseline12Sequential'),
        badgeCode: 'baseline12Sequential',
        timestamp: Date.now() - 2000,
        settings: { ...settingsToRun, searchSpeed: 'fast' },
        solution: sol12,
        inputSignature: inputSig,
        isBaseline: true,
        standardSize: 12000,
      };
      updated.unshift(eta12);
    } catch (e) {
      console.warn('Failed to generate baseline Baseline-12:', e);
    }
  }

  if (!hasEta6 && demands.length > 0 && stocks.length > 0) {
    try {
      const sol6 = solveNaiveSequentialCutting(stocks, demands, settingsToRun, 6000);
      const eta6: CalculationRun = {
        id: 'run_baseline_6',
        index: 0,
        title: t('engine.run.titles.baseline6'),
        titleCode: 'baseline6',
        badge: t('engine.run.badges.baseline6Sequential'),
        badgeCode: 'baseline6Sequential',
        timestamp: Date.now() - 1000,
        settings: { ...settingsToRun, searchSpeed: 'fast' },
        solution: sol6,
        inputSignature: inputSig,
        isBaseline: true,
        standardSize: 6000,
      };
      const idx12 = updated.findIndex((r) => r.id === 'run_baseline_12');
      if (idx12 !== -1) {
        updated.splice(idx12 + 1, 0, eta6);
      } else {
        updated.unshift(eta6);
      }
    } catch (e) {
      console.warn('Failed to generate baseline Baseline-6:', e);
    }
  }

  return updated;
};

export const appendDuplicateSettingsToRun = (
  list: CalculationRun[],
  runId: string,
  newSettings: AppSettings,
  t: TranslateFn,
  locale: Locale
): CalculationRun[] => {
  const newLabel = formatSettingsSummaryLabel(newSettings, t, locale);
  return list.map((r) => {
    if (r.id !== runId) return r;
    const prevLabels = r.alsoFoundWith || [];
    const prevSettings = r.alsoFoundWithSettings || [];
    const alreadyRecorded =
      areSettingsEqual(r.settings, newSettings) ||
      prevSettings.some((s) => areSettingsEqual(s, newSettings));
    if (alreadyRecorded) return r;
    return {
      ...r,
      alsoFoundWith: prevLabels.includes(newLabel) ? prevLabels : [...prevLabels, newLabel],
      alsoFoundWithSettings: [...prevSettings, { ...newSettings }],
    };
  });
};

export type SingleRunCompletionOutcome =
  | {
      kind: 'matched';
      updatedRuns: CalculationRun[];
      highlightRunId: string;
      notice: DuplicateNotice;
    }
  | {
      kind: 'created';
      updatedRuns: CalculationRun[];
      newRun: CalculationRun;
    };

export const resolveSingleRunCompletion = ({
  sol,
  currentBase,
  settingsToRun,
  inputSignature,
  isStopped,
  t,
  locale,
}: {
  sol: FullOptimizationSolution;
  currentBase: CalculationRun[];
  settingsToRun: AppSettings;
  inputSignature?: string;
  isStopped: boolean;
  t: TranslateFn;
  locale: Locale;
}): SingleRunCompletionOutcome => {
  const solSig = buildSolutionSignature(sol);

  const matchedRun = currentBase.find(
    (r) =>
      !r.isBaseline &&
      r.index > 0 &&
      (r.resultSignature ?? buildSolutionSignature(r.solution)) === solSig
  );

  if (matchedRun) {
    const isExactSettings =
      areSettingsEqual(matchedRun.settings, settingsToRun) ||
      (matchedRun.alsoFoundWithSettings?.some((s) => areSettingsEqual(s, settingsToRun)) ??
        false);
    const updatedRuns = isExactSettings
      ? currentBase
      : appendDuplicateSettingsToRun(currentBase, matchedRun.id, settingsToRun, t, locale);
    return {
      kind: 'matched',
      updatedRuns,
      highlightRunId: matchedRun.id,
      notice: isExactSettings
        ? { kind: 'unchanged' }
        : { kind: 'matchedExisting', run: matchedRun },
    };
  }

  const nextIndex = currentBase.filter((r) => r.index > 0).length + 1;
  const newRun: CalculationRun = {
    id: `run_${Date.now()}_${nextIndex}`,
    index: nextIndex,
    title: t('engine.run.titles.runNumber', { index: nextIndex }),
    titleCode: 'runNumber',
    badge: isStopped ? t('engine.run.badges.aborted') : undefined,
    badgeCode: isStopped ? 'aborted' : undefined,
    resultSignature: solSig,
    timestamp: Date.now(),
    settings: { ...settingsToRun },
    solution: sol,
    inputSignature,
  };

  return {
    kind: 'created',
    updatedRuns: [...currentBase, newRun],
    newRun,
  };
};

export type SuiteCompletionOutcome =
  | {
      kind: 'allMatched';
      workingList: CalculationRun[];
      highlightRunId: string;
      notice: DuplicateNotice;
    }
  | {
      kind: 'completed';
      workingList: CalculationRun[];
      bestNewRun?: CalculationRun;
      highlight?: {
        runId: string;
        notice: DuplicateNotice;
      };
    };

export const resolveSuiteCompletion = ({
  suite,
  bestSol,
  currentBase,
  settingsToRun,
  inputSignature,
  t,
  locale,
}: {
  suite: SuiteItem[];
  bestSol: FullOptimizationSolution;
  currentBase: CalculationRun[];
  settingsToRun: AppSettings;
  inputSignature?: string;
  t: TranslateFn;
  locale: Locale;
}): SuiteCompletionOutcome => {
  let workingList = [...currentBase];
  let curIdx = workingList.filter((r) => r.index > 0).length;
  const newRuns: CalculationRun[] = [];
  const matchedItems: Array<{ run: CalculationRun; isExactSettings: boolean }> = [];
  const bestSolSig = buildSolutionSignature(bestSol);
  let bestNewRun: CalculationRun | undefined;
  let bestMatchedRun: { run: CalculationRun; isExactSettings: boolean } | undefined;

  for (const item of suite) {
    const runSettings: AppSettings = {
      ...settingsToRun,
      optimizationGoal: item.goal,
    };
    const solSig = buildSolutionSignature(item.solution);
    const isBestItem = item.solution === bestSol;
    const matchedRun = workingList.find(
      (r) =>
        !r.isBaseline &&
        r.index > 0 &&
        (r.resultSignature ?? buildSolutionSignature(r.solution)) === solSig
    );

    if (matchedRun) {
      const isExactSettings =
        areSettingsEqual(matchedRun.settings, runSettings) ||
        (matchedRun.alsoFoundWithSettings?.some((s) => areSettingsEqual(s, runSettings)) ??
          false);
      if (!isExactSettings) {
        workingList = appendDuplicateSettingsToRun(workingList, matchedRun.id, runSettings, t, locale);
      }
      const updatedMatchRun = workingList.find((r) => r.id === matchedRun.id) ?? matchedRun;
      const matchInfo = {
        run: updatedMatchRun,
        isExactSettings,
      };
      matchedItems.push(matchInfo);
      if (isBestItem || (!bestMatchedRun && !bestNewRun && solSig === bestSolSig)) {
        bestMatchedRun = matchInfo;
      }
      continue;
    }

    curIdx++;
    const suiteFormatted = formatSuiteItem(item, t, locale);
    const createdRun: CalculationRun = {
      id: `run_${Date.now()}_${curIdx}_${item.goal}`,
      index: curIdx,
      title: t('engine.run.titles.runNumber', { index: curIdx }),
      titleCode: 'runNumber',
      badge: suiteFormatted.badge,
      note: suiteFormatted.title,
      suiteCode: item.code,
      suiteParams: item.params,
      resultSignature: solSig,
      timestamp: Date.now(),
      settings: runSettings,
      solution: item.solution,
      inputSignature,
    };
    newRuns.push(createdRun);
    workingList.push(createdRun);
    if (isBestItem || (!bestNewRun && !bestMatchedRun && solSig === bestSolSig)) {
      bestNewRun = createdRun;
    }
  }

  if (newRuns.length === 0 && matchedItems.length > 0) {
    const targetMatch = bestMatchedRun || matchedItems[0];
    const allExact = matchedItems.every((m) => m.isExactSettings);
    return {
      kind: 'allMatched',
      workingList,
      highlightRunId: targetMatch.run.id,
      notice: allExact
        ? { kind: 'unchanged' }
        : { kind: 'matchedExisting', run: targetMatch.run },
    };
  }

  let highlight: { runId: string; notice: DuplicateNotice } | undefined;
  if (bestMatchedRun && newRuns.length > 0) {
    highlight = {
      runId: bestMatchedRun.run.id,
      notice: {
        kind: 'suiteBestMatched',
        addedCount: newRuns.length,
        run: bestMatchedRun.run,
      },
    };
  } else if (matchedItems.length > 0) {
    const firstMatch = matchedItems[0];
    highlight = {
      runId: firstMatch.run.id,
      notice: {
        kind: 'suitePartialMatched',
        addedCount: newRuns.length,
        run: firstMatch.run,
      },
    };
  }

  return {
    kind: 'completed',
    workingList,
    bestNewRun,
    highlight,
  };
};

export const buildDuplicateNoticeText = (
  duplicateNotice: DuplicateNotice | null,
  t: TranslateFn,
  locale: Locale
): string | null => {
  if (!duplicateNotice) return null;
  if (duplicateNotice.kind === 'unchanged') {
    return t('engine.status.duplicateUnchanged');
  }
  const targetTitle = formatCalculationRunDisplay(duplicateNotice.run, t, locale).title;
  if (duplicateNotice.kind === 'matchedExisting') {
    return t('engine.status.duplicateMatched', { title: targetTitle });
  }
  if (duplicateNotice.kind === 'suiteBestMatched') {
    return t('engine.status.duplicateSuiteBestMatched', {
      addedCount: duplicateNotice.addedCount,
      title: targetTitle,
    });
  }
  return t('engine.status.duplicateSuitePartialMatched', {
    addedCount: duplicateNotice.addedCount,
    title: targetTitle,
  });
};

export const buildCutRemnantsSummary = (
  activeSolution: FullOptimizationSolution | null
): CutRemnantSummaryItem[] => {
  if (!activeSolution) return [];
  const map = new Map<
    number,
    { length: number; count: number; barSizes: Set<number>; barIndices: Set<number> }
  >();

  activeSolution.rows.forEach((row) => {
    if (row.isReusable && row.reusableRemnant > 0) {
      const len = row.reusableRemnant;
      const existing = map.get(len) || {
        length: len,
        count: 0,
        barSizes: new Set<number>(),
        barIndices: new Set<number>(),
      };
      existing.count += row.barsCount;
      existing.barSizes.add(row.barSize);
      existing.barIndices.add(row.barIndex);
      map.set(len, existing);
    }
  });

  return Array.from(map.values())
    .map((item) => ({
      length: item.length,
      count: item.count,
      totalLengthMeters: (item.length * item.count) / 1000,
      barIndices: Array.from(item.barIndices),
      barSizes: Array.from(item.barSizes),
    }))
    .sort((a, b) => b.length - a.length);
};

export const formatCutRemnantSource = (
  item: Pick<CutRemnantSummaryItem, 'barIndices' | 'barSizes'>,
  t: TranslateFn
): { sourceInfo: string; barSizesInfo: string; combined: string } => {
  const sourceInfo = item.barIndices
    .map((idx) => t('calculation.remnants.sourceCard', { index: idx }))
    .join(', ');
  const barSizesInfo = item.barSizes
    .map((s) => `${s} ${t('common.units.mm')}`)
    .join(', ');
  return {
    sourceInfo,
    barSizesInfo,
    combined: `${sourceInfo} (${barSizesInfo})`,
  };
};

export const buildDeficitCalculationResult = ({
  deficitModalRun,
  deficitStandardSize,
  deficitStrategy,
  runs,
  inputSignature,
  t,
}: {
  deficitModalRun: CalculationRun;
  deficitStandardSize: 12000 | 6000 | 'both';
  deficitStrategy: string;
  runs: CalculationRun[];
  inputSignature?: string;
  t: TranslateFn;
}):
  | { validationFailed: CuttingInputValidationResult }
  | { validationFailed: null; newRun: CalculationRun; sol: FullOptimizationSolution; deficitSettings: AppSettings } => {
  const unplaced = deficitModalRun.solution.unplacedDemand || [];

  const deficitDemands: DemandItem[] = unplaced.map((u, idx) => ({
    id: `def_${Date.now()}_${idx}`,
    orderIndex: idx + 1,
    length: u.length,
    quantity: u.quantity,
    mark: (u as any).mark || `${idx + 1}`,
    notes: t('calculation.deficit.demandNote'),
  }));

  const deficitStocks: StockItem[] = [];
  if (deficitStandardSize === 12000 || deficitStandardSize === 'both') {
    deficitStocks.push({
      id: 's_def_12000',
      orderIndex: 1,
      length: 12000,
      quantity: 0,
      isStandard: true,
      isStandardUnlimited: true,
      isActive: true,
      mark: t('calculation.deficit.stockMark12m'),
    });
  }
  if (deficitStandardSize === 6000 || deficitStandardSize === 'both') {
    deficitStocks.push({
      id: 's_def_6000',
      orderIndex: 2,
      length: 6000,
      quantity: 0,
      isStandard: true,
      isStandardUnlimited: true,
      isActive: true,
      mark: t('calculation.deficit.stockMark6m'),
    });
  }

  const deficitSettings: AppSettings = {
    ...deficitModalRun.settings,
    optimizationGoal: deficitStrategy as any,
  };

  const deficitValidation = validateCuttingInput(deficitStocks, deficitDemands);
  if (!deficitValidation.canCalculate || deficitValidation.errors.length > 0) {
    return { validationFailed: deficitValidation };
  }

  const sol = solveLinearCutting(deficitStocks, deficitDemands, deficitSettings);
  const nextIdx = runs.filter((r) => !r.isBaseline && r.index > 0).length + 1;
  const newRun: CalculationRun = {
    id: `run_deficit_${Date.now()}_${nextIdx}`,
    index: nextIdx,
    title: t('engine.run.titles.deficitRunNumber', { index: nextIdx }),
    titleCode: 'deficitRunNumber',
    badge: t('engine.run.badges.deficitClosed'),
    badgeCode: 'deficitClosed',
    timestamp: Date.now(),
    settings: deficitSettings,
    solution: sol,
    inputSignature,
  };

  return {
    validationFailed: null,
    newRun,
    sol,
    deficitSettings,
  };
};

export const buildTransferDeficitPayload = ({
  deficitModalRun,
  demandItems,
  t,
  locale,
}: {
  deficitModalRun: CalculationRun;
  demandItems?: DynamicRowItem[];
  t: TranslateFn;
  locale: Locale;
}) => {
  const unplaced = deficitModalRun.solution.unplacedDemand || [];
  const deficitRunTitle = formatCalculationRunDisplay(deficitModalRun, t, locale).title;
  const newDemands: DynamicRowItem[] = unplaced.map((u, idx) => {
    const orig = demandItems?.find((d) => d.length === u.length);
    return {
      id: `def_dmd_${Date.now()}_${idx}`,
      orderIndex: idx + 1,
      length: u.length,
      quantity: u.quantity,
      mark: (u as any).mark || orig?.mark || `${idx + 1}`,
      notes: t('calculation.deficit.transferredNote', { title: deficitRunTitle }),
      color: orig?.color || getDefaultDemandColor(idx, u.length),
    };
  });

  return {
    items: newDemands,
    material: deficitModalRun.settings.material,
    orderNumber: `${deficitModalRun.settings.orderNumber || t('calculation.deficit.defaultOrderPrefix')}-${t('calculation.deficit.orderSuffix')}`,
  };
};

export const findExistingRunForSettings = (
  runsList: CalculationRun[],
  normalizedSettings: AppSettings,
  inputSignature?: string
): CalculationRun | undefined =>
  runsList.find(
    (r) =>
      r.index > 0 &&
      (!r.inputSignature || !inputSignature || r.inputSignature === inputSignature) &&
      (areSettingsEqual(r.settings, normalizedSettings) ||
        (r.alsoFoundWithSettings?.some((s) => areSettingsEqual(s, normalizedSettings)) ??
          false))
  );

export type ModalOpenDecision =
  | {
      kind: 'showExisting';
      existingRuns: CalculationRun[];
      defaultActiveRunId: string;
    }
  | {
      kind: 'matchedExisting';
      existingRuns: CalculationRun[];
      matchRunId: string;
      notice: DuplicateNotice;
    }
  | {
      kind: 'startCalculation';
      existingRuns: CalculationRun[];
    };

export const resolveModalOpenDecision = ({
  normalizedSettings,
  savedRuns,
  solution,
  lastSolvedSettings,
  stockItems,
  demandItems,
  inputSignature,
  isExplicitCalcTrigger,
  t,
}: {
  normalizedSettings: AppSettings;
  savedRuns?: CalculationRun[];
  solution: FullOptimizationSolution | null;
  lastSolvedSettings?: AppSettings | null;
  stockItems?: DynamicRowItem[];
  demandItems?: DynamicRowItem[];
  inputSignature?: string;
  isExplicitCalcTrigger: boolean;
  t: TranslateFn;
}): ModalOpenDecision => {
  // Gather all existing previous runs: from savedRuns, or synthesized from the completed solution on page
  let existingRuns: CalculationRun[] =
    savedRuns && savedRuns.length > 0
      ? savedRuns.map((r) => ({
          ...r,
          ...normalizeCalculationRun(r),
          settings: normalizeLegacySettings(r.settings, demandItems || []),
        }))
      : [];
  if (existingRuns.length === 0 && solution) {
    existingRuns = [
      {
        id: `run_prev_${Date.now()}`,
        index: 1,
        title: t('engine.run.titles.runNumber', { index: 1 }),
        titleCode: 'runNumber',
        resultSignature: buildSolutionSignature(solution),
        timestamp: Date.now() - 2000,
        settings: normalizeLegacySettings(lastSolvedSettings || normalizedSettings, demandItems || []),
        solution: solution,
        inputSignature: undefined,
      },
    ];
  }

  // Ensure Baseline Runs (Эталон-12 и Эталон-6) exist in existingRuns
  const stocks = mapStockItemsForEngine(stockItems);
  const demands = mapDemandItemsForEngine(demandItems);

  existingRuns = ensureBaselines(existingRuns, stocks, demands, normalizedSettings, t, inputSignature);

  // Filter optimization runs (excluding baselines which are economic benchmarks)
  const optimizationRuns = existingRuns.filter((r) => !r.isBaseline && r.index > 0);

  // POINT 6 FIX: If previous runs/solutions exist and this is NOT an explicit calculate trigger
  // (e.g. user just clicked the vertical spoiler tab to view comparison statistics):
  // DO NOT run calculation! Just display the existing results.
  if (optimizationRuns.length > 0 && !isExplicitCalcTrigger) {
    const lastOpt = optimizationRuns[optimizationRuns.length - 1];
    return {
      kind: 'showExisting',
      existingRuns,
      defaultActiveRunId: lastOpt?.id || existingRuns[existingRuns.length - 1]?.id || '',
    };
  }

  if (optimizationRuns.length > 0) {
    // Check if an identical optimization run matches BOTH settings AND inputSignature
    const matchRun = optimizationRuns.find(
      (r) =>
        (!r.inputSignature || !inputSignature || r.inputSignature === inputSignature) &&
        (areSettingsEqual(r.settings, normalizedSettings) ||
          (r.alsoFoundWithSettings?.some((s) => areSettingsEqual(s, normalizedSettings)) ??
            false))
    );

    if (matchRun) {
      const isExactPrimary = areSettingsEqual(matchRun.settings, normalizedSettings);
      return {
        kind: 'matchedExisting',
        existingRuns,
        matchRunId: matchRun.id,
        notice: isExactPrimary
          ? { kind: 'unchanged' }
          : { kind: 'matchedExisting', run: matchRun },
      };
    }
  }

  return {
    kind: 'startCalculation',
    existingRuns,
  };
};

export const buildResetRunsList = (
  runs: CalculationRun[],
  activeRun: CalculationRun,
  t: TranslateFn
): CalculationRun[] => {
  const baselines = runs.filter((r) => r.isBaseline || r.index <= 0);
  return activeRun.isBaseline
    ? [...baselines]
    : [
        ...baselines,
        {
          ...activeRun,
          index: 1,
          title: t('engine.run.titles.runNumber', { index: 1 }),
          titleCode: 'runNumber',
        },
      ];
};

