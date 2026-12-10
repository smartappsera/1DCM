import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  Cpu,
  Trash2,
  X,
} from 'lucide-react';
import { formatNumber } from '../../utils/numberFormat';
import { formatCalculationRunDisplay } from '../../utils/engineMessages';
import { useI18n } from '../../i18n';
import { getStrategyLabel } from './comparisonMetrics';
import { CalculationRun, ClearUndoState } from './types';

export interface CalculationModalShellProps {
  leftOffsetClass: string;
  onClose: () => void;
  showDuplicateToast: boolean;
  duplicateNoticeText: string | null;
  onDismissDuplicateToast: () => void;
  clearUndoState: ClearUndoState | null;
  onUndoClearRuns: () => void;
  phase: 'calculating' | 'done';
  activeRun: CalculationRun | null;
  activeRunDisplay: ReturnType<typeof formatCalculationRunDisplay> | null;
  runsCount: number;
  onConfirmAndGo: () => void;
  children: React.ReactNode;
}

export const CalculationModalShell: React.FC<CalculationModalShellProps> = ({
  leftOffsetClass,
  onClose,
  showDuplicateToast,
  duplicateNoticeText,
  onDismissDuplicateToast,
  clearUndoState,
  onUndoClearRuns,
  phase,
  activeRun,
  activeRunDisplay,
  runsCount,
  onConfirmAndGo,
  children,
}) => {
  const { t, plural, locale } = useI18n();

  return (
    <>
      {/* Light backdrop over the right workspace only - left settings sidebar is NEVER obscured */}
      <div
        onClick={onClose}
        className={`fixed top-[57px] sm:top-[61px] bottom-0 right-0 z-20 bg-slate-900/20 backdrop-blur-2xs transition-all duration-300 ${leftOffsetClass}`}
      />

      {/* Docked Calculation Panel positioned immediately to the right of Settings Sidebar */}
      <div
        className={`fixed top-[57px] sm:top-[61px] bottom-0 right-0 z-30 bg-white border-l border-slate-200 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-left-4 duration-250 transition-all ${leftOffsetClass}`}
      >
        {/* Floating toast notification for duplicate or status warning (zero layout shift) */}
        {showDuplicateToast && duplicateNoticeText && (
          <div className="absolute top-16 right-6 z-30 flex items-center gap-2.5 px-3.5 py-2 bg-amber-600 text-white rounded-xl shadow-xl text-xs font-semibold animate-in fade-in slide-in-from-top-2 duration-150 border border-amber-500 max-w-md">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-200" />
            <span className="flex-1">{duplicateNoticeText}</span>
            <button
              onClick={onDismissDuplicateToast}
              className="text-amber-200 hover:text-white p-0.5 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Undo toast after clearing runs (5.5s window) */}
        {clearUndoState && (
          <div className="absolute top-16 right-6 z-30 flex items-center gap-2.5 px-3.5 py-2 bg-slate-900 text-white rounded-xl shadow-xl text-xs font-semibold animate-in fade-in slide-in-from-top-2 duration-150 border border-slate-700 max-w-md">
            <Trash2 className="w-3.5 h-3.5 shrink-0 text-slate-300" />
            <span className="flex-1">
              {t('calculation.shell.clearedUndoMessage', {
                title: formatCalculationRunDisplay(clearUndoState.keptRun, t, locale).title,
              })}
            </span>
            <button
              type="button"
              onClick={onUndoClearRuns}
              className="px-2 py-0.5 bg-blue-600 hover:bg-blue-500 text-white rounded-md text-[11px] font-bold transition-colors cursor-pointer shrink-0"
            >
              {t('calculation.shell.undo')}
            </button>
          </div>
        )}

        {/* Header */}
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <Cpu className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 leading-tight">
                {phase === 'calculating'
                  ? t('calculation.shell.titleCalculating')
                  : t('calculation.shell.titleDone')}
              </h3>
              <p className="text-[11px] text-slate-500">
                {phase === 'calculating'
                  ? t('calculation.shell.subtitleCalculating')
                  : activeRun && activeRunDisplay
                  ? t('calculation.shell.subtitleSelected', {
                      title: activeRunDisplay.title,
                      strategy: activeRun.isBaseline
                        ? t('engine.strategy.sequential')
                        : getStrategyLabel(activeRun.settings.optimizationGoal, locale),
                      kim: formatNumber(activeRun.solution.overallKIM, 2, locale),
                      cards: plural('calculation.plurals.cards', activeRun.solution.rows.length, {
                        count: formatNumber(activeRun.solution.rows.length, 0, locale),
                      }),
                    })
                  : t('calculation.shell.subtitleCount', { count: runsCount })}
              </p>
            </div>
          </div>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-blue-700 bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-200 rounded-lg transition-colors cursor-pointer"
              title={t('calculation.shell.collapse')}
            >
              <ChevronLeft className="w-3.5 h-3.5 text-blue-600" />
              <span>{t('calculation.shell.collapse')}</span>
            </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {children}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <button
            onClick={onClose}
            className="text-xs text-slate-600 hover:text-slate-900 transition-colors font-medium cursor-pointer"
          >
            {t('calculation.shell.stayInData')}
          </button>

          {phase === 'done' && (
            <button
              onClick={onConfirmAndGo}
              className="flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-md hover:shadow-lg transition-all cursor-pointer"
            >
              <span>{t('calculation.shell.showActiveRun')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </>
  );
};
