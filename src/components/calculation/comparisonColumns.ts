import type { I18nContextValue } from '../../i18n';
import { ComparisonColumnDef, ComparisonColumnKey } from './types';

type TranslateFn = I18nContextValue['t'];

export const COMPARISON_COLUMNS: readonly { key: ComparisonColumnKey }[] = [
  { key: 'index' },
  { key: 'standardSize' },
  { key: 'strategy' },
  { key: 'comments' },
  { key: 'speed' },
  { key: 'multiThread' },
  { key: 'exactSolver' },
  { key: 'prioritizeRemnants' },
  { key: 'remnantMinFill' },
  { key: 'shapeRemnants' },
  { key: 'bladeWidth' },
  { key: 'edgeTrim' },
  { key: 'reusableMin' },
  { key: 'reusableMode' },
  { key: 'dualProfile' },
  { key: 'batchSize' },
  { key: 'fillControl' },
  { key: 'groupSolutions' },
  { key: 'cuttingIndex' },
  { key: 'kim' },
  { key: 'netKim' },
  { key: 'cards' },
  { key: 'spent' },
  { key: 'reusable' },
  { key: 'maxReusable' },
  { key: 'offcuts' },
  { key: 'maxOffcut' },
  { key: 'kerf' },
  { key: 'waste' },
  { key: 'select' },
];

export function getComparisonColumnLabel(
  key: ComparisonColumnKey,
  t: TranslateFn
): string {
  return t(`calculation.columns.${key}`);
}

export function getComparisonColumns(
  t: TranslateFn
): readonly ComparisonColumnDef[] {
  return COMPARISON_COLUMNS.map((col) => ({
    key: col.key,
    label: getComparisonColumnLabel(col.key, t),
  }));
}

export const DEFAULT_VISIBLE_COLUMNS: ComparisonColumnKey[] = [
  'index',
  'standardSize',
  'strategy',
  'comments',
  'cuttingIndex',
  'kim',
  'cards',
  'spent',
  'reusable',
  'maxReusable',
  'offcuts',
  'maxOffcut',
];

export const COMPARISON_COLUMNS_STORAGE_KEY = 'cutmaster_comparison_columns_v4';

export const loadInitialVisibleColumns = (): ComparisonColumnKey[] => {
  try {
    const validKeys = new Set<string>(COMPARISON_COLUMNS.map((c) => c.key));
    const raw = localStorage.getItem(COMPARISON_COLUMNS_STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const filtered = parsed.filter(
          (item): item is ComparisonColumnKey => typeof item === 'string' && validKeys.has(item)
        );
        return filtered.length > 0 ? filtered : DEFAULT_VISIBLE_COLUMNS;
      }
    }

    return DEFAULT_VISIBLE_COLUMNS;
  } catch {
    return DEFAULT_VISIBLE_COLUMNS;
  }
};
