import { SUPPORTED_LOCALES, pluralFor, tFor } from '../index';
import type { PluralKey, TranslationKey, TranslationParams } from '../index';
import { en } from '../locales/en';
import { ru } from '../locales/ru';
import {
  DEFAULT_MATERIAL_NAME,
  DEFAULT_REUSABLE_REMNANT_MARK_RU,
  DEMO_WAREHOUSE_FILENAME,
  DEMO_WAREHOUSE_XML,
  EXPORT_REMNANTS_FILE_PREFIX_RU,
  EXPORT_UPDATED_FILE_SUFFIX_RU,
  FORMULA_MULTIPLY_CHAR,
  LEGACY_AUDIT_CURRENT_RUN_TITLE,
  LEGACY_RUN_COMPAT,
  STANDARD_MARK_RU,
  WAREHOUSE_MARK_RU,
  XML_ROOT_TAG_DEMAND,
  XML_ROOT_TAG_STOCK,
} from '../../constants/defaultData';
import {
  MINUS_SIGN,
  NBSP,
  formatDelta,
  formatDeltaRu,
  formatMeters,
  formatNumber,
  formatNumberRu,
} from '../../utils/numberFormat';
import {
  formatDisabledReason,
  formatValidationError,
  formatValidationErrorsSummary,
  formatValidationWarning,
  validateCuttingInput,
} from '../../utils/inputValidation';
import {
  formatBalanceTimingLabel,
  formatCalculationRunDisplay,
  formatComplexityRecommendation,
  formatEngineError,
  formatHatchPatternName,
  formatPatternWasteMark,
  formatPctCompact,
  formatPrimaryStandardSize,
  formatRemnantMark,
  formatStageName,
  formatStageStepName,
  formatStrategyName,
  formatSuiteItem,
  formatWasteLabel,
  normalizeCalculationRun,
} from '../../utils/engineMessages';
import type { AppSettings, DemandItem, FullOptimizationSolution, StockItem } from '../../types/cutting';
import { parseExcelClipboardText } from '../../utils/excelIO';
import { exportSolutionToExcel } from '../../utils/dataIO';
import {
  formatCuttingIndexRowTooltip,
  formatUnplacedDeficitTooltip,
  getBalanceSuiteSteps,
  getComparisonMetricHelp,
  getDeficitOptimizationOptions,
  getOptimizationBadge,
} from '../../constants/cuttingHelp';
import {
  COMPARISON_COLUMNS,
  getComparisonColumnLabel,
} from '../../components/calculation/comparisonColumns';
import {
  filterAndSortRuns,
  getReusableModeLabel,
  getSpeedLabel,
  getStrategyLabel,
} from '../../components/calculation/comparisonMetrics';
import {
  buildCutRemnantsSummary,
  formatCutRemnantSource,
} from '../../components/calculation/calculationHelpers';
import type { CalculationRun } from '../../components/calculation/types';

