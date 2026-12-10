import React from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  Sparkles,
  Square,
  Timer,
  Zap,
} from 'lucide-react';
import {
  AppSettings,
  CalculationProgressInfo,
  ComplexityEstimate,
} from '../../types/cutting';
import { getBalanceSuiteSteps } from '../../constants/cuttingHelp';
import { formatComplexityRecommendation } from '../../utils/engineMessages';
import { formatNumber } from '../../utils/numberFormat';
import { useI18n } from '../../i18n';
import { formatStopwatch } from './calculationEta';

export interface CalculationProgressViewProps {
  complexityEstimate: ComplexityEstimate | null;
  elapsedTimeMs: number;
  progressInfo: CalculationProgressInfo | null;
  etaDisplay: { label: string; value: string };
  liveStatusHeadline: string;
  progressPercent: number;
  liveStepName?: string;
  runningGoal: AppSettings['optimizationGoal'];
  maxObservedCards: number;
  isStopping: boolean;
  onStopAndApply: () => void;
}

export const CalculationProgressView: React.FC<CalculationProgressViewProps> = ({
  complexityEstimate,
  elapsedTimeMs,
  progressInfo,
  etaDisplay,
  liveStatusHeadline,
  progressPercent,
  liveStepName,
  runningGoal,
  maxObservedCards,
  isStopping,
  onStopAndApply,
}) => {
  const { t, plural, locale } = useI18n();

  return (
    <div className="py-4 px-2 sm:px-4 max-w-2xl mx-auto space-y-4">
      {/* Pre-flight complexity banner */}
      {complexityEstimate?.isHeavy && (
        <div className="bg-amber-50 border border-amber-200/90 rounded-xl p-3 flex items-start gap-3 text-amber-900 shadow-2xs">
          <Zap className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <div className="font-bold flex items-center gap-2">
              <span>{t('calculation.progress.heavySpecBanner')}</span>
              <span className="bg-amber-200/90 text-amber-900 px-2 py-0.2 rounded-full text-[10px] font-mono font-bold">
                {formatNumber(complexityEstimate.totalMeters, 0, locale)} {t('common.units.m')} ·{' '}
                {formatNumber(complexityEstimate.totalParts, 0, locale)} {t('common.units.pcs')}
              </span>
            </div>
            <p className="mt-0.5 text-amber-800 text-[11px]">
              {formatComplexityRecommendation(complexityEstimate, t, locale)}
            </p>
          </div>
        </div>
      )}

      {/* Live Stopwatch & ETA Dashboard Card */}
      <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 w-full sm:w-auto">
          <div className="w-12 h-12 rounded-xl bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-blue-400 shrink-0">
            <Timer className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
              {t('calculation.progress.stopwatchLabel')}
            </div>
            <div className="text-2xl sm:text-3xl font-mono font-extrabold text-blue-400 tracking-tight">
              {formatStopwatch(elapsedTimeMs)}
            </div>
          </div>
        </div>

        <div className="sm:text-right flex sm:flex-col items-center sm:items-end justify-between gap-2 w-full sm:w-auto border-t sm:border-t-0 border-slate-800 pt-3 sm:pt-0">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
            {etaDisplay.label}
          </div>
          <div className="text-sm sm:text-base font-bold font-mono text-emerald-400 flex items-center gap-1.5 mt-0.5 text-right">
            <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{etaDisplay.value}</span>
          </div>
        </div>
      </div>

      {/* 3-Stage Progress Tracker */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-800 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-ping inline-block" />
            <span>{liveStatusHeadline}</span>
          </span>
          <span className="font-mono font-extrabold text-blue-600">{progressPercent}%</span>
        </div>

        {liveStepName && (
          <div className="flex items-center gap-2 text-[11px] font-mono text-blue-800 bg-blue-50/80 border border-blue-200/90 px-2.5 py-1.5 rounded-lg shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 text-blue-600 animate-pulse shrink-0" />
            <span className="truncate">{liveStepName}</span>
          </div>
        )}

        <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
          <div
            style={{ width: `${progressPercent}%` }}
            className="bg-blue-600 h-full transition-all duration-150 rounded-full shadow-inner"
          />
        </div>

        {((progressInfo?.workerThreadCount && progressInfo.workerThreadCount > 1) ||
          (progressInfo?.totalChunks && progressInfo.totalChunks > 0)) && (
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-600 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg">
            <span>
              {t('calculation.progress.threadsChunks', {
                threads: progressInfo?.workerThreadCount ?? 1,
                completed: progressInfo?.chunksCompleted ?? 0,
                total: progressInfo?.totalChunks ?? 0,
              })}
            </span>
            {progressInfo?.viewedPasses !== undefined &&
              progressInfo?.totalPasses !== undefined && (
                <span>
                  {t('calculation.progress.passesOf', {
                    viewed: progressInfo.viewedPasses,
                    total: progressInfo.totalPasses,
                  })}
                </span>
              )}
          </div>
        )}

        {/* Visual Stages: Balance suite steps vs standard 3 stages */}
        {runningGoal === 'balance' || Boolean(progressInfo?.suitePhase) ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
            {(() => {
              const balanceSteps = getBalanceSuiteSteps(locale);
              const activePhase = progressInfo?.suitePhase ?? 'front';
              const activeIdx = Math.max(
                0,
                balanceSteps.findIndex((s) => s.phase === activePhase)
              );
              return balanceSteps.map((step, idx) => {
                const isCompleted = idx < activeIdx;
                const isActive = idx === activeIdx;
                return (
                  <div
                    key={step.phase}
                    className={`p-2 rounded-lg text-center border transition-colors min-w-0 ${
                      isActive
                        ? 'bg-blue-50 border-blue-300 text-blue-800 ring-2 ring-blue-500/20'
                        : isCompleted
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-slate-50 border-slate-200 text-slate-400'
                    }`}
                  >
                    <div className="text-[10px] uppercase font-bold flex items-center justify-center gap-1">
                      {isCompleted ? (
                        <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                      ) : (
                        <span
                          className={`w-3 h-3 rounded-full text-white text-[9px] flex items-center justify-center shrink-0 ${
                            isActive ? 'bg-blue-600 animate-pulse' : 'bg-slate-300'
                          }`}
                        >
                          {step.stepNumber}
                        </span>
                      )}
                      <span>{t('calculation.progress.stepNumber', { number: step.stepNumber })}</span>
                    </div>
                    <div
                      className="text-[11px] font-semibold mt-0.5 leading-tight line-clamp-2"
                      title={step.label}
                    >
                      {step.label}
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
            <div
              className={`p-2 rounded-lg text-center border transition-colors ${
                (progressInfo?.stage || 1) >= 1
                  ? (progressInfo?.stage || 1) === 1
                    ? 'bg-blue-50 border-blue-300 text-blue-800 ring-2 ring-blue-500/20'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-slate-50 border-slate-200 text-slate-400'
              }`}
            >
              <div className="text-[10px] uppercase font-bold flex items-center justify-center gap-1">
                {(progressInfo?.stage || 1) > 1 ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                ) : (
                  <span className="w-3 h-3 rounded-full bg-blue-600 text-white text-[9px] flex items-center justify-center">
                    1
                  </span>
                )}
                <span>{t('calculation.progress.stageNumber', { number: 1 })}</span>
              </div>
              <div className="text-[11px] font-semibold mt-0.5 truncate">
                {t('calculation.progress.stage1Title')}
              </div>
            </div>

            <div
              className={`p-2 rounded-lg text-center border transition-colors ${
                (progressInfo?.stage || 1) >= 2
                  ? (progressInfo?.stage || 1) === 2
                    ? 'bg-blue-50 border-blue-300 text-blue-800 ring-2 ring-blue-500/20'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-slate-50 border-slate-200 text-slate-400'
              }`}
            >
              <div className="text-[10px] uppercase font-bold flex items-center justify-center gap-1">
                {(progressInfo?.stage || 1) > 2 ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                ) : (
                  <span
                    className={`w-3 h-3 rounded-full text-white text-[9px] flex items-center justify-center ${
                      (progressInfo?.stage || 1) === 2 ? 'bg-blue-600 animate-pulse' : 'bg-slate-300'
                    }`}
                  >
                    2
                  </span>
                )}
                <span>{t('calculation.progress.stageNumber', { number: 2 })}</span>
              </div>
              <div className="text-[11px] font-semibold mt-0.5 truncate">
                {t('calculation.progress.stage2Title')}
              </div>
            </div>

            <div
              className={`p-2 rounded-lg text-center border transition-colors ${
                (progressInfo?.stage || 1) >= 3
                  ? 'bg-blue-50 border-blue-300 text-blue-800 ring-2 ring-blue-500/20'
                  : 'bg-slate-50 border-slate-200 text-slate-400'
              }`}
            >
              <div className="text-[10px] uppercase font-bold flex items-center justify-center gap-1">
                <span
                  className={`w-3 h-3 rounded-full text-white text-[9px] flex items-center justify-center ${
                    (progressInfo?.stage || 1) === 3 ? 'bg-blue-600 animate-pulse' : 'bg-slate-300'
                  }`}
                >
                  3
                </span>
                <span>{t('calculation.progress.stageNumber', { number: 3 })}</span>
              </div>
              <div className="text-[11px] font-semibold mt-0.5 truncate">
                {(progressInfo?.stage || 1) === 3
                  ? progressInfo?.stageCode === 'shapingRemnants'
                    ? t('engine.stage.shapingRemnantsTile')
                    : t('calculation.progress.stage3ActiveTitle')
                  : t('calculation.progress.stage3IdleTitle')}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live Counters 4-Card Dashboard */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 min-w-0">
          <span className="text-[10px] uppercase text-slate-500 font-bold block">
            {t('calculation.progress.partsPlacedLabel')}
          </span>
          {(() => {
            const totalSpec =
              progressInfo?.totalParts || complexityEstimate?.totalParts || 0;
            const hasRealPlaced = Boolean(
              progressInfo &&
                (progressInfo.usedBars > 0 || progressInfo.bestKIM > 0)
            );
            return (
              <>
                <div className="text-base sm:text-lg font-mono font-extrabold text-slate-900 mt-0.5">
                  {hasRealPlaced ? progressInfo!.placedParts : '—'}
                  <span className="text-xs text-slate-500 font-normal">
                    {' '}
                    / {totalSpec > 0 ? totalSpec : '—'} {t('common.units.pcs')}
                  </span>
                </div>
                <span className="text-[10px] text-slate-500 block mt-0.5 truncate">
                  {hasRealPlaced && totalSpec > 0
                    ? t('calculation.progress.specPercent', {
                        pct: Math.round((progressInfo!.placedParts / totalSpec) * 100),
                      })
                    : totalSpec > 0
                      ? t('calculation.progress.inSpecCount', { count: totalSpec })
                      : t('calculation.progress.placingInProgress')}
                </span>
              </>
            );
          })()}
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 min-w-0">
          <span className="text-[10px] uppercase text-slate-500 font-bold block">
            {t('calculation.progress.barsUsedLabel')}
          </span>
          <div className="text-base sm:text-lg font-mono font-extrabold text-slate-900 mt-0.5">
            {progressInfo?.usedBars ?? 0}
            <span className="text-xs text-slate-500 font-normal"> {t('common.units.pcs')}</span>
          </div>
          <span className="text-[10px] text-slate-500 block mt-0.5 truncate">
            {progressInfo?.usedBars
              ? t('calculation.progress.approxMetalMeters', {
                  meters: ((progressInfo.usedBars * 6000) / 1000).toFixed(0),
                })
              : t('calculation.progress.selectingPatterns')}
          </span>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 min-w-0">
          <span className="text-[10px] uppercase text-slate-500 font-bold block">
            {t('calculation.progress.uniqueCardsLabel')}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <div className="text-base sm:text-lg font-mono font-extrabold text-blue-700">
              {progressInfo?.uniqueCardsCount ?? '—'}
              <span className="text-xs text-slate-500 font-normal"> {t('calculation.progress.schemesUnit')}</span>
            </div>
            {maxObservedCards > 0 &&
              progressInfo?.uniqueCardsCount &&
              progressInfo.uniqueCardsCount < maxObservedCards && (
                <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-100/90 px-1.5 py-0.2 rounded border border-emerald-300">
                  -{plural('calculation.plurals.cards', maxObservedCards - progressInfo.uniqueCardsCount)}
                </span>
              )}
          </div>
          <span className="text-[10px] text-slate-500 block mt-0.5 truncate">
            {maxObservedCards > 0 &&
            progressInfo?.uniqueCardsCount &&
            progressInfo.uniqueCardsCount < maxObservedCards
              ? t('calculation.progress.compressionMerging')
              : t('calculation.progress.minSetupsHint')}
          </span>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 min-w-0">
          <span className="text-[10px] uppercase text-slate-500 font-bold block">
            {t('calculation.progress.currentKimLabel')}
          </span>
          {progressInfo?.bestKIM && progressInfo.bestKIM > 0 ? (
            <>
              <div className="text-base sm:text-lg font-mono font-extrabold text-emerald-600 mt-0.5">
                {progressInfo.bestKIM.toFixed(1)}%
              </div>
              <span className="text-[10px] text-slate-500 block mt-0.5 truncate">
                {t('calculation.progress.usefulYieldHint')}
              </span>
            </>
          ) : (
            <>
              <div className="text-base sm:text-lg font-mono font-extrabold text-slate-400 mt-0.5">
                —
              </div>
              <span className="text-[10px] text-slate-500 block mt-0.5 truncate">
                {t('calculation.progress.calculatingEllipsis')}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Stop & Apply Button */}
      <div className="pt-2 text-center space-y-1.5">
        <button
          type="button"
          disabled={isStopping}
          onClick={onStopAndApply}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs transition-all shadow-xs ${
            isStopping
              ? 'bg-amber-100 text-amber-900 border border-amber-300 cursor-wait'
              : 'bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-800 border border-rose-300 cursor-pointer active:scale-95 hover:shadow-md'
          }`}
        >
          {isStopping ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-700" />
              <span>{t('calculation.progress.stoppingButton')}</span>
            </>
          ) : (
            <>
              <Square className="w-3.5 h-3.5 fill-rose-600 text-rose-600" />
              <span>{t('calculation.progress.stopAndApplyButton')}</span>
            </>
          )}
        </button>
        <p className="text-[11px] text-slate-500">
          {isStopping
            ? t('calculation.progress.stoppingHint')
            : t('calculation.progress.stopHint')}
        </p>
      </div>
    </div>
  );
};
