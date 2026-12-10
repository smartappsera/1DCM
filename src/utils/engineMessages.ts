import type { Locale, TranslationKey, TranslationParams } from '../i18n';
import { getOptimizationLabel, getSearchSpeedLabel } from '../constants/cuttingHelp';
import type {
  AppSettings,
  BalanceTimingLabelCode,
  BalanceTimingLabelParams,
  CalculationProgressInfo,
  ComplexityEstimate,
  EngineErrorCode,
  HatchPatternCode,
  PatternWasteMarkCode,
  PrimaryStandardSizeCode,
  RemnantMarkCode,
  StrategyNameCode,
  SuiteItemCode,
  SuiteItemParams,
  WasteLabelCode,
} from '../types/cutting';
import { LEGACY_RUN_COMPAT } from '../constants/defaultData';
import { formatNumber } from './numberFormat';

export type TranslateFn = (key: TranslationKey, params?: TranslationParams) => string;

export function formatPctCompact(pct: number, locale: Locale = 'ru'): string {
  const rounded = Number(pct.toFixed(2));
  const str = rounded.toString();
  return locale === 'ru' ? str.replace('.', ',') : str;
}

export function formatStageName(
  progress: Pick<CalculationProgressInfo, 'stageCode' | 'stageParams'>,
  t: TranslateFn,
  locale: Locale = 'ru'
): string {
  const p = progress.stageParams ?? {};
  switch (progress.stageCode) {
    case 'remnantStage':
      return t('engine.stage.remnantStage');
    case 'shapingRemnants':
      return t('engine.stage.shapingRemnants');
    case 'preparing':
      return t('engine.stage.preparing');
    case 'multiPassSearch':
      return t('engine.stage.multiPassSearch', {
        viewed: p.viewed ?? 0,
        total: p.total ?? 0,
      });
    case 'multiPassParallel':
      return t('engine.stage.multiPassParallel', {
        viewed: p.viewed ?? 0,
        total: p.total ?? 0,
      });
    case 'twoOpt':
      return t('engine.stage.twoOpt');
    case 'consolidatingTails':
      return t('engine.stage.consolidatingTails');
    case 'finalizing':
      return t('engine.stage.finalizing');
    case 'balanceMinMaterial':
      return t('engine.stage.balanceMinMaterial');
    case 'balanceFrontShaping':
      return t('engine.stage.balanceFrontShaping');
    case 'balanceFrontParallel':
      return t('engine.stage.balanceFrontParallel');
    case 'balanceMinSetups':
      return t('engine.stage.balanceMinSetups');
    case 'balanceMidpoints':
      return t('engine.stage.balanceMidpoints');
    case 'balanceTolerance':
      return t('engine.stage.balanceTolerance', {
        pct: formatPctCompact(p.tolerancePct ?? 0, locale),
      });
    case 'balanceAdaptive':
      return t('engine.stage.balanceAdaptive', {
        step: p.step ?? 1,
      });
  }
}

