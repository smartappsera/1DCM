import React from 'react';
import { AppSettings, RemnantItem } from '../../types/cutting';
import { formatRemnantMark } from '../../utils/engineMessages';
import { useI18n } from '../../i18n';
import { formatCutRemnantSource } from './calculationHelpers';
import { CutRemnantSummaryItem } from './types';

export interface RemnantsTabViewProps {
  modalSettings: AppSettings;
  cutRemnants: CutRemnantSummaryItem[];
  totalCutRemnantsCount: number;
  totalCutRemnantsMeters: number;
  warehouseLeftovers: RemnantItem[];
  totalWarehouseLeftoversCount: number;
  totalWarehouseLeftoversMeters: number;
}

export const RemnantsTabView: React.FC<RemnantsTabViewProps> = ({
  modalSettings,
  cutRemnants,
  totalCutRemnantsCount,
  totalCutRemnantsMeters,
  warehouseLeftovers,
  totalWarehouseLeftoversCount,
  totalWarehouseLeftoversMeters,
}) => {
  const { t } = useI18n();

  return (
    <div className="space-y-4">
      {/* Explanation banner */}
      <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center justify-between gap-3">
        <div>
          <span className="font-bold">{t('calculation.remnants.thresholdBannerPrefix')}</span>
          {t('calculation.remnants.thresholdBannerMiddle')}
          <strong>
            {modalSettings.reusableRemnantMin} {t('common.units.mm')}
          </strong>
          {t('calculation.remnants.thresholdBannerSuffix')}
        </div>
        <div className="shrink-0 font-mono font-bold text-amber-800 text-sm">
          {totalCutRemnantsMeters.toFixed(2)} {t('common.units.m')} / {totalCutRemnantsCount} {t('common.units.pcs')}
        </div>
      </div>

      {/* Table of new cut remnants */}
      <div className="space-y-1.5">
        <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <span>{t('calculation.remnants.cutRemnantsTitle')}</span>
        </div>

        {cutRemnants.length > 0 ? (
          <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-left text-[11px]">
                  <th className="py-2 px-3">{t('calculation.remnants.colLength')}</th>
                  <th className="py-2 px-3 text-right">{t('calculation.remnants.colQty')}</th>
                  <th className="py-2 px-3 text-right">{t('calculation.remnants.colTotalMeters')}</th>
                  <th className="py-2 px-3">{t('calculation.remnants.colSource')}</th>
                </tr>
              </thead>
              <tbody>
                {cutRemnants.map((r, idx) => (
                  <tr
                    key={idx}
                    className="border-b border-slate-100 hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-2 px-3 font-mono font-bold text-amber-800">
                      {r.length} {t('common.units.mm')}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-semibold">
                      {r.count} {t('common.units.pcs')}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-slate-700">
                      {r.totalLengthMeters.toFixed(2)} {t('common.units.m')}
                    </td>
                    <td className="py-2 px-3 text-[11px] text-slate-500">
                      {formatCutRemnantSource(r, t).combined}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-amber-50/60 font-bold text-amber-950 border-t border-amber-200">
                  <td className="py-2 px-3">{t('calculation.remnants.totalLabel')}</td>
                  <td className="py-2 px-3 text-right font-mono">
                    {totalCutRemnantsCount} {t('common.units.pcs')}
                  </td>
                  <td className="py-2 px-3 text-right font-mono">
                    {totalCutRemnantsMeters.toFixed(2)} {t('common.units.m')}
                  </td>
                  <td className="py-2 px-3 text-[11px] text-amber-700">
                    {t('calculation.remnants.readyForExport')}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-center text-xs text-slate-500">
            {t('calculation.remnants.emptyMessage', {
              min: modalSettings.reusableRemnantMin,
            })}
          </div>
        )}
      </div>

      {/* Table of unused warehouse stock */}
      {warehouseLeftovers.length > 0 && (
        <div className="space-y-1.5 pt-2">
          <div className="text-xs font-bold text-slate-700 flex items-center justify-between">
            <span>{t('calculation.remnants.warehouseTitle')}</span>
            <span className="text-[11px] text-slate-500 font-normal">
              {totalWarehouseLeftoversCount} {t('common.units.pcs')} / {totalWarehouseLeftoversMeters.toFixed(2)} {t('common.units.m')}
            </span>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-left text-[11px]">
                  <th className="py-1.5 px-3">{t('calculation.remnants.colLength')}</th>
                  <th className="py-1.5 px-3 text-right">{t('calculation.remnants.colQty')}</th>
                  <th className="py-1.5 px-3 text-right">{t('calculation.remnants.colTotalMeters')}</th>
                  <th className="py-1.5 px-3">{t('calculation.remnants.colMarkRack')}</th>
                </tr>
              </thead>
              <tbody>
                {warehouseLeftovers.map((w, idx) => (
                  <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-1.5 px-3 font-mono font-medium text-slate-800">
                      {w.length} {t('common.units.mm')}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono">
                      {w.quantity} {t('common.units.pcs')}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono text-slate-600">
                      {((w.length * w.quantity) / 1000).toFixed(2)} {t('common.units.m')}
                    </td>
                    <td className="py-1.5 px-3 text-[11px] text-slate-500">
                      {w.mark || (w.markCode ? formatRemnantMark(w.markCode, t) : t('engine.mark.warehouseFallback'))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
