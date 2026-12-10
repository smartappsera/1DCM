import React, { useState, useRef } from 'react';
import {
  X,
  Upload,
  FileCode,
  FileSpreadsheet,
  Check,
  Plus,
  RefreshCw,
  Layers,
  Sparkles,
} from 'lucide-react';
import {
  deepParseFileForStock,
  DeepParsedStockResult,
  ParsedStockMaterialGroup,
} from '../utils/dataIO';
import { DynamicRowItem } from './DynamicInputBlock';
import { useI18n } from '../i18n';
import { formatNumber } from '../utils/numberFormat';
import {
  DEMO_WAREHOUSE_FILENAME,
  DEMO_WAREHOUSE_XML,
  STANDARD_MARK_RU,
  isStandardMark,
} from '../constants/defaultData';

interface StockUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentMaterial: string;
  onImportItems: (
    items: DynamicRowItem[],
    selectedMaterialName: string,
    mode: 'replace' | 'append',
    updateMaterialInSettings: boolean
  ) => void;
}

export const StockUploadModal: React.FC<StockUploadModalProps> = ({
  isOpen,
  onClose,
  currentMaterial,
  onImportItems,
}) => {
  const { t, plural, locale } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [parsedData, setParsedData] = useState<DeepParsedStockResult | null>(null);
  const [selectedMaterialIndex, setSelectedMaterialIndex] = useState<number>(0);
  const [updateMaterialSettings, setUpdateMaterialSettings] = useState<boolean>(true);
  const [preserveStandardBars, setPreserveStandardBars] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const fmtGroupMeters = (val: number) => {
    if (locale === 'ru') return String(val);
    const decimals = Number.isInteger(val) ? 0 : Math.min(2, (String(val).split('.')[1] || '').length);
    return formatNumber(val, decimals, locale);
  };

  const fmtCount = (val: number) => (locale === 'ru' ? String(val) : formatNumber(val, 0, locale));

  const handleFileProcess = (file: File) => {
    setErrorMessage(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        if (!text || !text.trim()) {
          setErrorMessage(t('stockUpload.errors.emptyOrCorrupted'));
          return;
        }

        const result = deepParseFileForStock(text, file.name);
        if (!result.materials || result.materials.length === 0) {
          setErrorMessage(t('stockUpload.errors.noBarsFound'));
          return;
        }

        setParsedData(result);

        // Try to match current active material
        let matchIdx = 0;
        if (currentMaterial) {
          const cleanCur = currentMaterial.trim().toLowerCase();
          const found = result.materials.findIndex((m) =>
            m.name.trim().toLowerCase().includes(cleanCur)
          );
          if (found >= 0) matchIdx = found;
        }
        setSelectedMaterialIndex(matchIdx);
      } catch (err: any) {
        setErrorMessage(
          t('stockUpload.errors.processFailed', {
            message: err.message || t('stockUpload.errors.unknown'),
          })
        );
      }
    };
    reader.onerror = () => {
      setErrorMessage(t('stockUpload.errors.readFailed'));
    };
    reader.readAsText(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileProcess(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileProcess(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
  };

  // Demo multi-material warehouse XML loader (protocol XML kept in defaultData.ts)
  const handleLoadDemoWarehouse = () => {
    const result = deepParseFileForStock(DEMO_WAREHOUSE_XML, DEMO_WAREHOUSE_FILENAME);
    setParsedData(result);
    setSelectedMaterialIndex(0);
    setErrorMessage(null);
  };

  const selectedGroup: ParsedStockMaterialGroup | null =
    parsedData && parsedData.materials[selectedMaterialIndex]
      ? parsedData.materials[selectedMaterialIndex]
      : null;

  const handleConfirmImport = (mode: 'replace' | 'append') => {
    if (!selectedGroup) return;

    let convertedItems: DynamicRowItem[] = selectedGroup.items.map((item, idx) => ({
      id: `stock_${Date.now()}_${idx}`,
      orderIndex: idx + 1,
      length: item.length,
      quantity: item.quantity,
      mark:
        item.mark ||
        (item.length === 6000 || item.length === 12000
          ? STANDARD_MARK_RU
          : t('stockUpload.defaults.offcutMark')),
      notes: item.notes || '',
      isStandardUnlimited: (item.length === 6000 || item.length === 12000) && item.quantity === 0,
    }));

    // If replace mode and user wants to preserve standard unlimited bars 6000 and 12000 if not present
    if (mode === 'replace' && preserveStandardBars) {
      const has6000 = convertedItems.some((i) => i.length === 6000);
      const has12000 = convertedItems.some((i) => i.length === 12000);

      const standardPrefix: DynamicRowItem[] = [];
      if (!has6000) {
        standardPrefix.push({
          id: `std_6000_${Date.now()}`,
          orderIndex: 0,
          length: 6000,
          quantity: 0,
          mark: STANDARD_MARK_RU,
          notes: t('stockUpload.defaults.calculateQtyNote'),
          isStandardUnlimited: true,
        });
      }
      if (!has12000) {
        standardPrefix.push({
          id: `std_12000_${Date.now()}`,
          orderIndex: 0,
          length: 12000,
          quantity: 0,
          mark: STANDARD_MARK_RU,
          notes: t('stockUpload.defaults.calculateQtyNote'),
          isStandardUnlimited: true,
        });
      }

      if (standardPrefix.length > 0) {
        convertedItems = [...standardPrefix, ...convertedItems].map((it, idx) => ({
          ...it,
          orderIndex: idx + 1,
        }));
      }
    }

    onImportItems(
      convertedItems,
      selectedGroup.name,
      mode,
      updateMaterialSettings
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {t('stockUpload.title')}
              </h2>
              <p className="text-xs text-slate-500">
                {t('stockUpload.subtitle')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/50 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center justify-between">
              <span>{errorMessage}</span>
              <button
                onClick={() => setErrorMessage(null)}
                className="text-rose-500 hover:text-rose-700 font-bold ml-2"
              >
                ×
              </button>
            </div>
          )}

          {/* 1. File Upload Dropzone / Trigger */}
          {!parsedData ? (
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all ${
                dragActive
                  ? 'border-blue-500 bg-blue-50/50 scale-[1.01]'
                  : 'border-slate-300 hover:border-blue-400 bg-slate-50/50'
              }`}
            >
              <div className="flex justify-center mb-3">
                <div className="w-14 h-14 rounded-2xl bg-white shadow-xs border border-slate-200 flex items-center justify-center text-blue-600">
                  <FileCode className="w-7 h-7" />
                </div>
              </div>
              <h3 className="text-sm font-bold text-slate-800">
                {t('stockUpload.dropzone.title')}
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                {t('stockUpload.dropzone.formatsPrefix')}
                <strong>.xml</strong>
                {t('stockUpload.dropzone.formatsMiddle')}
                <strong>.csv</strong>
                {t('stockUpload.dropzone.formatsAnd')}
                <strong>.txt</strong>
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xml,.csv,.txt"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-sm transition-all cursor-pointer flex items-center gap-2"
                >
                  <Upload className="w-4 h-4" />
                  <span>{t('stockUpload.dropzone.chooseFile')}</span>
                </button>
                <button
                  onClick={handleLoadDemoWarehouse}
                  className="px-4 py-2.5 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-300 transition-colors cursor-pointer flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>{t('stockUpload.dropzone.loadDemo')}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* File Info Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 text-blue-700 rounded-lg">
                    {parsedData.fileType === 'xml' ? (
                      <FileCode className="w-4 h-4" />
                    ) : (
                      <FileSpreadsheet className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">
                      {parsedData.fileName}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {t('stockUpload.fileInfo.formatLabel')} {parsedData.fileType.toUpperCase()} ·{' '}
                      {t('stockUpload.fileInfo.materialsFound')}{' '}
                      <strong>{parsedData.materials.length}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xml,.csv,.txt"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{t('stockUpload.fileInfo.changeFile')}</span>
                  </button>
                </div>
              </div>

              {/* Material Selector Block */}
              <div className="bg-blue-50/60 border border-blue-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-blue-600" />
                    <span>{t('stockUpload.materialSelector.label')}</span>
                  </label>
                  <span className="text-[11px] font-semibold text-blue-700">
                    {t('stockUpload.materialSelector.available', {
                      count: parsedData.materials.length,
                    })}
                  </span>
                </div>

                <select
                  value={selectedMaterialIndex}
                  onChange={(e) => setSelectedMaterialIndex(parseInt(e.target.value, 10))}
                  className="w-full text-xs font-bold text-slate-900 bg-white border border-blue-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-2xs"
                >
                  {parsedData.materials.map((mat, idx) => (
                    <option key={idx} value={idx}>
                      {mat.name} (
                      {t('stockUpload.materialSelector.optionMeta', {
                        sizes: plural(
                          'stockUpload.materialSelector.optionSizesCount',
                          mat.items.length
                        ),
                        pieces: fmtCount(mat.totalPieces),
                        pcs: t('common.units.pcs'),
                        meters: fmtGroupMeters(mat.totalLengthMeters),
                        m: t('common.units.m'),
                      })}
                      )
                    </option>
                  ))}
                </select>

                <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-700 select-none">
                    <input
                      type="checkbox"
                      checked={updateMaterialSettings}
                      onChange={(e) => setUpdateMaterialSettings(e.target.checked)}
                      className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                    />
                    <span className="font-medium">
                      {t('stockUpload.options.updateMaterial', {
                        name: selectedGroup?.name || '',
                      })}
                    </span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-slate-700 select-none">
                    <input
                      type="checkbox"
                      checked={preserveStandardBars}
                      onChange={(e) => setPreserveStandardBars(e.target.checked)}
                      className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                    />
                    <span className="font-medium">
                      {t('stockUpload.options.preserveStandardBars')}
                    </span>
                  </label>
                </div>
              </div>

              {/* Preview of blanks and remnants for selected material */}
              {selectedGroup && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <span>{t('stockUpload.preview.title')}</span>
                      <span className="text-blue-700 font-bold">
                        {plural('stockUpload.preview.itemsCount', selectedGroup.items.length)}
                      </span>
                    </h4>

                    {/* KPI badges for selected material */}
                    <div className="flex items-center gap-2 text-xs">
                      <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md font-mono font-semibold">
                        {t('stockUpload.preview.totalPieces')}{' '}
                        <strong className="text-slate-900">
                          {fmtCount(selectedGroup.totalPieces)}
                        </strong>
                      </span>
                      <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md font-mono font-semibold">
                        {t('stockUpload.preview.totalMeters')}{' '}
                        <strong className="text-blue-700">
                          {fmtGroupMeters(selectedGroup.totalLengthMeters)} {t('common.units.m')}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {/* Preview Table */}
                  <div className="border border-slate-200 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[10px] tracking-wider sticky top-0 z-10 border-b border-slate-200">
                        <tr>
                          <th className="py-2 px-3 text-center w-12">{t('table.headers.index')}</th>
                          <th className="py-2 px-3">{t('table.headers.mark')}</th>
                          <th className="py-2 px-3 text-right">{t('stockUpload.preview.colLength')}</th>
                          <th className="py-2 px-3 text-right">{t('table.headers.quantity')}</th>
                          <th className="py-2 px-3 text-center">{t('stockUpload.preview.colType')}</th>
                          <th className="py-2 px-3">{t('stockUpload.preview.colNote')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedGroup.items.map((item, idx) => {
                          const isStd =
                            (item.length === 6000 || item.length === 12000) && item.quantity === 0;
                          const isRemnant = item.length < 6000;
                          return (
                            <tr key={idx} className="hover:bg-slate-50 transition-colors">
                              <td className="py-2 px-3 text-center font-mono text-slate-400">
                                {idx + 1}
                              </td>
                              <td className="py-2 px-3 font-medium text-slate-800">
                                {isStandardMark(item.mark)
                                  ? t('table.values.standardMark')
                                  : item.mark || (isStd ? t('table.values.standardMark') : '—')}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                                {item.length}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold">
                                {isStd ? (
                                  <span className="text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded text-[11px]">
                                    {t('table.values.asNeeded')}
                                  </span>
                                ) : (
                                  <span>
                                    {item.quantity} {t('common.units.pcs')}
                                  </span>
                                )}
                              </td>
                              <td className="py-2 px-3 text-center">
                                {isStd ? (
                                  <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                                    {t('table.values.standardMark')}
                                  </span>
                                ) : isRemnant ? (
                                  <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
                                    {t('stockUpload.preview.typeRemnant')}
                                  </span>
                                ) : (
                                  <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                                    {t('table.export.defaultProfileName')}
                                  </span>
                                )}
                              </td>
                              <td className="py-2 px-3 text-slate-500 truncate max-w-xs">
                                {item.notes || '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50/70">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl transition-colors cursor-pointer"
          >
            {t('modal.unlock.cancel')}
          </button>

          {parsedData && selectedGroup && (
            <div className="flex items-center gap-3">
              <button
                onClick={() => handleConfirmImport('append')}
                className="px-4 py-2 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-300 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('stockUpload.actions.append')}</span>
              </button>
              <button
                onClick={() => handleConfirmImport('replace')}
                className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{t('stockUpload.actions.replace')}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