export function formatStageStepName(
  progress: Pick<CalculationProgressInfo, 'stageStepCode' | 'stageStepParams'>,
  t: TranslateFn,
  locale: Locale = 'ru'
): string | undefined {
  if (!progress.stageStepCode) return undefined;
  const p = progress.stageStepParams ?? {};
  switch (progress.stageStepCode) {
    case 'preparingSuborder':
      return t('engine.step.preparingSuborder', {
        totalPasses: p.totalPasses ?? 0,
      });
    case 'launchingSearch':
      return t('engine.step.launchingSearch', {
        totalPasses: p.totalPasses ?? 0,
      });
    case 'launchingThreads':
      return t('engine.step.launchingThreads', {
        totalPasses: p.totalPasses ?? 0,
      });
    case 'launchingParallelSearch':
      return t('engine.step.launchingParallelSearch', {
        totalPasses: p.totalPasses ?? 0,
      });
    case 'passesProcessed':
      return t('engine.step.passesProcessed', {
        completedPasses: p.completedPasses ?? 0,
        totalPasses: p.totalPasses ?? 0,
      });
    case 'shapingPassProgress':
      return t('engine.step.shapingPassProgress', {
        passesEvaluated: p.passesEvaluated ?? 0,
        totalPasses: p.totalPasses ?? 0,
        uniqueCardsCount: p.uniqueCardsCount ?? 0,
        overallKIM: p.overallKIM ?? 0,
      });
    case 'searchingCombinations':
      return t('engine.step.searchingCombinations', {
        uniqueCardsCount: p.uniqueCardsCount ?? 0,
        overallKIM: p.overallKIM ?? 0,
      });
    case 'twoOptRound':
      return t('engine.step.twoOptRound', {
        round: p.round ?? 1,
        maxRounds: p.maxRounds ?? 1,
        uniqueCardsCount: p.uniqueCardsCount ?? 0,
      });
    case 'collapsingTailCards':
      return t('engine.step.collapsingTailCards', {
        iter: p.iter ?? 1,
        uniqueCardsCount: p.uniqueCardsCount ?? 0,
      });
    case 'balanceToleranceStep':
      return t('engine.step.balanceToleranceStep', {
        pct: formatPctCompact(p.tolerancePct ?? 0, locale),
      });
    case 'balanceAdaptiveStep':
      return t('engine.step.balanceAdaptiveStep', {
        capMeters: p.capMeters ?? 0,
      });
    case 'groupingCards':
      return t('engine.step.groupingCards');
  }
}

export function formatWasteLabel(code: WasteLabelCode, t: TranslateFn): string {
  return t(`engine.waste.${code}`);
}

export function formatPatternWasteMark(
  code: PatternWasteMarkCode,
  lengthMm: number,
  t: TranslateFn
): string {
  if (code === 'reusableRemnant') {
    return t('engine.mark.patternReusable', { length: lengthMm });
  }
  return String(lengthMm);
}

export function formatRemnantMark(code: RemnantMarkCode, t: TranslateFn): string {
  return t(`engine.mark.${code}`);
}

export function formatPrimaryStandardSize(
  code: PrimaryStandardSizeCode,
  t: TranslateFn
): string {
  switch (code) {
    case '12m':
      return t('engine.standardSize.size12m');
    case '6m':
      return t('engine.standardSize.size6m');
    case '12_6m':
      return t('engine.standardSize.size12_6m');
    case '6_12m':
      return t('engine.standardSize.size6_12m');
  }
}

export function formatSuiteItem(
  item: { code: SuiteItemCode; params?: SuiteItemParams },
  t: TranslateFn,
  locale: Locale = 'ru'
): { title: string; badge: string; description: string } {
  if (item.code === 'balanceSingle') {
    return {
      title: t('engine.suite.balanceSingle.title'),
      badge: t('engine.suite.balanceSingle.badge'),
      description: t('engine.suite.balanceSingle.description'),
    };
  }
  if (item.code === 'balanceMinMaterial') {
    return {
      title: t('engine.suite.balanceMinMaterial.title'),
      badge: t('engine.suite.balanceMinMaterial.badge'),
      description: t('engine.suite.balanceMinMaterial.description'),
    };
  }
  const p = item.params ?? {};
  const pct = formatPctCompact(p.tolerancePct ?? 0, locale);
  const deltaBars = p.deltaBars ?? 1;
  const deltaMeters = ((p.deltaStockMm ?? 0) / 1000).toFixed(2);
  const cardsCount = p.cardsCount ?? 0;
  return {
    title: t('engine.suite.balanceToleranceVariant.title', {
      deltaBars,
      pct,
      cardsCount,
    }),
    badge: t('engine.suite.balanceToleranceVariant.badge', {
      deltaBars,
      pct,
    }),
    description: t('engine.suite.balanceToleranceVariant.description', {
      pct,
      deltaMeters,
      cardsCount,
    }),
  };
}

