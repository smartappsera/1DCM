import React, { useState, useMemo, useEffect } from 'react';
import {
  FullOptimizationSolution,
  AppSettings,
  StockItem,
} from '../types/cutting';
import {
  Printer,
  FileSpreadsheet,
  Layers,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Table2,
  LayoutList,
  RotateCcw,
  Check,
} from 'lucide-react';
import { getPatternForLength } from '../utils/hatchPatterns';
import { formatHatchPatternName } from '../utils/engineMessages';
import { getRowWasteBreakdown, getSolutionWasteBreakdown } from '../utils/wasteBreakdown';
import { getBatchRowSplit } from '../utils/cutting/metrics';
import { CuttingStatsTable } from './CuttingStatsTable';
import { useI18n } from '../i18n';
import { formatMeters, formatNumber } from '../utils/numberFormat';
import { FORMULA_MULTIPLY_CHAR } from '../constants/defaultData';

interface SolutionOutputViewProps {
  solution: FullOptimizationSolution | null;
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  stockInput: StockItem[];
  onApplySettings: (newSettings: AppSettings) => void;
  onExportExcel: () => void;
  onPrint: () => void;
}

export const SolutionOutputView: React.FC<SolutionOutputViewProps> = ({
  solution,
  settings,
  setSettings,
  onExportExcel,
  onPrint,
}) => {
  const { t, plural, locale } = useI18n();
  const [isFormulaHelpOpen, setIsFormulaHelpOpen] = useState(false);
  const [highContrastMono, setHighContrastMono] = useState(false);
  const [selectedLengths, setSelectedLengths] = useState<Set<number>>(() => new Set());
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const handleToggleGraphics = (checked: boolean) => {
    setSettings((prev) => ({ ...prev, showGraphics: checked }));
  };

  const handleToggleGroupSolutions = (checked: boolean) => {
    setSettings((prev) => ({ ...prev, groupSolutions: checked }));
  };

  // Scale graphics relative to the actual max stock bar size USED in the solution
  const maxStockLength = useMemo(() => {
    if (!solution || solution.rows.length === 0) return 6000;
    return Math.max(...solution.rows.map((r) => r.barSize), 1000);
  }, [solution]);

  // Extract all unique piece lengths to deterministically assign patterns / colors
  const allUniquePieces = useMemo(() => {
    if (!solution) return [];
    const map = new Map<number, { length: number; color: string; mark?: string }>();
    solution.rows.forEach((r) => {
      r.pieces.forEach((p) => {
        if (!map.has(p.length)) {
          map.set(p.length, { length: p.length, color: p.color, mark: p.mark });
        }
      });
    });
    return Array.from(map.values()).sort((a, b) => b.length - a.length);
  }, [solution]);

  const allUniqueLengths = useMemo(() => {
    return allUniquePieces.map((p) => p.length);
  }, [allUniquePieces]);

  // Prune selected legend filters when solution changes
  useEffect(() => {
    setSelectedLengths((prev) => {
      if (prev.size === 0) return prev;
      const available = new Set(allUniqueLengths);
      const next = new Set<number>();
      prev.forEach((len) => {
        if (available.has(len)) next.add(len);
      });
      return next.size === prev.size ? prev : next;
    });
  }, [allUniqueLengths]);

  const toggleLegendLength = (length: number) => {
    setSelectedLengths((prev) => {
      const next = new Set(prev);
      if (next.has(length)) {
        next.delete(length);
      } else {
        next.add(length);
      }
      return next;
    });
  };

  // If groupSolutions is false, unroll rows so each individual bar is shown separately
  const displayedRows = useMemo(() => {
    if (!solution) return [];
    if (settings.groupSolutions !== false) {
      return solution.rows;
    }
    const expanded: typeof solution.rows = [];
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
  }, [solution, settings.groupSolutions]);

  // Apply multi-select legend filter
  const filteredRows = useMemo(() => {
    if (selectedLengths.size === 0) return displayedRows;
    return displayedRows.filter((row) =>
      row.pieces.some((p) => selectedLengths.has(p.length))
    );
  }, [displayedRows, selectedLengths]);

  const wasteBreakdown = useMemo(
    () => getSolutionWasteBreakdown(solution),
    [solution]
  );

  const formatSummaryMeters = (mm: number) =>
    locale === 'ru' ? (mm / 1000).toFixed(2) : formatMeters(mm, 2, locale);

  if (!solution || solution.rows.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center shadow-xs">
        <Layers className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-slate-800">{t('results.output.empty.title')}</h3>
        <p className="text-xs text-slate-500 mt-1">
          {t('results.output.empty.description')}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 1. ИТОГИ РАСКРОЯ - Непрокручиваемый (sticky) блок прямо под шапкой на всю ширину до правого края */}
      <div className="sticky -top-4 sm:-top-6 lg:-top-8 z-20 bg-slate-100/95 backdrop-blur-xs pt-1 pb-2">
        <div className="bg-slate-900 text-white rounded-xl p-4 sm:p-5 shadow-md border border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5">
              <span className="text-lg font-black tracking-tight text-white uppercase">
                {t('results.output.summary.heading')}
              </span>
              <span className="text-xs text-slate-400 font-mono">
                {t('results.output.summary.patternsLabel')}{' '}
                <strong className="text-slate-200">
                  {selectedLengths.size > 0
                    ? t('results.output.summary.filteredOfTotal', {
                        filtered: filteredRows.length,
                        total: displayedRows.length,
                      })
                    : displayedRows.length}
                </strong>
              </span>
            </div>
          </div>

          {/* 4 Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {/* 1. КИМ */}
            <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700/80">
              <span className="text-slate-400 block text-[11px] mb-1">
                {t('results.output.summary.kimLabel')}
              </span>
              <div className="flex items-baseline gap-2">
                <strong className="font-mono text-xl font-black text-emerald-400 tabular-nums">
                  {formatNumber(solution.overallKIM, 2, locale)}{t('common.units.percent')}
                </strong>
                <span className="text-[10px] text-slate-400 font-mono tabular-nums">
                  {plural('results.output.summary.barsUsed', solution.totalBarsUsed)}
                </span>
              </div>
            </div>

            {/* 2. Суммарная длина материала */}
            <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700/80">
              <span className="text-slate-400 block text-[11px] mb-1">
                {t('results.output.summary.totalMaterialLabel')}
              </span>
              <strong className="font-mono text-base text-blue-400 tabular-nums">
                {formatNumber(solution.totalStockLength, 0, locale)}{' '}
                <span className="text-xs font-normal text-slate-400">{t('common.units.mm')}</span>
              </strong>
              <span className="text-[10px] text-slate-400 block font-mono tabular-nums">
                ({formatSummaryMeters(solution.totalStockLength)} {t('common.units.m')})
              </span>
            </div>

            {/* 3. Деловой отход */}
            <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700/80">
              <span className="text-slate-400 block text-[11px] mb-1">
                {t('results.output.summary.reusableLabel')}
              </span>
              <strong className="font-mono text-base text-amber-400 tabular-nums">
                {formatNumber(solution.totalReusableLength, 0, locale)}{' '}
                <span className="text-xs font-normal text-slate-400">{t('common.units.mm')}</span>
              </strong>
              <span className="text-[10px] text-slate-400 block font-mono tabular-nums">
                ({formatSummaryMeters(solution.totalReusableLength)} {t('common.units.m')})
              </span>
            </div>

            {/* 4. Отход: Обрезки + Стружка */}
            <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700/80">
              <span className="text-slate-400 block text-[11px] mb-1">
                {t('results.output.summary.wasteLabel')}
              </span>
              <div className="flex items-baseline gap-2 flex-wrap">
                <strong className="font-mono text-base text-rose-400 tabular-nums">
                  {formatNumber(wasteBreakdown.totalWasteMm, 0, locale)}{' '}
                  <span className="text-xs font-normal text-slate-400">{t('common.units.mm')}</span>
                </strong>
                <span className="text-[10px] text-slate-400 font-mono tabular-nums">
                  ({formatSummaryMeters(wasteBreakdown.totalWasteMm)} {t('common.units.m')})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] font-mono mt-1 tabular-nums">
                <span className="text-rose-300">
                  {t('results.output.summary.offcutsLabel')}{' '}
                  <strong>{formatNumber(wasteBreakdown.offcutsMm, 0, locale)} {t('common.units.mm')}</strong>{' '}
                  <span className="text-slate-400">
                    ({formatSummaryMeters(wasteBreakdown.offcutsMm)} {t('common.units.m')})
                  </span>
                </span>
                <span className="text-slate-300">
                  {t('results.output.summary.kerfLabel')}{' '}
                  <strong>{formatNumber(wasteBreakdown.kerfMm, 0, locale)} {t('common.units.mm')}</strong>{' '}
                  <span className="text-slate-400">
                    ({formatSummaryMeters(wasteBreakdown.kerfMm)} {t('common.units.m')})
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Общий блок: Настройки отображения, легенда и пояснения - сразу за ИТОГАМИ */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs space-y-3">
        {/* Upper section: Настройки отображения + Режим просмотра + Кнопки действий */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-2.5">
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700">
            {/* View Mode Toggle: Карты | Таблица (без графики) */}
            <div className="flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>{t('results.output.controls.viewCards')}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white text-blue-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>{t('results.output.controls.viewTable')}</span>
              </button>
            </div>

            {viewMode === 'cards' && (
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={settings.showGraphics !== false}
                  onChange={(e) => handleToggleGraphics(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                />
                <span className="font-semibold text-slate-800">
                  {t('results.output.controls.showGraphics')}
                </span>
              </label>
            )}

            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={settings.groupSolutions !== false}
                onChange={(e) => handleToggleGroupSolutions(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 cursor-pointer"
              />
              <span>{t('results.output.controls.groupSolutions')}</span>
            </label>

            {viewMode === 'cards' && (
              <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700">
                <input
                  type="checkbox"
                  checked={highContrastMono}
                  onChange={(e) => setHighContrastMono(e.target.checked)}
                  className="w-4 h-4 rounded text-slate-900 cursor-pointer"
                />
                <span className="text-[11px] font-semibold text-slate-900">
                  {t('results.output.controls.bwPrintHatch')}
                </span>
              </label>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onExportExcel}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>{t('results.output.controls.exportExcel')}</span>
            </button>

            <button
              onClick={onPrint}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5 text-slate-600" />
              <span>{t('results.output.controls.print')}</span>
            </button>
          </div>
        </div>

        {/* Lower section: Интерактивная легенда цветов / штриховок (множественный выбор) + Сворачиваемая расшифровка формулы */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* B&W Hatch Pattern Legend */}
          {highContrastMono && allUniqueLengths.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                {t('results.output.legend.bwFilterLabel')}
              </span>
              {allUniqueLengths.map((len) => {
                const pat = getPatternForLength(len, allUniqueLengths);
                const isSelected = selectedLengths.has(len);
                const isDimmed = selectedLengths.size > 0 && !isSelected;

                return (
                  <button
                    key={len}
                    type="button"
                    onClick={() => toggleLegendLength(len)}
                    aria-pressed={isSelected}
                    title={
                      isSelected
                        ? t('results.output.legend.removePartTitle', { length: len })
                        : t('results.output.legend.showPartTitle', { length: len })
                    }
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-blue-50 border-blue-600 ring-2 ring-blue-500/30 text-blue-950 shadow-2xs'
                        : isDimmed
                        ? 'bg-slate-50 border-slate-200 opacity-50 hover:opacity-100'
                        : 'bg-slate-50 border-slate-200 hover:border-slate-400 hover:bg-white'
                    }`}
                  >
                    <span
                      style={{ ...pat.style, width: '26px', height: '14px' }}
                      className="border border-slate-700 rounded-2xs inline-block shrink-0 shadow-2xs"
                    />
                    <span className="font-mono font-bold text-slate-900">
                      {len} {t('common.units.mm')}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">({pat.shortSymbol})</span>
                    {isSelected && <Check className="w-3 h-3 text-blue-600 shrink-0" />}
                  </button>
                );
              })}

              {selectedLengths.size > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedLengths(new Set())}
                  className="flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{t('results.output.legend.resetCount', { count: selectedLengths.size })}</span>
                </button>
              )}
            </div>
          )}

          {/* Color Legend (Interactive Multi-Select Filter) */}
          {!highContrastMono && allUniquePieces.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className="text-[11px] font-bold text-slate-700 uppercase tracking-wider"
                title={t('results.output.legend.filterTooltip')}
              >
                {t('results.output.legend.colorFilterLabel')}
              </span>
              {allUniquePieces.map((piece) => {
                const isSelected = selectedLengths.has(piece.length);
                const isDimmed = selectedLengths.size > 0 && !isSelected;

                return (
                  <button
                    key={piece.length}
                    type="button"
                    onClick={() => toggleLegendLength(piece.length)}
                    aria-pressed={isSelected}
                    title={
                      isSelected
                        ? t('results.output.legend.removePartTitle', { length: piece.length })
                        : t('results.output.legend.showPartTitle', { length: piece.length })
                    }
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-blue-50 border-blue-600 ring-2 ring-blue-500/30 text-blue-950 shadow-2xs'
                        : isDimmed
                        ? 'bg-slate-50 border-slate-200 opacity-50 hover:opacity-100'
                        : 'bg-slate-50 border-slate-200 hover:border-slate-400 hover:bg-white'
                    }`}
                  >
                    <span
                      style={{ backgroundColor: piece.color }}
                      className="w-4 h-3.5 border border-slate-400 rounded-2xs inline-block shrink-0 shadow-2xs"
                    />
                    <span className="font-mono font-bold text-slate-900">
                      {piece.length} {t('common.units.mm')}
                    </span>
                    {piece.mark && (
                      <span className="text-[10px] text-blue-700 font-semibold font-mono">
                        ({piece.mark})
                      </span>
                    )}
                    {isSelected && <Check className="w-3 h-3 text-blue-600 shrink-0" />}
                  </button>
                );
              })}

              {selectedLengths.size > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedLengths(new Set())}
                  className="flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{t('results.output.legend.resetCount', { count: selectedLengths.size })}</span>
                </button>
              )}
            </div>
          )}

          {/* Spoiler toggle button for formula explanation */}
          <button
            type="button"
            onClick={() => setIsFormulaHelpOpen(!isFormulaHelpOpen)}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors ml-auto cursor-pointer whitespace-nowrap shrink-0"
          >
            <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
            <span>{t('results.output.formulaHelp.toggle')}</span>
            {isFormulaHelpOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Collapsible formula explanation panel */}
        {isFormulaHelpOpen && (
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-2 animate-in fade-in duration-150">
            <div className="font-bold text-slate-900 text-xs flex flex-wrap items-center gap-2">
              <span>{t('results.output.formulaHelp.principleLabel')}</span>
              <span className="font-mono bg-white px-2.5 py-1 rounded border border-blue-300 text-blue-900 font-bold shadow-2xs">
                {t('results.output.formulaHelp.exampleFormula')}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 text-[11px] text-slate-700 pt-1">
              <div className="bg-white p-2.5 rounded border border-slate-200 shadow-2xs">
                <strong className="font-mono text-blue-700 block mb-0.5">
                  {t('results.output.formulaHelp.cards.barsCount.title')}
                </strong>
                {t('results.output.formulaHelp.cards.barsCount.desc')}
              </div>
              <div className="bg-white p-2.5 rounded border border-slate-200 shadow-2xs">
                <strong className="font-mono text-blue-700 block mb-0.5">
                  {t('results.output.formulaHelp.cards.trim.title')}
                </strong>
                {t('results.output.formulaHelp.cards.trim.descPrefix')}
                <code>[]</code>
                {t('results.output.formulaHelp.cards.trim.descSuffix')}
              </div>
              <div className="bg-white p-2.5 rounded border border-slate-200 shadow-2xs">
                <strong className="font-mono text-blue-700 block mb-0.5">
                  {t('results.output.formulaHelp.cards.pieces.title')}
                </strong>
                {t('results.output.formulaHelp.cards.pieces.desc')}
              </div>
              <div className="bg-white p-2.5 rounded border border-slate-200 shadow-2xs">
                <strong className="font-mono text-blue-700 block mb-0.5">
                  {t('results.output.formulaHelp.cards.reusable.title')}
                </strong>
                {t('results.output.formulaHelp.cards.reusable.descPrefix')}
                <code>!</code>
                {t('results.output.formulaHelp.cards.reusable.descMiddle')}
                <code>!&lt;&gt;</code>
                {t('results.output.formulaHelp.cards.reusable.descSuffix')}
              </div>
              <div className="bg-white p-2.5 rounded border border-slate-200 shadow-2xs">
                <strong className="font-mono text-blue-700 block mb-0.5">
                  {t('results.output.formulaHelp.cards.waste.title')}
                </strong>
                {t('results.output.formulaHelp.cards.waste.desc')}
              </div>
              <div className="bg-white p-2.5 rounded border border-slate-200 shadow-2xs">
                <strong className="font-mono text-blue-700 block mb-0.5">
                  {t('results.output.formulaHelp.cards.stockLength.title')}
                </strong>
                {t('results.output.formulaHelp.cards.stockLength.desc')}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Сводка пакетного раскроя */}
      {solution.batchInfo && (() => {
        const { batchSize, batchBarsUsed, tailBarsUsed, nonMultipleDetails } = solution.batchInfo;
        const packagesCount = Math.floor(batchBarsUsed / batchSize);
        return (
          <div className="bg-blue-50/90 border border-blue-200 rounded-xl px-4 py-2.5 text-xs text-blue-950 flex items-center gap-2 shadow-2xs">
            <Layers className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              {tailBarsUsed > 0 || nonMultipleDetails.length > 0 ? (
                <>
                  <strong>{t('results.output.batch.title', { size: batchSize })}</strong>{' '}
                  {t('results.output.batch.mixedSummary', {
                    barsInBatch: plural('results.output.batch.barsInBatch', batchBarsUsed),
                    packagesParen: plural('results.output.batch.packagesParen', packagesCount),
                    tailSingle: t('results.output.batch.tailSingle', { count: tailBarsUsed }),
                  })}
                  {nonMultipleDetails.length > 0 && (
                    <>
                      {' '}
                      {t('results.output.batch.nonMultipleWrapper', {
                        size: batchSize,
                        details: nonMultipleDetails
                          .map((d) =>
                            t('results.output.batch.nonMultipleItem', {
                              length: d.length,
                              quantity: d.quantity,
                              tailQuantity: d.tailQuantity,
                            })
                          )
                          .join(', '),
                      })}
                    </>
                  )}
                </>
              ) : (
                <>
                  <strong>{t('results.output.batch.title', { size: batchSize })}</strong>{' '}
                  {t('results.output.batch.allBatchSummary', {
                    bars: plural('results.output.batch.barsWord', batchBarsUsed),
                    packages: plural('results.output.batch.packagesWord', packagesCount),
                  })}
                </>
              )}
            </span>
          </div>
        );
      })()}

      {/* 3. ТАБЛИЦА СТАТИСТИКИ (без графики) ИЛИ ДЕТАЛИЗИРОВАННЫЕ КАРТЫ РАСКРОЯ */}
      {viewMode === 'table' ? (
        <CuttingStatsTable
          solution={solution}
          groupSolutions={settings.groupSolutions !== false}
          selectedPieceLengths={selectedLengths}
        />
      ) : (
        <div className="space-y-4">
          {filteredRows.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-2">
              <p className="text-xs text-slate-600 font-medium">
                {t('results.output.emptyFiltered.message')}
              </p>
              <button
                type="button"
                onClick={() => setSelectedLengths(new Set())}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('results.output.emptyFiltered.resetButton')}</span>
              </button>
            </div>
          ) : (
            filteredRows.map((row) => {
              // Proportional width relative to maximum stock length from «Есть»
              const barWidthPercent = (row.barSize / maxStockLength) * 100;
              const wb = getRowWasteBreakdown(row);

              // Visual bar graphic stretching to full available width of row 2
              const renderGraphicBar = () => (
                <div
                  style={{ width: `${barWidthPercent}%` }}
                  className="min-w-[280px] max-w-full"
                >
                  <div
                    className={`h-11 rounded-lg overflow-hidden flex items-stretch border relative shadow-inner w-full ${
                      highContrastMono
                        ? 'border-2 border-black bg-white'
                        : 'border-slate-400 bg-slate-100'
                    }`}
                  >
                    {/* Trim start with black fill and 10px solid border */}
                    {settings.edgeTrim > 0 && (
                      <div
                        style={{ width: `${Math.max(1.5, (settings.edgeTrim / row.barSize) * 100)}%` }}
                        title={t('results.output.card.trimTitle', { mm: settings.edgeTrim })}
                        className="bg-black text-white border-r-[10px] border-black flex items-center justify-center text-[10px] font-mono font-bold select-none shrink-0 min-w-[16px]"
                      >
                        {t('results.output.card.trimMarker')}
                      </div>
                    )}

                    {/* Pieces on bar with BOLD DASHED line separator (kerf cut) */}
                    {(() => {
                      const hasRemainder = ((row.reusableRemnant || 0) + (row.scrapRemnant || 0)) > 0;
                      const totalPartsLen = row.layoutItems
                        .filter((item) => !item.isTrim && !item.isWaste)
                        .reduce((sum, item) => sum + item.length, 0);
                      const scaleFactor =
                        !hasRemainder && totalPartsLen > 0
                          ? (row.barSize - (settings.edgeTrim || 0)) / totalPartsLen
                          : 1;

                      return row.layoutItems
                        .filter((item) => !item.isTrim && !item.isWaste)
                        .map((item) => {
                          const pieceWidthPercent = ((item.length * scaleFactor) / row.barSize) * 100;
                          const hatchPattern = getPatternForLength(item.length, allUniqueLengths);

                          const pieceStyle: React.CSSProperties = highContrastMono
                            ? {
                                width: `${pieceWidthPercent}%`,
                                ...hatchPattern.style,
                              }
                            : {
                                width: `${pieceWidthPercent}%`,
                                backgroundColor: item.color,
                              };

                          const borderStyle = highContrastMono
                            ? 'border-r-[2.5px] border-dashed border-black'
                            : 'border-r-[2px] border-dashed border-slate-900';

                          return (
                            <div
                              key={item.id}
                              style={pieceStyle}
                              title={`${t('results.output.card.pieceTitle', { length: item.length })}${
                                highContrastMono ? ` (${formatHatchPatternName(hatchPattern.id, t)})` : ''
                              }`}
                              className={`h-full flex items-center justify-center font-mono font-bold select-none transition-transform hover:brightness-105 px-0.5 shrink-0 ${borderStyle}`}
                            >
                              {pieceWidthPercent > 3.5 && (
                                <span
                                  className={
                                    highContrastMono
                                      ? 'bg-white/95 text-black px-1 py-0.2 rounded border border-black text-[11px] font-mono font-black shadow-xs'
                                      : 'text-slate-950 font-bold text-xs truncate drop-shadow-2xs'
                                  }
                                >
                                  {item.length}
                                </span>
                              )}
                            </div>
                          );
                        });
                    })()}

                    {/* Waste / Remnant stretches to 100% of the bar with flex-1 */}
                    {((row.reusableRemnant || 0) + (row.scrapRemnant || 0)) > 0 && (
                      <div
                        title={
                          row.isReusable
                            ? t('results.output.card.reusableTitle', { length: row.reusableRemnant })
                            : t('results.output.card.scrapTitle', { length: row.scrapRemnant })
                        }
                        className={`h-full flex-1 flex items-center justify-center font-mono font-bold text-xs select-none px-2 min-w-[20px] truncate ${
                          row.isReusable
                            ? highContrastMono
                              ? 'bg-white border-2 border-dashed border-black text-black font-black'
                              : 'bg-amber-100 text-amber-900 border-l-2 border-amber-400'
                            : highContrastMono
                            ? 'bg-slate-300 text-slate-800 border-l border-black'
                            : 'bg-slate-200 text-slate-600 border-l border-slate-400'
                        }`}
                      >
                        {((row.reusableRemnant || 0) + (row.scrapRemnant || 0)) >= 10 && (
                          <span className="truncate">
                            {row.isReusable
                              ? t('engine.mark.patternReusable', { length: row.reusableRemnant })
                              : t('results.output.card.scrapRemainder', { length: row.scrapRemnant })}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Dimension scale label below bar */}
                  <div className="flex justify-between items-center text-[10px] font-mono text-slate-400 mt-1 px-1">
                    <span className="font-semibold text-slate-600">0 {t('common.units.mm')}</span>
                    <span>
                      {row.barSize} {t('common.units.mm')}
                    </span>
                  </div>
                </div>
              );

              return (
                <div
                  key={row.id}
                  className="bg-white rounded-xl border border-slate-300 p-4 shadow-2xs hover:border-slate-400 transition-colors break-inside-avoid space-y-3"
                >
                  {/* ROW 1: Badges on left, ДЕЛОВОЙ and ОБРЕЗКИ / СТРУЖКА at the far right end */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                    {/* Left section: Карта №, Количество, Длина, КИМ, Математическая запись */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bg-slate-900 text-white font-mono font-bold px-2 py-0.5 rounded text-xs">
                        {t('calculation.remnants.sourceCard', { index: row.barIndex })}
                      </span>
                      {(() => {
                        const batchSize =
                          settings.groupSolutions !== false
                            ? solution.batchInfo?.batchSize
                            : undefined;
                        const split =
                          batchSize && batchSize >= 2
                            ? getBatchRowSplit(row.barsCount, batchSize)
                            : null;
                        const showSingleBadge = split
                          ? split.batchCount === 0
                          : Boolean(row.isTailSingle);
                        return (
                          <>
                            <span className="bg-blue-100 text-blue-900 font-mono font-bold px-2 py-0.5 rounded text-xs">
                              {split && split.batchCount > 0 && split.singleCount > 0
                                ? t('results.output.card.batchSplitBadge', {
                                    total: row.barsCount,
                                    batch: split.batchCount,
                                    single: split.singleCount,
                                  })
                                : `${row.barsCount} ${t('common.units.pcs')}`}
                            </span>
                            {showSingleBadge && (
                              <span className="bg-amber-100 text-amber-900 border border-amber-300 font-semibold px-2 py-0.5 rounded text-[11px]">
                                {t('results.output.card.singleBadge')}
                              </span>
                            )}
                          </>
                        );
                      })()}
                      <span className="text-slate-400">·</span>
                      <span className="font-bold text-slate-800 font-mono text-xs">
                        {row.barSize} {t('common.units.mm')}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-600 text-xs">
                        {t('results.output.card.kimLabel')}{' '}
                        <strong className="text-blue-700 font-mono font-bold">
                          {row.efficiency}%
                        </strong>
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono text-xs font-semibold text-slate-900 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded">
                        {row.formula}
                      </span>
                    </div>

                    {/* Right section (end of row): ДЕЛОВОЙ, ОБРЕЗКИ, СТРУЖКА */}
                    <div className="flex flex-wrap items-center gap-1.5 ml-auto shrink-0">
                      {/* Деловой остаток */}
                      <span
                        className={`font-mono text-xs font-bold px-2 py-0.5 rounded tabular-nums ${
                          row.isReusable && (row.reusableRemnant || 0) > 0
                            ? 'bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs'
                            : 'bg-slate-100 text-slate-400 border border-slate-200'
                        }`}
                      >
                        {t('results.output.card.reusableBadgeLabel')}{' '}
                        {row.isReusable && row.reusableRemnant
                          ? `${row.reusableRemnant} ${t('common.units.mm')}`
                          : `0 ${t('common.units.mm')}`}
                      </span>

                      {/* Обрезки (торцовка + неделовой остаток) */}
                      <span
                        title={t('results.output.card.offcutsTitle', {
                          trim: wb.trimMm,
                          scrap: wb.scrapMm,
                          waste: wb.totalWasteMm,
                        })}
                        className={`font-mono text-xs font-bold px-2 py-0.5 rounded tabular-nums ${
                          wb.offcutsMm > 0
                            ? 'bg-rose-50 text-rose-700 border border-rose-200 shadow-2xs'
                            : 'bg-slate-100 text-slate-400 border border-slate-200'
                        }`}
                      >
                        {t('results.output.card.offcutsBadgeLabel')} {wb.offcutsMm} {t('common.units.mm')}
                      </span>

                      {/* Стружка (потери на рез) */}
                      <span
                        title={t('results.output.card.kerfTitle', { waste: wb.totalWasteMm })}
                        className={`font-mono text-xs font-bold px-2 py-0.5 rounded tabular-nums ${
                          wb.kerfMm > 0
                            ? 'bg-slate-100 text-slate-700 border border-slate-300 shadow-2xs'
                            : 'bg-slate-100 text-slate-400 border border-slate-200'
                        }`}
                      >
                        {t('results.output.card.kerfBadgeLabel')} {wb.kerfMm} {t('common.units.mm')}
                      </span>
                    </div>
                  </div>

                  {/* ROW 2: Proportional Graphic Bar across full width */}
                  {settings.showGraphics !== false && (
                    <div className="pt-1">{renderGraphicBar()}</div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

