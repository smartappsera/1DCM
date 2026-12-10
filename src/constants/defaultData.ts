/**
 * Persisted data defaults, XML/CSV exchange protocol tags, and backward-compatibility constants.
 * НЕ ПЕРЕВОДИТЬ (DO NOT TRANSLATE): these strings belong to stored state, XML/CSV exchange
 * protocols, saved-run deserialization, or legacy engine wrappers.
 */

// Метки хранения склада (не переводить: сохраняются в состоянии и сопоставляются при импорте)
export const STANDARD_MARK_RU = 'Стандарт';
export const STANDARD_MARK_EN = 'Standard';
export const WAREHOUSE_MARK_RU = 'Склад';

export function isStandardMark(mark?: string): boolean {
  return mark === STANDARD_MARK_RU || mark === STANDARD_MARK_EN;
}

// Тестовые/демо-значения по умолчанию и префиксы заказов (не переводить: данные/демо-пример)
export const DEFAULT_MATERIAL_NAME = 'Труба профильная';
export const BENCHMARK_EXAMPLE_MATERIAL = 'Труба профильная 60х40х2';
export const BENCHMARK_EXAMPLE_ORDER_NUMBER = 'ПР-01';

export const DEFICIT_DEFAULT_ORDER_PREFIX = 'ПР';
export const DEFICIT_ORDER_SUFFIX = 'ДЕФИЦИТ';

// Протокол обмена XML/CSV и демо-файл склада (не переводить)
export const XML_ROOT_TAG_STOCK = 'Склад' as const;
export const XML_ROOT_TAG_DEMAND = 'Спецификация' as const;

// Обратная совместимость: оптимизатор optimizeLinearCutting (cuttingEngine.ts) и выгрузка остатков (не переводить)
export const LEGACY_REPORT_STOCK_NAME_PREFIX = 'Профиль';
export const LEGACY_REPORT_MM_SUFFIX = 'мм';
export const LEGACY_REPORT_PART_MARK_PREFIX = 'Д-';
export const LEGACY_REPORT_MATERIAL_FALLBACK = 'Профиль';
export const LEGACY_AUDIT_CURRENT_RUN_TITLE = 'Текущий расчет';
export const DEFAULT_REUSABLE_REMNANT_MARK_RU = 'Деловой остаток';
export const EXPORT_REMNANTS_FILE_PREFIX_RU = 'Остатки';
export const EXPORT_UPDATED_FILE_SUFFIX_RU = '_обновлен';
export const DEMO_WAREHOUSE_FILENAME = 'Склад_Металлобаза_Пример.xml';
export const DEMO_WAREHOUSE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<Склад>
  <Материал наименование="Труба профильная 40х40х2">
    <Заготовка id="1">
      <Обозначение>Стандарт</Обозначение>
      <Размер>6000</Размер>
      <Количество>0</Количество>
      <Примечание>Рассчитать по потребности</Примечание>
    </Заготовка>
    <Заготовка id="2">
      <Обозначение>Остаток цех 1</Обозначение>
      <Размер>2630</Размер>
      <Количество>18</Количество>
      <Примечание>Деловой остаток</Примечание>
    </Заготовка>
    <Заготовка id="3">
      <Обозначение>Остаток стеллаж Б</Обозначение>
      <Размер>580</Размер>
      <Количество>100</Количество>
      <Примечание>Короткий обрезок</Примечание>
    </Заготовка>
    <Заготовка id="4">
      <Обозначение>Остаток раскроя</Обозначение>
      <Размер>1850</Размер>
      <Количество>5</Количество>
      <Примечание>Деловой остаток</Примечание>
    </Заготовка>
  </Материал>
  <Материал наименование="Труба профильная 60х40х3">
    <Заготовка id="1">
      <Обозначение>Стандарт</Обозначение>
      <Размер>6000</Размер>
      <Количество>0</Количество>
      <Примечание>Рассчитать</Примечание>
    </Заготовка>
    <Заготовка id="2">
      <Обозначение>Обрезок после заказа 114</Обозначение>
      <Размер>3420</Размер>
      <Количество>12</Количество>
      <Примечание>Деловой остаток</Примечание>
    </Заготовка>
    <Заготовка id="3">
      <Обозначение>Деловой рез</Обозначение>
      <Размер>2150</Размер>
      <Количество>8</Количество>
      <Примечание>Хорошее состояние</Примечание>
    </Заготовка>
  </Материал>
  <Материал наименование="Швеллер 12У ГОСТ 8240-97">
    <Заготовка id="1">
      <Обозначение>Стандарт 12м</Обозначение>
      <Размер>12000</Размер>
      <Количество>0</Количество>
      <Примечание>Авто</Примечание>
    </Заготовка>
    <Заготовка id="2">
      <Обозначение>Остаток монтаж</Обозначение>
      <Размер>4100</Размер>
      <Количество>6</Количество>
      <Примечание>Деловой</Примечание>
    </Заготовка>
  </Материал>
</Склад>`;

// Group C (formula syntax invariant kept untouched for benchmarks & Excel/print parity)
export const FORMULA_MULTIPLY_CHAR = 'x';

// Legacy saved-run matching constants for backward compatibility with localStorage savedRuns
export const LEGACY_RUN_COMPAT = {
  baseline12Title: 'Эталон-12',
  baseline6Title: 'Эталон-6',
  deficitRunTitleRe: /^Раскрой дефицита \(#\d+\)$/,
  runNumberTitleRe: /^Расчет #\d+$/,
  baseline12Badge: '📊 12 м (Порезка подряд)',
  baseline6Badge: '📊 6 м (Порезка подряд)',
  abortedBadge: 'Прерван',
  stoppedBadge: '⏹️ Остановлен',
  deficitClosedBadge: '⚠️ Дефицит закрыт',
  balanceBadge: '⚖️ Баланс',
  balanceNote: 'Баланс',
  minMaterialBadge: 'Мин. материал',
  minMaterialNote: 'Минимум материала',
  toleranceNoteRe: /^\+(\d+)\s+заготовок\s+\(\+([0-9.,]+)%\),\s*(\d+)\s+карт$/,
} as const;