export function formatBalanceTimingLabel(
  timing: { labelCode: BalanceTimingLabelCode; labelParams?: BalanceTimingLabelParams },
  t: TranslateFn,
  locale: Locale = 'ru'
): string {
  const p = timing.labelParams ?? {};
  switch (timing.labelCode) {
    case 'minMaterial':
      return t('engine.balanceTiming.minMaterial');
    case 'minSetups':
      return t('engine.balanceTiming.minSetups');
    case 'tolerance':
      return t('engine.balanceTiming.tolerance', {
        pct: formatPctCompact(p.tolerancePct ?? 0, locale),
      });
    case 'bisection':
      return t('engine.balanceTiming.bisection', {
        index: p.bisectionIndex ?? 1,
      });
  }
}

export function formatStrategyName(code: StrategyNameCode, t: TranslateFn): string {
  return t(`engine.strategy.${code}`);
}

export function formatComplexityRecommendation(
  est: Pick<ComplexityEstimate, 'totalMeters' | 'totalParts' | 'uniqueParts' | 'recommendationCode'>,
  t: TranslateFn,
  locale: Locale = 'ru'
): string {
  if (est.recommendationCode === 'standard') {
    return t('engine.complexity.standard');
  }
  return t('engine.complexity.heavy', {
    totalMeters: formatNumber(est.totalMeters, Number.isInteger(est.totalMeters) ? 0 : 1, locale),
    totalParts: formatNumber(est.totalParts, 0, locale),
    uniqueParts: est.uniqueParts,
    fastLabel: getSearchSpeedLabel('fast', true, locale),
    standardLabel: getSearchSpeedLabel('standard', true, locale),
    deepLabel: getSearchSpeedLabel('deep', true, locale),
  });
}

export function formatHatchPatternName(code: HatchPatternCode, t: TranslateFn): string {
  return t(`engine.hatch.${code}`);
}

export function formatEngineError(
  err: { code: EngineErrorCode; detail?: string } | string,
  t: TranslateFn
): string {
  if (typeof err === 'string') return err;
  return err.detail || t(`engine.error.${err.code}`);
}

export type CalculationRunTitleCode =
  | 'baseline12'
  | 'baseline6'
  | 'runNumber'
  | 'deficitRunNumber';

export type CalculationRunBadgeCode =
  | 'baseline12Sequential'
  | 'baseline6Sequential'
  | 'aborted'
  | 'stopped'
  | 'deficitClosed';

export interface CalculationRunDisplaySource {
  id: string;
  index: number;
  title: string;
  titleCode?: CalculationRunTitleCode;
  badge?: string;
  badgeCode?: CalculationRunBadgeCode;
  note?: string;
  suiteCode?: SuiteItemCode;
  suiteParams?: SuiteItemParams;
  alsoFoundWith?: string[];
  alsoFoundWithSettings?: AppSettings[];
  isBaseline?: boolean;
  standardSize?: number;
}

export interface NormalizedCalculationRunCodes {
  titleCode?: CalculationRunTitleCode;
  badgeCode?: CalculationRunBadgeCode;
  suiteCode?: SuiteItemCode;
  suiteParams?: SuiteItemParams;
}

export interface FormattedCalculationRunDisplay {
  title: string;
  badge?: string;
  note?: string;
  isStopped: boolean;
  hideRedundantNote: boolean;
  alsoFoundLabels: string[];
}

export function formatSettingsSummaryLabel(
  s: AppSettings,
  t: TranslateFn,
  locale: Locale
): string {
  const parts: string[] = [
    getOptimizationLabel(s.optimizationGoal, true, locale),
    getSearchSpeedLabel(s.searchSpeed, true, locale),
  ];
  if (s.searchSpeed === 'exact' || s.exactSolverEnabled) {
    parts.push('LP');
  }
  if (s.multiThreadEnabled) {
    parts.push(t('engine.status.multiThreadTag'));
  }
  return parts.join(', ');
}

