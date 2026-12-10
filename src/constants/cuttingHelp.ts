import type { AppSettings, BalanceSuitePhase, ReusableRemnantMode } from '../types/cutting';
import { resolveAutoBatchSizeFromDemand } from '../utils/cutting/helpers';
import { formatNumber } from '../utils/numberFormat';
import { tFor, type Locale } from '../i18n';

export interface HelpOptionItem<T extends string = string> {
  readonly value: T;
  readonly label: string;
  readonly shortLabel?: string;
  readonly explanation: string;
}

export interface HelpEntry {
  readonly label: string;
  readonly explanation: string;
}

export interface StrategyBadgeMeta {
  readonly label: string;
  readonly icon: string;
  readonly color: string;
}

export function formatHelpList(items: readonly HelpEntry[], indent: string = ''): string {
  return items
    .map((option) => `${indent}• ${option.label} — ${option.explanation}`)
    .join('\n');
}

export function getOptimizationOptions(
  locale: Locale = 'ru'
): readonly HelpOptionItem<AppSettings['optimizationGoal']>[] {
  return [
    {
      value: 'balance',
      label: tFor(locale, 'help.optimization.balance.label'),
      explanation: tFor(locale, 'help.optimization.balance.explanation'),
    },
    {
      value: 'variants',
      label: tFor(locale, 'help.optimization.variants.label'),
      explanation: tFor(locale, 'help.optimization.variants.explanation'),
    },
    {
      value: 'min_bars',
      label: tFor(locale, 'help.optimization.min_bars.label'),
      explanation: tFor(locale, 'help.optimization.min_bars.explanation'),
    },
  ];
}

export function getOptimizationHelp(locale: Locale = 'ru'): string {
  return formatHelpList(getOptimizationOptions(locale));
}

export function getDeficitOptimizationOptions(
  locale: Locale = 'ru'
): readonly HelpOptionItem<'variants' | 'min_bars'>[] {
  return getOptimizationOptions(locale).filter(
    (option): option is HelpOptionItem<'variants' | 'min_bars'> =>
      option.value === 'variants' || option.value === 'min_bars'
  );
}

export const OPTIMIZATION_OPTIONS: readonly HelpOptionItem<AppSettings['optimizationGoal']>[] =
  getOptimizationOptions('ru');

export const DEFICIT_OPTIMIZATION_OPTIONS = getDeficitOptimizationOptions('ru');

export const OPTIMIZATION_HELP = getOptimizationHelp('ru');

