import {
  AppSettings,
  StockItem,
} from '../../types/cutting';
import {
  getOptimizationBadge,
  getOptimizationLabel,
  getSearchSpeedLabel,
  normalizeOptimizationGoal,
} from '../../constants/cuttingHelp';
import {
  computeCuttingIndexFromSolution,
  computeCuttingIndexScale,
  computeMaxReusableRemnantFromSolution,
  getPrimaryStandardSize,
} from '../../utils/cuttingEngine';
import {
  computeMaxOffcutFromSolution,
  getSolutionWasteBreakdown,
} from '../../utils/wasteBreakdown';
import { formatCalculationRunDisplay } from '../../utils/engineMessages';
import { I18nContextValue, Locale } from '../../i18n';
import {
  CalculationRun,
  ColumnThemeRanges,
  ComparisonSortField,
  RunMetricValues,
} from './types';

type TranslateFn = I18nContextValue['t'];

export const getStrategyLabel = (goal: string | undefined, locale: Locale) =>
  getOptimizationLabel(goal, true, locale);

export const getStrategyBadge = (
  goal: string | undefined,
  _runSettings: AppSettings | undefined,
  locale: Locale
) => getOptimizationBadge(goal, locale);

export const getSpeedLabel = (spd: string | undefined, locale: Locale) =>
  getSearchSpeedLabel(spd, true, locale);

export const getReusableModeLabel = (
  mode: AppSettings['reusableRemnantMode'] | undefined,
  t: TranslateFn
) => {
  switch (mode) {
    case 'weighted':
      return t('calculation.table.reusableMode.weighted');
    case 'min_part':
      return t('calculation.table.reusableMode.min_part');
    default:
      return t('calculation.table.reusableMode.manual');
  }
};

export const getRunCommentSearchText = (
  r: CalculationRun,
  t: TranslateFn,
  locale: Locale
): string => {
  const runDisp = formatCalculationRunDisplay(r, t, locale);
  const parts: string[] = [];
  if (runDisp.badge) parts.push(runDisp.badge);
  if (runDisp.note) parts.push(runDisp.note);
  if (runDisp.alsoFoundLabels.length > 0) {
    parts.push(
      t('engine.status.alsoFoundWithPrefix', {
        list: runDisp.alsoFoundLabels.join('; '),
      })
    );
  }
  if (!r.isBaseline && !runDisp.badge) {
    const sBadge = getStrategyBadge(r.settings.optimizationGoal, r.settings, locale);
    if (sBadge) parts.push(sBadge.label);
  }
  if (r.settings.orderComment) parts.push(r.settings.orderComment);
  return parts.join(' ');
};

// Point 3: Цвета КИМ (98%+ зеленый, 92%-97.99% желтый, <92% красный)
export const getKimTheme = (kim: number, isDeficit?: boolean) => {
  if (isDeficit) {
    return {
      cardBg: 'bg-rose-50/80 border-rose-300 text-rose-950',
      labelColor: 'text-rose-800',
      valueColor: 'text-rose-600',
      subColor: 'text-rose-600',
      tableText: 'text-rose-600 font-bold font-mono',
    };
  }
  if (kim >= 98) {
    return {
      cardBg: 'bg-emerald-50/80 border-emerald-300 text-emerald-950',
      labelColor: 'text-emerald-800',
      valueColor: 'text-emerald-700',
      subColor: 'text-emerald-600',
      tableText: 'text-emerald-700 font-bold',
    };
  }
  if (kim >= 92) {
    return {
      cardBg: 'bg-amber-50/80 border-amber-300 text-amber-950',
      labelColor: 'text-amber-800',
      valueColor: 'text-amber-700',
      subColor: 'text-amber-700',
      tableText: 'text-amber-700 font-bold',
    };
  }
  return {
    cardBg: 'bg-rose-50/80 border-rose-300 text-rose-950',
    labelColor: 'text-rose-800',
    valueColor: 'text-rose-600',
    subColor: 'text-rose-600',
    tableText: 'text-rose-600 font-bold',
  };
};

