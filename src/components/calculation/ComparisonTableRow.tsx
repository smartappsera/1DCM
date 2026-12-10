import React from 'react';
import {
  AlertTriangle,
  Check,
  CopyCheck,
  Zap,
} from 'lucide-react';
import { StockItem } from '../../types/cutting';
import {
  clampFillControlThreshold,
  formatCuttingIndexRowTooltip,
  formatUnplacedDeficitTooltip,
  getComparisonMetricHelp,
} from '../../constants/cuttingHelp';
import { getPrimaryStandardSize } from '../../utils/cuttingEngine';
import {
  formatDelta,
  formatMeters,
  formatNumber,
  roundToDecimals,
} from '../../utils/numberFormat';
import {
  formatCalculationRunDisplay,
  formatPrimaryStandardSize,
} from '../../utils/engineMessages';
import { useI18n } from '../../i18n';
import {
  getCardsTheme,
  getDeltaTheme,
  getKerfTheme,
  getKimTheme,
  getMaxOffcutTheme,
  getOffcutsTheme,
  getRemnantTheme,
  getReusableModeLabel,
  getRunMetricValues,
  getSpeedLabel,
  getSpentTheme,
  getStrategyBadge,
  getStrategyLabel,
  getWasteTheme,
} from './comparisonMetrics';
import {
  CalculationRun,
  ColumnThemeRanges,
  ComparisonColumnKey,
  RunMetricValues,
} from './types';

export interface ComparisonTableRowProps {
  run: CalculationRun;
  isActive: boolean;
  isHighlighted: boolean;
  isBestIndex: boolean;
  effectiveDisplayMode: 'absolute' | 'delta';
  activeRunMetrics: RunMetricValues | null;
  mappedStockItems: StockItem[];
  liveTargetRemnantMinLength: number;
  columnThemeRanges: ColumnThemeRanges;
  visibleColSet: Set<ComparisonColumnKey>;
  rowRef: (el: HTMLTableRowElement | null) => void;
  onSelectRun: (run: CalculationRun) => void;
  onOpenDeficitModal: (run: CalculationRun) => void;
}