export function getOptimizationBadges(
  locale: Locale = 'ru'
): Record<AppSettings['optimizationGoal'], StrategyBadgeMeta> {
  return {
    variants: {
      label: tFor(locale, 'engine.optimizationBadge.variants'),
      icon: '⚡',
      color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
    min_bars: {
      label: tFor(locale, 'engine.optimizationBadge.min_bars'),
      icon: '📦',
      color: 'bg-sky-50 text-sky-700 border-sky-200',
    },
    balance: {
      label: tFor(locale, 'engine.optimizationBadge.balance'),
      icon: '⚖️',
      color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
  };
}

export const OPTIMIZATION_BADGES: Record<AppSettings['optimizationGoal'], StrategyBadgeMeta> =
  getOptimizationBadges('ru');

export function normalizeOptimizationGoal(goal?: string): AppSettings['optimizationGoal'] {
  if (goal === 'variants' || goal === 'min_bars' || goal === 'balance') {
    return goal;
  }
  if (goal === 'min_setups') {
    return 'variants';
  }
  // Migrates legacy 'comprehensive' and 'custom' (and any unknown goal) to 'min_bars'
  return 'min_bars';
}

export const BATCH_SIZE_MIN = 2;
export const BATCH_SIZE_MAX = 10;
export const FILL_CONTROL_MIN = 20;
export const FILL_CONTROL_MAX = 85;

export function clampBatchSizeN(value?: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : BATCH_SIZE_MIN;
  return Math.min(BATCH_SIZE_MAX, Math.max(BATCH_SIZE_MIN, n));
}

export function clampFillControlThreshold(value?: number): number {
  const v = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : 50;
  return Math.min(FILL_CONTROL_MAX, Math.max(FILL_CONTROL_MIN, v));
}

export function normalizeLegacySettings(
  raw: AppSettings,
  demandItems: readonly { length: number; quantity: number }[] = []
): AppSettings {
  const normalizedGoal = normalizeOptimizationGoal(raw.optimizationGoal);
  const {
    customStrategyConfig: legacyCustom,
    batchSizeMode: legacyBatchMode,
    ...rest
  } = raw as AppSettings & {
    customStrategyConfig?: unknown;
  };

  let resolvedBatchN: number;
  if (legacyBatchMode === 'auto' || (legacyBatchMode === undefined && raw.batchSizeN === undefined)) {
    resolvedBatchN = clampBatchSizeN(resolveAutoBatchSizeFromDemand(demandItems));
  } else {
    resolvedBatchN = clampBatchSizeN(raw.batchSizeN);
  }

  const normalizedFillThreshold =
    raw.fillControlThreshold !== undefined
      ? clampFillControlThreshold(raw.fillControlThreshold)
      : undefined;

  const unchanged =
    normalizedGoal === raw.optimizationGoal &&
    legacyCustom === undefined &&
    legacyBatchMode === undefined &&
    raw.batchSizeN === resolvedBatchN &&
    normalizedFillThreshold === raw.fillControlThreshold;

  if (unchanged) {
    return raw;
  }

  return {
    ...rest,
    optimizationGoal: normalizedGoal,
    batchSizeN: resolvedBatchN,
    ...(normalizedFillThreshold !== undefined
      ? { fillControlThreshold: normalizedFillThreshold }
      : {}),
  };
}

export function getOptimizationOption(
  goal?: string,
  locale: Locale = 'ru'
): HelpOptionItem<AppSettings['optimizationGoal']> | undefined {
  if (!goal) return undefined;
  const normalized = normalizeOptimizationGoal(goal);
  return getOptimizationOptions(locale).find((option) => option.value === normalized);
}

export function getOptimizationLabel(
  goal?: string,
  compact: boolean = false,
  locale: Locale = 'ru'
): string {
  const option = getOptimizationOption(goal, locale);
  if (!option) return goal || '—';
  return compact ? option.shortLabel ?? option.label : option.label;
}

export function getOptimizationBadge(
  goal?: string,
  locale: Locale = 'ru'
): StrategyBadgeMeta | null {
  if (!goal) return null;
  const normalized = normalizeOptimizationGoal(goal);
  return getOptimizationBadges(locale)[normalized];
}

export function getSearchSpeedOptions(
  locale: Locale = 'ru'
): readonly HelpOptionItem<AppSettings['searchSpeed']>[] {
  return [
    {
      value: 'fast',
      label: tFor(locale, 'help.searchSpeed.fast.label'),
      shortLabel: tFor(locale, 'help.searchSpeed.fast.shortLabel'),
      explanation: tFor(locale, 'help.searchSpeed.fast.explanation'),
    },
    {
      value: 'standard',
      label: tFor(locale, 'help.searchSpeed.standard.label'),
      shortLabel: tFor(locale, 'help.searchSpeed.standard.shortLabel'),
      explanation: tFor(locale, 'help.searchSpeed.standard.explanation'),
    },
    {
      value: 'deep',
      label: tFor(locale, 'help.searchSpeed.deep.label'),
      shortLabel: tFor(locale, 'help.searchSpeed.deep.shortLabel'),
      explanation: tFor(locale, 'help.searchSpeed.deep.explanation'),
    },
    {
      value: 'exact',
      label: tFor(locale, 'help.searchSpeed.exact.label'),
      shortLabel: tFor(locale, 'help.searchSpeed.exact.shortLabel'),
      explanation: tFor(locale, 'help.searchSpeed.exact.explanation'),
    },
  ];
}

export function getSearchSpeedHelp(locale: Locale = 'ru'): string {
  return formatHelpList(getSearchSpeedOptions(locale));
}

export const SEARCH_SPEED_OPTIONS: readonly HelpOptionItem<AppSettings['searchSpeed']>[] =
  getSearchSpeedOptions('ru');

export const SEARCH_SPEED_HELP = getSearchSpeedHelp('ru');

export function getSearchSpeedOption(
  speed?: string,
  locale: Locale = 'ru'
): HelpOptionItem<AppSettings['searchSpeed']> | undefined {
  return getSearchSpeedOptions(locale).find((option) => option.value === speed);
}

export function getSearchSpeedLabel(
  speed?: string,
  compact: boolean = false,
  locale: Locale = 'ru'
): string {
  const option = getSearchSpeedOption(speed, locale);
  if (!option) return speed || '—';
  return compact ? option.shortLabel ?? option.label : option.label;
}

export function getReusableRemnantModeOptions(
  locale: Locale = 'ru'
): readonly HelpOptionItem<ReusableRemnantMode>[] {
  return [
    {
      value: 'weighted',
      label: tFor(locale, 'help.reusableRemnantMode.weighted.label'),
      explanation: tFor(locale, 'help.reusableRemnantMode.weighted.explanation'),
    },
    {
      value: 'min_part',
      label: tFor(locale, 'help.reusableRemnantMode.min_part.label'),
      explanation: tFor(locale, 'help.reusableRemnantMode.min_part.explanation'),
    },
    {
      value: 'manual',
      label: tFor(locale, 'help.reusableRemnantMode.manual.label'),
      explanation: tFor(locale, 'help.reusableRemnantMode.manual.explanation'),
    },
  ];
}

export const REUSABLE_REMNANT_MODE_OPTIONS: readonly HelpOptionItem<ReusableRemnantMode>[] =
  getReusableRemnantModeOptions('ru');

export type AlgorithmExtraOptionKey =
  | 'multiThreadEnabled'
  | 'exactSolverEnabled'
  | 'prioritizeRemnants'
  | 'shapeRemnantsInSearch';

export function getAlgorithmExtraOptions(
  locale: Locale = 'ru'
): readonly HelpOptionItem<AlgorithmExtraOptionKey>[] {
  return [
    {
      value: 'multiThreadEnabled',
      label: tFor(locale, 'help.algorithmExtra.multiThreadEnabled.label'),
      explanation: tFor(locale, 'help.algorithmExtra.multiThreadEnabled.explanation'),
    },
    {
      value: 'exactSolverEnabled',
      label: tFor(locale, 'help.algorithmExtra.exactSolverEnabled.label'),
      explanation: tFor(locale, 'help.algorithmExtra.exactSolverEnabled.explanation'),
    },
    {
      value: 'prioritizeRemnants',
      label: tFor(locale, 'help.algorithmExtra.prioritizeRemnants.label'),
      explanation: tFor(locale, 'help.algorithmExtra.prioritizeRemnants.explanation'),
    },
    {
      value: 'shapeRemnantsInSearch',
      label: tFor(locale, 'help.algorithmExtra.shapeRemnantsInSearch.label'),
      explanation: tFor(locale, 'help.algorithmExtra.shapeRemnantsInSearch.explanation'),
    },
  ];
}

export const ALGORITHM_EXTRA_OPTIONS: readonly HelpOptionItem<AlgorithmExtraOptionKey>[] =
  getAlgorithmExtraOptions('ru');

export function getAlgorithmExtraHelp(
  key: AlgorithmExtraOptionKey,
  locale: Locale = 'ru'
): string {
  return tFor(locale, `help.algorithmExtra.${key}.explanation`);
}

export type SidebarHintKey =
  | 'multiThreadDeepOnly'
  | 'multiThreadUnavailable'
  | 'exactSolverPreset'
  | 'remnantMinFill'
  | 'shapeRemnantsThreshold'
  | 'fillControlThreshold'
  | 'reusableRemnantMin';

export function getSidebarHint(key: SidebarHintKey, locale: Locale = 'ru'): string {
  return tFor(locale, `help.hints.${key}`);
}

export const MULTI_THREAD_DEEP_ONLY_HINT = getSidebarHint('multiThreadDeepOnly', 'ru');
export const MULTI_THREAD_UNAVAILABLE_HINT = getSidebarHint('multiThreadUnavailable', 'ru');
export const EXACT_SOLVER_PRESET_HINT = getSidebarHint('exactSolverPreset', 'ru');

export const REMNANT_MIN_FILL_HELP = getSidebarHint('remnantMinFill', 'ru');
export const SHAPE_REMNANTS_THRESHOLD_HELP = getSidebarHint('shapeRemnantsThreshold', 'ru');
export const FILL_CONTROL_THRESHOLD_HELP = getSidebarHint('fillControlThreshold', 'ru');

export const REUSABLE_REMNANT_MIN_HELP = getSidebarHint('reusableRemnantMin', 'ru');

export type GeometryOptionKey =
  | 'bladeWidth'
  | 'edgeTrim'
  | 'cutAngle45';

export function getGeometryOptions(
  locale: Locale = 'ru'
): readonly HelpOptionItem<GeometryOptionKey>[] {
  return [
    {
      value: 'bladeWidth',
      label: tFor(locale, 'help.geometry.bladeWidth.label'),
      explanation: tFor(locale, 'help.geometry.bladeWidth.explanation'),
    },
    {
      value: 'edgeTrim',
      label: tFor(locale, 'help.geometry.edgeTrim.label'),
      explanation: tFor(locale, 'help.geometry.edgeTrim.explanation'),
    },
    {
      value: 'cutAngle45',
      label: tFor(locale, 'help.geometry.cutAngle45.label'),
      explanation: tFor(locale, 'help.geometry.cutAngle45.explanation'),
    },
  ];
}

export const GEOMETRY_OPTIONS: readonly HelpOptionItem<GeometryOptionKey>[] =
  getGeometryOptions('ru');

export function getGeometryHelp(key: GeometryOptionKey, locale: Locale = 'ru'): string {
  return tFor(locale, `help.geometry.${key}.explanation`);
}

export const ANGLE_45_DISABLED_HINT = getGeometryHelp('cutAngle45', 'ru');

export type BatchOptionKey = 'dualProfileCut' | 'batchSizeN' | 'fillControl';

export function getBatchOptions(
  locale: Locale = 'ru'
): readonly HelpOptionItem<BatchOptionKey>[] {
  return [
    {
      value: 'dualProfileCut',
      label: tFor(locale, 'help.batch.dualProfileCut.label'),
      explanation: tFor(locale, 'help.batch.dualProfileCut.explanation'),
    },
    {
      value: 'batchSizeN',
      label: tFor(locale, 'help.batch.batchSizeN.label'),
      explanation: tFor(locale, 'help.batch.batchSizeN.explanation'),
    },
    {
      value: 'fillControl',
      label: tFor(locale, 'help.batch.fillControl.label'),
      explanation: tFor(locale, 'help.batch.fillControl.explanation'),
    },
  ];
}

export const BATCH_OPTIONS: readonly HelpOptionItem<BatchOptionKey>[] =
  getBatchOptions('ru');

export function getBatchHelp(key: BatchOptionKey, locale: Locale = 'ru'): string {
  return tFor(locale, `help.batch.${key}.explanation`);
}

export type ComparisonMetricKey =
  | 'cuttingIndex'
  | 'kim'
  | 'netKim'
  | 'maxReusable'
  | 'offcuts'
  | 'maxOffcut'
  | 'kerf'
  | 'waste';

export function getComparisonMetricOptions(
  locale: Locale = 'ru'
): readonly HelpOptionItem<ComparisonMetricKey>[] {
  return [
    {
      value: 'cuttingIndex',
      label: tFor(locale, 'help.comparisonMetrics.cuttingIndex.label'),
      explanation: tFor(locale, 'help.comparisonMetrics.cuttingIndex.explanation'),
    },
    {
      value: 'kim',
      label: tFor(locale, 'help.comparisonMetrics.kim.label'),
      explanation: tFor(locale, 'help.comparisonMetrics.kim.explanation'),
    },
    {
      value: 'netKim',
      label: tFor(locale, 'help.comparisonMetrics.netKim.label'),
      explanation: tFor(locale, 'help.comparisonMetrics.netKim.explanation'),
    },
    {
      value: 'maxReusable',
      label: tFor(locale, 'help.comparisonMetrics.maxReusable.label'),
      explanation: tFor(locale, 'help.comparisonMetrics.maxReusable.explanation'),
    },
    {
      value: 'offcuts',
      label: tFor(locale, 'help.comparisonMetrics.offcuts.label'),
      explanation: tFor(locale, 'help.comparisonMetrics.offcuts.explanation'),
    },
    {
      value: 'maxOffcut',
      label: tFor(locale, 'help.comparisonMetrics.maxOffcut.label'),
      explanation: tFor(locale, 'help.comparisonMetrics.maxOffcut.explanation'),
    },
    {
      value: 'kerf',
      label: tFor(locale, 'help.comparisonMetrics.kerf.label'),
      explanation: tFor(locale, 'help.comparisonMetrics.kerf.explanation'),
    },
    {
      value: 'waste',
      label: tFor(locale, 'help.comparisonMetrics.waste.label'),
      explanation: tFor(locale, 'help.comparisonMetrics.waste.explanation'),
    },
  ];
}

export const COMPARISON_METRIC_OPTIONS: readonly HelpOptionItem<ComparisonMetricKey>[] =
  getComparisonMetricOptions('ru');

export function getComparisonMetricHelp(
  key: ComparisonMetricKey,
  locale: Locale = 'ru'
): string {
  const option = getComparisonMetricOptions(locale).find((item) => item.value === key);
  return option ? `${option.label} — ${option.explanation}` : '';
}

export function formatCuttingIndexRowTooltip(
  cuttingIndex: number,
  cuttingIndexMaterial: number,
  cuttingIndexSetup: number,
  locale: Locale = 'ru'
): string {
  const base = getComparisonMetricHelp('cuttingIndex', locale);
  const raw = formatNumber(cuttingIndex, 3, locale);
  const mat = formatNumber(cuttingIndexMaterial, 3, locale);
  const setup = formatNumber(cuttingIndexSetup, 3, locale);
  const details = tFor(locale, 'help.comparisonTooltips.cuttingIndexRowDetails', {
    raw,
    mat,
    setup,
  });
  return `${base}\n${details}`;
}

export function formatUnplacedDeficitTooltip(
  unplacedCount: number,
  locale: Locale = 'ru'
): string {
  return tFor(locale, 'help.comparisonTooltips.unplacedDeficit', {
    count: unplacedCount,
  });
}

export interface BalanceSuiteStepInfo {
  phase: BalanceSuitePhase;
  stepNumber: number;
  label: string;
}

export function getBalanceSuiteSteps(
  locale: Locale = 'ru'
): readonly BalanceSuiteStepInfo[] {
  return [
    { phase: 'front', stepNumber: 1, label: tFor(locale, 'engine.balanceSteps.front') },
    { phase: 'setups', stepNumber: 2, label: tFor(locale, 'engine.balanceSteps.setups') },
    { phase: 'tolerances', stepNumber: 3, label: tFor(locale, 'engine.balanceSteps.tolerances') },
    { phase: 'bisection', stepNumber: 4, label: tFor(locale, 'engine.balanceSteps.bisection') },
  ];
}

export const BALANCE_SUITE_STEPS: readonly BalanceSuiteStepInfo[] = getBalanceSuiteSteps('ru');
