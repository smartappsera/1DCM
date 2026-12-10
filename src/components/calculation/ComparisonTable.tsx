import React from 'react';
import { StockItem } from '../../types/cutting';
import { useI18n } from '../../i18n';
import { ComparisonTableHeader } from './ComparisonTableHeader';
import { ComparisonTableRow } from './ComparisonTableRow';
import {
  CalculationRun,
  ColumnThemeRanges,
  ComparisonColumnKey,
  ComparisonSortField,
  RunMetricValues,
} from './types';

export interface ComparisonTableProps {
  filteredAndSortedRuns: CalculationRun[];
  activeRun: CalculationRun | null;
  activeRunId: string;
  highlightedRunId: string | null;
  bestIndexRunId: string | null;
  effectiveDisplayMode: 'absolute' | 'delta';
  activeRunMetrics: RunMetricValues | null;
  mappedStockItems: StockItem[];
  liveTargetRemnantMinLength: number;
  columnThemeRanges: ColumnThemeRanges;
  visibleColumns: ComparisonColumnKey[];
  visibleColSet: Set<ComparisonColumnKey>;
  sortField: ComparisonSortField;
  sortDirection: 'asc' | 'desc';
  onSortToggle: (field: ComparisonSortField) => void;
  rowRefs: React.MutableRefObject<Record<string, HTMLTableRowElement | null>>;
  onSelectRun: (run: CalculationRun) => void;
  onOpenDeficitModal: (run: CalculationRun) => void;
}

export const ComparisonTable: React.FC<ComparisonTableProps> = ({
  filteredAndSortedRuns,
  activeRun,
  activeRunId,
  highlightedRunId,
  bestIndexRunId,
  effectiveDisplayMode,
  activeRunMetrics,
  mappedStockItems,
  liveTargetRemnantMinLength,
  columnThemeRanges,
  visibleColumns,
  visibleColSet,
  sortField,
  sortDirection,
  onSortToggle,
  rowRefs,
  onSelectRun,
  onOpenDeficitModal,
}) => {
  const { t } = useI18n();

  return (
    <div className="border border-slate-200 rounded-xl overflow-x-auto text-xs shadow-2xs">
      <table className="w-full border-collapse whitespace-nowrap">
        <ComparisonTableHeader
          visibleColSet={visibleColSet}
          sortField={sortField}
          sortDirection={sortDirection}
          onSortToggle={onSortToggle}
        />
        <tbody>
          {filteredAndSortedRuns.length > 0 ? (
            filteredAndSortedRuns.map((r) => {
              const isActive = activeRun ? r.id === activeRun.id : r.id === activeRunId;
              const isHighlighted = r.id === highlightedRunId;
              const isBestIndex = r.id === bestIndexRunId;

              return (
                <ComparisonTableRow
                  key={r.id}
                  run={r}
                  isActive={isActive}
                  isHighlighted={isHighlighted}
                  isBestIndex={isBestIndex}
                  effectiveDisplayMode={effectiveDisplayMode}
                  activeRunMetrics={activeRunMetrics}
                  mappedStockItems={mappedStockItems}
                  liveTargetRemnantMinLength={liveTargetRemnantMinLength}
                  columnThemeRanges={columnThemeRanges}
                  visibleColSet={visibleColSet}
                  rowRef={(el) => {
                    rowRefs.current[r.id] = el;
                  }}
                  onSelectRun={onSelectRun}
                  onOpenDeficitModal={onOpenDeficitModal}
                />
              );
            })
          ) : (
            <tr>
              <td colSpan={Math.max(1, visibleColumns.length)} className="py-6 text-center text-slate-400 text-xs">
                {t('calculation.table.emptyFiltered')}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};
