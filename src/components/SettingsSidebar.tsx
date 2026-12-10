import React, { useEffect, useMemo, useState } from 'react';
import { AppSettings } from '../types/cutting';
import {
  computeReusableRemnantMin,
  getMaxHelperThreads,
} from '../utils/cuttingEngine';
import {
  Sliders,
  ChevronLeft,
  ChevronRight,
  Play,
} from 'lucide-react';
import {
  BATCH_SIZE_MAX,
  BATCH_SIZE_MIN,
  FILL_CONTROL_MAX,
  FILL_CONTROL_MIN,
  clampBatchSizeN,
  clampFillControlThreshold,
  getAlgorithmExtraHelp,
  getBatchHelp,
  getGeometryHelp,
  getOptimizationHelp,
  getOptimizationOptions,
  getReusableRemnantModeOptions,
  getSearchSpeedHelp,
  getSearchSpeedOptions,
  getSidebarHint,
} from '../constants/cuttingHelp';
import { HelpHint, PercentSlider } from './PercentSlider';
import {
  formatDisabledReason,
  type CuttingInputValidationResult,
} from '../utils/inputValidation';
import { useI18n } from '../i18n';

interface SettingsSidebarProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  onCalculate: () => void;
  hasResults: boolean;
  demandItems?: { length: number; quantity: number }[];
  calcValidation?: CuttingInputValidationResult;
}

