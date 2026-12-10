import React from 'react';
import {
  AlertTriangle,
  ExternalLink,
  X,
  Zap,
} from 'lucide-react';
import { getDeficitOptimizationOptions } from '../../constants/cuttingHelp';
import { formatCalculationRunDisplay } from '../../utils/engineMessages';
import { useI18n } from '../../i18n';
import { CalculationRun } from './types';

export interface DeficitResolutionModalProps {
  deficitModalRun: CalculationRun;
  deficitStandardSize: 12000 | 6000 | 'both';
  deficitStrategy: string;
  onChangeStandardSize: (size: 12000 | 6000 | 'both') => void;
  onChangeStrategy: (strategy: string) => void;
  onRunDeficitCalculation: () => void;
  onTransferDeficitToDemand: () => void;
  onClose: () => void;
}

export const DeficitResolutionModal: React.FC<DeficitResolutionModalProps> = ({
  deficitModalRun,
  deficitStandardSize,
  deficitStrategy,
  onChangeStandardSize,
  onChangeStrategy,
  onRunDeficitCalculation,
  onTransferDeficitToDemand,
  onClose,
}) => {
  const { t, locale } = useI18n();
  const deficitOptimizationOptions = getDeficitOptimizationOptions(locale);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-rose-50/80 border-b border-rose-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                {t('calculation.deficit.modalTitle', {
                  title: formatCalculationRunDisplay(deficitModalRun, t, locale).title,
                })}
              </h4>
              <p className="text-[11px] text-slate-500">
                {t('calculation.deficit.totalUnplacedPrefix')}{' '}
                <strong>
                  {deficitModalRun.solution.unplacedDemand.reduce((s, u) => s + (u.quantity || 0), 0)}{' '}
                  {t('common.units.pcs')}
                </strong>{' '}
                (
                {(
                  deficitModalRun.solution.unplacedDemand.reduce(
                    (s, u) => s + (u.length * (u.quantity || 0)),
                    0
                  ) / 1000
                ).toFixed(2)}{' '}
                {t('common.units.m')})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
          {/* Deficit Parts Table */}
          <div className="space-y-1.5">
            <span className="font-bold text-slate-800 text-[11px] uppercase tracking-wider block">
              {t('calculation.deficit.tableHeading')}
            </span>
            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-44 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-600 border-b border-slate-200 text-[10.5px]">
                    <th className="py-1.5 px-3">{t('calculation.deficit.colIndex')}</th>
                    <th className="py-1.5 px-3">{t('calculation.deficit.colLength')}</th>
                    <th className="py-1.5 px-3 text-right">{t('calculation.deficit.colQuantity')}</th>
                    <th className="py-1.5 px-3 text-right">{t('calculation.deficit.colTotal')}</th>
                    <th className="py-1.5 px-3">{t('calculation.deficit.colMark')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {deficitModalRun.solution.unplacedDemand.map((u, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-1.5 px-3 text-slate-400 font-sans">{idx + 1}</td>
                      <td className="py-1.5 px-3 font-bold text-slate-900">
                        {u.length} {t('common.units.mm')}
                      </td>
                      <td className="py-1.5 px-3 text-right text-rose-700 font-bold">
                        {u.quantity} {t('common.units.pcs')}
                      </td>
                      <td className="py-1.5 px-3 text-right text-slate-600">
                        {((u.length * u.quantity) / 1000).toFixed(2)} {t('common.units.m')}
                      </td>
                      <td className="py-1.5 px-3 text-[11px] text-slate-500 font-sans">
                        {(u as any).mark || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Action Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {/* Option 1: Quick Cut with New Standard Bars */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3 flex flex-col justify-between">
              <div>
                <span className="font-bold text-slate-900 text-xs block">
                  {t('calculation.deficit.optionATitle')}
                </span>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  {t('calculation.deficit.optionADesc')}
                </p>

                <div className="mt-2.5 space-y-2">
                  <label className="text-[11px] text-slate-600 font-semibold block">
                    {t('calculation.deficit.standardBarLabel')}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onChangeStandardSize(12000)}
                      className={`px-2 py-1 text-xs rounded-lg font-bold border transition-colors cursor-pointer ${
                        deficitStandardSize === 12000
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {t('engine.standardSize.size12m')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeStandardSize(6000)}
                      className={`px-2 py-1 text-xs rounded-lg font-bold border transition-colors cursor-pointer ${
                        deficitStandardSize === 6000
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {t('engine.standardSize.size6m')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeStandardSize('both')}
                      className={`px-2 py-1 text-xs rounded-lg font-bold border transition-colors cursor-pointer ${
                        deficitStandardSize === 'both'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {t('calculation.deficit.bothSizesLabel')}
                    </button>
                  </div>

                  <label className="text-[11px] text-slate-600 font-semibold block pt-1">
                    {t('calculation.deficit.strategyLabel')}
                  </label>
                  <select
                    value={deficitStrategy}
                    onChange={(e) => onChangeStrategy(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg text-xs py-1 px-2 font-medium"
                  >
                    {deficitOptimizationOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.shortLabel ?? option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={onRunDeficitCalculation}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg transition-colors cursor-pointer shadow-xs mt-2"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{t('calculation.deficit.calculateButton')}</span>
              </button>
            </div>

            {/* Option 2: Transfer to New Window */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3 flex flex-col justify-between">
              <div>
                <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                  <ExternalLink className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{t('calculation.deficit.optionBTitle')}</span>
                </span>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  {t('calculation.deficit.optionBDesc')}
                </p>
              </div>

              <button
                type="button"
                onClick={onTransferDeficitToDemand}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition-colors cursor-pointer shadow-xs mt-2"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{t('calculation.deficit.transferButton')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            {t('calculation.deficit.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
