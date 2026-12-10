import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Filter,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { FullOptimizationSolution, SolutionRow } from '../types/cutting';
import { getRowWasteBreakdown } from '../utils/wasteBreakdown';
import { getBatchRowSplit } from '../utils/cutting/metrics';
import { getComparisonMetricHelp } from '../constants/cuttingHelp';
import { useI18n } from '../i18n';
import { formatMeters, formatNumber } from '../utils/numberFormat';
import { FORMULA_MULTIPLY_CHAR } from '../constants/defaultData';

interface CuttingStatsTableProps {
  solution: FullOptimizationSolution;
  groupSolutions?: boolean;
  selectedPieceLengths?: Set<number>;
  title?: string;
}

type StatsSortField =
  | 'barIndex'
  | 'barsCount'
  | 'barSize'
  | 'efficiency'
  | 'offcuts'
  | 'kerf'
  | 'waste'
  | 'reusable'
  | 'maxReusable';

type RemnantFilterMode = 'all' | 'with_reusable' | 'no_reusable' | 'with_offcuts';

export const CuttingStatsTable: React.FC<CuttingStatsTableProps> = ({
  solution,
  groupSolutions = true,
  selectedPieceLengths,
  title,
}) => {
  const { t, plural, locale } = useI18n();
  const resolvedTitle = title ?? t('results.statsTable.defaultTitle');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [barSizeFilter, setBarSizeFilter] = useState<string>('all');
  const [remnantFilter, setRemnantFilter] = useState<RemnantFilterMode>('all');
  const [valueScope, setValueScope] = useState<'per_bar' | 'total_group'>('per_bar');
  const [sortField, setSortField] = useState<StatsSortField>('barIndex');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const baseRows = useMemo<SolutionRow[]>(() => {
    if (groupSolutions) return solution.rows;
    const expanded: SolutionRow[] = [];
    let barNum = 1;
    solution.rows.forEach((r) => {
      for (let i = 0; i < r.barsCount; i++) {
        expanded.push({
          ...r,
          id: `${r.id}_single_${i + 1}`,
          barIndex: barNum++,
          barsCount: 1,
          formula: r.formula.replace(/^\d+[x\u0445]\{/, `1${FORMULA_MULTIPLY_CHAR}{`),
        });
      }
    });
    return expanded;
  }, [solution.rows, groupSolutions]);

  const distinctBarSizes = useMemo(() => {
    const sizes = new Set<number>();
    baseRows.forEach((r) => sizes.add(r.barSize));
    return Array.from(sizes).sort((a, b) => b - a);
  }, [baseRows]);

  const enrichedRows = useMemo(() => {
    return baseRows.map((row) => {
      const wb = getRowWasteBreakdown(row);
      const mult = valueScope === 'total_group' ? row.barsCount : 1;
      const reusablePerBar = row.isReusable ? row.reusableRemnant || 0 : 0;

      return {
        row,
        offcutsPerBar: wb.offcutsMm,
        kerfPerBar: wb.kerfMm,
        wastePerBar: wb.totalWasteMm,
        reusablePerBar,
        trimPerBar: wb.trimMm,
        scrapPerBar: wb.scrapMm,
        offcutsDisplay: wb.offcutsMm * mult,
        kerfDisplay: wb.kerfMm * mult,
        wasteDisplay: wb.totalWasteMm * mult,
        reusableDisplay: reusablePerBar * mult,
        piecesText: row.pieces.map((p) => `${p.length}×${p.count}`).join(', '),
      };
    });
  }, [baseRows, valueScope]);

  const filteredAndSorted = useMemo(() => {
    let list = enrichedRows;

    if (selectedPieceLengths && selectedPieceLengths.size > 0) {
      list = list.filter((item) =>
        item.row.pieces.some((p) => selectedPieceLengths.has(p.length))
      );
    }

    if (barSizeFilter !== 'all') {
      const target = Number(barSizeFilter);
      list = list.filter((item) => item.row.barSize === target);
    }

    if (remnantFilter === 'with_reusable') {
      list = list.filter((item) => item.reusablePerBar > 0);
    } else if (remnantFilter === 'no_reusable') {
      list = list.filter((item) => item.reusablePerBar === 0);
    } else if (remnantFilter === 'with_offcuts') {
      list = list.filter((item) => item.offcutsPerBar > 0);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const qFormula = q.replace(/\u0445/g, 'x');
      const cardPrefix = t('results.statsTable.searchCardPrefix');
      list = list.filter((item) => {
        const cardStr = `${cardPrefix}${item.row.barIndex} ${item.row.barIndex}`;
        const sizeStr = `${item.row.barSize}`;
        const piecesStr = item.row.pieces
          .map((p) => `${p.length} ${p.mark || ''}`)
          .join(' ')
          .toLowerCase();
        const normFormula = item.row.formula.toLowerCase().replace(/\u0445/g, 'x');
        return (
          cardStr.includes(q) ||
          sizeStr.includes(q) ||
          piecesStr.includes(q) ||
          normFormula.includes(qFormula)
        );
      });
    }

    const sorted = [...list].sort((a, b) => {
      let diff = 0;
      switch (sortField) {
        case 'barIndex':
          diff = a.row.barIndex - b.row.barIndex;
          break;
        case 'barsCount':
          diff = a.row.barsCount - b.row.barsCount;
          break;
        case 'barSize':
          diff = a.row.barSize - b.row.barSize;
          break;
        case 'efficiency':
          diff = a.row.efficiency - b.row.efficiency;
          break;
        case 'offcuts':
          diff = a.offcutsDisplay - b.offcutsDisplay;
          break;
        case 'kerf':
          diff = a.kerfDisplay - b.kerfDisplay;
          break;
        case 'waste':
          diff = a.wasteDisplay - b.wasteDisplay;
          break;
        case 'reusable':
          diff = a.reusableDisplay - b.reusableDisplay;
          break;
        case 'maxReusable':
          diff = a.reusablePerBar - b.reusablePerBar;
          break;
      }
      if (diff === 0) {
        diff = a.row.barIndex - b.row.barIndex;
      }
      return sortDirection === 'asc' ? diff : -diff;
    });

    return sorted;
  }, [
    enrichedRows,
    selectedPieceLengths,
    barSizeFilter,
    remnantFilter,
    searchQuery,
    sortField,
    sortDirection,
    t,
  ]);

  const totals = useMemo(() => {
    let totalBars = 0;
    let totalStockMm = 0;
    let totalSpentMm = 0;
    let totalReusableMm = 0;
    let totalOffcutsMm = 0;
    let totalKerfMm = 0;
    let totalWasteMm = 0;
    let maxReusableMm = 0;

    for (const item of filteredAndSorted) {
      const cnt = item.row.barsCount;
      totalBars += cnt;
      totalStockMm += item.row.barSize * cnt;
      totalSpentMm += item.row.spent * cnt;
      totalReusableMm += item.reusablePerBar * cnt;
      totalOffcutsMm += item.offcutsPerBar * cnt;
      totalKerfMm += item.kerfPerBar * cnt;
      totalWasteMm += item.wastePerBar * cnt;
      if (item.reusablePerBar > maxReusableMm) {
        maxReusableMm = item.reusablePerBar;
      }
    }

    const weightedKim =
      totalStockMm > 0 ? ((totalSpentMm + totalReusableMm) / totalStockMm) * 100 : 0;

    return {
      cardsCount: filteredAndSorted.length,
      totalBars,
      totalStockMm,
      totalReusableMm,
      totalOffcutsMm,
      totalKerfMm,
      totalWasteMm,
      maxReusableMm,
      weightedKim,
    };
  }, [filteredAndSorted]);

  const handleSortToggle = (field: StatsSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'barIndex' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (field: StatsSortField) => {
    if (sortField !== field) {
      return (
        <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-50 group-hover:opacity-100 shrink-0" />
      );
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-blue-600 shrink-0" />
    ) : (
      <ArrowDown className="w-3 h-3 text-blue-600 shrink-0" />
    );
  };

  const hasActiveFilters =
    barSizeFilter !== 'all' || remnantFilter !== 'all' || searchQuery.trim() !== '';

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
      {/* Toolbar */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-800">{resolvedTitle}</span>
          <span className="text-[11px] font-mono text-slate-500">
            {plural('results.statsTable.patternsCountSummary', enrichedRows.length, {
              filtered: filteredAndSorted.length,
              total: enrichedRows.length,
            })}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Scope switch: per bar vs group total */}
          <div className="flex items-center bg-white border border-slate-200 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setValueScope('per_bar')}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                valueScope === 'per_bar'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('results.statsTable.scopePerBar')}
            </button>
            <button
              type="button"
              onClick={() => setValueScope('total_group')}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                valueScope === 'total_group'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('results.statsTable.scopeTotalGroup')}
            </button>
          </div>

          {/* Bar size filter */}
          {distinctBarSizes.length > 1 && (
            <div className="flex items-center gap-1">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={barSizeFilter}
                onChange={(e) => setBarSizeFilter(e.target.value)}
                className="bg-white border border-slate-200 rounded-lg text-xs text-slate-700 px-2 py-1 font-medium cursor-pointer focus:outline-hidden focus:border-blue-500"
              >
                <option value="all">
                  {t('results.statsTable.allSizesOption', { count: distinctBarSizes.length })}
                </option>
                {distinctBarSizes.map((sz) => (
                  <option key={sz} value={String(sz)}>
                    {formatNumber(sz, 0, locale)} {t('common.units.mm')}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Remnant / waste filter */}
          <select
            value={remnantFilter}
            onChange={(e) => setRemnantFilter(e.target.value as RemnantFilterMode)}
            className="bg-white border border-slate-200 rounded-lg text-xs text-slate-700 px-2 py-1 font-medium cursor-pointer focus:outline-hidden focus:border-blue-500"
          >
            <option value="all">{t('results.statsTable.remnantFilter.all')}</option>
            <option value="with_reusable">{t('results.statsTable.remnantFilter.withReusable')}</option>
            <option value="no_reusable">{t('results.statsTable.remnantFilter.noReusable')}</option>
            <option value="with_offcuts">{t('results.statsTable.remnantFilter.withOffcuts')}</option>
          </select>

          {/* Search input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('results.statsTable.searchPlaceholder')}
              className="w-44 sm:w-52 pl-7 pr-6 py-1 text-xs bg-white border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-hidden focus:border-blue-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setBarSizeFilter('all');
                setRemnantFilter('all');
              }}
              title={t('results.statsTable.resetFiltersTitle')}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs whitespace-nowrap">
          <thead>
            <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-[11px] select-none">
              <th
                onClick={() => handleSortToggle('barIndex')}
                className="py-2.5 px-3 text-left cursor-pointer hover:bg-slate-200 transition-colors group"
              >
                <div className="flex items-center gap-1">
                  <span>{t('results.statsTable.headers.pattern')}</span>
                  {renderSortIcon('barIndex')}
                </div>
              </th>

              <th
                onClick={() => handleSortToggle('barsCount')}
                className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-200 transition-colors group"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>{t('results.statsTable.headers.repeats')}</span>
                  {renderSortIcon('barsCount')}
                </div>
              </th>

              <th
                onClick={() => handleSortToggle('barSize')}
                className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-200 transition-colors group"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>{t('results.statsTable.headers.sizeMm')}</span>
                  {renderSortIcon('barSize')}
                </div>
              </th>

              <th className="py-2.5 px-3 text-left">{t('results.statsTable.headers.pieces')}</th>

              <th
                onClick={() => handleSortToggle('efficiency')}
                className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-200 transition-colors group"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>{t('results.statsTable.headers.kimPct')}</span>
                  {renderSortIcon('efficiency')}
                </div>
              </th>

              <th
                onClick={() => handleSortToggle('offcuts')}
                title={getComparisonMetricHelp('offcuts', locale)}
                className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-200 transition-colors group"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>{t('results.statsTable.headers.offcutsMm')}</span>
                  {renderSortIcon('offcuts')}
                </div>
              </th>

              <th
                onClick={() => handleSortToggle('kerf')}
                title={getComparisonMetricHelp('kerf', locale)}
                className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-200 transition-colors group"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>{t('results.statsTable.headers.kerfMm')}</span>
                  {renderSortIcon('kerf')}
                </div>
              </th>

              <th
                onClick={() => handleSortToggle('waste')}
                title={getComparisonMetricHelp('waste', locale)}
                className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-200 transition-colors group"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>{t('results.statsTable.headers.wasteMm')}</span>
                  {renderSortIcon('waste')}
                </div>
              </th>

              <th
                onClick={() => handleSortToggle('reusable')}
                className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-200 transition-colors group"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>{t('results.statsTable.headers.reusableMm')}</span>
                  {renderSortIcon('reusable')}
                </div>
              </th>

              <th
                onClick={() => handleSortToggle('maxReusable')}
                title={getComparisonMetricHelp('maxReusable', locale)}
                className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-200 transition-colors group"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>{t('results.statsTable.headers.maxReusableMm')}</span>
                  {renderSortIcon('maxReusable')}
                </div>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {filteredAndSorted.length > 0 ? (
              filteredAndSorted.map((item) => {
                const { row } = item;
                const kimClass =
                  row.efficiency >= 98
                    ? 'text-emerald-700 font-bold'
                    : row.efficiency >= 92
                    ? 'text-amber-700 font-bold'
                    : 'text-rose-600 font-bold';

                const batchSize = groupSolutions ? solution.batchInfo?.batchSize : undefined;
                const split =
                  batchSize && batchSize >= 2
                    ? getBatchRowSplit(row.barsCount, batchSize)
                    : null;
                const showSingleBadge = split
                  ? split.batchCount === 0
                  : Boolean(row.isTailSingle);

                return (
                  <tr key={row.id} className="hover:bg-slate-50/90 transition-colors">
                    <td className="py-2 px-3 font-mono font-bold text-slate-900">
                      <div className="flex items-center gap-1.5">
                        <span>{t('calculation.remnants.sourceCard', { index: row.barIndex })}</span>
                        {showSingleBadge && (
                          <span className="bg-amber-100 text-amber-900 border border-amber-300 font-sans font-semibold px-1.5 py-0.2 rounded text-[10px]">
                            {t('results.output.card.singleBadge')}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-2 px-3 text-right font-mono font-bold text-blue-700 tabular-nums">
                      {split && split.batchCount > 0 && split.singleCount > 0
                        ? t('results.output.card.batchSplitBadge', {
                            total: row.barsCount,
                            batch: split.batchCount,
                            single: split.singleCount,
                          })
                        : `${row.barsCount} ${t('common.units.pcs')}`}
                    </td>

                    <td className="py-2 px-3 text-right font-mono font-semibold text-slate-800 tabular-nums">
                      {formatNumber(row.barSize, 0, locale)}
                    </td>

                    <td
                      className="py-2 px-3 font-mono text-[11px] text-slate-600 max-w-xs truncate"
                      title={item.piecesText}
                    >
                      {item.piecesText}
                    </td>

                    <td className={`py-2 px-3 text-right font-mono tabular-nums ${kimClass}`}>
                      {locale === 'ru' ? row.efficiency.toFixed(1) : formatNumber(row.efficiency, 1, locale)}%
                    </td>

                    <td
                      title={t('results.statsTable.offcutsCellTitle', {
                        trim: item.trimPerBar,
                        scrap: item.scrapPerBar,
                      })}
                      className={`py-2 px-3 text-right font-mono tabular-nums ${
                        item.offcutsDisplay > 0 ? 'text-rose-700 font-semibold' : 'text-slate-400'
                      }`}
                    >
                      {formatNumber(item.offcutsDisplay, 0, locale)}
                    </td>

                    <td
                      className={`py-2 px-3 text-right font-mono tabular-nums ${
                        item.kerfDisplay > 0 ? 'text-slate-700 font-medium' : 'text-slate-400'
                      }`}
                    >
                      {formatNumber(item.kerfDisplay, 0, locale)}
                    </td>

                    <td
                      className={`py-2 px-3 text-right font-mono tabular-nums ${
                        item.wasteDisplay > 0 ? 'text-slate-900 font-bold' : 'text-slate-400'
                      }`}
                    >
                      {formatNumber(item.wasteDisplay, 0, locale)}
                    </td>

                    <td
                      className={`py-2 px-3 text-right font-mono tabular-nums ${
                        item.reusableDisplay > 0 ? 'text-amber-700 font-bold' : 'text-slate-400'
                      }`}
                    >
                      {formatNumber(item.reusableDisplay, 0, locale)}
                    </td>

                    <td
                      className={`py-2 px-3 text-right font-mono tabular-nums ${
                        item.reusablePerBar > 0 ? 'text-amber-800 font-semibold' : 'text-slate-400'
                      }`}
                    >
                      {item.reusablePerBar > 0 ? formatNumber(item.reusablePerBar, 0, locale) : '—'}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={10} className="py-8 text-center text-slate-400 text-xs">
                  {t('results.statsTable.emptyFiltered')}
                </td>
              </tr>
            )}
          </tbody>

          {filteredAndSorted.length > 0 && (
            <tfoot>
              <tr className="bg-slate-900 text-white font-mono text-[11px] font-bold">
                <td className="py-2.5 px-3 font-sans">
                  {plural('results.statsTable.totalsLabel', totals.cardsCount)}
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums text-blue-300">
                  {formatNumber(totals.totalBars, 0, locale)} {t('common.units.pcs')}
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums text-slate-200">
                  {locale === 'ru'
                    ? (totals.totalStockMm / 1000).toFixed(2)
                    : formatMeters(totals.totalStockMm, 2, locale)}{' '}
                  {t('common.units.m')}
                </td>
                <td className="py-2.5 px-3 font-sans font-normal text-slate-400">
                  {t('results.statsTable.totalsNote')}
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums text-emerald-400">
                  {locale === 'ru'
                    ? totals.weightedKim.toFixed(2)
                    : formatNumber(totals.weightedKim, 2, locale)}
                  %
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums text-rose-300">
                  {formatNumber(totals.totalOffcutsMm, 0, locale)} {t('common.units.mm')}
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums text-slate-300">
                  {formatNumber(totals.totalKerfMm, 0, locale)} {t('common.units.mm')}
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums text-white">
                  {formatNumber(totals.totalWasteMm, 0, locale)} {t('common.units.mm')}
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums text-amber-300">
                  {formatNumber(totals.totalReusableMm, 0, locale)} {t('common.units.mm')}
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums text-amber-200">
                  {totals.maxReusableMm > 0
                    ? `${formatNumber(totals.maxReusableMm, 0, locale)} ${t('common.units.mm')}`
                    : '—'}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
};