export const SettingsSidebar: React.FC<SettingsSidebarProps> = ({
  settings,
  setSettings,
  isOpen,
  setIsOpen,
  onCalculate,
  hasResults,
  demandItems = [],
  calcValidation,
}) => {
  const { locale, t } = useI18n();

  const updateSetting = <K extends keyof AppSettings>(key: K, val: AppSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: val }));
  };

  const remnantMode = settings.reusableRemnantMode ?? 'manual';
  const [lastManualRemnantMin, setLastManualRemnantMin] = useState<number>(() =>
    remnantMode === 'manual' ? settings.reusableRemnantMin : 250
  );
  useEffect(() => {
    if (remnantMode === 'manual') {
      setLastManualRemnantMin(settings.reusableRemnantMin);
    }
  }, [remnantMode, settings.reusableRemnantMin]);

  const hasActiveDemand = useMemo(
    () => demandItems.some((d) => d.length > 0 && d.quantity > 0),
    [demandItems]
  );
  const weightedRemnantMin = useMemo(
    () => computeReusableRemnantMin(demandItems, 'weighted'),
    [demandItems]
  );
  const minPartRemnantMin = useMemo(
    () => computeReusableRemnantMin(demandItems, 'min_part'),
    [demandItems]
  );
  const effectiveRemnantMin =
    remnantMode === 'weighted'
      ? weightedRemnantMin
      : remnantMode === 'min_part'
        ? minPartRemnantMin
        : settings.reusableRemnantMin;

  const remnantMinFillPct = Math.min(
    100,
    Math.max(0, settings.remnantMinFillPct ?? settings.targetRemnantKIM ?? 75)
  );
  const shapeThresholdPct = Math.min(
    100,
    Math.max(0, settings.shapeRemnantsThresholdPct ?? 50)
  );
  const shapeCutoffMm = Math.floor((Math.max(0, effectiveRemnantMin) * shapeThresholdPct) / 100);
  const fillControlThreshold = clampFillControlThreshold(settings.fillControlThreshold);
  const clampedBatchSizeN = clampBatchSizeN(settings.batchSizeN);
  const [batchSizeDraft, setBatchSizeDraft] = useState<string | null>(null);

  const optimizationOptions = useMemo(() => getOptimizationOptions(locale), [locale]);
  const optimizationHelp = useMemo(() => getOptimizationHelp(locale), [locale]);
  const searchSpeedOptions = useMemo(() => getSearchSpeedOptions(locale), [locale]);
  const searchSpeedHelp = useMemo(() => getSearchSpeedHelp(locale), [locale]);
  const reusableRemnantModeOptions = useMemo(
    () => getReusableRemnantModeOptions(locale),
    [locale]
  );

  const autoHelperThreads = getMaxHelperThreads();
  const isWorkersSupported = typeof Worker !== 'undefined' && autoHelperThreads >= 2;
  const isDeepSearch = settings.searchSpeed === 'deep';
  const isExactPreset = settings.searchSpeed === 'exact';
  const isMultiThreadDisabled = !isWorkersSupported || !isDeepSearch;
  const multiThreadBaseHelp = getAlgorithmExtraHelp('multiThreadEnabled', locale);
  const multiThreadHint = !isWorkersSupported
    ? `${getSidebarHint('multiThreadUnavailable', locale)}. ${multiThreadBaseHelp}`
    : !isDeepSearch
      ? `${getSidebarHint('multiThreadDeepOnly', locale)}. ${multiThreadBaseHelp}`
      : multiThreadBaseHelp;
  const exactSolverBaseHelp = getAlgorithmExtraHelp('exactSolverEnabled', locale);
  const exactSolverHint = isExactPreset
    ? `${getSidebarHint('exactSolverPreset', locale)}. ${exactSolverBaseHelp}`
    : exactSolverBaseHelp;

  // Collapsed Vertical Spoiler State
  if (!isOpen) {
    return (
      <aside
        onClick={() => setIsOpen(true)}
        className="no-print w-12 h-full bg-white border-r border-slate-200 flex flex-col items-center py-3.5 shrink-0 z-20 cursor-pointer hover:bg-slate-50 transition-colors group select-none shadow-2xs"
        title={t('sidebar.collapsed.expandSidebarTitle')}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen(true);
          }}
          className="p-1.5 rounded-lg text-slate-500 group-hover:text-blue-600 group-hover:bg-blue-50 transition-colors cursor-pointer"
          title={t('sidebar.collapsed.expandButtonTitle')}
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mt-2 group-hover:scale-105 transition-transform">
          <Sliders className="w-3.5 h-3.5" />
        </div>

        <div className="flex-1 flex items-center justify-center my-4">
          <span className="[writing-mode:vertical-lr] rotate-180 text-xs font-bold uppercase tracking-wider text-slate-600 group-hover:text-blue-700 transition-colors whitespace-nowrap">
            {t('sidebar.title')}
          </span>
        </div>

        <div className="text-[10px] font-mono text-slate-400 group-hover:text-slate-600">
          {settings.orderNumber || t('sidebar.collapsed.defaultOrderNumber')}
        </div>
      </aside>
    );
  }

  // Expanded Full-Height Sidebar State
  return (
    <aside className="no-print w-[340px] max-w-full h-full bg-white border-r border-slate-200 flex flex-col shrink-0 z-20 shadow-xs transition-all duration-300 notranslate" translate="no">
      {/* Sidebar Header */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
            <Sliders className="w-3.5 h-3.5" />
          </div>
          <div>
            <h2 className="text-xs font-extrabold text-slate-900 leading-tight">
              {t('sidebar.title')}
            </h2>
            <span className="text-[10px] text-slate-500">
              {t('sidebar.subtitle')}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
          title={t('sidebar.collapseTitle')}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Sidebar Scrollable Body */}
      <div className="flex-1 overflow-y-auto [scrollbar-gutter:stable] p-3.5 space-y-3.5 text-xs">
        {/* Block 1: Algorithm & Strategy */}
        <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-3 space-y-2.5">
          <div className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
            {t('sidebar.sections.algorithm')}
          </div>

          <div className="space-y-2.5">
            <div>
              <div className="flex items-center justify-between gap-1.5 mb-1">
                <label className="text-[11px] font-semibold text-slate-600">
                  {t('sidebar.algorithm.strategyLabel')}
                </label>
                <HelpHint text={optimizationHelp} ariaLabel={t('sidebar.algorithm.strategyAria')} />
              </div>
              <select
                value={settings.optimizationGoal}
                onChange={(e) =>
                  updateSetting('optimizationGoal', e.target.value as AppSettings['optimizationGoal'])
                }
                className="w-full text-xs bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-medium text-slate-800 focus:outline-hidden cursor-pointer"
              >
                {optimizationOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between gap-1.5 mb-1">
                <label className="text-[11px] font-semibold text-slate-600">
                  {t('sidebar.algorithm.searchSpeedLabel')}
                </label>
                <HelpHint text={searchSpeedHelp} ariaLabel={t('sidebar.algorithm.searchSpeedAria')} />
              </div>
              <select
                value={settings.searchSpeed}
                onChange={(e) =>
                  updateSetting('searchSpeed', e.target.value as AppSettings['searchSpeed'])
                }
                className="w-full text-xs bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-medium text-slate-800 focus:outline-hidden cursor-pointer"
              >
                {searchSpeedOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <label
                className={`flex items-center gap-2 select-none ${
                  isMultiThreadDisabled ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={isMultiThreadDisabled}
                  checked={isWorkersSupported && (settings.multiThreadEnabled ?? false)}
                  onChange={(e) => updateSetting('multiThreadEnabled', e.target.checked)}
                  className="w-3.5 h-3.5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer disabled:cursor-not-allowed"
                />
                <span className="text-[11px] font-medium text-slate-700">
                  {t('sidebar.algorithm.multiThread')}
                </span>
              </label>
              <HelpHint text={multiThreadHint} ariaLabel={t('sidebar.algorithm.multiThread')} />
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <label
                className={`flex items-center gap-2 select-none ${
                  isExactPreset ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={isExactPreset}
                  checked={isExactPreset || (settings.exactSolverEnabled ?? false)}
                  onChange={(e) => updateSetting('exactSolverEnabled', e.target.checked)}
                  className="w-3.5 h-3.5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer disabled:cursor-not-allowed"
                />
                <span className="text-[11px] font-medium text-slate-700">
                  {t('sidebar.algorithm.exactSolver')}
                </span>
              </label>
              <div className="flex items-center gap-1.5 shrink-0">
                {isExactPreset && (
                  <span className="text-[9.5px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded">
                    {t('sidebar.algorithm.presetBadge')}
                  </span>
                )}
                <HelpHint text={exactSolverHint} ariaLabel={t('sidebar.algorithm.exactSolver')} />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200 space-y-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={settings.prioritizeRemnants ?? false}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          prioritizeRemnants: e.target.checked,
                          remnantMinFillPct: prev.remnantMinFillPct ?? prev.targetRemnantKIM ?? 75,
                        }))
                      }
                      className="w-3.5 h-3.5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0"
                    />
                    <span className="text-[11px] font-medium text-slate-700">
                      {t('sidebar.algorithm.prioritizeRemnants')}
                    </span>
                  </label>
                  <HelpHint
                    text={getAlgorithmExtraHelp('prioritizeRemnants', locale)}
                    ariaLabel={t('sidebar.algorithm.prioritizeRemnants')}
                  />
                </div>

                {settings.prioritizeRemnants && (
                  <div className="ml-2 pl-3.5 border-l border-slate-200 py-0.5">
                    <PercentSlider
                      label={t('sidebar.algorithm.remnantMinFillLabel')}
                      value={remnantMinFillPct}
                      min={0}
                      max={100}
                      tooltip={getSidebarHint('remnantMinFill', locale)}
                      onChange={(val) => updateSetting('remnantMinFillPct', val)}
                    />
                  </div>
                )}
              </div>

              {/* Form reusable remnants + threshold as % of reusable remnant threshold */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={settings.shapeRemnantsInSearch ?? false}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          shapeRemnantsInSearch: e.target.checked,
                          shapeRemnantsThresholdPct: prev.shapeRemnantsThresholdPct ?? 50,
                        }))
                      }
                      className="w-3.5 h-3.5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0"
                    />
                    <span className="text-[11px] font-medium text-slate-700">
                      {t('sidebar.algorithm.shapeRemnantsInSearch')}
                    </span>
                  </label>
                  <HelpHint
                    text={getAlgorithmExtraHelp('shapeRemnantsInSearch', locale)}
                    ariaLabel={t('sidebar.algorithm.shapeRemnantsInSearch')}
                  />
                </div>

                {settings.shapeRemnantsInSearch && (
                  <div className="ml-2 pl-3.5 border-l border-slate-200 py-0.5">
                    <PercentSlider
                      label={t('sidebar.algorithm.shapeThresholdLabel')}
                      value={shapeThresholdPct}
                      min={0}
                      max={100}
                      tooltip={getSidebarHint('shapeRemnantsThreshold', locale)}
                      helperText={
                        effectiveRemnantMin > 0
                          ? t('sidebar.algorithm.shapeHelperActive', { mm: shapeCutoffMm })
                          : t('sidebar.algorithm.shapeHelperEmpty')
                      }
                      onChange={(val) => updateSetting('shapeRemnantsThresholdPct', val)}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Block 2: Cut Geometry */}
        <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-3 space-y-2.5">
          <div className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
            {t('sidebar.sections.geometry')}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {/* Kerf width */}
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-1 mb-1">
                <label className="text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                  {t('sidebar.geometry.bladeWidthLabel')}
                </label>
                <HelpHint
                  text={getGeometryHelp('bladeWidth', locale)}
                  ariaLabel={t('sidebar.geometry.bladeWidthAria')}
                />
              </div>
              <div className="flex items-center">
                <input
                  type="text"
                  maxLength={2}
                  value={settings.bladeWidth}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/[^0-9]/g, '');
                    updateSetting('bladeWidth', clean === '' ? 0 : parseInt(clean, 10));
                  }}
                  className="w-full text-xs font-mono font-bold px-2 py-1.5 border border-slate-300 rounded-l-lg bg-white text-right focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
                <span className="bg-slate-100 border border-l-0 border-slate-300 px-2 py-1.5 text-[11px] text-slate-500 rounded-r-lg font-mono">
                  {t('common.units.mm')}
                </span>
              </div>
            </div>

            {/* Edge trim */}
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-1 mb-1">
                <label className="text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                  {t('sidebar.geometry.edgeTrimLabel')}
                </label>
                <HelpHint
                  text={getGeometryHelp('edgeTrim', locale)}
                  ariaLabel={t('sidebar.geometry.edgeTrimAria')}
                />
              </div>
              <div className="flex items-center">
                <input
                  type="text"
                  maxLength={3}
                  value={settings.edgeTrim || ''}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/[^0-9]/g, '');
                    updateSetting('edgeTrim', clean === '' ? 0 : parseInt(clean, 10));
                  }}
                  placeholder="0"
                  className="w-full text-xs font-mono px-2 py-1.5 border border-slate-300 rounded-l-lg bg-white text-right focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
                <span className="bg-slate-100 border border-l-0 border-slate-300 px-2 py-1.5 text-[11px] text-slate-500 rounded-r-lg font-mono">
                  {t('common.units.mm')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Block 3: Reusable Remnant Threshold (no inner borders) */}
        <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
              {t('sidebar.sections.remnantThreshold')}
            </div>
            <HelpHint
              text={getSidebarHint('reusableRemnantMin', locale)}
              ariaLabel={t('sidebar.remnantThreshold.ariaLabel')}
            />
          </div>

          <div className="space-y-2">
            {reusableRemnantModeOptions.map((option) => {
              const isManualOption = option.value === 'manual';
              const isWeightedOption = option.value === 'weighted';
              const approxValue = isWeightedOption ? weightedRemnantMin : minPartRemnantMin;

              return (
                <div
                  key={option.value}
                  className="flex items-center justify-between gap-2"
                >
                  <label className="flex items-center gap-1.5 cursor-pointer select-none min-w-0">
                    <input
                      type="radio"
                      name="reusableRemnantMode"
                      checked={remnantMode === option.value}
                      onChange={() => {
                        const nextMode = option.value;
                        const nextMin =
                          nextMode === 'manual'
                            ? lastManualRemnantMin
                            : nextMode === 'weighted'
                              ? weightedRemnantMin
                              : minPartRemnantMin;
                        setSettings((prev) => ({
                          ...prev,
                          reusableRemnantMode: nextMode,
                          reusableRemnantMin: nextMin,
                        }));
                      }}
                      className="w-3.5 h-3.5 text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0"
                    />
                    <span className="text-[10.5px] font-medium text-slate-700 truncate">
                      {option.label}
                    </span>
                  </label>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isManualOption ? (
                      <div className="flex items-center w-[84px]">
                        <input
                          type="text"
                          maxLength={5}
                          disabled={remnantMode !== 'manual'}
                          value={
                            remnantMode === 'manual'
                              ? settings.reusableRemnantMin || ''
                              : lastManualRemnantMin || ''
                          }
                          onChange={(e) => {
                            if (remnantMode !== 'manual') return;
                            const clean = e.target.value.replace(/[^0-9]/g, '');
                            const nextVal = clean === '' ? 0 : parseInt(clean, 10);
                            setLastManualRemnantMin(nextVal);
                            updateSetting('reusableRemnantMin', nextVal);
                          }}
                          placeholder={t('sidebar.remnantThreshold.manualPlaceholder')}
                          className={`w-full min-w-0 text-xs font-mono font-bold px-1.5 py-1 border border-slate-300 rounded-l-md text-right focus:outline-hidden focus:ring-1 focus:ring-blue-500 ${
                            remnantMode !== 'manual'
                              ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                              : 'bg-white text-amber-700'
                          }`}
                        />
                        <span
                          className={`border border-l-0 border-slate-300 px-1.5 py-1 text-[10px] rounded-r-md font-mono ${
                            remnantMode !== 'manual'
                              ? 'bg-slate-100 text-slate-400'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {t('common.units.mm')}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[10.5px] font-mono text-slate-500 whitespace-nowrap">
                        {hasActiveDemand
                          ? t('sidebar.remnantThreshold.approxMm', { value: approxValue })
                          : '—'}
                      </span>
                    )}
                    <HelpHint text={option.explanation} ariaLabel={option.label} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Block 4: Batch Cutting (collapsible block, no inner borders) */}
        <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={settings.dualProfileCut}
                onChange={(e) => updateSetting('dualProfileCut', e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0"
              />
              <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
                {t('sidebar.sections.batchCutting')}
              </span>
            </label>
            <HelpHint
              text={getBatchHelp('dualProfileCut', locale)}
              ariaLabel={t('sidebar.batch.ariaLabel')}
            />
          </div>

          {settings.dualProfileCut && (
            <div className="pl-5 space-y-2.5">
              {/* Row 1: Batch size N (2..10, step 1) */}
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="batch-size-n-input"
                  className="text-[11px] font-semibold text-slate-700 whitespace-nowrap"
                >
                  {t('sidebar.batch.batchSizeLabel')}
                </label>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    id="batch-size-n-input"
                    type="number"
                    min={BATCH_SIZE_MIN}
                    max={BATCH_SIZE_MAX}
                    step={1}
                    value={batchSizeDraft !== null ? batchSizeDraft : clampedBatchSizeN}
                    onFocus={() => setBatchSizeDraft(String(clampedBatchSizeN))}
                    onChange={(e) => {
                      const rawStr = e.target.value;
                      setBatchSizeDraft(rawStr);
                      if (rawStr.trim() === '') return;
                      const parsed = parseInt(rawStr, 10);
                      if (Number.isNaN(parsed)) return;
                      if (parsed > BATCH_SIZE_MAX) {
                        setBatchSizeDraft(String(BATCH_SIZE_MAX));
                        updateSetting('batchSizeN', BATCH_SIZE_MAX);
                      } else if (parsed >= BATCH_SIZE_MIN) {
                        updateSetting('batchSizeN', parsed);
                      }
                    }}
                    onBlur={() => {
                      if (batchSizeDraft !== null) {
                        const parsed = parseInt(batchSizeDraft, 10);
                        updateSetting(
                          'batchSizeN',
                          clampBatchSizeN(Number.isNaN(parsed) ? BATCH_SIZE_MIN : parsed)
                        );
                        setBatchSizeDraft(null);
                      }
                    }}
                    className="w-14 text-xs font-mono font-bold text-blue-700 px-1.5 py-1 border border-slate-300 rounded-md bg-white text-right focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                  />
                  <HelpHint
                    text={getBatchHelp('batchSizeN', locale)}
                    ariaLabel={t('sidebar.batch.batchSizeAria')}
                  />
                </div>
              </div>

              {/* Row 2: Fill control */}
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={settings.fillControlEnabled ?? false}
                    onChange={(e) => updateSetting('fillControlEnabled', e.target.checked)}
                    className="w-3.5 h-3.5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                  <span className="text-[11px] font-semibold text-slate-800">
                    {t('sidebar.batch.fillControl')}
                  </span>
                </label>
                <HelpHint
                  text={getBatchHelp('fillControl', locale)}
                  ariaLabel={t('sidebar.batch.fillControl')}
                />
              </div>

              {/* Row 3: Utilization threshold (20..85%, step 5) */}
              <PercentSlider
                label={t('sidebar.batch.kimThresholdLabel')}
                value={fillControlThreshold}
                min={FILL_CONTROL_MIN}
                max={FILL_CONTROL_MAX}
                step={5}
                disabled={!settings.fillControlEnabled}
                tooltip={getSidebarHint('fillControlThreshold', locale)}
                helperText={
                  settings.fillControlEnabled
                    ? t('sidebar.batch.fillControlHelper', { pct: fillControlThreshold })
                    : undefined
                }
                onChange={(val) => updateSetting('fillControlThreshold', val)}
              />
            </div>
          )}
        </div>
      </div>

      {/* Sidebar Sticky Footer: Primary Calculate Button */}
      {(() => {
        const isCalculateDisabled = Boolean(calcValidation && !calcValidation.canCalculate);
        const disabledReason =
          isCalculateDisabled && calcValidation
            ? formatDisabledReason(calcValidation, t)
            : undefined;
        return (
          <div className="p-3 border-t border-slate-200 bg-slate-50 shrink-0" title={disabledReason}>
            <button
              type="button"
              onClick={onCalculate}
              disabled={isCalculateDisabled}
              title={disabledReason}
              className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-extrabold rounded-xl transition-all ${
                isCalculateDisabled
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                  : 'text-white bg-blue-600 hover:bg-blue-500 active:scale-[0.99] shadow-md hover:shadow-lg cursor-pointer'
              }`}
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>
                {hasResults ? t('common.actions.recalculate') : t('common.actions.calculate')}
              </span>
            </button>
            {disabledReason && (
              <p className="mt-1.5 text-[11px] leading-tight text-slate-500 text-center">
                {disabledReason}
              </p>
            )}
          </div>
        );
      })()}
    </aside>
  );
};
