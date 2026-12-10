import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CopyCheck,
  PackageCheck,
  Play,
  Scale,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  FullOptimizationSolution,
  StockItem,
} from '../../types/cutting';
import { CuttingStatsTable } from '../CuttingStatsTable';
import { formatDisabledReason, CuttingInputValidationResult } from '../../utils/inputValidation';
import { formatCalculationRunDisplay } from '../../utils/engineMessages';
import { useI18n } from '../../i18n';
import { buildCutRemnantsSummary } from './calculationHelpers';
import {
  computeColumnThemeRanges,
  filterAndSortRuns,
  findBestIndexRunId,
  getRunMetricValues,
} from './comparisonMetrics';
import { ComparisonFilterBar } from './ComparisonFilterBar';
import { ComparisonTable } from './ComparisonTable';
import { RemnantsTabView } from './RemnantsTabView';
import {
  CalculationRun,
  ComparisonColumnKey,
  ComparisonSortField,
} from './types';

export interface CalculationResultsViewProps {
  activeSubTab: 'summary' | 'details' | 'remnants';
  onChangeSubTab: (tab: 'summary' | 'details' | 'remnants') => void;
  runs: CalculationRun[];
  activeRun: CalculationRun | null;
  activeRunId: string;
  activeSolution: FullOptimizationSolution | null;
  activeRunDisplay: ReturnType<typeof formatCalculationRunDisplay> | null;
  modalSettings: AppSettings;
  duplicateNoticeText: string | null;
  onDismissDuplicateNotice: () => void;
  onClearRuns: () => void;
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
  highlightedRunId: string | null;
  mappedStockItems: StockItem[];
  liveTargetRemnantMinLength: number;
  sortField: ComparisonSortField;
  sortDirection: 'asc' | 'desc';
  onSortToggle: (field: ComparisonSortField) => void;
  rowRefs: React.MutableRefObject<Record<string, HTMLTableRowElement | null>>;
  onSelectRun: (run: CalculationRun) => void;
  onOpenDeficitModal: (run: CalculationRun) => void;
  modalInputValidation: CuttingInputValidationResult;
  onRunInitialCalculation: () => void;
}