export const ComparisonTableRow: React.FC<ComparisonTableRowProps> = ({
  run: r,
  isActive,
  isHighlighted,
  isBestIndex,
  effectiveDisplayMode,
  activeRunMetrics,
  mappedStockItems,
  liveTargetRemnantMinLength,
  columnThemeRanges,
  visibleColSet,
  rowRef,
  onSelectRun,
  onOpenDeficitModal,
}) => {
  const { t, locale } = useI18n();

  const isBaseline = Boolean(r.isBaseline || r.index <= 0);
  const hasUnplaced = Boolean(
    !isBaseline &&
    r.solution.unplacedDemand &&
    r.solution.unplacedDemand.some((u) => u.quantity > 0)
  );
  const unplacedCount = r.solution.unplacedDemand
    ? r.solution.unplacedDemand.reduce((sum, u) => sum + (u.quantity || 0), 0)
    : 0;
  const metrics = getRunMetricValues(r, mappedStockItems, liveTargetRemnantMinLength);
  const {
    cuttingIndexInfo,
    cuttingIndexScale,
    kim,
    netKim,
    cards,
    spentMm,
    reusableMm,
    maxRemnantMm,
    offcutsMm,
    maxOffcutMm,
    kerfMm,
    wasteMm,
  } = metrics;

  const baseMetrics =
    effectiveDisplayMode === 'delta' && activeRunMetrics && !isActive
      ? activeRunMetrics
      : null;
  const showDelta = Boolean(baseMetrics);

  const kimTheme = getKimTheme(kim, hasUnplaced);
  const netKimTheme = getKimTheme(netKim, hasUnplaced);
  const remnantTheme = getRemnantTheme(reusableMm, hasUnplaced);
  const spentMeters = Number((spentMm / 1000).toFixed(2));
  const offcutsMeters = Number((offcutsMm / 1000).toFixed(2));
  const kerfMeters = Number((kerfMm / 1000).toFixed(2));
  const wasteMeters = Number((wasteMm / 1000).toFixed(2));
  const maxOffcutMeters = Number((maxOffcutMm / 1000).toFixed(2));
  const stdInfo = getPrimaryStandardSize(r.solution);
  const stdLabel = formatPrimaryStandardSize(stdInfo.sizeCode, t);
  const runDisp = formatCalculationRunDisplay(r, t, locale);
  const alsoFoundList = runDisp.alsoFoundLabels;
  const alsoFoundTooltip =
    alsoFoundList.length > 0
      ? t('engine.status.alsoFoundWithPrefix', {
          list: alsoFoundList.join('; '),
        })
      : undefined;

  return (
    <tr
      ref={rowRef}
      onClick={() => onSelectRun(r)}
      className={`border-b border-slate-100 transition-all duration-200 cursor-pointer whitespace-nowrap h-10 ${
        isHighlighted
          ? 'bg-amber-100 ring-2 ring-amber-400 font-bold'
          : [
              isBaseline
                ? 'bg-slate-50/70 hover:bg-slate-100/80 border-slate-200 text-slate-800'
                : !hasUnplaced && isBestIndex
                ? 'bg-emerald-50/70 hover:bg-emerald-100/70 text-slate-900'
                : 'hover:bg-slate-50 text-slate-800',
              isActive
                ? 'bg-linear-to-r from-blue-500/[0.08] to-transparent [&>td:first-child]:shadow-[inset_3px_0_0_#2563eb]'
                : '',
            ].join(' ')
      }`}
    >
      {visibleColSet.has('index') && (
        <td className="py-2 px-2.5 whitespace-nowrap">
          <div className="flex items-center gap-2 whitespace-nowrap">
            {hasUnplaced ? (
              <div
                className="flex items-center text-rose-600 shrink-0 cursor-help"
                title={formatUnplacedDeficitTooltip(unplacedCount, locale)}
              >
                <AlertTriangle className="w-4 h-4 fill-rose-100 text-rose-600 shrink-0" />
              </div>
            ) : (
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  isActive
                    ? 'bg-blue-600 ring-2 ring-blue-300'
                    : isBaseline
                    ? 'bg-slate-400 ring-1 ring-slate-300'
                    : 'bg-slate-300'
                }`}
              />
            )}
            <span className={`font-semibold ${isActive ? 'text-blue-950' : isBaseline ? 'text-slate-800' : 'text-slate-900'}`}>
              {runDisp.title}
            </span>
            {alsoFoundList.length > 0 && (
              <span
                className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[9.5px] font-bold cursor-help shrink-0"
                title={alsoFoundTooltip}
              >
                <CopyCheck className="w-2.5 h-2.5 shrink-0" />
                <span>+{alsoFoundList.length}</span>
              </span>
            )}
          </div>
        </td>
      )}

      {visibleColSet.has('standardSize') && (
        <td className="py-2 px-2.5 text-[11px] whitespace-nowrap">
          <span
            className={`px-1.5 py-0.5 rounded text-[10.5px] font-bold border ${
              stdInfo.primarySize === 12000
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
          >
            {stdLabel}
          </span>
        </td>
      )}

      {visibleColSet.has('strategy') && (
        <td className="py-2 px-2.5 text-[11px] whitespace-nowrap">
          <span className="font-medium text-slate-800">
            {isBaseline
              ? t('engine.strategy.sequential')
              : getStrategyLabel(r.settings.optimizationGoal, locale)}
          </span>
        </td>
      )}

      {visibleColSet.has('comments') && (
        <td className="py-2 px-2.5 text-[11px] whitespace-nowrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {isBaseline && (
              <>
                <span className="text-[9.5px] font-bold text-slate-600 bg-slate-200/90 px-1.5 py-0.2 rounded border border-slate-300">
                  {t('calculation.table.baselineBadge')}
                </span>
                <span
                  className="text-[9.5px] font-semibold px-1.5 py-0.2 rounded border bg-slate-100 text-slate-600 border-slate-300"
                  title={t('calculation.table.noOptimizationTitle')}
                >
                  {t('calculation.table.noOptimizationBadge')}
                </span>
              </>
            )}
            {!isBaseline && runDisp.badge && (
              <span
                className={`text-[9.5px] font-semibold px-1.5 py-0.2 rounded border ${
                  runDisp.isStopped
                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                    : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                }`}
                title={runDisp.badge}
              >
                {runDisp.badge}
              </span>
            )}
            {!isBaseline && !runDisp.badge && (() => {
              const badge = getStrategyBadge(r.settings.optimizationGoal, r.settings, locale);
              if (!badge) return null;
              return (
                <span
                  className={`text-[9.5px] font-semibold px-1.5 py-0.2 rounded border ${badge.color}`}
                >
                  {badge.icon} {badge.label}
                </span>
              );
            })()}
            {alsoFoundList.length > 0 && (
              <span
                className="inline-flex items-center gap-1 text-[9.5px] font-semibold px-1.5 py-0.2 rounded border bg-slate-100 text-slate-700 border-slate-300 cursor-help"
                title={alsoFoundTooltip}
              >
                <CopyCheck className="w-3 h-3 text-blue-600 shrink-0" />
                <span>{t('calculation.table.duplicatesBadge', { count: alsoFoundList.length })}</span>
              </span>
            )}
            {hasUnplaced && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenDeficitModal(r);
                }}
                title={t('calculation.table.deficitButtonTitle')}
                className="text-[10px] text-rose-700 font-bold bg-rose-50 hover:bg-rose-100 px-1.5 py-0.2 rounded border border-rose-300 transition-colors cursor-pointer flex items-center gap-0.5"
              >
                <Zap className="w-2.5 h-2.5 text-rose-600" />
                <span>{t('calculation.table.deficitBadge', { count: unplacedCount })}</span>
              </button>
            )}
            {!isBaseline &&
              runDisp.note &&
              !runDisp.hideRedundantNote && (
                <span className="text-[11px] text-slate-600 font-normal">
                  {runDisp.note}
                </span>
              )}
            {r.settings.orderComment && (
              <span className="text-[11px] text-slate-600 font-normal">
                {r.settings.orderComment}
              </span>
            )}
            {!isBaseline &&
              !runDisp.badge &&
              !runDisp.note &&
              !getStrategyBadge(r.settings.optimizationGoal, r.settings, locale) &&
              alsoFoundList.length === 0 &&
              !hasUnplaced &&
              !r.settings.orderComment && (
                <span className="text-slate-400 font-normal">—</span>
              )}
          </div>
        </td>
      )}

      {visibleColSet.has('speed') && (
        <td className="py-2 px-2.5 text-[11px] whitespace-nowrap text-slate-600">
          {isBaseline ? (
            <span className="text-slate-400 font-medium">—</span>
          ) : (
            getSpeedLabel(r.settings.searchSpeed, locale)
          )}
        </td>
      )}

      {visibleColSet.has('multiThread') && (
        <td className="py-2 px-2.5 text-[11px] whitespace-nowrap">
          {isBaseline ? (
            <span className="text-slate-400 font-normal">—</span>
          ) : r.settings.multiThreadEnabled ? (
            <span className="text-blue-700 font-semibold">
              {t('calculation.values.yes')}
              {(r.solution.telemetry?.workerThreadCount ?? 1) > 1
                ? t('calculation.table.threadsShort', {
                    count: r.solution.telemetry?.workerThreadCount ?? 1,
                  })
                : ''}
            </span>
          ) : (
            <span className="text-slate-400 font-normal">{t('calculation.values.no')}</span>
          )}
        </td>
      )}

      {visibleColSet.has('exactSolver') && (
        <td className="py-2 px-2.5 text-[11px] whitespace-nowrap">
          {isBaseline ? (
            <span className="text-slate-400 font-normal">—</span>
          ) : r.settings.searchSpeed === 'exact' ||
            r.settings.exactSolverEnabled ? (
            <span className="text-blue-700 font-semibold">{t('calculation.values.yes')}</span>
          ) : (
            <span className="text-slate-400 font-normal">{t('calculation.values.no')}</span>
          )}
        </td>
      )}

      {visibleColSet.has('prioritizeRemnants') && (
        <td className="py-2 px-2.5 text-[11px] whitespace-nowrap">
          {isBaseline ? (
            <span className="text-slate-400 font-normal">—</span>
          ) : r.settings.prioritizeRemnants ? (
            <span className="text-blue-700 font-semibold">{t('calculation.values.yes')}</span>
          ) : (
            <span className="text-slate-400 font-normal">{t('calculation.values.no')}</span>
          )}
        </td>
      )}

      {visibleColSet.has('remnantMinFill') && (
        <td className="py-2 px-2.5 text-[11px] whitespace-nowrap font-mono">
          {isBaseline ? (
            <span className="text-slate-400 font-normal">—</span>
          ) : r.settings.prioritizeRemnants ? (
            <span className="text-blue-800 font-medium">
              {r.settings.remnantMinFillPct ??
                r.settings.targetRemnantKIM ??
                75}
              %
            </span>
          ) : (
            <span className="text-slate-400 font-normal font-sans">—</span>
          )}
        </td>
      )}

      {visibleColSet.has('shapeRemnants') && (
        <td className="py-2 px-2.5 text-[11px] whitespace-nowrap font-mono">
          {isBaseline ? (
            <span className="text-slate-400 font-normal">—</span>
          ) : r.settings.shapeRemnantsInSearch ? (
            <span className="text-blue-800 font-medium">
              {r.settings.shapeRemnantsThresholdPct ?? 50}%
            </span>
          ) : (
            <span className="text-slate-400 font-normal font-sans">{t('calculation.values.no')}</span>
          )}
        </td>
      )}

      {visibleColSet.has('bladeWidth') && (
        <td className="py-2 px-2.5 text-[11px] text-right whitespace-nowrap font-mono text-slate-700 tabular-nums">
          {r.settings.bladeWidth} {t('common.units.mm')}
        </td>
      )}

      {visibleColSet.has('edgeTrim') && (
        <td className="py-2 px-2.5 text-[11px] text-right whitespace-nowrap font-mono text-slate-700 tabular-nums">
          {r.settings.edgeTrim || 0} {t('common.units.mm')}
        </td>
      )}

      {visibleColSet.has('reusableMin') && (
        <td className="py-2 px-2.5 text-[11px] text-right whitespace-nowrap font-mono text-slate-700 tabular-nums">
          {r.settings.reusableRemnantMin} {t('common.units.mm')}
        </td>
      )}

      {visibleColSet.has('reusableMode') && (
        <td className="py-2 px-2.5 text-[11px] whitespace-nowrap text-slate-600">
          {isBaseline ? (
            <span className="text-slate-400 font-normal">—</span>
          ) : (
            getReusableModeLabel(r.settings.reusableRemnantMode, t)
          )}
        </td>
      )}

      {visibleColSet.has('dualProfile') && (
        <td className="py-2 px-2.5 text-[11px] whitespace-nowrap">
          {r.settings.dualProfileCut ? (
            <span className="text-blue-700 font-semibold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
              {t('calculation.values.yes')}
            </span>
          ) : (
            <span className="text-slate-400 font-normal">{t('calculation.values.no')}</span>
          )}
        </td>
      )}

      {visibleColSet.has('batchSize') && (
        <td className="py-2 px-2.5 text-[11px] whitespace-nowrap font-mono">
          {r.settings.dualProfileCut ? (
            <span className="text-slate-700 font-medium">
              {r.solution.batchInfo?.batchSize ?? r.settings.batchSizeN ?? 2} {t('common.units.pcs')}
            </span>
          ) : (
            <span className="text-slate-400 font-normal font-sans">—</span>
          )}
        </td>
      )}

      {visibleColSet.has('fillControl') && (
        <td className="py-2 px-2.5 text-[11px] whitespace-nowrap font-mono">
          {r.settings.dualProfileCut && r.settings.fillControlEnabled ? (
            <span className="text-blue-800 font-medium">
              {clampFillControlThreshold(r.settings.fillControlThreshold)}%
            </span>
          ) : (
            <span className="text-slate-400 font-normal">—</span>
          )}
        </td>
      )}

      {visibleColSet.has('groupSolutions') && (
        <td className="py-2 px-2.5 text-[11px] whitespace-nowrap">
          {r.settings.groupSolutions !== false ? (
            <span className="text-slate-700 font-medium">{t('calculation.values.yes')}</span>
          ) : (
            <span className="text-slate-400 font-normal">{t('calculation.values.no')}</span>
          )}
        </td>
      )}

      {visibleColSet.has('cuttingIndex') && (() => {
        if (showDelta && baseMetrics) {
          const deltaVal =
            roundToDecimals(cuttingIndexScale, 0) -
            roundToDecimals(baseMetrics.cuttingIndexScale, 0);
          const formatted = formatDelta(deltaVal, 0, locale);
          return (
            <td
              title={formatCuttingIndexRowTooltip(
                cuttingIndexInfo.cuttingIndex,
                cuttingIndexInfo.cuttingIndexMaterial,
                cuttingIndexInfo.cuttingIndexSetup,
                locale
              )}
              className={`py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap ${getDeltaTheme(
                deltaVal,
                true,
                formatted.isZero,
                hasUnplaced
              )}`}
            >
              {formatted.text}
            </td>
          );
        }
        return (
          <td
            title={formatCuttingIndexRowTooltip(
              cuttingIndexInfo.cuttingIndex,
              cuttingIndexInfo.cuttingIndexMaterial,
              cuttingIndexInfo.cuttingIndexSetup,
              locale
            )}
            className={`py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap ${
              hasUnplaced
                ? 'text-slate-400 font-normal'
                : isBestIndex
                ? 'text-emerald-700 font-extrabold'
                : 'text-slate-800 font-semibold'
            }`}
          >
            {isBestIndex && !hasUnplaced
              ? `★ ${formatNumber(cuttingIndexScale, 0, locale)}`
              : formatNumber(cuttingIndexScale, 0, locale)}
          </td>
        );
      })()}

      {visibleColSet.has('kim') && (() => {
        if (showDelta && baseMetrics) {
          const deltaVal =
            roundToDecimals(kim, 2) - roundToDecimals(baseMetrics.kim, 2);
          const formatted = formatDelta(deltaVal, 2, locale, t('calculation.units.ppSuffix'));
          return (
            <td
              title={getComparisonMetricHelp('kim', locale)}
              className={`py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap ${getDeltaTheme(
                deltaVal,
                true,
                formatted.isZero,
                hasUnplaced
              )}`}
            >
              {formatted.text}
            </td>
          );
        }
        return (
          <td
            title={getComparisonMetricHelp('kim', locale)}
            className={`py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap ${kimTheme.tableText}`}
          >
            {formatNumber(kim, 2, locale)}%
          </td>
        );
      })()}

      {visibleColSet.has('netKim') && (() => {
        if (showDelta && baseMetrics) {
          const deltaVal =
            roundToDecimals(netKim, 2) - roundToDecimals(baseMetrics.netKim, 2);
          const formatted = formatDelta(deltaVal, 2, locale, t('calculation.units.ppSuffix'));
          return (
            <td
              title={getComparisonMetricHelp('netKim', locale)}
              className={`py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap ${getDeltaTheme(
                deltaVal,
                true,
                formatted.isZero,
                hasUnplaced
              )}`}
            >
              {formatted.text}
            </td>
          );
        }
        return (
          <td
            title={getComparisonMetricHelp('netKim', locale)}
            className={`py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap ${netKimTheme.tableText}`}
          >
            {formatNumber(netKim, 2, locale)}%
          </td>
        );
      })()}

      {visibleColSet.has('cards') && (() => {
        if (showDelta && baseMetrics) {
          const deltaVal =
            roundToDecimals(cards, 0) - roundToDecimals(baseMetrics.cards, 0);
          const formatted = formatDelta(deltaVal, 0, locale);
          return (
            <td
              className={`py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${getDeltaTheme(
                deltaVal,
                false,
                formatted.isZero,
                hasUnplaced
              )}`}
            >
              {formatted.text}
            </td>
          );
        }
        return (
          <td className={`py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${getCardsTheme(cards, hasUnplaced, columnThemeRanges)}`}>
            {formatNumber(cards, 0, locale)}
          </td>
        );
      })()}

      {visibleColSet.has('spent') && (() => {
        if (showDelta && baseMetrics) {
          const deltaVal =
            roundToDecimals(spentMm / 1000, 1) -
            roundToDecimals(baseMetrics.spentMm / 1000, 1);
          const formatted = formatDelta(deltaVal, 1, locale);
          return (
            <td
              className={`py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${getDeltaTheme(
                deltaVal,
                false,
                formatted.isZero,
                hasUnplaced
              )}`}
            >
              {formatted.text}
            </td>
          );
        }
        return (
          <td className={`py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${getSpentTheme(spentMeters, hasUnplaced, columnThemeRanges)}`}>
            {formatMeters(spentMm, 1, locale)}
          </td>
        );
      })()}

      {visibleColSet.has('reusable') && (() => {
        if (showDelta && baseMetrics) {
          const deltaVal =
            roundToDecimals(reusableMm / 1000, 2) -
            roundToDecimals(baseMetrics.reusableMm / 1000, 2);
          const formatted = formatDelta(deltaVal, 2, locale);
          return (
            <td
              className={`py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${getDeltaTheme(
                deltaVal,
                true,
                formatted.isZero,
                hasUnplaced
              )}`}
            >
              {formatted.text}
            </td>
          );
        }
        return (
          <td className={`py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${remnantTheme.tableText}`}>
            {formatMeters(reusableMm, 2, locale)}
          </td>
        );
      })()}

      {visibleColSet.has('maxReusable') && (() => {
        if (showDelta && baseMetrics) {
          const deltaVal =
            roundToDecimals(maxRemnantMm / 1000, 2) -
            roundToDecimals(baseMetrics.maxRemnantMm / 1000, 2);
          const formatted = formatDelta(deltaVal, 2, locale);
          return (
            <td
              className={`py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${getDeltaTheme(
                deltaVal,
                true,
                formatted.isZero,
                hasUnplaced
              )}`}
            >
              {formatted.text}
            </td>
          );
        }
        return (
          <td
            className={`py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${
              hasUnplaced || maxRemnantMm === 0
                ? 'text-slate-400 font-normal'
                : 'text-amber-700 font-semibold'
            }`}
          >
            {maxRemnantMm > 0 ? formatMeters(maxRemnantMm, 2, locale) : '—'}
          </td>
        );
      })()}

      {visibleColSet.has('offcuts') && (() => {
        if (showDelta && baseMetrics) {
          const deltaVal =
            roundToDecimals(offcutsMm / 1000, 2) -
            roundToDecimals(baseMetrics.offcutsMm / 1000, 2);
          const formatted = formatDelta(deltaVal, 2, locale);
          return (
            <td
              className={`py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${getDeltaTheme(
                deltaVal,
                false,
                formatted.isZero,
                hasUnplaced
              )}`}
            >
              {formatted.text}
            </td>
          );
        }
        return (
          <td className={`py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${getOffcutsTheme(offcutsMeters, hasUnplaced, columnThemeRanges)}`}>
            {formatMeters(offcutsMm, 2, locale)}
          </td>
        );
      })()}

      {visibleColSet.has('maxOffcut') && (() => {
        if (showDelta && baseMetrics) {
          const deltaVal =
            roundToDecimals(maxOffcutMm / 1000, 2) -
            roundToDecimals(baseMetrics.maxOffcutMm / 1000, 2);
          const formatted = formatDelta(deltaVal, 2, locale);
          return (
            <td
              title={maxOffcutMm > 0 ? `${formatNumber(maxOffcutMm, 0, locale)} ${t('common.units.mm')}` : undefined}
              className={`py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${getDeltaTheme(
                deltaVal,
                false,
                formatted.isZero,
                hasUnplaced
              )}`}
            >
              {formatted.text}
            </td>
          );
        }
        return (
          <td
            title={maxOffcutMm > 0 ? `${formatNumber(maxOffcutMm, 0, locale)} ${t('common.units.mm')}` : undefined}
            className={`py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${getMaxOffcutTheme(maxOffcutMeters, hasUnplaced, columnThemeRanges)}`}
          >
            {maxOffcutMm > 0 ? formatMeters(maxOffcutMm, 2, locale) : '—'}
          </td>
        );
      })()}

      {visibleColSet.has('kerf') && (() => {
        if (showDelta && baseMetrics) {
          const deltaVal =
            roundToDecimals(kerfMm / 1000, 2) -
            roundToDecimals(baseMetrics.kerfMm / 1000, 2);
          const formatted = formatDelta(deltaVal, 2, locale);
          return (
            <td
              className={`py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${getDeltaTheme(
                deltaVal,
                false,
                formatted.isZero,
                hasUnplaced
              )}`}
            >
              {formatted.text}
            </td>
          );
        }
        return (
          <td className={`py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${getKerfTheme(kerfMeters, hasUnplaced, columnThemeRanges)}`}>
            {formatMeters(kerfMm, 2, locale)}
          </td>
        );
      })()}

      {visibleColSet.has('waste') && (() => {
        if (showDelta && baseMetrics) {
          const deltaVal =
            roundToDecimals(wasteMm / 1000, 2) -
            roundToDecimals(baseMetrics.wasteMm / 1000, 2);
          const formatted = formatDelta(deltaVal, 2, locale);
          return (
            <td
              className={`py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${getDeltaTheme(
                deltaVal,
                false,
                formatted.isZero,
                hasUnplaced
              )}`}
            >
              {formatted.text}
            </td>
          );
        }
        return (
          <td className={`py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${getWasteTheme(wasteMeters, hasUnplaced, columnThemeRanges)}`}>
            {formatMeters(wasteMm, 2, locale)}
          </td>
        );
      })()}

      {visibleColSet.has('select') && (
        <td className="py-2 px-2.5 text-center whitespace-nowrap">
          {isActive ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-blue-600 text-white text-[10px] font-bold rounded-md whitespace-nowrap shadow-xs">
              <Check className="w-3 h-3" />
              {t('calculation.table.active')}
            </span>
          ) : (
            <span className="text-[11px] text-slate-500 hover:text-blue-600 font-medium whitespace-nowrap">
              {t('calculation.table.select')}
            </span>
          )}
        </td>
      )}
    </tr>
  );
};