// Point 4: Цвета Делового остатка (серый если 0, желтый если > 0)
export const getRemnantTheme = (reusableMeters: number, isDeficit?: boolean) => {
  if (isDeficit) {
    return {
      cardBg: 'bg-slate-50 border-slate-200 text-slate-600',
      labelColor: 'text-slate-500',
      valueColor: 'text-slate-400',
      subColor: 'text-slate-400',
      tableText: 'text-slate-400 font-mono',
    };
  }
  if (reusableMeters > 0) {
    return {
      cardBg: 'bg-amber-50/80 border-amber-300 text-amber-950',
      labelColor: 'text-amber-800',
      valueColor: 'text-amber-700',
      subColor: 'text-amber-700',
      tableText: 'text-amber-700 font-bold',
    };
  }
  return {
    cardBg: 'bg-slate-50 border-slate-200 text-slate-600',
    labelColor: 'text-slate-500',
    valueColor: 'text-slate-400',
    subColor: 'text-slate-400',
    tableText: 'text-slate-400',
  };
};

export const getDeltaTheme = (
  delta: number,
  higherIsBetter: boolean,
  isZero: boolean,
  isDeficit: boolean
): string => {
  if (isDeficit || isZero) {
    return 'text-slate-400 font-mono font-normal';
  }
  const isBetter = higherIsBetter ? delta > 0 : delta < 0;
  return isBetter ? 'text-emerald-700 font-bold font-mono' : 'text-rose-600 font-bold font-mono';
};

export const getRunMetricValues = (
  r: CalculationRun,
  mappedStockItems: StockItem[],
  liveTargetRemnantMinLength: number
): RunMetricValues => {
  const cuttingIndexInfo = computeCuttingIndexFromSolution(
    r.solution,
    mappedStockItems,
    liveTargetRemnantMinLength
  );
  const cuttingIndexScale = computeCuttingIndexScale(cuttingIndexInfo.cuttingIndex);
  const kim = r.solution.overallKIM;
  const netKim =
    r.solution.netKIM ??
    (r.solution.totalStockLength > 0
      ? (r.solution.totalSpentLength / r.solution.totalStockLength) * 100
      : 0);
  const cards = r.solution.rows.length;
  const spentMm = r.solution.totalStockLength || 0;
  const reusableMm = r.solution.totalReusableLength || 0;
  const maxRemnantMm = computeMaxReusableRemnantFromSolution(r.solution);
  const wb = getSolutionWasteBreakdown(r.solution);
  const offcutsMm = wb.offcutsMm;
  const maxOffcutMm = computeMaxOffcutFromSolution(r.solution);
  const kerfMm = wb.kerfMm;
  const wasteMm = r.solution.totalWasteLength || 0;

  return {
    cuttingIndexInfo,
    cuttingIndexScale,
    kim,
    netKim,
    cards,
    spentMm,
    reusableMm,
    maxRemnantMm,
    offcutsMm,
    maxOffcutMm,
    kerfMm,
    wasteMm,
  };
};

