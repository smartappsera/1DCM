import React from 'react';
import {
  AlertTriangle,
  Columns3,
  Filter,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { getOptimizationOptions } from '../../constants/cuttingHelp';
import { formatCalculationRunDisplay } from '../../utils/engineMessages';
import { useI18n } from '../../i18n';
import {
  COMPARISON_COLUMNS,
  DEFAULT_VISIBLE_COLUMNS,
  getComparisonColumnLabel,
} from './comparisonColumns';
import { CalculationRun, ComparisonColumnKey } from './types';

export interface ComparisonFilterBarProps {
  runs: CalculationRun[];
  filterStatus: 'all' | 'complete' | 'unplaced';
  onFilterStatusChange: (status: 'all' | 'complete' | 'unplaced') => void;
  filterStandardSize: 'all' | '12000' | '6000';
  onFilterStandardSizeChange: (size: 'all' | '12000' | '6000') => void;
  filterStrategy: string;
  onFilterStrategyChange: (strategy: string) => void;
  canCompareDelta: boolean;
  effectiveDisplayMode: 'absolute' | 'delta';
  onDisplayModeChange: (mode: 'absolute' | 'delta') => void;
  columnsMenuRef: React.RefObject<HTMLDivElement | null>;
  isColumnsMenuOpen: boolean;
  onToggleColumnsMenu: () => void;
  visibleColumns: ComparisonColumnKey[];
  visibleColSet: Set<ComparisonColumnKey>;
  onSetVisibleColumns: (cols: ComparisonColumnKey[]) => void;
  onToggleVisibleColumn: (colKey: ComparisonColumnKey) => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onResetFilters: () => void;
  activeRun: CalculationRun | null;
  activeRunDisplay: ReturnType<typeof formatCalculationRunDisplay> | null;
}

export const ComparisonFilterBar: React.FC<ComparisonFilterBarProps> = ({
  runs,
  filterStatus,
  onFilterStatusChange,
  filterStandardSize,
  onFilterStandardSizeChange,
  filterStrategy,
  onFilterStrategyChange,
  canCompareDelta,
  effectiveDisplayMode,
  onDisplayModeChange,
  columnsMenuRef,
  isColumnsMenuOpen,
  onToggleColumnsMenu,
  visibleColumns,
  visibleColSet,
  onSetVisibleColumns,
  onToggleVisibleColumn,
  searchQuery,
  onSearchQueryChange,
  onResetFilters,
  activeRun,
  activeRunDisplay,
}) => {
  const { t, locale } = useI18n();
  const optimizationOptions = getOptimizationOptions(locale);

  return (
    <>
      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[11px] font-bold text-slate-500 mr-1 flex items-center gap-1">
            <Filter className="w-3 h-3 text-slate-400" />
            {t('calculation.filters.label')}
          </span>

          <button
            type="button"
            onClick={() => onFilterStatusChange('all')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              filterStatus === 'all'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            {t('calculation.filters.statusAll', { count: runs.length })}
          </button>

          <button
            type="button"
            onClick={() => onFilterStatusChange('complete')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              filterStatus === 'complete'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            {t('calculation.filters.statusComplete', {
              count: runs.filter(
                (r) =>
                  !r.solution.unplacedDemand ||
                  r.solution.unplacedDemand.length === 0 ||
                  r.solution.unplacedDemand.every((u) => u.quantity === 0)
              ).length,
            })}
          </button>

          <button
            type="button"
            onClick={() => onFilterStatusChange('unplaced')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1 ${
              filterStatus === 'unplaced'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <AlertTriangle className="w-3 h-3 text-rose-500" />
            {t('calculation.filters.statusUnplaced', {
              count: runs.filter(
                (r) =>
                  !r.isBaseline &&
                  r.solution.unplacedDemand &&
                  r.solution.unplacedDemand.some((u) => u.quantity > 0)
              ).length,
            })}
          </button>

          {/* Point 8: Размер стандартной заготовки в фильтрах таблицы */}
          <div className="flex items-center bg-white border border-slate-200 rounded-lg p-0.5 text-xs ml-1">
            <button
              type="button"
              onClick={() => onFilterStandardSizeChange('all')}
              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                filterStandardSize === 'all'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('calculation.filters.sizeAll')}
            </button>
            <button
              type="button"
              onClick={() => onFilterStandardSizeChange('12000')}
              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                filterStandardSize === '12000'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('engine.standardSize.size12m')}
            </button>
            <button
              type="button"
              onClick={() => onFilterStandardSizeChange('6000')}
              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                filterStandardSize === '6000'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('engine.standardSize.size6m')}
            </button>
          </div>

          <select
            value={filterStrategy}
            onChange={(e) => onFilterStrategyChange(e.target.value)}
            className="bg-white border border-slate-200 rounded-lg text-xs text-slate-700 px-2 py-1 ml-1 cursor-pointer font-medium focus:outline-hidden"
          >
            <option value="all">{t('calculation.filters.strategyAll')}</option>
            <option value="baseline">{t('calculation.filters.strategyBaseline')}</option>
            {optimizationOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.shortLabel ?? option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center bg-white border border-slate-200 rounded-lg p-0.5 text-xs"
            title={
              !canCompareDelta
                ? t('calculation.filters.deltaDisabledTitle')
                : t('calculation.filters.deltaGroupTitle')
            }
          >
            <button
              type="button"
              onClick={() => onDisplayModeChange('absolute')}
              className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                effectiveDisplayMode === 'absolute'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('calculation.filters.modeAbsolute')}
            </button>
            <button
              type="button"
              disabled={!canCompareDelta}
              onClick={() => onDisplayModeChange('delta')}
              title={
                !canCompareDelta
                  ? t('calculation.filters.deltaDisabledTitle')
                  : t('calculation.filters.deltaButtonTitle')
              }
              className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
                !canCompareDelta
                  ? 'text-slate-300 cursor-not-allowed'
                  : effectiveDisplayMode === 'delta'
                  ? 'bg-blue-600 text-white shadow-2xs cursor-pointer'
                  : 'text-slate-600 hover:text-slate-900 cursor-pointer'
              }`}
            >
              {t('calculation.filters.modeDelta')}
            </button>
          </div>

          <div className="relative" ref={columnsMenuRef}>
            <button
              type="button"
              onClick={onToggleColumnsMenu}
              title={t('calculation.filters.columnsButtonTitle')}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                isColumnsMenuOpen
                  ? 'bg-blue-50 text-blue-700 border-blue-300'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-200'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5 text-blue-600" />
              <span>{t('calculation.filters.columnsButton')}</span>
              <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-1 rounded">
                {visibleColumns.length}/{COMPARISON_COLUMNS.length}
              </span>
            </button>

            {isColumnsMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-64 bg-white border border-slate-200 rounded-xl shadow-xl z-40 p-2.5 space-y-2">
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                  <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
                    {t('calculation.filters.columnsMenuHeading')}
                  </span>
                  <div className="flex items-center gap-2 text-[10.5px]">
                    <button
                      type="button"
                      onClick={() => onSetVisibleColumns(DEFAULT_VISIBLE_COLUMNS)}
                      className="text-blue-600 hover:text-blue-800 font-semibold cursor-pointer"
                    >
                      {t('calculation.filters.columnsDefault')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetVisibleColumns(COMPARISON_COLUMNS.map((c) => c.key))}
                      className="text-slate-600 hover:text-slate-900 font-semibold cursor-pointer"
                    >
                      {t('calculation.filters.columnsAll')}
                    </button>
                  </div>
                </div>

                <div className="max-h-64 overflow-y-auto space-y-0.5 pr-1">
                  {COMPARISON_COLUMNS.map((col) => {
                    const checked = visibleColSet.has(col.key);
                    const isLastChecked = checked && visibleColumns.length <= 1;
                    return (
                      <label
                        key={col.key}
                        className={`flex items-center gap-2 px-2 py-1 rounded-md text-xs transition-colors ${
                          isLastChecked
                            ? 'opacity-50 cursor-not-allowed'
                            : 'hover:bg-slate-50 cursor-pointer'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isLastChecked}
                          onChange={() => onToggleVisibleColumn(col.key)}
                          className="w-3.5 h-3.5 text-blue-600 rounded cursor-pointer disabled:cursor-not-allowed"
                        />
                        <span className={checked ? 'font-semibold text-slate-800' : 'text-slate-600'}>
                          {getComparisonColumnLabel(col.key, t)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder={t('calculation.filters.searchPlaceholder')}
              className="w-36 sm:w-44 pl-7 pr-6 py-1 text-xs bg-white border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-hidden focus:border-blue-500"
            />
            {searchQuery && (
              <button
                onClick={() => onSearchQueryChange('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {(filterStatus !== 'all' || filterStrategy !== 'all' || filterStandardSize !== 'all' || searchQuery) && (
            <button
              onClick={onResetFilters}
              title={t('calculation.filters.resetFiltersTitle')}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Delta reference caption */}
      {effectiveDisplayMode === 'delta' && activeRun && activeRunDisplay && (
        <div className="text-[11px] text-slate-500 px-0.5">
          {t('calculation.filters.deltaReferencePrefix')}{' '}
          <strong className="text-slate-700 font-semibold">{activeRunDisplay.title}</strong>
        </div>
      )}
    </>
  );
};