export const CalculationResultsView: React.FC<CalculationResultsViewProps> = ({
  activeSubTab,
  onChangeSubTab,
  runs,
  activeRun,
  activeRunId,
  activeSolution,
  activeRunDisplay,
  modalSettings,
  duplicateNoticeText,
  onDismissDuplicateNotice,
  onClearRuns,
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
  highlightedRunId,
  mappedStockItems,
  liveTargetRemnantMinLength,
  sortField,
  sortDirection,
  onSortToggle,
  rowRefs,
  onSelectRun,
  onOpenDeficitModal,
  modalInputValidation,
  onRunInitialCalculation,
}) => {
  const { t, plural, locale } = useI18n();

  const filteredAndSortedRuns = useMemo(
    () =>
      filterAndSortRuns({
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
      }),
    [runs, filterStatus, filterStrategy, filterStandardSize, searchQuery, sortField, sortDirection, mappedStockItems, liveTargetRemnantMinLength, t, locale]
  );

  const activeRunMetrics = useMemo(
    () =>
      activeRun
        ? getRunMetricValues(activeRun, mappedStockItems, liveTargetRemnantMinLength)
        : null,
    [activeRun, mappedStockItems, liveTargetRemnantMinLength]
  );

  // Sample for comparative min/max color highlighting strictly from the FILTERED range (excluding deficit runs)
  const filteredValidRuns = useMemo(() => {
    return filteredAndSortedRuns.filter(
      (r) =>
        !r.solution.unplacedDemand ||
        r.solution.unplacedDemand.length === 0 ||
        r.solution.unplacedDemand.every((u) => (u.quantity || 0) === 0)
    );
  }, [filteredAndSortedRuns]);

  const bestIndexRunId = useMemo(
    () => findBestIndexRunId(filteredValidRuns, mappedStockItems, liveTargetRemnantMinLength),
    [filteredValidRuns, mappedStockItems, liveTargetRemnantMinLength]
  );

  const columnThemeRanges = useMemo(
    () => computeColumnThemeRanges(filteredValidRuns),
    [filteredValidRuns]
  );

  // Group reusable remnants generated from cut bars
  const cutRemnants = useMemo(
    () => buildCutRemnantsSummary(activeSolution),
    [activeSolution]
  );

  const totalCutRemnantsCount = cutRemnants.reduce((sum, r) => sum + r.count, 0);
  const totalCutRemnantsMeters = cutRemnants.reduce((sum, r) => sum + r.totalLengthMeters, 0);

  const warehouseLeftovers = activeSolution?.remainingWarehouseStock || [];
  const totalWarehouseLeftoversCount = warehouseLeftovers.reduce((sum, r) => sum + r.quantity, 0);
  const totalWarehouseLeftoversMeters = warehouseLeftovers.reduce(
    (sum, r) => sum + (r.length * r.quantity) / 1000,
    0
  );

  return (
    <>
      {/* Sub-tab navigation */}
      <div className="flex flex-wrap items-center justify-between border-b border-slate-200 gap-3 text-xs font-bold">
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => onChangeSubTab('summary')}
            className={`pb-2 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeSubTab === 'summary'
                ? 'text-blue-700 border-b-2 border-blue-600'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>{t('calculation.results.tabSummary')}</span>
            {runs.length > 0 && (
              <span className="bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded-full text-[10px]">
                {runs.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onChangeSubTab('details')}
            disabled={!activeSolution}
            className={`pb-2 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
              activeSubTab === 'details'
                ? 'text-indigo-700 border-b-2 border-indigo-600'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>{t('calculation.results.tabDetails')}</span>
            {activeSolution && (
              <span className="bg-indigo-100 text-indigo-800 px-1.5 py-0.2 rounded-full text-[10px]">
                {plural('calculation.plurals.cards', activeSolution.rows.length)}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onChangeSubTab('remnants')}
            className={`pb-2 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeSubTab === 'remnants'
                ? 'text-amber-700 border-b-2 border-amber-600'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <PackageCheck className="w-3.5 h-3.5" />
            <span>{t('calculation.results.tabRemnants')}</span>
            {totalCutRemnantsCount > 0 && (
              <span className="bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded-full text-[10px]">
                {totalCutRemnantsCount} {t('common.units.pcs')}
              </span>
            )}
          </button>
        </div>

        {activeSubTab === 'summary' && runs.length > 1 && (
          <button
            type="button"
            onClick={onClearRuns}
            disabled={!activeRun}
            title={t('calculation.results.clearExceptActiveTitle')}
            className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600 px-2 py-1 mb-1 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer border border-transparent hover:border-rose-200 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
          >
            <Trash2 className="w-3 h-3" />
            <span>{t('calculation.results.clearExceptActive')}</span>
          </button>
        )}
      </div>

      {/* Sub-tab 1: Summary & Comparison */}
      {activeSubTab === 'summary' && (
        <div className="space-y-4">
          {/* Inline completion notice when duplicate / unchanged result was detected */}
          {duplicateNoticeText && (
            <div className="flex items-center justify-between gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs font-semibold">
              <div className="flex items-center gap-2">
                <CopyCheck className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{duplicateNoticeText}</span>
              </div>
              <button
                type="button"
                onClick={onDismissDuplicateNotice}
                className="text-amber-600 hover:text-amber-900 p-0.5 rounded cursor-pointer"
                title={t('calculation.results.hideNoticeTitle')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Notice if calculation was interrupted early */}
          {activeSolution?.abortedInfo && (
            <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs font-medium">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {t('calculation.results.abortedPrefix')}
                <strong>{activeSolution.abortedInfo.viewedPasses}</strong>
                {t('calculation.results.abortedOf')}
                <strong>{activeSolution.abortedInfo.totalPasses}</strong>
                {t('calculation.results.abortedSuffix', {
                  passes: plural('calculation.plurals.passes', activeSolution.abortedInfo.totalPasses),
                })}
              </span>
            </div>
          )}

          {/* Warning if unplaced items */}
          {activeSolution && activeSolution.unplacedDemand.length > 0 && (
            <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 text-xs font-medium">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                {t('calculation.results.unplacedPrefix')}
                <strong>
                  {activeSolution.unplacedDemand.reduce((s, u) => s + u.quantity, 0)}{' '}
                  {t('common.units.pcs')}
                </strong>
                {t('calculation.results.unplacedSuffix')}
              </span>
            </div>
          )}

          {/* Comparative table: shown even when only 1 run is generated */}
          {runs.length > 0 && (
            <div className="space-y-3 pt-1">
              {/* If Active Run is a Baseline itself */}
              {activeRun && activeRunDisplay && (activeRun.isBaseline || activeRun.index <= 0) && (
                <div className="bg-slate-100/90 border border-slate-300 rounded-xl p-3 text-xs text-slate-700 flex items-center gap-3">
                  <span className="text-base">📊</span>
                  <div>
                    <span className="font-bold text-slate-900">
                      {t('calculation.results.baselineBannerTitle', {
                        title: activeRunDisplay.title,
                      })}
                    </span>
                    {t('calculation.results.baselineBannerBody', {
                      size: activeRun.standardSize
                        ? `${activeRun.standardSize / 1000} ${t('common.units.m')}`
                        : '',
                    })}
                  </div>
                </div>
              )}

              <ComparisonFilterBar
                runs={runs}
                filterStatus={filterStatus}
                onFilterStatusChange={onFilterStatusChange}
                filterStandardSize={filterStandardSize}
                onFilterStandardSizeChange={onFilterStandardSizeChange}
                filterStrategy={filterStrategy}
                onFilterStrategyChange={onFilterStrategyChange}
                canCompareDelta={canCompareDelta}
                effectiveDisplayMode={effectiveDisplayMode}
                onDisplayModeChange={onDisplayModeChange}
                columnsMenuRef={columnsMenuRef}
                isColumnsMenuOpen={isColumnsMenuOpen}
                onToggleColumnsMenu={onToggleColumnsMenu}
                visibleColumns={visibleColumns}
                visibleColSet={visibleColSet}
                onSetVisibleColumns={onSetVisibleColumns}
                onToggleVisibleColumn={onToggleVisibleColumn}
                searchQuery={searchQuery}
                onSearchQueryChange={onSearchQueryChange}
                onResetFilters={onResetFilters}
                activeRun={activeRun}
                activeRunDisplay={activeRunDisplay}
              />

              <ComparisonTable
                filteredAndSortedRuns={filteredAndSortedRuns}
                activeRun={activeRun}
                activeRunId={activeRunId}
                highlightedRunId={highlightedRunId}
                bestIndexRunId={bestIndexRunId}
                effectiveDisplayMode={effectiveDisplayMode}
                activeRunMetrics={activeRunMetrics}
                mappedStockItems={mappedStockItems}
                liveTargetRemnantMinLength={liveTargetRemnantMinLength}
                columnThemeRanges={columnThemeRanges}
                visibleColumns={visibleColumns}
                visibleColSet={visibleColSet}
                sortField={sortField}
                sortDirection={sortDirection}
                onSortToggle={onSortToggle}
                rowRefs={rowRefs}
                onSelectRun={onSelectRun}
                onOpenDeficitModal={onOpenDeficitModal}
              />
            </div>
          )}

          {runs.length === 0 && !activeSolution && (
            <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <div className="text-slate-600 text-sm font-semibold">
                {t('calculation.results.emptyTitle')}
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {t('calculation.results.emptyDescription')}
              </p>
              <button
                type="button"
                disabled={!modalInputValidation.canCalculate}
                title={
                  !modalInputValidation.canCalculate
                    ? formatDisabledReason(modalInputValidation, t)
                    : undefined
                }
                onClick={onRunInitialCalculation}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
                  !modalInputValidation.canCalculate
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                    : 'bg-blue-600 text-white hover:bg-blue-700 shadow-xs cursor-pointer'
                }`}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{t('common.actions.calculate')}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Sub-tab 2: Detailed Statistics Table for Selected Calculation (no graphics) */}
      {activeSubTab === 'details' && activeSolution && (
        <div className="space-y-3">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-bold text-slate-900">
                {t('calculation.results.detailsSelectedVariant', {
                  title: activeRunDisplay?.title || t('calculation.results.detailsFallbackTitle'),
                })}
              </span>
              <span className="text-slate-500 ml-2">
                {t('calculation.results.detailsSummaryParen', {
                  cards: plural('calculation.plurals.cards', activeSolution.rows.length),
                  bars: plural('calculation.plurals.profiles', activeSolution.totalBarsUsed),
                  kim: activeSolution.overallKIM.toFixed(2),
                })}
              </span>
            </div>
            <span className="text-[11px] text-slate-500">
              {t('calculation.results.detailsTableCaption')}
            </span>
          </div>

          <CuttingStatsTable
            solution={activeSolution}
            groupSolutions={modalSettings.groupSolutions !== false}
            title={t('calculation.results.detailsTableTitle', {
              title: activeRunDisplay?.title || t('calculation.results.detailsTableTitleFallback'),
            })}
          />
        </div>
      )}

      {/* Sub-tab 3: Reusable Remnants List */}
      {activeSubTab === 'remnants' && (
        <RemnantsTabView
          modalSettings={modalSettings}
          cutRemnants={cutRemnants}
          totalCutRemnantsCount={totalCutRemnantsCount}
          totalCutRemnantsMeters={totalCutRemnantsMeters}
          warehouseLeftovers={warehouseLeftovers}
          totalWarehouseLeftoversCount={totalWarehouseLeftoversCount}
          totalWarehouseLeftoversMeters={totalWarehouseLeftoversMeters}
        />
      )}
    </>
  );
};
