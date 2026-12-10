import React, { useState } from 'react';
import {
  X,
  Activity,
  Cpu,
  Clock,
  HardDrive,
  Layers,
  Zap,
  Download,
  Trash2,
  FileCode2,
} from 'lucide-react';
import { CalculationRun } from './CalculationProgressModal';
import { getSolutionWasteBreakdown } from '../utils/wasteBreakdown';
import { useI18n } from '../i18n';
import { formatCalculationRunDisplay } from '../utils/engineMessages';
import { LEGACY_AUDIT_CURRENT_RUN_TITLE } from '../constants/defaultData';
import { formatNumber } from '../utils/numberFormat';

interface AuditTelemetryModalProps {
  isOpen: boolean;
  onClose: () => void;
  runs: CalculationRun[];
  activeRunId: string;
  onSelectRun?: (runId: string) => void;
  onClearHistory?: () => void;
}

export const AuditTelemetryModal: React.FC<AuditTelemetryModalProps> = ({
  isOpen,
  onClose,
  runs,
  activeRunId,
  onSelectRun,
  onClearHistory,
}) => {
  const { t, plural, locale } = useI18n();
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);

  if (!isOpen) return null;

  const formatAuditRunDisplay = (run: CalculationRun) => {
    const disp = formatCalculationRunDisplay(run, t, locale);
    if (run.id === 'run_current' || run.title === LEGACY_AUDIT_CURRENT_RUN_TITLE) {
      return { ...disp, title: t('audit.currentRunTitle') };
    }
    return disp;
  };

  const fmtDec = (val: number, decimals: number) =>
    locale === 'ru' ? val.toFixed(decimals) : formatNumber(val, decimals, locale);

  const fmtRawOrLocale = (val: number) => {
    if (locale === 'ru') return String(val);
    const decimals = Number.isInteger(val) ? 0 : (String(val).split('.')[1] || '').length;
    return formatNumber(val, decimals, locale);
  };

  const timeLocale = locale === 'en' ? 'en-US' : 'ru-RU';

  // Runs with valid solutions, reversed for chronological history
  const historyRuns = runs.filter((r) => r.solution);
  const activeRun =
    historyRuns.find((r) => r.id === (selectedLogId || activeRunId)) ||
    historyRuns[historyRuns.length - 1] ||
    null;

  const telemetry = activeRun?.solution?.telemetry;

  const handleExportJSON = () => {
    const exportData = {
      exportTimestamp: new Date().toISOString(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
      totalRunsCount: historyRuns.length,
      runs: historyRuns.map((r) => {
        const wb = getSolutionWasteBreakdown(r.solution);
        const runDisp = formatAuditRunDisplay(r);
        return {
          id: r.id,
          index: r.index,
          title: runDisp.title,
          badge: runDisp.badge,
          timestamp: new Date(r.timestamp).toISOString(),
          settings: r.settings,
          summary: {
            overallKIM: r.solution.overallKIM,
            netKIM: r.solution.netKIM,
            totalStockLengthMeters: (r.solution.totalStockLength || 0) / 1000,
            totalBarsUsed: r.solution.totalBarsUsed,
            totalWasteLengthMeters: r.solution.totalWasteLength / 1000,
            totalOffcutsMeters: wb.offcutsMm / 1000,
            totalKerfMeters: wb.kerfMm / 1000,
            totalReusableMeters: r.solution.totalReusableLength / 1000,
            calculationTimeMs: r.solution.calculationTimeMs,
          },
          telemetry: r.solution.telemetry || null,
        };
      }),
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cutting_audit_telemetry_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCSV = () => {
    const headers = [
      t('audit.csv.id'),
      t('audit.csv.name'),
      t('audit.csv.timeMs'),
      t('audit.csv.stage1Ms'),
      t('audit.csv.stage2Ms'),
      t('audit.csv.stage3Ms'),
      t('audit.csv.kimPct'),
      t('audit.csv.combinations'),
      t('audit.csv.passes'),
      t('audit.csv.prunedPasses'),
      t('audit.csv.memoryMb'),
      t('audit.csv.speedPartsSec'),
      t('audit.csv.threads'),
      t('audit.csv.chunks'),
      t('audit.csv.environment'),
    ];

    const rows = historyRuns.map((r) => {
      const tele = r.solution.telemetry;
      const runDisp = formatAuditRunDisplay(r);
      return [
        `"${r.id}"`,
        `"${runDisp.title}"`,
        r.solution.calculationTimeMs,
        tele?.stageTimingsMs.stage1Init ?? 0,
        tele?.stageTimingsMs.stage2Search ?? 0,
        tele?.stageTimingsMs.stage3Refine ?? 0,
        r.solution.overallKIM,
        tele?.totalCombinationsChecked ?? 0,
        tele?.passesEvaluated ?? 0,
        tele?.prunedPasses ?? 0,
        tele?.memoryUsedMb ?? 'N/A',
        tele?.throughputPartsPerSecond ?? 0,
        tele?.workerThreadCount ?? 1,
        tele?.chunksProcessed ?? 0,
        tele?.environment ?? 'client_worker',
      ].join(';');
    });

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cutting_audit_telemetry_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs select-none">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  {t('audit.title')}
                </h2>
                <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                  Web Worker 60fps
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {t('audit.subtitle')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportJSON}
              title={t('audit.actions.exportJsonTitle')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg shadow-2xs transition-colors cursor-pointer"
            >
              <FileCode2 className="w-3.5 h-3.5 text-blue-600" />
              <span>JSON</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              title={t('audit.actions.exportCsvTitle')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg shadow-2xs transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span>CSV</span>
            </button>

            {onClearHistory && historyRuns.length > 1 && (
              <button
                type="button"
                onClick={onClearHistory}
                title={t('audit.actions.clearHistoryTitle')}
                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeRun && (
            <div className="space-y-4">
              {/* Selected Run Title & Info */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="text-xs uppercase font-bold text-slate-400 tracking-wider">
                    {t('audit.activeRun.label')}
                  </span>
                  {(() => {
                    const activeDisp = formatAuditRunDisplay(activeRun);
                    return (
                      <>
                        <span className="text-sm font-bold text-slate-900">{activeDisp.title}</span>
                        {activeDisp.badge && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                            {activeDisp.badge}
                          </span>
                        )}
                      </>
                    );
                  })()}
                </div>
                <div className="text-xs text-slate-500 font-mono">
                  {t('audit.activeRun.recordedAt')}{' '}
                  {new Date(activeRun.timestamp).toLocaleTimeString(timeLocale)} ·{' '}
                  {t('audit.activeRun.envLabel')}{' '}
                  <span className="text-slate-800 font-semibold">
                    {telemetry?.environment === 'client_worker'
                      ? t('audit.activeRun.envWorker')
                      : t('audit.activeRun.envMain')}
                  </span>{' '}
                  · {t('audit.activeRun.threadsLabel')}{' '}
                  <span className="text-slate-800 font-semibold">
                    {telemetry?.workerThreadCount ?? 1}
                  </span>
                  {(telemetry?.chunksProcessed ?? 0) > 0 && (
                    <>
                      {' '}
                      · {t('audit.activeRun.chunksLabel')}{' '}
                      <span className="text-slate-800 font-semibold">
                        {telemetry?.chunksProcessed}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* 4 Main KPI Telemetry Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                {/* 1. Time */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="flex items-center justify-between text-slate-500 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider">
                      {t('audit.kpi.cpuTimeTitle')}
                    </span>
                    <Clock className="w-3.5 h-3.5 text-blue-600" />
                  </div>
                  <div className="text-xl font-mono font-extrabold text-slate-900 tabular-nums">
                    {fmtDec(activeRun.solution.calculationTimeMs, 1)}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      {t('print.units.ms')}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">
                    {t('audit.kpi.cpuPureTime', {
                      sec: fmtDec(activeRun.solution.calculationTimeMs / 1000, 2),
                      secUnit: t('print.units.sec'),
                    })}
                  </div>
                </div>

                {/* 2. Memory */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="flex items-center justify-between text-slate-500 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider">
                      {t('audit.kpi.memoryTitle')}
                    </span>
                    <HardDrive className="w-3.5 h-3.5 text-indigo-600" />
                  </div>
                  <div className="text-xl font-mono font-extrabold text-slate-900 tabular-nums">
                    {telemetry?.memoryUsedMb !== undefined
                      ? fmtRawOrLocale(telemetry.memoryUsedMb)
                      : '—'}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      {t('print.units.mb')}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">
                    {telemetry?.memoryDeltaMb !== undefined
                      ? t('audit.kpi.memoryDelta', {
                          sign: telemetry.memoryDeltaMb > 0 ? '+' : '',
                          value: fmtRawOrLocale(telemetry.memoryDeltaMb),
                          mb: t('print.units.mb'),
                        })
                      : t('audit.kpi.memoryStable')}
                  </div>
                </div>

                {/* 3. Combinations & Passes */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="flex items-center justify-between text-slate-500 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider">
                      {t('audit.kpi.combinationsTitle')}
                    </span>
                    <Layers className="w-3.5 h-3.5 text-emerald-600" />
                  </div>
                  <div className="text-xl font-mono font-extrabold text-slate-900 tabular-nums">
                    {formatNumber(
                      telemetry?.totalCombinationsChecked ?? activeRun.solution.rows.length,
                      0,
                      locale
                    )}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">
                    <div>
                      {telemetry?.passesEvaluated
                        ? plural('audit.kpi.passesEvaluated', telemetry.passesEvaluated)
                        : t('audit.kpi.fastPass')}
                    </div>
                    {(telemetry?.prunedPasses ?? 0) > 0 && (
                      <div className="text-emerald-700 font-medium">
                        {t('audit.kpi.prunedPasses', {
                          count: telemetry?.prunedPasses ?? 0,
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* 4. CPU & Throughput */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="flex items-center justify-between text-slate-500 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider">
                      {t('audit.kpi.throughputTitle')}
                    </span>
                    <Zap className="w-3.5 h-3.5 text-amber-600" />
                  </div>
                  <div className="text-xl font-mono font-extrabold text-slate-900 tabular-nums">
                    {locale === 'ru'
                      ? (telemetry?.throughputPartsPerSecond ?? 0)
                      : formatNumber(telemetry?.throughputPartsPerSecond ?? 0, 0, locale)}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      {t('print.units.partsPerSec')}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">
                    {t('audit.activeRun.threadsLabel')} {telemetry?.workerThreadCount ?? 1} ·{' '}
                    {t('audit.activeRun.chunksLabel')} {telemetry?.chunksProcessed ?? 0}
                  </div>
                </div>
              </div>

              {/* Timing Breakdown Progress Bar */}
              {telemetry?.stageTimingsMs && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>{t('audit.timings.title')}</span>
                    <span className="font-mono text-slate-500 font-normal">
                      {t('audit.timings.sum', {
                        ms: fmtDec(activeRun.solution.calculationTimeMs, 1),
                        unit: t('print.units.ms'),
                      })}
                    </span>
                  </div>

                  {(() => {
                    const total = Math.max(1, activeRun.solution.calculationTimeMs);
                    const t1 = telemetry.stageTimingsMs.stage1Init;
                    const t2 = telemetry.stageTimingsMs.stage2Search;
                    const t3 = telemetry.stageTimingsMs.stage3Refine;
                    const p1 = Math.round((t1 / total) * 100);
                    const p2 = Math.round((t2 / total) * 100);
                    const p3 = Math.max(0, 100 - p1 - p2);

                    return (
                      <>
                        <div className="w-full h-3 rounded-full overflow-hidden flex bg-slate-200">
                          <div
                            style={{ width: `${p1}%` }}
                            className="bg-blue-500 h-full transition-all"
                            title={t('audit.timings.stage1Tooltip', {
                              ms: fmtRawOrLocale(t1),
                              unit: t('print.units.ms'),
                              pct: p1,
                            })}
                          />
                          <div
                            style={{ width: `${p2}%` }}
                            className="bg-indigo-600 h-full transition-all"
                            title={t('audit.timings.stage2Tooltip', {
                              ms: fmtRawOrLocale(t2),
                              unit: t('print.units.ms'),
                              pct: p2,
                            })}
                          />
                          <div
                            style={{ width: `${p3}%` }}
                            className="bg-emerald-500 h-full transition-all"
                            title={t('audit.timings.stage3Tooltip', {
                              ms: fmtRawOrLocale(t3),
                              unit: t('print.units.ms'),
                              pct: p3,
                            })}
                          />
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-[11px] pt-1">
                          <div className="flex items-center gap-1.5 text-slate-700">
                            <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0" />
                            <span>
                              <strong>{t('audit.timings.stage1Label')}</strong> {fmtDec(t1, 1)}{' '}
                              {t('print.units.ms')} ({p1}%)
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-700">
                            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 shrink-0" />
                            <span>
                              <strong>{t('audit.timings.stage2Label')}</strong> {fmtDec(t2, 1)}{' '}
                              {t('print.units.ms')} ({p2}%)
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-700">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                            <span>
                              <strong>{t('audit.timings.stage3Label')}</strong> {fmtDec(t3, 1)}{' '}
                              {t('print.units.ms')} ({p3}%)
                            </span>
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          )}

          {/* Historical Log Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-800">
              <span>{t('audit.history.title', { count: historyRuns.length })}</span>
              <span className="text-[11px] text-slate-400 font-normal">
                {t('audit.history.hint')}
              </span>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-x-auto text-xs shadow-2xs">
              <table className="w-full border-collapse whitespace-nowrap">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-left text-[11px] font-semibold">
                    <th className="py-2.5 px-3">{t('calculation.columns.index')}</th>
                    <th className="py-2.5 px-3">{t('audit.history.colCreated')}</th>
                    <th className="py-2.5 px-3 text-right">{t('audit.history.colCpuTime')}</th>
                    <th className="py-2.5 px-3 text-right">{t('audit.history.colKim')}</th>
                    <th className="py-2.5 px-3 text-right">{t('audit.history.colCombinations')}</th>
                    <th className="py-2.5 px-3 text-right">{t('audit.history.colMemory')}</th>
                    <th className="py-2.5 px-3 text-right">{t('audit.history.colSpeed')}</th>
                    <th className="py-2.5 px-3 text-right">{t('audit.history.colThreadsChunks')}</th>
                    <th className="py-2.5 px-3 text-center">{t('audit.history.colStatus')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {historyRuns.length > 0 ? (
                    historyRuns.map((r) => {
                      const isSelected = activeRun?.id === r.id;
                      const tele = r.solution.telemetry;
                      const runDisp = formatAuditRunDisplay(r);

                      return (
                        <tr
                          key={r.id}
                          onClick={() => {
                            setSelectedLogId(r.id);
                            if (onSelectRun) onSelectRun(r.id);
                          }}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-blue-50/80 font-medium text-blue-950'
                              : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-1.5">
                              <span>{runDisp.title}</span>
                              {runDisp.badge && (
                                <span className="text-[9.5px] px-1.5 py-0.2 rounded border bg-slate-100 text-slate-600 border-slate-200">
                                  {runDisp.badge}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]">
                            {new Date(r.timestamp).toLocaleTimeString(timeLocale)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                            {fmtDec(r.solution.calculationTimeMs, 1)} {t('print.units.ms')}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                            {fmtDec(r.solution.overallKIM, 2)}%
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-600 tabular-nums">
                            {formatNumber(
                              tele?.totalCombinationsChecked ?? r.solution.rows.length,
                              0,
                              locale
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-600 tabular-nums">
                            {tele?.memoryUsedMb !== undefined
                              ? `${fmtRawOrLocale(tele.memoryUsedMb)} ${t('print.units.mb')}`
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-600 tabular-nums">
                            {tele?.throughputPartsPerSecond
                              ? `${
                                  locale === 'ru'
                                    ? tele.throughputPartsPerSecond
                                    : formatNumber(tele.throughputPartsPerSecond, 0, locale)
                                } ${t('print.units.partsPerSec')}`
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-600 tabular-nums">
                            {tele?.workerThreadCount ?? 1} / {tele?.chunksProcessed ?? 0}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {isSelected ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-600 text-white shadow-2xs">
                                {t('audit.history.statusSelected')}
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                {t('audit.history.statusView')}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={9} className="py-6 text-center text-slate-400 text-xs">
                        {t('audit.history.empty')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-blue-600" />
            <span>
              {t('audit.footer.profilingNote')}
              <code className="px-1 py-0.5 bg-slate-200 rounded font-mono text-[10px] text-slate-800">
                process.cpuUsage() / memoryUsage()
              </code>
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold transition-colors cursor-pointer shadow-xs"
          >
            {t('calculation.deficit.close')}
          </button>
        </div>
      </div>
    </div>
  );
};