export const filterAndSortRuns = ({
  runs,
  filterStatus,
  filterStrategy,
  filterStandardSize,
  searchQuery,
  sortField,
  sortDirection,
  mappedStockItems,
  liveTargetRemnantMinLength,
  t,
  locale,
}: {
  runs: CalculationRun[];
  filterStatus: 'all' | 'complete' | 'unplaced';
  filterStrategy: string;
  filterStandardSize: 'all' | '12000' | '6000';
  searchQuery: string;
  sortField: ComparisonSortField;
  sortDirection: 'asc' | 'desc';
  mappedStockItems: StockItem[];
  liveTargetRemnantMinLength: number;
  t: TranslateFn;
  locale: Locale;
}): CalculationRun[] => {
  let list = [...runs];

  if (filterStatus === 'complete') {
    list = list.filter(
      (r) =>
        r.isBaseline ||
        !r.solution.unplacedDemand ||
        r.solution.unplacedDemand.length === 0 ||
        r.solution.unplacedDemand.every((u) => u.quantity === 0)
    );
  } else if (filterStatus === 'unplaced') {
    list = list.filter(
      (r) =>
        !r.isBaseline &&
        r.solution.unplacedDemand &&
        r.solution.unplacedDemand.some((u) => u.quantity > 0)
    );
  }

  // Point 8: Filter by primary standard bar size (12m / 6m)
  if (filterStandardSize !== 'all') {
    const targetSize = Number(filterStandardSize);
    list = list.filter((r) => {
      const std = getPrimaryStandardSize(r.solution);
      return std.primarySize === targetSize;
    });
  }

  if (filterStrategy !== 'all') {
    if (filterStrategy === 'baseline') {
      list = list.filter((r) => r.isBaseline || r.index <= 0);
    } else {
      list = list.filter(
        (r) =>
          normalizeOptimizationGoal(r.settings.optimizationGoal) === filterStrategy &&
          !r.isBaseline &&
          r.index > 0
      );
    }
  }

  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase().trim();
    list = list.filter((r) => {
      const runDisp = formatCalculationRunDisplay(r, t, locale);
      const titleMatch = runDisp.title.toLowerCase().includes(q);
      const stratMatch = (
        r.isBaseline
          ? [
              t('calculation.table.baselineBadge'),
              t('engine.strategy.sequential'),
              t('calculation.table.noOptimizationBadge'),
            ].join(' ')
          : getStrategyLabel(r.settings.optimizationGoal, locale)
      )
        .toLowerCase()
        .includes(q);
      const speedMatch = (
        r.isBaseline
          ? t('calculation.table.noOptimizationTitle')
          : getSpeedLabel(r.settings.searchSpeed, locale)
      )
        .toLowerCase()
        .includes(q);
      const commentMatch = getRunCommentSearchText(r, t, locale).toLowerCase().includes(q);
      return titleMatch || stratMatch || speedMatch || commentMatch;
    });
  }

  // Point 3: ЭТАЛОН не сортируется в сравнительной таблице (всегда сверху!)
  const baselineRuns = list.filter((r) => r.isBaseline || r.index <= 0);
  const regularRuns = list.filter((r) => !r.isBaseline && r.index > 0);

  regularRuns.sort((a, b) => {
    let diff = 0;
    const metricsA = getRunMetricValues(a, mappedStockItems, liveTargetRemnantMinLength);
    const metricsB = getRunMetricValues(b, mappedStockItems, liveTargetRemnantMinLength);

    switch (sortField) {
      case 'index':
        diff = a.index - b.index;
        break;
      case 'standardSize': {
        const stdA = getPrimaryStandardSize(a.solution).primarySize;
        const stdB = getPrimaryStandardSize(b.solution).primarySize;
        diff = stdA - stdB;
        break;
      }
      case 'strategy':
        diff = normalizeOptimizationGoal(a.settings.optimizationGoal).localeCompare(
          normalizeOptimizationGoal(b.settings.optimizationGoal)
        );
        break;
      case 'comments':
        diff = getRunCommentSearchText(a, t, locale).localeCompare(
          getRunCommentSearchText(b, t, locale)
        );
        break;
      case 'speed':
        diff = a.settings.searchSpeed.localeCompare(b.settings.searchSpeed);
        break;
      case 'multiThread':
        diff =
          Number(Boolean(a.settings.multiThreadEnabled)) -
          Number(Boolean(b.settings.multiThreadEnabled));
        break;
      case 'exactSolver': {
        const exA = Number(
          a.settings.searchSpeed === 'exact' || Boolean(a.settings.exactSolverEnabled)
        );
        const exB = Number(
          b.settings.searchSpeed === 'exact' || Boolean(b.settings.exactSolverEnabled)
        );
        diff = exA - exB;
        break;
      }
      case 'prioritizeRemnants':
        diff =
          Number(Boolean(a.settings.prioritizeRemnants)) -
          Number(Boolean(b.settings.prioritizeRemnants));
        break;
      case 'remnantMinFill': {
        const rfA = a.settings.prioritizeRemnants
          ? (a.settings.remnantMinFillPct ?? a.settings.targetRemnantKIM ?? 75)
          : -1;
        const rfB = b.settings.prioritizeRemnants
          ? (b.settings.remnantMinFillPct ?? b.settings.targetRemnantKIM ?? 75)
          : -1;
        diff = rfA - rfB;
        break;
      }
      case 'shapeRemnants': {
        const srA = a.settings.shapeRemnantsInSearch
          ? (a.settings.shapeRemnantsThresholdPct ?? 50) + 1
          : 0;
        const srB = b.settings.shapeRemnantsInSearch
          ? (b.settings.shapeRemnantsThresholdPct ?? 50) + 1
          : 0;
        diff = srA - srB;
        break;
      }
      case 'bladeWidth':
        diff = (a.settings.bladeWidth || 0) - (b.settings.bladeWidth || 0);
        break;
      case 'edgeTrim':
        diff = (a.settings.edgeTrim || 0) - (b.settings.edgeTrim || 0);
        break;
      case 'reusableMin':
        diff = a.settings.reusableRemnantMin - b.settings.reusableRemnantMin;
        break;
      case 'reusableMode':
        diff = (a.settings.reusableRemnantMode ?? 'manual').localeCompare(
          b.settings.reusableRemnantMode ?? 'manual'
        );
        break;
      case 'dualProfile':
        diff = Number(a.settings.dualProfileCut) - Number(b.settings.dualProfileCut);
        break;
      case 'batchSize': {
        const bsA = a.settings.dualProfileCut
          ? (a.solution.batchInfo?.batchSize ?? a.settings.batchSizeN ?? 2)
          : 0;
        const bsB = b.settings.dualProfileCut
          ? (b.solution.batchInfo?.batchSize ?? b.settings.batchSizeN ?? 2)
          : 0;
        diff = bsA - bsB;
        break;
      }
      case 'fillControl': {
        const fcA = a.settings.dualProfileCut && a.settings.fillControlEnabled ? (a.settings.fillControlThreshold ?? 50) : 0;
        const fcB = b.settings.dualProfileCut && b.settings.fillControlEnabled ? (b.settings.fillControlThreshold ?? 50) : 0;
        diff = fcA - fcB;
        break;
      }
      case 'groupSolutions':
        diff = Number(a.settings.groupSolutions !== false) - Number(b.settings.groupSolutions !== false);
        break;
      case 'cuttingIndex': {
        diff = metricsA.cuttingIndexInfo.cuttingIndex - metricsB.cuttingIndexInfo.cuttingIndex;
        if (diff === 0) {
          diff = metricsB.offcutsMm - metricsA.offcutsMm;
        }
        break;
      }
      case 'kim':
        diff = metricsA.kim - metricsB.kim;
        break;
      case 'netKim':
        diff = metricsA.netKim - metricsB.netKim;
        break;
      case 'cards':
        diff = metricsA.cards - metricsB.cards;
        break;
      case 'spent':
        diff = metricsA.spentMm - metricsB.spentMm;
        break;
      case 'reusable':
        diff = metricsA.reusableMm - metricsB.reusableMm;
        break;
      case 'maxReusable':
        diff = metricsA.maxRemnantMm - metricsB.maxRemnantMm;
        break;
      case 'offcuts':
        diff = metricsA.offcutsMm - metricsB.offcutsMm;
        break;
      case 'maxOffcut':
        diff = metricsA.maxOffcutMm - metricsB.maxOffcutMm;
        break;
      case 'kerf':
        diff = metricsA.kerfMm - metricsB.kerfMm;
        break;
      case 'waste':
        diff = metricsA.wasteMm - metricsB.wasteMm;
        break;
      case 'unplaced': {
        const unpA = a.solution.unplacedDemand ? a.solution.unplacedDemand.reduce((s, u) => s + (u.quantity || 0), 0) : 0;
        const unpB = b.solution.unplacedDemand ? b.solution.unplacedDemand.reduce((s, u) => s + (u.quantity || 0), 0) : 0;
        diff = unpA - unpB;
        break;
      }
      default:
        diff = a.index - b.index;
    }
    return sortDirection === 'asc' ? diff : -diff;
  });

  return [...baselineRuns, ...regularRuns];
};