function assertEqual<T>(actual: T, expected: T, label: string): void {
  if (actual !== expected) {
    throw new Error(`Assertion failed [${label}]: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function makeTranslate(locale: 'en' | 'ru'): (key: TranslationKey, params?: TranslationParams) => string {
  return (key, params) => tFor(locale, key, params);
}

function makePlural(locale: 'en' | 'ru'): (key: PluralKey, count: number, params?: TranslationParams) => string {
  return (key, count, params) => pluralFor(locale, key, count, params);
}

export function runI18nTests(): void {
  // 1. Number formatting on required samples: 1234.5, -2.0, 0, 22243.8, 16479
  assertEqual(formatNumber(1234.5, 2, 'ru'), `1${NBSP}234,50`, 'ru 1234.5 (2 dec)');
  assertEqual(formatNumber(1234.5, 1, 'ru'), `1${NBSP}234,5`, 'ru 1234.5 (1 dec)');
  assertEqual(formatNumber(1234.5, 2, 'en'), '1,234.50', 'en 1234.5 (2 dec)');
  assertEqual(formatNumber(1234.5, 1, 'en'), '1,234.5', 'en 1234.5 (1 dec)');

  assertEqual(formatNumber(-2.0, 2, 'ru'), `${MINUS_SIGN}2,00`, 'ru -2.0 (2 dec)');
  assertEqual(formatNumber(-2.0, 0, 'ru'), `${MINUS_SIGN}2`, 'ru -2.0 (0 dec)');
  assertEqual(formatNumber(-2.0, 2, 'en'), `${MINUS_SIGN}2.00`, 'en -2.0 (2 dec)');
  assertEqual(formatNumber(-2.0, 0, 'en'), `${MINUS_SIGN}2`, 'en -2.0 (0 dec)');

  assertEqual(formatNumber(0, 2, 'ru'), '0,00', 'ru 0 (2 dec)');
  assertEqual(formatNumber(0, 0, 'ru'), '0', 'ru 0 (0 dec)');
  assertEqual(formatNumber(0, 2, 'en'), '0.00', 'en 0 (2 dec)');
  assertEqual(formatNumber(0, 0, 'en'), '0', 'en 0 (0 dec)');

  assertEqual(formatNumber(22243.8, 1, 'ru'), `22${NBSP}243,8`, 'ru 22243.8 (1 dec)');
  assertEqual(formatNumber(22243.8, 1, 'en'), '22,243.8', 'en 22243.8 (1 dec)');
  assertEqual(formatMeters(22243.8, 2, 'ru'), '22,24', 'ru meters 22243.8');
  assertEqual(formatMeters(22243.8, 2, 'en'), '22.24', 'en meters 22243.8');

  assertEqual(formatNumber(16479, 0, 'ru'), `16${NBSP}479`, 'ru 16479 (0 dec)');
  assertEqual(formatNumber(16479, 0, 'en'), '16,479', 'en 16479 (0 dec)');
  assertEqual(formatMeters(16479, 2, 'ru'), '16,48', 'ru meters 16479');
  assertEqual(formatMeters(16479, 2, 'en'), '16.48', 'en meters 16479');

  // 2. Backwards compatibility with formatNumberRu / formatDeltaRu / default locale
  for (const val of [1234.5, -2.0, 0, 22243.8, 16479]) {
    assertEqual(formatNumber(val, 2, 'ru'), formatNumberRu(val, 2), `compat formatNumberRu(${val})`);
    assertEqual(formatMeters(val, 2), formatMeters(val, 2, 'ru'), `compat formatMeters(${val})`);
    assertEqual(
      formatDelta(val, 2, 'ru', '%').text,
      formatDeltaRu(val, 2, '%').text,
      `compat formatDeltaRu(${val})`
    );
  }

  assertEqual(formatDelta(1234.5, 1, 'en', ' m').text, '+1,234.5 m', 'en delta +');
  assertEqual(formatDelta(-2.0, 2, 'en').text, `${MINUS_SIGN}2.00`, 'en delta -');
  assertEqual(formatDelta(0, 2, 'en').text, '=', 'en delta 0');

  // 3. Dictionary lookup & parameter interpolation
  assertEqual(
    tFor('en', 'sidebar.algorithm.shapeHelperActive', { mm: 125 }),
    'Recut patterns with offcut > 125 mm',
    'en interpolation'
  );
  assertEqual(
    tFor('ru', 'sidebar.algorithm.shapeHelperActive', { mm: 125 }),
    ru.sidebar.algorithm.shapeHelperActive.replace('{mm}', '125'),
    'ru interpolation'
  );
  assertEqual(tFor('ru', 'header.brand'), 'CutMaster 1D', 'ru brand CutMaster 1D');
  assertEqual(tFor('en', 'header.brand'), 'CutMaster 1D', 'en brand CutMaster 1D');

  // 4. Pluralization via Intl.PluralRules
  assertEqual(pluralFor('en', 'common.plurals.stockBars', 1), '1 stock bar', 'en plural 1');
  assertEqual(pluralFor('en', 'common.plurals.stockBars', 2), '2 stock bars', 'en plural 2');
  assertEqual(pluralFor('en', 'common.plurals.stockBars', 5), '5 stock bars', 'en plural 5');
  assertEqual(pluralFor('en', 'common.plurals.positionsWord', 1), '1 item', 'en positions 1');
  assertEqual(pluralFor('en', 'common.plurals.positionsWord', 3), '3 items', 'en positions 3');

  assertEqual(
    pluralFor('ru', 'common.plurals.stockBars', 1),
    ru.common.plurals.stockBars.one!.replace('{count}', '1'),
    'ru plural 1'
  );
  assertEqual(
    pluralFor('ru', 'common.plurals.stockBars', 2),
    ru.common.plurals.stockBars.few!.replace('{count}', '2'),
    'ru plural 2'
  );
  assertEqual(
    pluralFor('ru', 'common.plurals.stockBars', 5),
    ru.common.plurals.stockBars.many!.replace('{count}', '5'),
    'ru plural 5'
  );
  assertEqual(
    pluralFor('ru', 'common.plurals.stockBars', 21),
    ru.common.plurals.stockBars.one!.replace('{count}', '21'),
    'ru plural 21'
  );
  assertEqual(
    pluralFor('ru', 'common.plurals.items', 5),
    ru.common.plurals.items.many!.replace('{count}', '5'),
    'ru items 5'
  );

  // 5. Input validation (all 8 scenarios) + localization formatting in en & ru
  const tEn = makeTranslate('en');
  const tRu = makeTranslate('ru');
  const pEn = makePlural('en');
  const pRu = makePlural('ru');

  // Scenario 1: Empty inputs
  const res1 = validateCuttingInput([], []);
  assertEqual(res1.canCalculate, false, 's1 canCalculate');
  assertEqual(res1.errors.length, 0, 's1 errors');
  assertEqual(res1.reasonCode, 'noActiveStock', 's1 reasonCode');
  assertEqual(formatDisabledReason(res1, tEn), 'Enable at least one stock bar', 's1 reason en');
  assertEqual(formatDisabledReason(res1, tRu), ru.validation.disabled.noActiveStock, 's1 reason ru');

  // Scenario 2: Standard bar without fixed quantity (quantity: 0) + valid demand
  const res2 = validateCuttingInput(
    [{ id: 's1', length: 6000, quantity: 0, isStandard: true, isActive: true }],
    [{ id: 'd1', length: 1200, quantity: 4 }]
  );
  assertEqual(res2.canCalculate, true, 's2 canCalculate');
  assertEqual(res2.errors.length, 0, 's2 errors');
  assertEqual(res2.warnings.length, 0, 's2 warnings');
  assertEqual(formatDisabledReason(res2, tEn), '', 's2 empty reason');

  // Scenario 3: Demand with length only (no quantity)
  const res3 = validateCuttingInput(
    [{ id: 's1', length: 6000, quantity: 0, isStandard: true, isActive: true }],
    [{ id: 'd1', orderIndex: 2, length: 1500, quantity: 0 }]
  );
  assertEqual(res3.canCalculate, false, 's3 canCalculate');
  assertEqual(res3.errors.length, 1, 's3 error count');
  assertEqual(res3.errors[0].table, 'demand', 's3 error table');
  assertEqual(res3.errors[0].code, 'quantityMissing', 's3 error code');
  assertEqual(res3.reasonCode, 'fillRequiredDemand', 's3 reasonCode');
  assertEqual(
    formatValidationError(res3.errors[0], tEn),
    'Parts, row 2: quantity is missing',
    's3 err en'
  );
  assertEqual(
    formatValidationError(res3.errors[0], tRu),
    ru.validation.errors.quantityMissing
      .replace('{table}', ru.validation.tables.demand)
      .replace('{rowNumber}', '2'),
    's3 err ru'
  );
  assertEqual(
    formatDisabledReason(res3, tEn),
    'Fill in required fields: Parts, row 2: quantity is missing',
    's3 disabled en'
  );

  // Scenario 4: Non-standard remnant without quantity
  const res4 = validateCuttingInput(
    [{ id: 's1', orderIndex: 3, length: 2400, quantity: 0, isStandard: false, isActive: true }],
    [{ id: 'd1', length: 1000, quantity: 2 }]
  );
  assertEqual(res4.canCalculate, false, 's4 canCalculate');
  assertEqual(res4.errors.length, 1, 's4 errors');
  assertEqual(res4.errors[0].table, 'stock', 's4 error table');
  assertEqual(res4.errors[0].code, 'quantityMissing', 's4 error code');
  assertEqual(res4.reasonCode, 'fillRequiredStock', 's4 reasonCode');
  assertEqual(
    formatValidationError(res4.errors[0], tRu),
    ru.validation.errors.quantityMissing
      .replace('{table}', ru.validation.tables.stock)
      .replace('{rowNumber}', '3'),
    's4 err ru'
  );

  // Scenario 5: Disabled remnant (isActive: false) with invalid length/qty is ignored
  const res5 = validateCuttingInput(
    [
      { id: 's1', length: 6000, quantity: 0, isStandard: true, isActive: true },
      { id: 's2', length: -100, quantity: 0, isStandard: false, isActive: false },
    ],
    [{ id: 'd1', length: 1000, quantity: 2 }]
  );
  assertEqual(res5.canCalculate, true, 's5 canCalculate');
  assertEqual(res5.errors.length, 0, 's5 errors');

  // Scenario 6: Demand part longer than longest active stock bar triggers warning
  const res6 = validateCuttingInput(
    [{ id: 's1', length: 6000, quantity: 0, isStandard: true, isActive: true }],
    [{ id: 'd1', length: 6500, quantity: 1 }]
  );
  assertEqual(res6.canCalculate, true, 's6 canCalculate');
  assertEqual(res6.warnings.length, 1, 's6 warning count');
  assertEqual(res6.warnings[0].code, 'pieceLongerThanStock', 's6 warning code');
  assertEqual(
    formatValidationWarning(res6.warnings[0], tEn),
    'Part 6500 mm is longer than the longest available stock bar',
    's6 warn en'
  );
  assertEqual(
    formatValidationWarning(res6.warnings[0], tRu),
    ru.validation.warnings.pieceLongerThanStock.replace('{length}', '6500'),
    's6 warn ru'
  );

  // Scenario 7: Fractional quantities fail with integer error codes
  const res7 = validateCuttingInput(
    [{ id: 's1', orderIndex: 1, length: 6000, quantity: 1.5, isStandard: true, isActive: true }],
    [{ id: 'd1', orderIndex: 1, length: 1000, quantity: 2.5 }]
  );
  assertEqual(res7.canCalculate, false, 's7 canCalculate');
  assertEqual(res7.errors.length, 2, 's7 errors count');
  assertEqual(res7.errors[0].code, 'quantityMustBeIntegerNonNegative', 's7 stock err');
  assertEqual(res7.errors[1].code, 'quantityMustBeInteger', 's7 demand err');
  const summary7 = formatValidationErrorsSummary(res7.errors, tEn, 1);
  assertEqual(summary7.lines.length, 1, 's7 summary lines');
  assertEqual(summary7.remainingCount, 1, 's7 summary remaining');

  // Scenario 8: Empty newly added row (length: 0, quantity: 0) is ignored
  const res8 = validateCuttingInput(
    [
      { id: 's1', length: 6000, quantity: 0, isStandard: true, isActive: true },
      { id: 's-empty', length: 0, quantity: 0, isStandard: false, isActive: true },
    ],
    [
      { id: 'd1', length: 1200, quantity: 3 },
      { id: 'd-empty', length: 0, quantity: 0 },
    ]
  );
  assertEqual(res8.canCalculate, true, 's8 canCalculate');
  assertEqual(res8.errors.length, 0, 's8 errors');

  // 6. Step 3 engineMessages formatters (ru exact letter-for-letter & en)
  assertEqual(formatPctCompact(0.5, 'ru'), '0,5', 'pct compact ru');
  assertEqual(formatPctCompact(0.5, 'en'), '0.5', 'pct compact en');

  assertEqual(
    formatStageName({ stageCode: 'multiPassSearch', stageParams: { viewed: 12, total: 100 } }, tRu, 'ru'),
    'Многопроходный подбор схем реза (12/100)',
    'stage multiPassSearch ru'
  );
  assertEqual(
    formatStageName({ stageCode: 'multiPassSearch', stageParams: { viewed: 12, total: 100 } }, tEn, 'en'),
    'Multi-pass cutting pattern search (12/100)',
    'stage multiPassSearch en'
  );
  assertEqual(
    formatStageName({ stageCode: 'balanceTolerance', stageParams: { tolerancePct: 0.5 } }, tRu, 'ru'),
    'Баланс: допуск +0,5%',
    'stage balanceTolerance ru'
  );
  assertEqual(
    formatStageName({ stageCode: 'balanceTolerance', stageParams: { tolerancePct: 0.5 } }, tEn, 'en'),
    'Balanced: +0.5% tolerance',
    'stage balanceTolerance en'
  );

  assertEqual(
    formatStageStepName(
      {
        stageStepCode: 'shapingPassProgress',
        stageStepParams: { passesEvaluated: 3, totalPasses: 10, uniqueCardsCount: 7, overallKIM: 97.4 },
      },
      tRu,
      'ru'
    ),
    'Проход 3 из 10 · карт 7 · КИМ 97.4%',
    'step shapingPassProgress ru'
  );
  assertEqual(
    formatStageStepName(
      {
        stageStepCode: 'balanceToleranceStep',
        stageStepParams: { tolerancePct: 1.5 },
      },
      tEn,
      'en'
    ),
    'Optimizing cutting patterns at +1.5% tolerance',
    'step balanceToleranceStep en'
  );

  assertEqual(formatWasteLabel('scrap', tRu), 'О', 'waste scrap ru');
  assertEqual(formatWasteLabel('reusableMedium', tRu), 'Остат', 'waste reusableMedium ru');
  assertEqual(formatWasteLabel('reusable', tRu), 'Ост', 'waste reusable ru');
  assertEqual(formatWasteLabel('reusable', tEn), 'Rem', 'waste reusable en');
  assertEqual(formatPatternWasteMark('reusableRemnant', 1250, tRu), '1250 (Ост)', 'pattern mark ru');
  assertEqual(formatPatternWasteMark('reusableRemnant', 1250, tEn), '1250 (Rem)', 'pattern mark en');
  assertEqual(formatPatternWasteMark('scrapTail', 320, tEn), '320', 'pattern scrap mark');
  assertEqual(formatRemnantMark('reusableRemnant', tRu), 'Деловой остаток', 'remnant mark ru');
  assertEqual(formatRemnantMark('reusableRemnant', tEn), 'Reusable remnant', 'remnant mark en');

  assertEqual(formatPrimaryStandardSize('12_6m', tRu), '12 / 6 м', 'std size ru');
  assertEqual(formatPrimaryStandardSize('12_6m', tEn), '12 / 6 m', 'std size en');

  const suiteRu = formatSuiteItem(
    {
      code: 'balanceToleranceVariant',
      params: { deltaBars: 2, tolerancePct: 0.5, deltaStockMm: 12000, cardsCount: 5 },
    },
    tRu,
    'ru'
  );
  assertEqual(suiteRu.title, '+2 заготовок (+0,5%), 5 карт', 'suite title ru');
  assertEqual(suiteRu.badge, '⚖️ +2 загот. (+0,5%)', 'suite badge ru');
  assertEqual(
    suiteRu.description,
    'Допуск по материалу +0,5% (+12.00 м): сокращение до 5 карт раскроя',
    'suite desc ru'
  );

  const suiteEn = formatSuiteItem(
    {
      code: 'balanceToleranceVariant',
      params: { deltaBars: 2, tolerancePct: 0.5, deltaStockMm: 12000, cardsCount: 5 },
    },
    tEn,
    'en'
  );
  assertEqual(suiteEn.title, '+2 stock bars (+0.5%), 5 patterns', 'suite title en');
  assertEqual(suiteEn.badge, '⚖️ +2 bars (+0.5%)', 'suite badge en');

  assertEqual(
    formatBalanceTimingLabel({ labelCode: 'tolerance', labelParams: { tolerancePct: 0.5 } }, tRu, 'ru'),
    '+0,5%',
    'timing ru'
  );
  assertEqual(
    formatBalanceTimingLabel({ labelCode: 'bisection', labelParams: { bisectionIndex: 2 } }, tEn, 'en'),
    'Bisection #2',
    'timing bisection en'
  );

  assertEqual(formatStrategyName('min_material', tRu), 'Минимум материала', 'strategy ru');
  assertEqual(formatStrategyName('min_material', tEn), 'Least material', 'strategy en');

  const heavyRecRu = formatComplexityRecommendation(
    { totalMeters: 1500, totalParts: 400, uniqueParts: 12, recommendationCode: 'heavy' },
    tRu,
    'ru'
  );
  assertEqual(
    heavyRecRu.includes(`1${NBSP}500 м`) && heavyRecRu.includes('«Поверхностный»'),
    true,
    'complexity heavy ru'
  );
  const heavyRecEn = formatComplexityRecommendation(
    { totalMeters: 1500, totalParts: 400, uniqueParts: 12, recommendationCode: 'heavy' },
    tEn,
    'en'
  );
  assertEqual(
    heavyRecEn.includes('1,500 m') && heavyRecEn.includes('“Quick”'),
    true,
    'complexity heavy en'
  );

  assertEqual(formatHatchPatternName('diag_right', tRu), 'Наклонная вправо', 'hatch ru');
  assertEqual(formatHatchPatternName('diag_right', tEn), 'Diagonal right', 'hatch en');
  assertEqual(
    formatEngineError({ code: 'unexpectedOptimizationError' }, tEn),
    'Unexpected error during cutting optimization',
    'engine error en'
  );

  assertEqual(getBalanceSuiteSteps('ru')[0].label, 'Фронт: минимум материала', 'balance steps ru');
  assertEqual(getBalanceSuiteSteps('en')[0].label, 'Front: least material', 'balance steps en');
  assertEqual(getOptimizationBadge('balance', 'en')?.label, 'Balanced', 'opt badge en');

  // 7. Backward-compatible normalization and live language switch for CalculationRun
  const baseTestSettings: AppSettings = {
    bladeWidth: 5,
    edgeTrim: 0,
    reusableRemnantMin: 1000,
    reusableRemnantMode: 'manual',
    cutAngle45: false,
    dualProfileCut: false,
    batchSizeN: 2,
    prioritizeRemnants: false,
    targetRemnantKIM: 75,
    groupSolutions: true,
    showGraphics: true,
    optimizationGoal: 'min_bars',
    searchSpeed: 'standard',
    material: 'Profile',
    orderNumber: '01',
    orderComment: '',
  };
  const legacyRun = {
    id: 'run_1',
    index: 3,
    title: 'Расчет #3',
    badge: '⚖️ +1 заготовок (+0,5%)',
    note: '+1 заготовок (+0,5%), 4 карт',
    alsoFoundWith: ['Минимум материала, Стандартный'],
    alsoFoundWithSettings: [baseTestSettings],
  };
  const norm = normalizeCalculationRun(legacyRun);
  assertEqual(norm.titleCode, 'runNumber', 'norm legacy titleCode');
  assertEqual(norm.suiteCode, 'balanceToleranceVariant', 'norm legacy suiteCode');
  assertEqual(norm.suiteParams?.deltaBars, 1, 'norm legacy deltaBars');
  assertEqual(norm.suiteParams?.tolerancePct, 0.5, 'norm legacy tolerancePct');
  assertEqual(norm.suiteParams?.cardsCount, 4, 'norm legacy cardsCount');

  const dispRu = formatCalculationRunDisplay(legacyRun, tRu, 'ru');
  assertEqual(dispRu.title, 'Расчет #3', 'disp legacy title ru');
  assertEqual(dispRu.note, '+1 заготовок (+0,5%), 4 карт', 'disp legacy note ru');
  assertEqual(dispRu.alsoFoundLabels[0], 'Минимум материала, Стандартный', 'disp legacy settings label ru');

  const dispEn = formatCalculationRunDisplay(legacyRun, tEn, 'en');
  assertEqual(dispEn.title, 'Calculation #3', 'disp legacy title en');
  assertEqual(dispEn.note, '+1 stock bars (+0.5%), 4 patterns', 'disp legacy note en');
  assertEqual(dispEn.alsoFoundLabels[0], 'Least material, Standard', 'disp legacy settings label en');

  // 8. Stage 5: Calculation modal headers/subtitles, plurals, columns, tooltips, remnants, delta, baseline search
  // 8a. Shell subtitles & plurals in ru (letter-for-letter) and en (with singular/plural)
  assertEqual(
    tRu('calculation.shell.titleCalculating'),
    'Выполняется расчет раскроя',
    'shell titleCalculating ru'
  );
  assertEqual(
    tEn('calculation.shell.titleCalculating'),
    'Calculating cutting plan',
    'shell titleCalculating en'
  );
  assertEqual(
    tRu('calculation.shell.subtitleSelected', {
      title: 'Расчет #1',
      strategy: getStrategyLabel('min_bars', 'ru'),
      kim: formatNumber(97.5, 2, 'ru'),
      cards: pRu('calculation.plurals.cards', 12, { count: formatNumber(12, 0, 'ru') }),
    }),
    'Выбран Расчет #1 (Минимум материала) · КИМ 97,50% · 12 карт',
    'shell subtitleSelected ru'
  );
  assertEqual(
    tEn('calculation.shell.subtitleSelected', {
      title: 'Calculation #1',
      strategy: getStrategyLabel('min_bars', 'en'),
      kim: formatNumber(97.5, 2, 'en'),
      cards: pEn('calculation.plurals.cards', 12, { count: formatNumber(12, 0, 'en') }),
    }),
    'Selected Calculation #1 (Least material) · KIM 97.50% · 12 cards',
    'shell subtitleSelected en'
  );
  assertEqual(pEn('calculation.plurals.cards', 1), '1 card', 'en plural cards 1');
  assertEqual(pRu('calculation.plurals.cards', 1), '1 карт', 'ru static plural cards 1');
  assertEqual(pEn('calculation.plurals.profiles', 1), '1 bar', 'en plural profiles 1');
  assertEqual(pEn('calculation.plurals.profiles', 3), '3 bars', 'en plural profiles 3');
  assertEqual(pRu('calculation.plurals.profiles', 1), '1 профилей', 'ru static plural profiles 1');
  assertEqual(pEn('calculation.plurals.passes', 1), 'pass', 'en plural passes 1');
  assertEqual(pEn('calculation.plurals.passes', 5), 'passes', 'en plural passes 5');
  assertEqual(pRu('calculation.plurals.passes', 1), 'проходов', 'ru static plural passes 1');

  // 8b. All 30 comparison column labels
  assertEqual(COMPARISON_COLUMNS.length, 30, 'comparison columns count 30');
  const expectedRuCols: Record<string, string> = {
    index: 'Вариант',
    standardSize: 'Стандарт',
    strategy: 'Стратегия',
    comments: 'Комментарии',
    speed: 'Глубина поиска',
    multiThread: 'Многопоточность',
    exactSolver: 'Точный (LP)',
    prioritizeRemnants: 'Приоритет остатков',
    remnantMinFill: 'Мин. зап. ост.',
    shapeRemnants: 'Форм. деловые',
    bladeWidth: 'Пропил (мм)',
    edgeTrim: 'Кромка (мм)',
    reusableMin: 'Порог ДО (мм)',
    reusableMode: 'Режим порога ДО',
    dualProfile: '2 проф.',
    batchSize: 'Размер пакета',
    fillControl: 'Контроль',
    groupSolutions: 'Группировка',
    cuttingIndex: 'Индекс',
    kim: 'КИМ (вал.)',
    netKim: 'Мгн. КИМ',
    cards: 'Карт',
    spent: 'Расход (м)',
    reusable: 'Деловой (м)',
    maxReusable: 'Макс. остаток (м)',
    offcuts: 'Обрезки (м)',
    maxOffcut: 'Макс. обрезок (м)',
    kerf: 'Стружка (м)',
    waste: 'Отходы (м)',
    select: 'Выбор',
  };
  for (const col of COMPARISON_COLUMNS) {
    assertEqual(getComparisonColumnLabel(col.key, tRu), expectedRuCols[col.key], `col ru ${col.key}`);
    const enLabel = getComparisonColumnLabel(col.key, tEn);
    assertEqual(enLabel.length > 0 && /[a-zA-Z]/.test(enLabel), true, `col en non-empty ${col.key}`);
  }

  // 8c. Metric help tooltips, cutting index tooltip, unplaced deficit tooltip
  assertEqual(
    getComparisonMetricHelp('kim', 'ru').startsWith('КИМ (вал.) — Валовый КИМ'),
    true,
    'metric help kim ru'
  );
  assertEqual(
    getComparisonMetricHelp('kim', 'en').startsWith('KIM (gross) — Gross KIM (Material utilization factor)'),
    true,
    'metric help kim en'
  );
  assertEqual(
    formatCuttingIndexRowTooltip(0.912, 0.945, 0.965, 'ru').includes(
      'Для этой строки: сырой индекс 0,912 · материал 0,945 · наладки 0,965'
    ),
    true,
    'cuttingIndex tooltip ru'
  );
  assertEqual(
    formatCuttingIndexRowTooltip(0.912, 0.945, 0.965, 'en').includes(
      'For this row: raw index 0.912 · material 0.945 · setups 0.965'
    ),
    true,
    'cuttingIndex tooltip en'
  );
  assertEqual(
    formatUnplacedDeficitTooltip(4, 'ru'),
    'Не все детали вошли в раскрой! Не разложено: 4 шт.',
    'unplaced tooltip ru'
  );
  assertEqual(
    formatUnplacedDeficitTooltip(4, 'en'),
    'Not all parts fit into the cutting plan! Unplaced: 4 pcs',
    'unplaced tooltip en'
  );

  // 8d. Reusable mode labels & deficit options
  assertEqual(getReusableModeLabel('weighted', tRu), 'Средневзв.', 'reusable weighted ru');
  assertEqual(getReusableModeLabel('min_part', tRu), 'Мин. деталь', 'reusable min_part ru');
  assertEqual(getReusableModeLabel('manual', tRu), 'Ручной', 'reusable manual ru');
  assertEqual(getReusableModeLabel('weighted', tEn), 'Weighted', 'reusable weighted en');
  assertEqual(getReusableModeLabel('min_part', tEn), 'Min. part', 'reusable min_part en');
  assertEqual(getReusableModeLabel('manual', tEn), 'Manual', 'reusable manual en');
  assertEqual(getDeficitOptimizationOptions('en')[0].value, 'variants', 'deficit options en');

  // 8e. Format delta with ppSuffix & m
  assertEqual(formatDelta(1.5, 1, 'ru', ` ${tRu('common.units.m')}`).text, '+1,5 м', 'delta m ru');
  assertEqual(formatDelta(1.5, 1, 'en', ` ${tEn('common.units.m')}`).text, '+1.5 m', 'delta m en');
  assertEqual(
    formatDelta(-2, 2, 'ru', tRu('calculation.units.ppSuffix')).text,
    `${MINUS_SIGN}2,00 п.п.`,
    'delta pp ru'
  );
  assertEqual(
    formatDelta(-2, 2, 'en', tEn('calculation.units.ppSuffix')).text,
    `${MINUS_SIGN}2.00 pp`,
    'delta pp en'
  );

  // 8f. Cut remnants summary + formatCutRemnantSource
  const sampleSolForRemnants: FullOptimizationSolution = {
    totalStockLength: 18000,
    totalSpentLength: 15000,
    totalBarsUsed: 2,
    totalWasteLength: 3000,
    totalReusableLength: 3000,
    overallKIM: 97.5,
    rows: [
      {
        id: 'row1',
        barIndex: 1,
        barSize: 6000,
        spent: 4500,
        barsCount: 1,
        formula: '',
        pieces: [],
        waste: 1500,
        reusableRemnant: 1500,
        scrapRemnant: 0,
        kerfLoss: 0,
        trimLoss: 0,
        isReusable: true,
        wasteCode: 'reusable',
        efficiency: 95,
        layoutItems: [],
      },
      {
        id: 'row3',
        barIndex: 3,
        barSize: 12000,
        spent: 10500,
        barsCount: 1,
        formula: '',
        pieces: [],
        waste: 1500,
        reusableRemnant: 1500,
        scrapRemnant: 0,
        kerfLoss: 0,
        trimLoss: 0,
        isReusable: true,
        wasteCode: 'reusable',
        efficiency: 95,
        layoutItems: [],
      },
    ],
    remainingWarehouseStock: [],
    unplacedDemand: [],
    calculationTimeMs: 5,
  };
  const remnantSummary = buildCutRemnantsSummary(sampleSolForRemnants);
  assertEqual(remnantSummary.length, 1, 'remnant summary count');
  assertEqual(
    formatCutRemnantSource(remnantSummary[0], tRu).combined,
    'Карта №1, Карта №3 (6000 мм, 12000 мм)',
    'remnant source ru'
  );
  assertEqual(
    formatCutRemnantSource(remnantSummary[0], tEn).combined,
    'Pattern #1, Pattern #3 (6000 mm, 12000 mm)',
    'remnant source en'
  );

  // 8g. Baseline & saved run language switching + search in filterAndSortRuns
  const baselineRun: CalculationRun = {
    id: 'baseline_12000',
    index: -1,
    isBaseline: true,
    standardSize: 12000,
    title: 'Эталон-12',
    titleCode: 'baseline12',
    badge: '📊 12 м (Порезка подряд)',
    badgeCode: 'baseline12Sequential',
    timestamp: 1000,
    settings: baseTestSettings,
    solution: sampleSolForRemnants,
  };
  const regularRun: CalculationRun = {
    id: 'run_saved_1',
    index: 1,
    title: 'Расчет #1',
    titleCode: 'runNumber',
    timestamp: 2000,
    settings: baseTestSettings,
    solution: sampleSolForRemnants,
  };

  for (const q of ['эталон', 'порезка подряд', 'без оптимизации']) {
    const hits = filterAndSortRuns({
      runs: [baselineRun, regularRun],
      filterStatus: 'all',
      filterStrategy: 'all',
      filterStandardSize: 'all',
      searchQuery: q,
      sortField: 'index',
      sortDirection: 'asc',
      mappedStockItems: [],
      liveTargetRemnantMinLength: 1000,
      t: tRu,
      locale: 'ru',
    });
    assertEqual(hits.length === 1 && hits[0].id === 'baseline_12000', true, `search ru "${q}"`);
  }

  for (const q of ['baseline', 'sequential', 'no optimization', 'least material']) {
    const hits = filterAndSortRuns({
      runs: [baselineRun, regularRun],
      filterStatus: 'all',
      filterStrategy: 'all',
      filterStandardSize: 'all',
      searchQuery: q,
      sortField: 'index',
      sortDirection: 'asc',
      mappedStockItems: [],
      liveTargetRemnantMinLength: 1000,
      t: tEn,
      locale: 'en',
    });
    const expectedId = q === 'least material' ? 'run_saved_1' : 'baseline_12000';
    assertEqual(hits.length === 1 && hits[0].id === expectedId, true, `search en "${q}"`);
  }

  // Same saved CalculationRun adapts cleanly on language switch
  assertEqual(getStrategyLabel(regularRun.settings.optimizationGoal, 'ru'), 'Минимум материала', 'switch strategy ru');
  assertEqual(getStrategyLabel(regularRun.settings.optimizationGoal, 'en'), 'Least material', 'switch strategy en');
  assertEqual(getSpeedLabel(regularRun.settings.searchSpeed, 'ru'), 'Стандартный', 'switch speed ru');
  assertEqual(getSpeedLabel(regularRun.settings.searchSpeed, 'en'), 'Standard', 'switch speed en');
  assertEqual(formatCalculationRunDisplay(regularRun, tRu, 'ru').title, 'Расчет #1', 'switch title ru');
  assertEqual(formatCalculationRunDisplay(regularRun, tEn, 'en').title, 'Calculation #1', 'switch title en');

  // 9. Stage 6: On-screen results (SolutionOutputView & CuttingStatsTable)
  assertEqual(tRu('results.output.empty.title'), 'Решение еще не рассчитано', 'results empty title ru');
  assertEqual(tEn('results.output.empty.title'), 'No cutting solution yet', 'results empty title en');
  assertEqual(tRu('results.output.summary.heading'), 'Итоги раскроя', 'results summary heading ru');
  assertEqual(tEn('results.output.summary.heading'), 'Cutting Summary', 'results summary heading en');
  assertEqual(
    tRu('results.output.controls.bwPrintHatch'),
    'Для Ч/Б печати (штриховка)',
    'results bwPrintHatch ru'
  );
  assertEqual(
    tEn('results.output.controls.bwPrintHatch'),
    'For B&W print (hatching)',
    'results bwPrintHatch en'
  );
  assertEqual(
    `${tRu('results.output.formulaHelp.cards.trim.descPrefix')}[]${tRu('results.output.formulaHelp.cards.trim.descSuffix')}`,
    'В квадратных скобках — размер торцовки (кромки). Если торцовка не задана, указывается [].',
    'results formulaHelp trim ru'
  );
  assertEqual(
    tRu('results.output.card.offcutsTitle', { trim: 10, scrap: 57, waste: 100 }),
    'Обрезки = торцовка (10 мм) + концевой остаток (57 мм). Всего отход с резом: 100 мм',
    'results offcuts title ru'
  );
  assertEqual(
    tEn('results.output.card.offcutsTitle', { trim: 10, scrap: 57, waste: 100 }),
    'Offcuts = edge trim (10 mm) + end offcut (57 mm). Total waste with kerf: 100 mm',
    'results offcuts title en'
  );

  // Stage 6 plurals: en singular/plural vs ru static forms
  assertEqual(pEn('results.output.summary.barsUsed', 1), '(1 bar)', 'en barsUsed 1');
  assertEqual(pEn('results.output.summary.barsUsed', 14), '(14 bars)', 'en barsUsed 14');
  assertEqual(pRu('results.output.summary.barsUsed', 1), '(1 проф.)', 'ru static barsUsed 1');
  assertEqual(pEn('results.statsTable.totalsLabel', 1), 'Total (1 pattern)', 'en totalsLabel 1');
  assertEqual(pEn('results.statsTable.totalsLabel', 5), 'Total (5 patterns)', 'en totalsLabel 5');
  assertEqual(pRu('results.statsTable.totalsLabel', 1), 'Итого (1 карт)', 'ru static totalsLabel 1');
  assertEqual(
    pEn('results.statsTable.patternsCountSummary', 1, { filtered: 1, total: 1 }),
    '(1 of 1 pattern)',
    'en patternsCountSummary 1'
  );
  assertEqual(
    pEn('results.statsTable.patternsCountSummary', 8, { filtered: 3, total: 8 }),
    '(3 of 8 patterns)',
    'en patternsCountSummary 8'
  );
  assertEqual(
    pRu('results.statsTable.patternsCountSummary', 1, { filtered: 1, total: 1 }),
    '(1 из 1 карт)',
    'ru static patternsCountSummary 1'
  );
  assertEqual(
    tRu('results.output.batch.mixedSummary', {
      barsInBatch: pRu('results.output.batch.barsInBatch', 10),
      packagesParen: pRu('results.output.batch.packagesParen', 5),
      tailSingle: tRu('results.output.batch.tailSingle', { count: 1 }),
    }),
    '10 заготовок пакетом (5 пакетов), 1 одиночно',
    'ru static batch mixedSummary'
  );
  assertEqual(
    tEn('results.output.batch.mixedSummary', {
      barsInBatch: pEn('results.output.batch.barsInBatch', 1),
      packagesParen: pEn('results.output.batch.packagesParen', 1),
      tailSingle: tEn('results.output.batch.tailSingle', { count: 2 }),
    }),
    '1 bar in batch (1 package), 2 single',
    'en batch mixedSummary'
  );

  // Stage 6 CuttingStatsTable keys
  assertEqual(
    tRu('results.statsTable.defaultTitle'),
    'Подробная статистика по картам раскроя (без графики)',
    'statsTable defaultTitle ru'
  );
  assertEqual(
    tEn('results.statsTable.defaultTitle'),
    'Detailed cutting pattern statistics (no graphics)',
    'statsTable defaultTitle en'
  );
  assertEqual(tRu('results.statsTable.searchCardPrefix'), 'карта №', 'statsTable search prefix ru');
  assertEqual(tEn('results.statsTable.searchCardPrefix'), 'pattern #', 'statsTable search prefix en');
  assertEqual(
    getComparisonMetricHelp('offcuts', 'en'),
    'Offcuts — Edge trim + non-reusable end offcut.',
    'statsTable metric help offcuts en'
  );

  // 10. Formula multiply character standardization (Latin 'x')
  assertEqual(FORMULA_MULTIPLY_CHAR, 'x', 'FORMULA_MULTIPLY_CHAR is Latin x');

  const ungroupFormula = (formula: string): string =>
    formula.replace(/^\d+[x\u0445]\{/, `1${FORMULA_MULTIPLY_CHAR}{`);

  const latinFormula = '20x{[10] + <800x7 + 150x2> + !<> + (3x11+57)}=6000';
  const legacyCyrillicFormula = '20\u0445{[10] + <800\u04457 + 150\u04452> + !<> + (3\u044511+57)}=6000';
  assertEqual(
    ungroupFormula(latinFormula),
    '1x{[10] + <800x7 + 150x2> + !<> + (3x11+57)}=6000',
    'ungroup latin formula gives 1x{'
  );
  assertEqual(
    ungroupFormula(legacyCyrillicFormula),
    '1x{[10] + <800\u04457 + 150\u04452> + !<> + (3\u044511+57)}=6000',
    'ungroup legacy cyrillic formula gives 1x{'
  );
  assertEqual(ungroupFormula(latinFormula).startsWith('1x{'), true, 'latin starts with 1x{');
  assertEqual(ungroupFormula(legacyCyrillicFormula).startsWith('1x{'), true, 'legacy starts with 1x{');

  const formulaKeysToCheck: Array<[string, string]> = [
    ['ru.exampleFormula', ru.results.output.formulaHelp.exampleFormula],
    ['en.exampleFormula', en.results.output.formulaHelp.exampleFormula],
    ['ru.barsCount.title', ru.results.output.formulaHelp.cards.barsCount.title],
    ['en.barsCount.title', en.results.output.formulaHelp.cards.barsCount.title],
    ['ru.pieces.title', ru.results.output.formulaHelp.cards.pieces.title],
    ['en.pieces.title', en.results.output.formulaHelp.cards.pieces.title],
    ['ru.waste.title', ru.results.output.formulaHelp.cards.waste.title],
    ['en.waste.title', en.results.output.formulaHelp.cards.waste.title],
  ];
  for (const [label, value] of formulaKeysToCheck) {
    assertEqual(value.includes('x'), true, `${label} contains Latin x`);
    assertEqual(/\u0445/.test(value), false, `${label} does not contain U+0445`);
  }

  // 11. Stage 7: PrintReports, Excel export, CalculationSpoiler, PercentSlider, excelIO
  assertEqual(tRu('common.helpHintAriaLabel'), 'Пояснение', 'helpHintAriaLabel ru');
  assertEqual(tEn('common.helpHintAriaLabel'), 'Explanation', 'helpHintAriaLabel en');
  assertEqual(tRu('calculation.spoiler.label'), 'Сравнение расчетов', 'spoiler label ru');
  assertEqual(tEn('calculation.spoiler.label'), 'Compare calculations', 'spoiler label en');
  assertEqual(tRu('print.tabs.workOrder'), 'Технологическая карта цеха', 'print tab workOrder ru');
  assertEqual(tEn('print.tabs.workOrder'), 'Workshop Cutting Plan', 'print tab workOrder en');
  assertEqual(
    tRu('print.tabs.labels', { count: 12, pcs: tRu('print.units.pcsNoDot') }),
    'Печатные бирки (12 шт)',
    'print tab labels ru'
  );
  assertEqual(
    tEn('print.tabs.labels', { count: 12, pcs: tEn('print.units.pcsNoDot') }),
    'Print labels (12 pcs)',
    'print tab labels en'
  );
  assertEqual(pEn('print.labels.labelsCount', 1), '1 label', 'en print labelsCount 1');
  assertEqual(pEn('print.labels.labelsCount', 5), '5 labels', 'en print labelsCount 5');
  assertEqual(pRu('print.labels.labelsCount', 1), '1 бирок', 'ru static print labelsCount 1');
  assertEqual(pRu('print.labels.labelsCount', 5), '5 бирок', 'ru static print labelsCount 5');

  // excelIO locale-aware default marks
  const clipboardSample = '1200\t4\n\t800\t2';
  const parsedRu = parseExcelClipboardText(clipboardSample, 'ru');
  const parsedEn = parseExcelClipboardText(clipboardSample, 'en');
  assertEqual(parsedRu[0].mark, 'Деталь_1', 'excelIO ru Part mark');
  assertEqual(parsedEn[0].mark, 'Part_1', 'excelIO en Part mark');
  assertEqual(parsedRu[1].mark, 'Поз.2', 'excelIO ru Item mark');
  assertEqual(parsedEn[1].mark, 'Item.2', 'excelIO en Item mark');

  // exportSolutionToExcel bilingual workbook + numeric cell parity
  const excelStock: StockItem[] = [
    {
      id: 'st_auto',
      orderIndex: 1,
      length: 6000,
      quantity: 0,
      isStandard: true,
      isStandardUnlimited: true,
      mark: 'Стандарт',
    },
    {
      id: 'st_rem',
      orderIndex: 2,
      length: 3500,
      quantity: 2,
      mark: 'R-1',
    },
  ];
  const excelDemand: DemandItem[] = [
    {
      id: 'dm_1',
      orderIndex: 1,
      length: 1200,
      quantity: 3,
      mark: 'P-1',
      color: '#93C5FD',
    },
  ];
  const excelSol: FullOptimizationSolution = {
    totalStockLength: 9500,
    totalSpentLength: 3600,
    totalBarsUsed: 2,
    totalWasteLength: 5900,
    totalReusableLength: 2295,
    overallKIM: 62.1,
    rows: [
      {
        id: 'row_1',
        barIndex: 1,
        barSize: 6000,
        spent: 2400,
        barsCount: 1,
        formula: '1x{[0] + <1200x2> + !<2295> + (5x2+1295)}=6000',
        pieces: [{ id: 'p_1', length: 1200, count: 2, color: '#93C5FD' }],
        waste: 1305,
        reusableRemnant: 2295,
        scrapRemnant: 1295,
        kerfLoss: 10,
        trimLoss: 0,
        isReusable: true,
        wasteCode: 'reusable',
        efficiency: 78.3,
        layoutItems: [],
      },
      {
        id: 'row_2',
        barIndex: 2,
        barSize: 3500,
        spent: 1200,
        barsCount: 1,
        formula: '1x{[0] + <1200x1> + !<> + (5x1+2295)}=3500',
        pieces: [{ id: 'p_2', length: 1200, count: 1, color: '#93C5FD' }],
        waste: 2300,
        reusableRemnant: 0,
        scrapRemnant: 2295,
        kerfLoss: 5,
        trimLoss: 0,
        isReusable: false,
        wasteCode: 'scrap',
        efficiency: 34.3,
        layoutItems: [],
      },
    ],
    remainingWarehouseStock: [
      {
        length: 2295,
        quantity: 1,
        markCode: 'reusableRemnant',
      },
    ],
    unplacedDemand: [],
    calculationTimeMs: 12,
  };

  const wbRu = exportSolutionToExcel(
    excelSol,
    baseTestSettings,
    excelStock,
    excelDemand,
    tRu,
    'ru',
    pRu,
    { skipDownload: true }
  );
  const wbEn = exportSolutionToExcel(
    excelSol,
    baseTestSettings,
    excelStock,
    excelDemand,
    tEn,
    'en',
    pEn,
    { skipDownload: true }
  );

  assertEqual(JSON.stringify(wbRu.SheetNames), JSON.stringify(['Решение', 'Склад и Заказ']), 'excel ru sheet names');
  assertEqual(JSON.stringify(wbEn.SheetNames), JSON.stringify(['Solution', 'Stock & Order']), 'excel en sheet names');

  const solRuWs = wbRu.Sheets['Решение'];
  const solEnWs = wbEn.Sheets['Solution'];
  const inRuWs = wbRu.Sheets['Склад и Заказ'];
  const inEnWs = wbEn.Sheets['Stock & Order'];

  assertEqual(solRuWs['A1']?.v, 'РЕШЕНИЕ ЛИНЕЙНОГО РАСКРОЯ', 'excel ru A1');
  assertEqual(solEnWs['A1']?.v, 'LINEAR CUTTING SOLUTION', 'excel en A1');
  assertEqual(solRuWs['A18']?.v, 'Карта №', 'excel ru header A18');
  assertEqual(solEnWs['A18']?.v, 'Pattern #', 'excel en header A18');
  assertEqual(solRuWs['J18']?.v, 'Раскрой (математическая запись)', 'excel ru header J18');
  assertEqual(solEnWs['J18']?.v, 'Cutting layout (formula)', 'excel en header J18');
  assertEqual(inRuWs['C6']?.v, 'Авто', 'excel ru auto length');
  assertEqual(inEnWs['C6']?.v, 'Auto', 'excel en auto length');
  assertEqual(inRuWs['D6']?.v, 'По потребности', 'excel ru as needed');
  assertEqual(inEnWs['D6']?.v, 'As needed', 'excel en as needed');
  assertEqual(inRuWs['B11']?.v, 'Деловой остаток', 'excel ru remnant markCode');
  assertEqual(inEnWs['B11']?.v, 'Reusable remnant', 'excel en remnant markCode');

  // Assert all numeric cells remain type 'n' and have identical values across locales
  for (const [sheetRu, sheetEn, name] of [
    [solRuWs, solEnWs, 'Solution'],
    [inRuWs, inEnWs, 'Inputs'],
  ] as const) {
    const numKeysRu = Object.keys(sheetRu).filter((k) => !k.startsWith('!') && sheetRu[k]?.t === 'n');
    const numKeysEn = Object.keys(sheetEn).filter((k) => !k.startsWith('!') && sheetEn[k]?.t === 'n');
    assertEqual(numKeysRu.length > 0, true, `${name} has numeric cells`);
    assertEqual(JSON.stringify(numKeysRu), JSON.stringify(numKeysEn), `${name} numeric cell coords match`);
    for (const key of numKeysRu) {
      assertEqual(sheetRu[key]?.v, sheetEn[key]?.v, `${name} numeric cell ${key} identical`);
    }
  }

  // 12. Stage 8: StockUploadModal, RemnantExportModal, FeedbackDonationModal, AuditTelemetryModal
  assertEqual(
    tRu('stockUpload.title'),
    'Загрузка заготовок и обрезков на склад («ЕСТЬ»)',
    'stockUpload title ru'
  );
  assertEqual(
    tEn('stockUpload.title'),
    'Upload Stock Bars and Offcuts (“STOCK”)',
    'stockUpload title en'
  );
  assertEqual(
    tRu('stockUpload.actions.append'),
    'Добавить к текущему складу',
    'stockUpload append ru'
  );
  assertEqual(
    tEn('stockUpload.actions.append'),
    'Append to stock',
    'stockUpload append en'
  );
  assertEqual(pEn('stockUpload.materialSelector.optionSizesCount', 1), '1 size', 'en sizesCount 1');
  assertEqual(pEn('stockUpload.materialSelector.optionSizesCount', 3), '3 sizes', 'en sizesCount 3');
  assertEqual(pRu('stockUpload.materialSelector.optionSizesCount', 1), '1 типоразм.', 'ru sizesCount 1');
  assertEqual(pEn('stockUpload.preview.itemsCount', 1), '(1 item)', 'en itemsCount 1');
  assertEqual(pEn('stockUpload.preview.itemsCount', 4), '(4 items)', 'en itemsCount 4');
  assertEqual(pRu('stockUpload.preview.itemsCount', 1), '(1 поз.)', 'ru itemsCount 1');

  assertEqual(DEMO_WAREHOUSE_FILENAME, 'Склад_Металлобаза_Пример.xml', 'demo warehouse filename unchanged');
  assertEqual(DEMO_WAREHOUSE_XML.includes('<Склад>'), true, 'demo warehouse XML has root tag');
  assertEqual(
    (DEMO_WAREHOUSE_XML.match(/<Материал\s/g) || []).length,
    3,
    'demo warehouse has 3 materials'
  );

  // RemnantExportModal keys, plurals & filename invariants
  assertEqual(tRu('remnantExport.title'), 'Экспорт и обновление остатков', 'remnantExport title ru');
  assertEqual(tEn('remnantExport.title'), 'Export & Update Remnants', 'remnantExport title en');
  assertEqual(pEn('remnantExport.summary.sizeTypes', 1), '1 size', 'en remnant sizeTypes 1');
  assertEqual(pEn('remnantExport.summary.sizeTypes', 5), '5 sizes', 'en remnant sizeTypes 5');
  assertEqual(pRu('remnantExport.summary.sizeTypes', 1), '1 типоразмеров', 'ru static remnant sizeTypes 1');
  assertEqual(pEn('remnantExport.itemsCountParen', 1), '1 item', 'en remnant itemsCountParen 1');
  assertEqual(pEn('remnantExport.itemsCountParen', 2), '2 items', 'en remnant itemsCountParen 2');
  assertEqual(pRu('remnantExport.itemsCountParen', 1), '1 поз.', 'ru static remnant itemsCountParen 1');
  assertEqual(EXPORT_REMNANTS_FILE_PREFIX_RU, 'Остатки', 'export prefix preserved');
  assertEqual(EXPORT_UPDATED_FILE_SUFFIX_RU, '_обновлен', 'export updated suffix preserved');

  // FeedbackDonationModal keys & brand normalization
  assertEqual(tRu('feedback.emailSubject'), 'CutMaster 1D — Обратная связь', 'feedback subject ru uses CutMaster 1D');
  assertEqual(tEn('feedback.emailSubject'), 'CutMaster 1D — Feedback', 'feedback subject en uses CutMaster 1D');
  assertEqual(tRu('feedback.tabs.donation'), 'Поддержать проект', 'feedback donation tab ru');
  assertEqual(tEn('feedback.tabs.donation'), 'Support project', 'feedback donation tab en');
  assertEqual(
    tRu('feedback.toasts.copied', { label: tRu('feedback.copyLabels.email') }),
    '✓ Email адрес скопирован в буфер обмена',
    'feedback copy email toast ru'
  );
  assertEqual(
    tEn('feedback.toasts.copied', { label: tEn('feedback.copyLabels.email') }),
    '✓ Email address copied to clipboard',
    'feedback copy email toast en'
  );

  // AuditTelemetryModal keys, plurals & run_current display resolution
  assertEqual(tRu('audit.title'), 'Журнал аудита и телеметрии ресурсов', 'audit title ru');
  assertEqual(tEn('audit.title'), 'Resource Audit & Telemetry Log', 'audit title en');
  assertEqual(pEn('audit.kpi.passesEvaluated', 1), '1 search pass', 'en passesEvaluated 1');
  assertEqual(pEn('audit.kpi.passesEvaluated', 4), '4 search passes', 'en passesEvaluated 4');
  assertEqual(pRu('audit.kpi.passesEvaluated', 1), '1 проходов поиска', 'ru static passesEvaluated 1');
  assertEqual(tRu('audit.csv.speedPartsSec'), 'Скорость (дет/сек)', 'audit csv speed ru');
  assertEqual(tEn('audit.csv.speedPartsSec'), 'Speed (parts/s)', 'audit csv speed en');
  assertEqual(LEGACY_AUDIT_CURRENT_RUN_TITLE, 'Текущий расчет', 'audit legacy current run constant');
  assertEqual(tRu('audit.currentRunTitle'), 'Текущий расчет', 'audit currentRunTitle ru');
  assertEqual(tEn('audit.currentRunTitle'), 'Current calculation', 'audit currentRunTitle en');

  // 13. Stage 9: Final cleanup — main.tsx benchmarkRunner keys & exchange/compat invariants
  assertEqual(
    tRu('benchmarkRunner.starting', { mode: 'quick' }),
    'CutMaster 1D — запуск бенчмарка (quick)...',
    'benchmarkRunner starting ru'
  );
  assertEqual(
    tEn('benchmarkRunner.starting', { mode: 'full' }),
    'CutMaster 1D — running benchmark (full)...',
    'benchmarkRunner starting en'
  );
  assertEqual(tRu('benchmarkRunner.doneOk'), 'ГОТОВО: регрессий не обнаружено.', 'benchmarkRunner doneOk ru');
  assertEqual(tEn('benchmarkRunner.doneOk'), 'DONE: no regressions found.', 'benchmarkRunner doneOk en');
  assertEqual(tRu('benchmarkRunner.doneFailed'), 'ОШИБКА: обнаружены регрессии.', 'benchmarkRunner doneFailed ru');
  assertEqual(tEn('benchmarkRunner.doneFailed'), 'ERROR: regressions detected.', 'benchmarkRunner doneFailed en');
  assertEqual(
    tRu('benchmarkRunner.criticalError', { message: 'boom' }),
    'КРИТИЧЕСКАЯ ОШИБКА: boom',
    'benchmarkRunner criticalError ru'
  );
  assertEqual(
    tEn('benchmarkRunner.criticalError', { message: 'boom' }),
    'CRITICAL ERROR: boom',
    'benchmarkRunner criticalError en'
  );

  // Preserved XML/CSV exchange protocol, storage marks, filenames & legacy run compat
  assertEqual(XML_ROOT_TAG_STOCK, 'Склад', 'XML stock root tag unchanged');
  assertEqual(XML_ROOT_TAG_DEMAND, 'Спецификация', 'XML demand root tag unchanged');
  assertEqual(STANDARD_MARK_RU, 'Стандарт', 'STANDARD_MARK_RU unchanged');
  assertEqual(WAREHOUSE_MARK_RU, 'Склад', 'WAREHOUSE_MARK_RU unchanged');
  assertEqual(DEFAULT_REUSABLE_REMNANT_MARK_RU, 'Деловой остаток', 'DEFAULT_REUSABLE_REMNANT_MARK_RU unchanged');
  assertEqual(DEFAULT_MATERIAL_NAME, 'Труба профильная', 'DEFAULT_MATERIAL_NAME unchanged');
  assertEqual(LEGACY_RUN_COMPAT.baseline12Title, 'Эталон-12', 'LEGACY_RUN_COMPAT baseline12Title unchanged');
  assertEqual(LEGACY_RUN_COMPAT.balanceBadge, '⚖️ Баланс', 'LEGACY_RUN_COMPAT balanceBadge unchanged');
  assertEqual(
    SUPPORTED_LOCALES.map((o) => `${o.code}:${o.label}`).join(','),
    'en:English,ru:Русский',
    'locale switcher autonyms preserved'
  );

  console.log('ALL_I18N_TESTS_PASSED');
}

runI18nTests();