export function normalizeCalculationRun(
  run: CalculationRunDisplaySource
): NormalizedCalculationRunCodes {
  let titleCode = run.titleCode;
  if (!titleCode) {
    if (run.id === 'run_baseline_12' || run.title === LEGACY_RUN_COMPAT.baseline12Title) {
      titleCode = 'baseline12';
    } else if (run.id === 'run_baseline_6' || run.title === LEGACY_RUN_COMPAT.baseline6Title) {
      titleCode = 'baseline6';
    } else if (LEGACY_RUN_COMPAT.deficitRunTitleRe.test(run.title)) {
      titleCode = 'deficitRunNumber';
    } else if (LEGACY_RUN_COMPAT.runNumberTitleRe.test(run.title)) {
      titleCode = 'runNumber';
    }
  }

  let badgeCode = run.badgeCode;
  if (!badgeCode && run.badge) {
    if (run.badge === LEGACY_RUN_COMPAT.baseline12Badge) {
      badgeCode = 'baseline12Sequential';
    } else if (run.badge === LEGACY_RUN_COMPAT.baseline6Badge) {
      badgeCode = 'baseline6Sequential';
    } else if (run.badge === LEGACY_RUN_COMPAT.abortedBadge) {
      badgeCode = 'aborted';
    } else if (run.badge === LEGACY_RUN_COMPAT.stoppedBadge) {
      badgeCode = 'stopped';
    } else if (run.badge === LEGACY_RUN_COMPAT.deficitClosedBadge) {
      badgeCode = 'deficitClosed';
    }
  }

  let suiteCode = run.suiteCode;
  let suiteParams = run.suiteParams;
  if (!suiteCode) {
    if (run.badge === LEGACY_RUN_COMPAT.balanceBadge && run.note === LEGACY_RUN_COMPAT.balanceNote) {
      suiteCode = 'balanceSingle';
    } else if (
      run.badge === LEGACY_RUN_COMPAT.minMaterialBadge &&
      run.note === LEGACY_RUN_COMPAT.minMaterialNote
    ) {
      suiteCode = 'balanceMinMaterial';
    } else if (run.note) {
      const m = run.note.match(LEGACY_RUN_COMPAT.toleranceNoteRe);
      if (m) {
        suiteCode = 'balanceToleranceVariant';
        suiteParams = {
          deltaBars: Number(m[1]),
          tolerancePct: Number(m[2].replace(',', '.')),
          cardsCount: Number(m[3]),
        };
      }
    }
  }

  return { titleCode, badgeCode, suiteCode, suiteParams };
}

export function formatCalculationRunDisplay(
  run: CalculationRunDisplaySource,
  t: TranslateFn,
  locale: Locale = 'ru'
): FormattedCalculationRunDisplay {
  const norm = normalizeCalculationRun(run);

  let title = run.title;
  if (norm.titleCode) {
    title = t(`engine.run.titles.${norm.titleCode}`, { index: run.index });
  }

  const suiteFormatted = norm.suiteCode
    ? formatSuiteItem({ code: norm.suiteCode, params: norm.suiteParams }, t, locale)
    : undefined;

  let badge: string | undefined;
  if (norm.badgeCode) {
    badge = t(`engine.run.badges.${norm.badgeCode}`);
  } else if (suiteFormatted) {
    badge = suiteFormatted.badge;
  } else {
    badge = run.badge;
  }

  const note = suiteFormatted ? suiteFormatted.title : run.note;
  const isStopped = norm.badgeCode === 'aborted' || norm.badgeCode === 'stopped';
  const hideRedundantNote =
    norm.suiteCode === 'balanceSingle' || norm.suiteCode === 'balanceMinMaterial';

  let alsoFoundLabels: string[] = [];
  if (run.alsoFoundWithSettings && run.alsoFoundWithSettings.length > 0) {
    const dedup = new Set<string>();
    for (const s of run.alsoFoundWithSettings) {
      dedup.add(formatSettingsSummaryLabel(s, t, locale));
    }
    alsoFoundLabels = Array.from(dedup);
  } else if (run.alsoFoundWith && run.alsoFoundWith.length > 0) {
    alsoFoundLabels = run.alsoFoundWith;
  }

  return {
    title,
    badge,
    note,
    isStopped,
    hideRedundantNote,
    alsoFoundLabels,
  };
}