export const findBestIndexRunId = (
  filteredValidRuns: CalculationRun[],
  mappedStockItems: StockItem[],
  liveTargetRemnantMinLength: number
): string | null => {
  let bestId: string | null = null;
  let bestIdx = -1;
  let bestOffcuts = Infinity;
  for (const r of filteredValidRuns) {
    if (r.isBaseline || r.index <= 0) continue;
    const idx = computeCuttingIndexFromSolution(
      r.solution,
      mappedStockItems,
      liveTargetRemnantMinLength
    ).cuttingIndex;
    const offcuts = getSolutionWasteBreakdown(r.solution).offcutsMm;
    if (idx > bestIdx + 1e-12 || (Math.abs(idx - bestIdx) <= 1e-12 && offcuts < bestOffcuts)) {
      bestIdx = idx;
      bestOffcuts = offcuts;
      bestId = r.id;
    }
  }
  return bestId;
};

export const computeColumnThemeRanges = (
  filteredValidRuns: CalculationRun[]
): ColumnThemeRanges => {
  const validCount = filteredValidRuns.length;
  const cardsList = filteredValidRuns.map((r) => r.solution.rows.length);
  const spentList = filteredValidRuns.map((r) =>
    Number(((r.solution.totalStockLength || 0) / 1000).toFixed(2))
  );
  const offcutsList = filteredValidRuns.map((r) =>
    Number((getSolutionWasteBreakdown(r.solution).offcutsMm / 1000).toFixed(2))
  );
  const maxOffcutList = filteredValidRuns.map((r) =>
    Number((computeMaxOffcutFromSolution(r.solution) / 1000).toFixed(2))
  );
  const kerfList = filteredValidRuns.map((r) =>
    Number((getSolutionWasteBreakdown(r.solution).kerfMm / 1000).toFixed(2))
  );
  const wasteList = filteredValidRuns.map((r) =>
    Number(((r.solution.totalWasteLength || 0) / 1000).toFixed(2))
  );

  return {
    validCount,
    minCards: cardsList.length > 0 ? Math.min(...cardsList) : null,
    maxCards: cardsList.length > 0 ? Math.max(...cardsList) : null,
    minSpent: spentList.length > 0 ? Math.min(...spentList) : null,
    maxSpent: spentList.length > 0 ? Math.max(...spentList) : null,
    minOffcuts: offcutsList.length > 0 ? Math.min(...offcutsList) : null,
    maxOffcuts: offcutsList.length > 0 ? Math.max(...offcutsList) : null,
    minMaxOffcut: maxOffcutList.length > 0 ? Math.min(...maxOffcutList) : null,
    maxMaxOffcut: maxOffcutList.length > 0 ? Math.max(...maxOffcutList) : null,
    minKerf: kerfList.length > 0 ? Math.min(...kerfList) : null,
    maxKerf: kerfList.length > 0 ? Math.max(...kerfList) : null,
    minWaste: wasteList.length > 0 ? Math.min(...wasteList) : null,
    maxWaste: wasteList.length > 0 ? Math.max(...wasteList) : null,
  };
};

export const getCardsTheme = (
  cardsCount: number,
  isDeficit: boolean,
  ranges: ColumnThemeRanges
) => {
  if (isDeficit) {
    return 'text-slate-400 font-mono font-normal';
  }
  if (
    ranges.validCount <= 1 ||
    ranges.minCards === null ||
    ranges.maxCards === null ||
    ranges.minCards === ranges.maxCards
  ) {
    return 'text-slate-800 font-mono font-medium';
  }
  if (cardsCount === ranges.minCards) {
    return 'text-emerald-700 font-bold font-mono';
  }
  if (cardsCount === ranges.maxCards) {
    return 'text-rose-600 font-bold font-mono';
  }
  return 'text-amber-700 font-bold font-mono';
};

export const getSpentTheme = (
  spentMeters: number,
  isDeficit: boolean,
  ranges: ColumnThemeRanges
) => {
  if (isDeficit) {
    return 'text-slate-400 font-mono font-normal';
  }
  if (
    ranges.validCount <= 1 ||
    ranges.minSpent === null ||
    ranges.maxSpent === null ||
    ranges.minSpent === ranges.maxSpent
  ) {
    return 'text-slate-800 font-mono font-medium';
  }
  if (spentMeters === ranges.minSpent) {
    return 'text-emerald-700 font-bold font-mono';
  }
  if (spentMeters === ranges.maxSpent) {
    return 'text-rose-600 font-bold font-mono';
  }
  return 'text-amber-700 font-bold font-mono';
};

export const getOffcutsTheme = (
  offcutsMeters: number,
  isDeficit: boolean,
  ranges: ColumnThemeRanges
) => {
  if (isDeficit) {
    return 'text-slate-400 font-mono font-normal';
  }
  if (
    ranges.validCount <= 1 ||
    ranges.minOffcuts === null ||
    ranges.maxOffcuts === null ||
    ranges.minOffcuts === ranges.maxOffcuts
  ) {
    return 'text-slate-600 font-mono font-medium';
  }
  if (offcutsMeters === ranges.minOffcuts) {
    return 'text-emerald-700 font-bold font-mono';
  }
  if (offcutsMeters === ranges.maxOffcuts) {
    return 'text-rose-600 font-bold font-mono';
  }
  return 'text-amber-700 font-bold font-mono';
};

export const getMaxOffcutTheme = (
  maxOffcutMeters: number,
  isDeficit: boolean,
  ranges: ColumnThemeRanges
) => {
  if (isDeficit) {
    return 'text-slate-400 font-mono font-normal';
  }
  if (
    ranges.validCount <= 1 ||
    ranges.minMaxOffcut === null ||
    ranges.maxMaxOffcut === null ||
    ranges.minMaxOffcut === ranges.maxMaxOffcut
  ) {
    return 'text-slate-600 font-mono font-medium';
  }
  if (maxOffcutMeters === ranges.minMaxOffcut) {
    return 'text-emerald-700 font-bold font-mono';
  }
  if (maxOffcutMeters === ranges.maxMaxOffcut) {
    return 'text-rose-600 font-bold font-mono';
  }
  return 'text-amber-700 font-bold font-mono';
};

export const getKerfTheme = (
  kerfMeters: number,
  isDeficit: boolean,
  ranges: ColumnThemeRanges
) => {
  if (isDeficit) {
    return 'text-slate-400 font-mono font-normal';
  }
  if (
    ranges.validCount <= 1 ||
    ranges.minKerf === null ||
    ranges.maxKerf === null ||
    ranges.minKerf === ranges.maxKerf
  ) {
    return 'text-slate-500 font-mono font-medium';
  }
  if (kerfMeters === ranges.minKerf) {
    return 'text-emerald-700 font-bold font-mono';
  }
  if (kerfMeters === ranges.maxKerf) {
    return 'text-rose-600 font-bold font-mono';
  }
  return 'text-amber-700 font-bold font-mono';
};

export const getWasteTheme = (
  wasteMeters: number,
  isDeficit: boolean,
  ranges: ColumnThemeRanges
) => {
  if (isDeficit) {
    return 'text-slate-400 font-mono font-normal';
  }
  if (
    ranges.validCount <= 1 ||
    ranges.minWaste === null ||
    ranges.maxWaste === null ||
    ranges.minWaste === ranges.maxWaste
  ) {
    return 'text-slate-500 font-mono font-medium';
  }
  if (wasteMeters === ranges.minWaste) {
    return 'text-emerald-700 font-bold font-mono';
  }
  if (wasteMeters === ranges.maxWaste) {
    return 'text-rose-600 font-bold font-mono';
  }
  return 'text-amber-700 font-bold font-mono';
};
