import React, { useRef, useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Download,
  Upload,
  ClipboardPaste,
  Columns,
  Check,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Lock,
} from 'lucide-react';
import {
  exportItemsToCsv,
  exportItemsToXml,
  parseItemsFromCsv,
  parseItemsFromXml,
} from '../utils/dataIO';
import { getDefaultDemandColor } from '../utils/cuttingEngine';
import { StockUploadModal } from './StockUploadModal';
import { RemnantExportModal } from './RemnantExportModal';
import {
  formatValidationError,
  type InputValidationError,
  type ValidationField,
  type ValidationTable,
} from '../utils/inputValidation';
import { useI18n } from '../i18n';
import {
  DEFAULT_MATERIAL_NAME,
  STANDARD_MARK_RU,
  XML_ROOT_TAG_DEMAND,
  XML_ROOT_TAG_STOCK,
  isStandardMark,
} from '../constants/defaultData';

export interface DynamicRowItem {
  id: string;
  orderIndex: number;
  length: number;
  quantity: number;
  mark?: string;
  notes?: string;
  isStandardUnlimited?: boolean;
  isStandard?: boolean;
  isActive?: boolean;
  usedOrPlaced?: number;
  remainingOrUnplaced?: number;
  color?: string;
}

export interface CompanionResultItem {
  length: number;
  quantity: number;
  mark?: string;
  notes?: string;
}

interface DynamicInputBlockProps {
  mode: 'stock' | 'demand';
  items: DynamicRowItem[];
  setItems: React.Dispatch<React.SetStateAction<DynamicRowItem[]>>;
  companionItems: CompanionResultItem[];
  currentMaterial?: string;
  onMaterialChange?: (materialName: string, source?: 'file' | 'manual') => void;
  getUsedOrPlaced?: (item: DynamicRowItem) => number;
  getRemaining?: (item: DynamicRowItem) => number;
  hasCalculated?: boolean;
  onOpenPasteModal?: () => void;
  isLocked?: boolean;
  onRequestUnlock?: () => void;
  onUnlockMaterial?: () => void;
  validationErrors?: InputValidationError[];
  validationAttempt?: number;
}

export const DynamicInputBlock: React.FC<DynamicInputBlockProps> = ({
  mode,
  items,
  setItems,
  companionItems,
  currentMaterial = DEFAULT_MATERIAL_NAME,
  onMaterialChange,
  getUsedOrPlaced,
  getRemaining,
  hasCalculated = false,
  onOpenPasteModal,
  isLocked = false,
  onRequestUnlock,
  onUnlockMaterial,
  validationErrors = [],
  validationAttempt = 0,
}) => {
  const { t, plural, formatNumber } = useI18n();

  const isStock = mode === 'stock';
  const isDemand = mode === 'demand';
  const title = isStock ? t('table.stock.title') : t('table.demand.title');
  const companionTitle = isStock
    ? t('table.stock.companionTitle')
    : t('table.demand.companionTitle');
  const usedOrPlacedColHeader = isStock
    ? t('table.stock.usedCol')
    : t('table.demand.placedCol');
  const remainingColHeader = isStock
    ? t('table.stock.remainingCol')
    : t('table.demand.unplacedCol');
  const remainingPopoverLabel = isStock
    ? t('table.stock.remainingColPopover')
    : t('table.demand.unplacedCol');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isStockUploadModalOpen, setIsStockUploadModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  // Column visibility settings (used/remaining hidden by default)
  const [showColumnsPopover, setShowColumnsPopover] = useState(false);
  const columnsPopoverRef = useRef<HTMLDivElement>(null);
  const [columnsConfig, setColumnsConfig] = useState({
    mark: isDemand,
    notes: false,
    usedOrPlaced: false,
    remainingOrUnplaced: false,
    order: false,
  });

  // Table sorting
  const [sortField, setSortField] = useState<
    'orderIndex' | 'mark' | 'length' | 'quantity' | 'notes' | null
  >(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  // Companion table sorting (default descending by length)
  const [companionSortField, setCompanionSortField] = useState<'length' | 'quantity'>('length');
  const [companionSortDir, setCompanionSortDir] = useState<'asc' | 'desc'>('desc');

  // Mobile actions dropdown
  const [showMobileActions, setShowMobileActions] = useState(false);
  const mobileActionsRef = useRef<HTMLDivElement>(null);

  // Close popovers on click outside automatically
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        showColumnsPopover &&
        columnsPopoverRef.current &&
        !columnsPopoverRef.current.contains(event.target as Node)
      ) {
        setShowColumnsPopover(false);
      }
      if (
        showMobileActions &&
        mobileActionsRef.current &&
        !mobileActionsRef.current.contains(event.target as Node)
      ) {
        setShowMobileActions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showColumnsPopover, showMobileActions]);

  const [notification, setNotification] = useState<string | null>(null);
  const tableType: ValidationTable = mode;
  const [revealedCells, setRevealedCells] = useState<Set<string>>(() => new Set());

  const tableErrors = useMemo(
    () => validationErrors.filter((e) => e.table === tableType),
    [validationErrors, tableType]
  );

  const errorMap = useMemo(() => {
    const map = new Map<string, InputValidationError>();
    tableErrors.forEach((e) => {
      map.set(`${e.rowId}:${e.field}`, e);
    });
    return map;
  }, [tableErrors]);

  useEffect(() => {
    if (validationAttempt <= 0 || tableErrors.length === 0) return;
    setRevealedCells((prev) => {
      const next = new Set(prev);
      tableErrors.forEach((e) => next.add(`${e.rowId}:${e.field}`));
      return next;
    });
  }, [validationAttempt, tableErrors]);

  useEffect(() => {
    setRevealedCells((prev) => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Set<string>();
      prev.forEach((key) => {
        if (errorMap.has(key)) {
          next.add(key);
        } else {
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [errorMap]);

  const markCellBlurred = (rowId: string, field: ValidationField) => {
    const key = `${rowId}:${field}`;
    if (!errorMap.has(key)) return;
    setRevealedCells((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  };

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  // Filter companion items (remove items with quantity <= 0)
  const filteredCompanionItems = companionItems.filter((c) => c.quantity > 0);

  // Totals for main table
  const activeItems = items.filter((i) => i.isActive !== false);
  const totalLength = activeItems.reduce((sum, i) => sum + (i.length || 0), 0);

  // Check if any active standard item is in "As needed" mode
  const hasAutoStandard =
    isStock &&
    activeItems.some(
      (i) =>
        (i.length === 6000 || i.length === 12000 || i.isStandard || i.isStandardUnlimited) &&
        (i.isStandardUnlimited || i.quantity <= 0)
    );

  const fixedQtyTotal = activeItems
    .filter(
      (i) =>
        !(
          isStock &&
          (i.length === 6000 || i.length === 12000 || i.isStandard || i.isStandardUnlimited) &&
          (i.isStandardUnlimited || i.quantity <= 0)
        )
    )
    .reduce((sum, i) => sum + (i.quantity || 0), 0);

  const totalUsedOrPlaced = items.reduce(
    (sum, i) => sum + (getUsedOrPlaced ? getUsedOrPlaced(i) : i.usedOrPlaced || 0),
    0
  );

  const totalRemaining = items.reduce(
    (sum, i) => sum + (getRemaining ? getRemaining(i) : i.remainingOrUnplaced || 0),
    0
  );

  // Totals for companion table
  const companionTotalLength = filteredCompanionItems.reduce(
    (sum, c) => sum + (c.length || 0) * (c.quantity || 0),
    0
  );
  const companionTotalQty = filteredCompanionItems.reduce(
    (sum, c) => sum + (c.quantity || 0),
    0
  );

  // Sorting for main table (12000 first, 6000 second always pinned at top in Stock)
  const displayItems = useMemo(() => {
    if (isStock) {
      const std12 = items.find(
        (i) =>
          (i.length === 12000 || i.id === 's_def_12000') &&
          (i.isStandard || i.isStandardUnlimited || i.length === 12000)
      );
      const std6 = items.find(
        (i) =>
          (i.length === 6000 || i.id === 's_def_6000') &&
          (i.isStandard || i.isStandardUnlimited || i.length === 6000)
      );
      const customItems = items.filter((i) => i.id !== std12?.id && i.id !== std6?.id);

      if (sortField) {
        customItems.sort((a, b) => {
          let diff = 0;
          if (sortField === 'orderIndex') diff = a.orderIndex - b.orderIndex;
          else if (sortField === 'length') diff = a.length - b.length;
          else if (sortField === 'quantity') diff = a.quantity - b.quantity;
          else if (sortField === 'mark') diff = (a.mark || '').localeCompare(b.mark || '');
          else if (sortField === 'notes') diff = (a.notes || '').localeCompare(b.notes || '');
          return sortDir === 'asc' ? diff : -diff;
        });
      }

      const pinned: DynamicRowItem[] = [];
      if (std12) pinned.push(std12);
      if (std6) pinned.push(std6);
      return [...pinned, ...customItems];
    } else {
      const list = [...items];
      if (sortField) {
        list.sort((a, b) => {
          let diff = 0;
          if (sortField === 'orderIndex') diff = a.orderIndex - b.orderIndex;
          else if (sortField === 'length') diff = a.length - b.length;
          else if (sortField === 'quantity') diff = a.quantity - b.quantity;
          else if (sortField === 'mark') diff = (a.mark || '').localeCompare(b.mark || '');
          else if (sortField === 'notes') diff = (a.notes || '').localeCompare(b.notes || '');
          return sortDir === 'asc' ? diff : -diff;
        });
      }
      return list;
    }
  }, [items, isStock, sortField, sortDir]);

  // Sorting for companion table (default descending by length)
  const sortedCompanionItems = useMemo(() => {
    const list = [...filteredCompanionItems];
    list.sort((a, b) => {
      let diff = 0;
      if (companionSortField === 'length') {
        diff = a.length - b.length;
      } else {
        diff = a.quantity - b.quantity;
      }
      return companionSortDir === 'asc' ? diff : -diff;
    });
    return list;
  }, [filteredCompanionItems, companionSortField, companionSortDir]);

  const handleSortToggle = (field: 'orderIndex' | 'mark' | 'length' | 'quantity' | 'notes') => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const handleCompanionSortToggle = (field: 'length' | 'quantity') => {
    if (companionSortField === field) {
      setCompanionSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setCompanionSortField(field);
      setCompanionSortDir(field === 'length' ? 'desc' : 'asc');
    }
  };

  const handleAddRow = () => {
    if (isLocked && isDemand) {
      onRequestUnlock?.();
      return;
    }
    const newItem: DynamicRowItem = {
      id: `row_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      orderIndex: items.length + 1,
      length: 0,
      quantity: 0,
      mark: '',
      isActive: true,
      color: isDemand ? getDefaultDemandColor(items.length) : undefined,
    };
    setItems((prev) => [...prev, newItem]);
  };

  const handleDeleteRow = (id: string) => {
    if (isLocked && isDemand) {
      onRequestUnlock?.();
      return;
    }
    setItems((prev) =>
      prev
        .filter((i) => i.id !== id)
        .map((item, idx) => ({ ...item, orderIndex: idx + 1 }))
    );
  };

  const handleMoveUp = (id: string) => {
    if (isLocked && isDemand) {
      onRequestUnlock?.();
      return;
    }
    setSortField(null);
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.id === id);
      if (idx === -1) return prev;
      const minIndex = isStock
        ? prev.filter((i) => i.isStandard || i.length === 6000 || i.length === 12000).length
        : 0;
      if (idx <= minIndex) return prev;

      const arr = [...prev];
      const temp = arr[idx - 1];
      arr[idx - 1] = arr[idx];
      arr[idx] = temp;
      return arr.map((item, i) => ({ ...item, orderIndex: i + 1 }));
    });
  };

  const handleMoveDown = (id: string) => {
    if (isLocked && isDemand) {
      onRequestUnlock?.();
      return;
    }
    setSortField(null);
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.id === id);
      if (idx === -1 || idx >= prev.length - 1) return prev;
      if (
        isStock &&
        (prev[idx].isStandard || prev[idx].length === 6000 || prev[idx].length === 12000)
      ) {
        return prev;
      }

      const arr = [...prev];
      const temp = arr[idx + 1];
      arr[idx + 1] = arr[idx];
      arr[idx] = temp;
      return arr.map((item, i) => ({ ...item, orderIndex: i + 1 }));
    });
  };

  const handleUpdate = <K extends keyof DynamicRowItem>(
    id: string,
    field: K,
    val: DynamicRowItem[K] | string
  ) => {
    if (isLocked && isDemand) {
      onRequestUnlock?.();
      return;
    }
    setItems((prev) =>
      prev.map((i) => {
        if (i.id !== id) return i;
        if (field === 'length') {
          const num = Math.max(0, parseFloat(String(val)) || 0);
          if (isStock && (num === 6000 || num === 12000)) {
            return {
              ...i,
              length: num,
              isStandard: true,
              isActive: false,
              isStandardUnlimited: true,
              mark: STANDARD_MARK_RU,
            };
          }
          const assignedColor =
            i.color || (isDemand ? getDefaultDemandColor(i.orderIndex - 1, num) : undefined);
          return { ...i, length: num, color: assignedColor };
        }
        if (field === 'quantity') {
          const qty = Math.max(0, parseInt(String(val), 10) || 0);
          return {
            ...i,
            quantity: qty,
            isStandardUnlimited: qty === 0 && (i.length === 6000 || i.length === 12000),
          };
        }
        return { ...i, [field]: val };
      })
    );
  };

  // Clear handler: for Stock leaves two default standard rows (6000 and 12000) pinned, unchecked by default
  const handleClear = () => {
    if (isLocked && isDemand) {
      onRequestUnlock?.();
      return;
    }
    if (isStock) {
      onUnlockMaterial?.();
      setItems([
        {
          id: 's_def_6000',
          orderIndex: 1,
          length: 6000,
          quantity: 0,
          isStandard: true,
          isActive: false,
          isStandardUnlimited: true,
          mark: STANDARD_MARK_RU,
        },
        {
          id: 's_def_12000',
          orderIndex: 2,
          length: 12000,
          quantity: 0,
          isStandard: true,
          isActive: false,
          isStandardUnlimited: true,
          mark: STANDARD_MARK_RU,
        },
      ]);
      showToast(t('toast.stockCleared'));
    } else {
      setItems([]);
      showToast(t('toast.demandCleared'));
    }
  };

  const handleExportCsv = () => {
    const profileLabel = currentMaterial || t('table.export.defaultProfileName');
    exportItemsToCsv(
      items.map((i) => ({
        length: i.length,
        quantity: i.quantity,
        mark: i.mark,
        notes: i.notes,
      })),
      currentMaterial,
      `${title}_${profileLabel}_${new Date().toISOString().slice(0, 10)}.csv`
    );
  };

  const handleExportXml = () => {
    const profileLabel = currentMaterial || t('table.export.defaultProfileName');
    exportItemsToXml(
      items.map((i) => ({
        length: i.length,
        quantity: i.quantity,
        mark: i.mark,
        notes: i.notes,
      })),
      isStock ? XML_ROOT_TAG_STOCK : XML_ROOT_TAG_DEMAND,
      currentMaterial,
      `${title}_${profileLabel}_${new Date().toISOString().slice(0, 10)}.xml`
    );
  };

  // File Upload with Material Filtering for Multi-Material XML files
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isLocked && isDemand) {
      onRequestUnlock?.();
      e.target.value = '';
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;

      if (file.name.toLowerCase().endsWith('.xml')) {
        const parsed = parseItemsFromXml(text, currentMaterial);
        if (parsed.items.length > 0) {
          const newItems: DynamicRowItem[] = parsed.items.map((p, idx) => ({
            id: `imp_${Date.now()}_${idx}`,
            orderIndex: idx + 1,
            length: p.length,
            quantity: p.quantity,
            mark: p.mark,
            notes: p.notes,
            isActive: true,
            isStandard: p.length === 6000 || p.length === 12000,
            isStandardUnlimited: (p.length === 6000 || p.length === 12000) && p.quantity === 0,
            color:
              (p as { color?: string }).color ||
              (isDemand ? getDefaultDemandColor(idx, p.length) : undefined),
          }));
          setItems(newItems);
          if (parsed.detectedMaterial && onMaterialChange) {
            onMaterialChange(parsed.detectedMaterial, 'file');
          }
          showToast(
            t('toast.xmlImported', {
              items: plural('common.plurals.items', newItems.length, {
                count: formatNumber(newItems.length, 0),
              }),
              material: parsed.detectedMaterial || currentMaterial,
            })
          );
        } else {
          showToast(t('toast.xmlNoMaterialItems', { material: currentMaterial }));
        }
      } else {
        const parsed = parseItemsFromCsv(text);
        if (parsed.length > 0) {
          const newItems: DynamicRowItem[] = parsed.map((p, idx) => ({
            id: `imp_${Date.now()}_${idx}`,
            orderIndex: idx + 1,
            length: p.length,
            quantity: p.quantity,
            mark: p.mark,
            notes: p.notes,
            isActive: true,
            isStandard: p.length === 6000 || p.length === 12000,
            isStandardUnlimited: (p.length === 6000 || p.length === 12000) && p.quantity === 0,
            color:
              (p as { color?: string }).color ||
              (isDemand ? getDefaultDemandColor(idx, p.length) : undefined),
          }));
          setItems(newItems);
          showToast(
            t('toast.csvImported', {
              items: plural('common.plurals.positionsWord', newItems.length, {
                count: formatNumber(newItems.length, 0),
              }),
            })
          );
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start notranslate" translate="no">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed bottom-4 right-4 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-lg shadow-xl border border-slate-700 text-xs font-semibold flex items-center gap-2 animate-bounce">
          <Check className="w-4 h-4 text-emerald-400" />
          <span>{notification}</span>
        </div>
      )}

      {/* Primary Input Block (Stock or Parts needed) - 8 cols */}
      <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs flex flex-col notranslate" translate="no">
        {/* ROW 1: Title - strictly h-11 (44px) - Clean title with lock status badge */}
        <div className="h-11 px-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 notranslate" translate="no">
          <div className="flex items-center gap-2.5 notranslate" translate="no">
            <span className="text-lg font-black text-slate-900 tracking-tight">{title}</span>
            {isDemand && isLocked && (
              <button
                type="button"
                onClick={onRequestUnlock}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-lg cursor-pointer shadow-2xs transition-colors"
                title={t('table.lock.title')}
              >
                <Lock className="w-3.5 h-3.5 text-amber-600" />
                <span>{t('table.lock.badge')}</span>
              </button>
            )}
          </div>
        </div>

        {/* ROW 2: Action Toolbar - strictly h-11 (44px) */}
        <div className="h-11 px-3 bg-slate-100/90 border-b border-slate-200 flex items-center justify-between gap-1.5 text-xs notranslate" translate="no">
          <div className="flex items-center gap-1.5 notranslate" translate="no">
            <button
              type="button"
              onClick={handleAddRow}
              translate="no"
              className={`flex items-center gap-1 px-2.5 py-1 font-semibold text-white rounded-lg transition-colors shadow-2xs whitespace-nowrap cursor-pointer ${
                isDemand ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-blue-600 hover:bg-blue-500'
              }`}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>{t('table.toolbar.addRow')}</span>
            </button>

            {/* Mobile Actions Dropdown */}
            <div ref={mobileActionsRef} className="relative sm:hidden">
              <button
                type="button"
                onClick={() => setShowMobileActions(!showMobileActions)}
                className="flex items-center gap-1 px-2 py-1 font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors shadow-2xs whitespace-nowrap cursor-pointer"
              >
                <span>{t('table.toolbar.actions')}</span>
                <ChevronDown className="w-3 h-3 text-slate-500" />
              </button>

              {showMobileActions && (
                <div className="absolute left-0 top-full mt-1.5 w-48 bg-white rounded-lg shadow-xl border border-slate-200 p-1.5 z-40 space-y-1 text-xs">
                  {onOpenPasteModal && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileActions(false);
                        if (isLocked && isDemand) {
                          onRequestUnlock?.();
                          return;
                        }
                        onOpenPasteModal();
                      }}
                      className="w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-slate-100 text-slate-700"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5 text-blue-600" />
                      <span>{t('table.toolbar.fromExcel')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileActions(false);
                      setShowColumnsPopover(true);
                    }}
                    className="w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-slate-100 text-slate-700"
                  >
                    <Columns className="w-3.5 h-3.5 text-slate-600" />
                    <span>{t('table.toolbar.columns')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileActions(false);
                      handleExportCsv();
                    }}
                    className="w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-slate-100 text-slate-700"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{t('table.toolbar.exportCsv')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileActions(false);
                      handleExportXml();
                    }}
                    className="w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-slate-100 text-slate-700"
                  >
                    <Download className="w-3.5 h-3.5 text-amber-600" />
                    <span>{t('table.toolbar.exportXml')}</span>
                  </button>
                  {isStock ? (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileActions(false);
                        setIsStockUploadModalOpen(true);
                      }}
                      className="w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-blue-50 text-blue-700 font-semibold"
                    >
                      <Upload className="w-3.5 h-3.5 text-blue-600" />
                      <span>{t('table.toolbar.uploadStockMobile')}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileActions(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-slate-100 text-slate-700"
                    >
                      <Upload className="w-3.5 h-3.5 text-blue-600" />
                      <span>{t('table.toolbar.uploadFromFileMobile')}</span>
                    </button>
                  )}
                  <div className="border-t border-slate-100 my-1"></div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileActions(false);
                      handleClear();
                    }}
                    className="w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-rose-50 text-rose-600 font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    <span>{t('table.toolbar.clearMobile')}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Desktop Actions Toolbar */}
            <div className="hidden sm:flex items-center gap-1.5 notranslate" translate="no">
              {onOpenPasteModal && (
                <button
                  type="button"
                  onClick={() => {
                    if (isLocked && isDemand) {
                      onRequestUnlock?.();
                      return;
                    }
                    onOpenPasteModal();
                  }}
                  translate="no"
                  className="flex items-center gap-1 px-2.5 py-1 font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  title={t('table.toolbar.fromExcelTitle')}
                >
                  <ClipboardPaste className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>{t('table.toolbar.fromExcel')}</span>
                </button>
              )}

              {/* Column Customizer Button */}
              <div ref={columnsPopoverRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowColumnsPopover(!showColumnsPopover)}
                  translate="no"
                  className={`flex items-center gap-1 px-2 py-1 font-medium border rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    showColumnsPopover
                      ? 'bg-blue-50 text-blue-700 border-blue-300'
                      : 'bg-white text-slate-600 hover:text-slate-900 border-slate-200'
                  }`}
                  title={t('table.toolbar.columnsTitle')}
                >
                  <Columns className="w-3 h-3 text-slate-600" />
                  <span>{t('table.toolbar.columns')}</span>
                </button>

                {/* Columns Popover */}
                {showColumnsPopover && (
                  <div className="absolute left-0 top-full mt-1.5 w-52 bg-white rounded-lg shadow-lg border border-slate-200 p-2.5 z-30 space-y-2 text-xs">
                    <div className="font-bold text-slate-900 border-b pb-1 text-[11px] uppercase tracking-wider">
                      {t('table.columns.heading')}
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={columnsConfig.mark}
                        onChange={(e) =>
                          setColumnsConfig((prev) => ({ ...prev, mark: e.target.checked }))
                        }
                        className="w-3.5 h-3.5 text-blue-600 rounded"
                      />
                      <span className="font-medium">{t('table.columns.mark')}</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={columnsConfig.notes}
                        onChange={(e) =>
                          setColumnsConfig((prev) => ({ ...prev, notes: e.target.checked }))
                        }
                        className="w-3.5 h-3.5 text-blue-600 rounded"
                      />
                      <span className="font-medium">{t('table.columns.notes')}</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={columnsConfig.usedOrPlaced}
                        onChange={(e) =>
                          setColumnsConfig((prev) => ({
                            ...prev,
                            usedOrPlaced: e.target.checked,
                          }))
                        }
                        className="w-3.5 h-3.5 text-blue-600 rounded"
                      />
                      <span className="font-medium">{usedOrPlacedColHeader}</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={columnsConfig.remainingOrUnplaced}
                        onChange={(e) =>
                          setColumnsConfig((prev) => ({
                            ...prev,
                            remainingOrUnplaced: e.target.checked,
                          }))
                        }
                        className="w-3.5 h-3.5 text-blue-600 rounded"
                      />
                      <span className="font-medium">{remainingPopoverLabel}</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={columnsConfig.order}
                        onChange={(e) =>
                          setColumnsConfig((prev) => ({ ...prev, order: e.target.checked }))
                        }
                        className="w-3.5 h-3.5 text-blue-600 rounded"
                      />
                      <span className="font-medium">{t('table.columns.order')}</span>
                    </label>
                  </div>
                )}
              </div>

              {/* Export buttons */}
              <button
                type="button"
                onClick={handleExportCsv}
                translate="no"
                className="flex items-center gap-1 px-2 py-1 font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                title={t('table.toolbar.exportCsvTitle')}
              >
                <Download className="w-3 h-3 text-emerald-600 shrink-0" />
                <span>CSV</span>
              </button>

              <button
                type="button"
                onClick={handleExportXml}
                translate="no"
                className="flex items-center gap-1 px-2 py-1 font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                title={t('table.toolbar.exportXmlTitle')}
              >
                <Download className="w-3 h-3 text-amber-600 shrink-0" />
                <span>XML</span>
              </button>

              {isStock ? (
                <button
                  type="button"
                  onClick={() => setIsStockUploadModalOpen(true)}
                  translate="no"
                  className="flex items-center gap-1 px-2 py-1 font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  title={t('table.toolbar.uploadStockDesktopTitle')}
                >
                  <Upload className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>{t('table.toolbar.uploadStockDesktop')}</span>
                </button>
              ) : (
                <label
                  translate="no"
                  className="flex items-center gap-1 px-2 py-1 font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  title={t('table.toolbar.uploadDemandDesktopTitle')}
                >
                  <Upload className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>{t('table.toolbar.uploadDemandDesktop')}</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xml,.csv"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleClear}
            translate="no"
            className="hidden sm:flex items-center gap-1 px-2 py-1 font-medium text-slate-500 hover:text-rose-600 bg-white hover:bg-rose-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer ml-auto"
            title={t('table.toolbar.clearTitle')}
          >
            <Trash2 className="w-3 h-3 text-slate-400 shrink-0" />
            <span>{t('table.toolbar.clear')}</span>
          </button>
        </div>

        {/* Excel-style Data Grid */}
        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full text-left text-xs border-collapse">
            <thead
              className={`text-white select-none sticky top-0 z-10 font-bold ${
                isDemand ? 'bg-emerald-600' : 'bg-blue-600'
              }`}
            >
              <tr className="h-9">
                <th
                  className={`py-2 px-1 text-center w-7 ${
                    isDemand ? 'bg-emerald-700/80' : 'bg-blue-700/80'
                  }`}
                ></th>
                <th
                  onClick={() => handleSortToggle('orderIndex')}
                  className={`py-2 px-2 text-center w-10 border-r cursor-pointer hover:bg-black/10 transition-colors select-none ${
                    isDemand ? 'border-emerald-400' : 'border-blue-400'
                  }`}
                  title={t('table.headers.indexTitle')}
                >
                  <div className="flex items-center justify-center gap-0.5">
                    <span>{t('table.headers.index')}</span>
                    {sortField === 'orderIndex' ? (
                      sortDir === 'asc' ? (
                        <ArrowUp className="w-3 h-3" />
                      ) : (
                        <ArrowDown className="w-3 h-3" />
                      )
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40 hover:opacity-100" />
                    )}
                  </div>
                </th>
                {isDemand && (
                  <th
                    className="py-2 px-1 text-center w-8 border-r border-emerald-400 select-none text-[10px] font-bold uppercase tracking-wider"
                    title={t('table.headers.colorTitle')}
                  >
                    {t('table.headers.color')}
                  </th>
                )}
                {columnsConfig.mark && (
                  <th
                    onClick={() => handleSortToggle('mark')}
                    className={`py-2 px-3 border-r min-w-[120px] cursor-pointer hover:bg-black/10 transition-colors select-none ${
                      isDemand ? 'border-emerald-400' : 'border-blue-400'
                    }`}
                    title={t('table.headers.markTitle')}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span>{t('table.headers.mark')}</span>
                      {sortField === 'mark' ? (
                        sortDir === 'asc' ? (
                          <ArrowUp className="w-3 h-3 shrink-0" />
                        ) : (
                          <ArrowDown className="w-3 h-3 shrink-0" />
                        )
                      ) : (
                        <ArrowUpDown className="w-2.5 h-2.5 opacity-40 hover:opacity-100 shrink-0" />
                      )}
                    </div>
                  </th>
                )}
                <th
                  onClick={() => handleSortToggle('length')}
                  className={`py-2 px-3 border-r cursor-pointer hover:bg-black/10 transition-colors select-none ${
                    isDemand ? 'border-emerald-400' : 'border-blue-400'
                  }`}
                  title={t('table.headers.lengthTitle')}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span>
                      {t('table.headers.length')}
                      {isDemand && (
                        <span
                          className="text-amber-300 font-extrabold ml-0.5"
                          title={t('table.headers.requiredTitle')}
                        >
                          *
                        </span>
                      )}
                    </span>
                    {sortField === 'length' ? (
                      sortDir === 'asc' ? (
                        <ArrowUp className="w-3 h-3 shrink-0" />
                      ) : (
                        <ArrowDown className="w-3 h-3 shrink-0" />
                      )
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40 hover:opacity-100 shrink-0" />
                    )}
                  </div>
                </th>
                <th
                  onClick={() => handleSortToggle('quantity')}
                  className={`py-2 px-3 border-r w-44 min-w-[170px] max-w-[170px] cursor-pointer hover:bg-black/10 transition-colors select-none ${
                    isDemand ? 'border-emerald-400' : 'border-blue-400'
                  }`}
                  title={
                    isStock
                      ? t('table.headers.quantityStockTitle')
                      : t('table.headers.quantityDemandTitle')
                  }
                >
                  <div className="flex items-center justify-between gap-1">
                    <span>
                      {t('table.headers.quantity')}
                      <span
                        className="text-amber-300 font-extrabold ml-0.5"
                        title={
                          isStock
                            ? t('table.headers.quantityStockRequiredTitle')
                            : t('table.headers.quantityDemandRequiredTitle')
                        }
                      >
                        *
                      </span>
                    </span>
                    {sortField === 'quantity' ? (
                      sortDir === 'asc' ? (
                        <ArrowUp className="w-3 h-3 shrink-0" />
                      ) : (
                        <ArrowDown className="w-3 h-3 shrink-0" />
                      )
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40 hover:opacity-100 shrink-0" />
                    )}
                  </div>
                </th>
                {columnsConfig.usedOrPlaced && (
                  <th
                    className={`py-2 px-3 border-r ${
                      isDemand ? 'border-emerald-400' : 'border-blue-400'
                    }`}
                  >
                    {usedOrPlacedColHeader}
                  </th>
                )}
                {columnsConfig.remainingOrUnplaced && (
                  <th
                    className={`py-2 px-3 border-r ${
                      isDemand ? 'border-emerald-400' : 'border-blue-400'
                    }`}
                  >
                    {remainingColHeader}
                  </th>
                )}
                {columnsConfig.notes && (
                  <th
                    onClick={() => handleSortToggle('notes')}
                    className={`py-2 px-3 border-r cursor-pointer hover:bg-black/10 transition-colors select-none ${
                      isDemand ? 'border-emerald-400' : 'border-blue-400'
                    }`}
                    title={t('table.headers.notesTitle')}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span>{t('table.headers.notes')}</span>
                      {sortField === 'notes' ? (
                        sortDir === 'asc' ? (
                          <ArrowUp className="w-3 h-3 shrink-0" />
                        ) : (
                          <ArrowDown className="w-3 h-3 shrink-0" />
                        )
                      ) : (
                        <ArrowUpDown className="w-2.5 h-2.5 opacity-40 hover:opacity-100 shrink-0" />
                      )}
                    </div>
                  </th>
                )}
                {columnsConfig.order && (
                  <th className="py-2 px-2 text-center w-14 select-none">
                    {t('table.headers.order')}
                  </th>
                )}
              </tr>

              {/* Summary Row inside the table matching height */}
              <tr
                className={`text-white font-mono text-[11px] h-7 ${
                  isDemand
                    ? 'bg-emerald-800 border-b border-emerald-600'
                    : 'bg-blue-800/90 border-b border-blue-600'
                }`}
              >
                <td
                  className={`py-1 px-1 ${
                    isDemand ? 'bg-emerald-900/40' : 'bg-blue-900/40'
                  }`}
                ></td>
                <td className="py-1 px-2 text-center">—</td>
                {isDemand && <td className="py-1 px-1 text-center font-bold">—</td>}
                {columnsConfig.mark && <td className="py-1 px-3">—</td>}
                <td className="py-1 px-3 font-bold">
                  {isStock ? '—' : totalLength > 0 ? formatNumber(totalLength, 0) : '—'}
                </td>
                <td className="py-1 px-3 font-semibold w-44 min-w-[170px] max-w-[170px]">
                  {hasAutoStandard
                    ? fixedQtyTotal > 0
                      ? t('table.summary.totalCountPcsPlusAuto', {
                          count: formatNumber(fixedQtyTotal, 0),
                        })
                      : t('table.summary.totalAuto')
                    : fixedQtyTotal > 0
                      ? t('table.summary.totalCountPcs', {
                          count: formatNumber(fixedQtyTotal, 0),
                        })
                      : '—'}
                </td>
                {columnsConfig.usedOrPlaced && (
                  <td className="py-1 px-3 font-semibold">
                    {!hasCalculated
                      ? '—'
                      : totalUsedOrPlaced > 0
                        ? t('table.summary.totalCountPcs', {
                            count: formatNumber(totalUsedOrPlaced, 0),
                          })
                        : '—'}
                  </td>
                )}
                {columnsConfig.remainingOrUnplaced && (
                  <td className="py-1 px-3 font-semibold">
                    {!hasCalculated
                      ? '—'
                      : totalRemaining > 0
                        ? t('table.summary.totalCountPcs', {
                            count: formatNumber(totalRemaining, 0),
                          })
                        : '—'}
                  </td>
                )}
                {columnsConfig.notes && <td className="py-1 px-3">—</td>}
                {columnsConfig.order && <td className="py-1 px-2 text-center"></td>}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {displayItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={
                      2 +
                      (isDemand ? 1 : 0) +
                      (columnsConfig.mark ? 1 : 0) +
                      1 +
                      1 +
                      (columnsConfig.usedOrPlaced ? 1 : 0) +
                      (columnsConfig.remainingOrUnplaced ? 1 : 0) +
                      (columnsConfig.notes ? 1 : 0) +
                      (columnsConfig.order ? 1 : 0)
                    }
                    className="py-8 text-center text-slate-400 text-xs"
                  >
                    {t('table.empty')}
                  </td>
                </tr>
              ) : (
                displayItems.map((item: DynamicRowItem, idx: number) => {
                  const isStandardLength =
                    isStock &&
                    (item.isStandard || item.length === 6000 || item.length === 12000);
                  const isAutoCalculated =
                    isStandardLength && (item.quantity === 0 || item.isStandardUnlimited);

                  const actualIdx = items.findIndex((i) => i.id === item.id);
                  const minMovableIndex = isStock
                    ? items.filter(
                        (i) => i.isStandard || i.length === 6000 || i.length === 12000
                      ).length
                    : 0;
                  const isUpDisabled = isStandardLength || actualIdx <= minMovableIndex;
                  const isDownDisabled =
                    isStandardLength || actualIdx === -1 || actualIdx >= items.length - 1;
                  const lengthError = errorMap.get(`${item.id}:length`);
                  const qtyError = errorMap.get(`${item.id}:quantity`);
                  const showLengthError = Boolean(
                    lengthError && revealedCells.has(`${item.id}:length`)
                  );
                  const showQtyError = Boolean(
                    qtyError && revealedCells.has(`${item.id}:quantity`)
                  );
                  const colorLabel = item.length
                    ? `${item.length} ${t('common.units.mm')}`
                    : t('table.row.colorPartFallback');
                  const displayMark = isStandardMark(item.mark)
                    ? t('table.values.standardMark')
                    : item.mark || '';

                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors ${
                        item.isActive === false
                          ? 'bg-slate-100/70 opacity-50 text-slate-400'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      {/* Control column */}
                      <td className="py-1 px-1 text-center bg-slate-50/60">
                        {isStandardLength ? (
                          <input
                            type="checkbox"
                            checked={item.isActive !== false}
                            onChange={(e) => handleUpdate(item.id, 'isActive', e.target.checked)}
                            title={
                              item.isActive !== false
                                ? t('table.row.standardEnabledTitle')
                                : t('table.row.standardDisabledTitle')
                            }
                            className="w-3.5 h-3.5 text-blue-600 rounded cursor-pointer"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(item.id)}
                            title={t('table.row.deleteTitle')}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>

                      {/* Index */}
                      <td className="py-1.5 px-2 text-center font-mono font-bold text-slate-700 bg-slate-50/80 border-r border-slate-200">
                        {item.orderIndex}
                      </td>

                      {/* Color indicator in Parts needed */}
                      {isDemand && (
                        <td className="py-1.5 px-1 text-center border-r border-slate-200 bg-slate-50/40">
                          <label
                            className={`relative inline-block w-4 h-4 rounded-xs border border-black/35 shadow-2xs transition-transform overflow-hidden align-middle ${
                              isLocked
                                ? 'cursor-not-allowed opacity-90'
                                : 'cursor-pointer hover:scale-110 hover:ring-2 hover:ring-emerald-400'
                            }`}
                            style={{
                              backgroundColor:
                                item.color || getDefaultDemandColor(idx, item.length),
                            }}
                            title={
                              isLocked
                                ? t('table.row.colorLockedTitle', { label: colorLabel })
                                : t('table.row.colorUnlockedTitle', { label: colorLabel })
                            }
                            onClick={(e) => {
                              if (isLocked) {
                                e.preventDefault();
                                onRequestUnlock?.();
                              }
                            }}
                          >
                            <input
                              type="color"
                              value={item.color || getDefaultDemandColor(idx, item.length)}
                              disabled={isLocked}
                              onChange={(e) => handleUpdate(item.id, 'color', e.target.value)}
                              className="opacity-0 absolute inset-0 w-full h-full cursor-pointer disabled:cursor-not-allowed"
                            />
                          </label>
                        </td>
                      )}

                      {/* Designation (mark) */}
                      {columnsConfig.mark && (
                        <td className="py-1 px-2 border-r border-slate-200">
                          <input
                            type="text"
                            value={displayMark}
                            readOnly={isLocked && isDemand}
                            onClick={() => {
                              if (isLocked && isDemand) onRequestUnlock?.();
                            }}
                            onChange={(e) => handleUpdate(item.id, 'mark', e.target.value)}
                            placeholder={
                              isDemand
                                ? t('table.row.markDemandPlaceholder')
                                : t('table.row.markStockPlaceholder')
                            }
                            className={`w-full text-xs text-slate-800 bg-transparent border-0 px-1 py-0.5 focus:outline-hidden focus:bg-white focus:ring-1 focus:ring-blue-500 rounded ${
                              isLocked && isDemand ? 'cursor-pointer hover:bg-amber-50/50' : ''
                            }`}
                          />
                        </td>
                      )}

                      {/* Length input */}
                      <td className="py-1 px-2 bg-emerald-50/40 border-r border-slate-200">
                        {isStandardLength ? (
                          <div className="flex items-center justify-between px-1 py-0.5">
                            <span className="font-mono font-bold text-slate-900">
                              {item.length}
                            </span>
                            <span className="text-[10px] text-blue-700 bg-blue-50 px-1 py-0.2 rounded font-semibold">
                              {t('table.values.standardBadge')}
                            </span>
                          </div>
                        ) : (
                          <input
                            type="number"
                            min="1"
                            value={item.length || ''}
                            readOnly={isLocked && isDemand}
                            data-validation-cell={`${tableType}:${item.id}:length`}
                            title={
                              showLengthError && lengthError
                                ? formatValidationError(lengthError, t)
                                : undefined
                            }
                            onClick={() => {
                              if (isLocked && isDemand) onRequestUnlock?.();
                            }}
                            onChange={(e) => handleUpdate(item.id, 'length', e.target.value)}
                            onBlur={() => markCellBlurred(item.id, 'length')}
                            placeholder="0"
                            className={`w-full font-mono font-bold text-slate-900 px-1 py-0.5 focus:outline-hidden rounded transition-colors ${
                              showLengthError
                                ? 'bg-rose-50 border border-rose-500 ring-1 ring-rose-300 focus:bg-rose-50 focus:ring-rose-500'
                                : 'bg-transparent border border-transparent focus:bg-white focus:ring-1 focus:ring-blue-500'
                            } ${isLocked && isDemand ? 'cursor-pointer hover:bg-amber-50/50' : ''}`}
                          />
                        )}
                      </td>

                      {/* Quantity input */}
                      <td className="py-1 px-2 bg-emerald-50/40 border-r border-slate-200 w-44 min-w-[170px] max-w-[170px]">
                        {isStandardLength && item.isActive === false ? (
                          <div className="flex items-center justify-between gap-1 opacity-50">
                            <span className="text-[11px] font-semibold text-slate-400 font-mono bg-slate-100 px-1.5 py-0.5 rounded whitespace-nowrap">
                              {item.quantity > 0
                                ? t('table.row.qtyPcs', { count: item.quantity })
                                : t('table.values.asNeeded')}
                            </span>
                            <span className="text-[10px] text-slate-400 font-semibold cursor-not-allowed whitespace-nowrap">
                              {t('table.values.off')}
                            </span>
                          </div>
                        ) : isStandardLength && isAutoCalculated ? (
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-semibold text-blue-700 font-mono bg-blue-100/70 px-1.5 py-0.5 rounded whitespace-nowrap">
                              {t('table.values.asNeeded')}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                handleUpdate(item.id, 'quantity', 1);
                                handleUpdate(item.id, 'isStandardUnlimited', false);
                              }}
                              title={t('table.row.setFixedQtyTitle')}
                              className="text-[10px] text-slate-600 hover:text-blue-700 underline font-semibold cursor-pointer whitespace-nowrap"
                            >
                              {t('table.values.set')}
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min="0"
                              value={
                                item.quantity === 0 && isStandardLength
                                  ? ''
                                  : item.quantity || ''
                              }
                              readOnly={isLocked && isDemand}
                              data-validation-cell={`${tableType}:${item.id}:quantity`}
                              title={
                                showQtyError && qtyError
                                  ? formatValidationError(qtyError, t)
                                  : undefined
                              }
                              onClick={() => {
                                if (isLocked && isDemand) onRequestUnlock?.();
                              }}
                              onChange={(e) => handleUpdate(item.id, 'quantity', e.target.value)}
                              onBlur={() => markCellBlurred(item.id, 'quantity')}
                              placeholder="1"
                              className={`w-full font-mono font-bold text-blue-700 px-1 py-0.5 focus:outline-hidden rounded transition-colors ${
                                showQtyError
                                  ? 'bg-rose-50 border border-rose-500 ring-1 ring-rose-300 focus:bg-rose-50 focus:ring-rose-500'
                                  : 'bg-transparent border border-transparent focus:bg-white focus:ring-1 focus:ring-blue-500'
                              } ${isLocked && isDemand ? 'cursor-pointer hover:bg-amber-50/50' : ''}`}
                            />
                            {isStandardLength && (
                              <button
                                type="button"
                                onClick={() => {
                                  handleUpdate(item.id, 'quantity', 0);
                                  handleUpdate(item.id, 'isStandardUnlimited', true);
                                }}
                                title={t('table.row.switchToAutoTitle')}
                                className="text-[10px] text-blue-600 hover:text-blue-800 whitespace-nowrap cursor-pointer px-1 py-0.5 bg-blue-50 rounded font-semibold"
                              >
                                {t('table.values.asNeededShort')}
                              </button>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Used or Placed (calculated) */}
                      {columnsConfig.usedOrPlaced && (
                        <td className="py-1.5 px-3 font-mono font-semibold text-slate-700 border-r border-slate-200">
                          {(() => {
                            if (!hasCalculated) return '—';
                            const val = getUsedOrPlaced ? getUsedOrPlaced(item) : item.usedOrPlaced;
                            return typeof val === 'number' && val > 0 ? val : '—';
                          })()}
                        </td>
                      )}

                      {/* Remaining or Unplaced (calculated) */}
                      {columnsConfig.remainingOrUnplaced && (
                        <td className="py-1.5 px-3 font-mono font-semibold text-slate-700 border-r border-slate-200">
                          {(() => {
                            if (!hasCalculated) return '—';
                            if (isAutoCalculated) {
                              return (
                                <span className="text-[10px] text-slate-400 font-sans">
                                  {t('table.values.asNeeded')}
                                </span>
                              );
                            }
                            const val = getRemaining ? getRemaining(item) : item.remainingOrUnplaced;
                            return typeof val === 'number' && val > 0 ? val : '—';
                          })()}
                        </td>
                      )}

                      {/* Notes (optional) */}
                      {columnsConfig.notes && (
                        <td className="py-1 px-2 border-r border-slate-200">
                          <input
                            type="text"
                            value={item.notes || ''}
                            readOnly={isLocked && isDemand}
                            onClick={() => {
                              if (isLocked && isDemand) onRequestUnlock?.();
                            }}
                            onChange={(e) => handleUpdate(item.id, 'notes', e.target.value)}
                            placeholder={t('table.row.notesPlaceholder')}
                            className={`w-full text-xs text-slate-600 bg-transparent border-0 px-1 py-0.5 focus:outline-hidden focus:bg-white rounded ${
                              isLocked && isDemand ? 'cursor-pointer hover:bg-amber-50/50' : ''
                            }`}
                          />
                        </td>
                      )}

                      {/* Row Reordering */}
                      {columnsConfig.order && (
                        <td className="py-1 px-1 text-center flex items-center justify-center gap-0.5">
                          {isStandardLength ? (
                            <span className="text-slate-300 font-mono text-[10px] select-none">
                              —
                            </span>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleMoveUp(item.id)}
                                disabled={isUpDisabled}
                                title={t('table.row.moveUpTitle')}
                                className={`p-1 rounded ${
                                  isUpDisabled
                                    ? 'text-slate-300 cursor-not-allowed'
                                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200 cursor-pointer'
                                }`}
                              >
                                <ChevronUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveDown(item.id)}
                                disabled={isDownDisabled}
                                title={t('table.row.moveDownTitle')}
                                className={`p-1 rounded ${
                                  isDownDisabled
                                    ? 'text-slate-300 cursor-not-allowed'
                                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200 cursor-pointer'
                                }`}
                              >
                                <ChevronDown className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Companion Result Block (Stock left or Unplaced parts) - 4 cols */}
      <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs flex flex-col notranslate" translate="no">
        {/* ROW 1: Title */}
        <div className="h-11 px-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 notranslate" translate="no">
          <div className="flex items-center gap-2 notranslate" translate="no">
            <span className="text-lg font-black text-slate-900 tracking-tight">
              {companionTitle}
            </span>
          </div>
        </div>

        {/* ROW 2: Companion Toolbar */}
        <div className="h-11 px-3 bg-slate-100/90 border-b border-slate-200 flex items-center justify-between gap-2 text-xs notranslate" translate="no">
          {isStock ? (
            <>
              <span className="text-[11px] text-slate-500 font-medium">
                {hasCalculated && filteredCompanionItems.length > 0
                  ? t('table.companion.readyToExport')
                  : t('table.companion.warehouseRemnants')}
              </span>
              <button
                type="button"
                onClick={() => setIsExportModalOpen(true)}
                disabled={!hasCalculated || filteredCompanionItems.length === 0}
                className={`flex items-center gap-1.5 px-3 py-1 font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer ml-auto ${
                  hasCalculated && filteredCompanionItems.length > 0
                    ? 'text-slate-800 bg-white hover:bg-slate-50 border border-slate-300'
                    : 'text-slate-400 bg-slate-50 border border-slate-200 cursor-not-allowed'
                }`}
                title={t('table.companion.exportRemnantsTitle')}
              >
                <Download className="w-3.5 h-3.5 text-blue-600" />
                <span>{t('table.companion.exportRemnants')}</span>
              </button>
            </>
          ) : (
            <div className="flex items-center justify-between w-full text-[11px] text-slate-500">
              <span>{t('table.companion.cuttingStatusLabel')}</span>
              <span className="font-semibold text-slate-700">
                {!hasCalculated
                  ? t('table.companion.statusNotCalculated')
                  : filteredCompanionItems.length > 0
                    ? t('table.companion.statusHasUnplaced')
                    : t('table.companion.statusAllPlaced')}
              </span>
            </div>
          )}
        </div>

        {/* Companion Grid */}
        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full text-left text-xs border-collapse">
            <thead
              className={`text-white select-none sticky top-0 z-10 font-bold ${
                isDemand ? 'bg-rose-600' : 'bg-slate-600'
              }`}
            >
              <tr className="h-9">
                <th
                  onClick={() => handleCompanionSortToggle('length')}
                  className={`py-2 px-3 border-r cursor-pointer hover:bg-black/10 transition-colors select-none ${
                    isDemand ? 'border-rose-500' : 'border-slate-500'
                  }`}
                  title={t('table.companion.sortByLengthTitle')}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span>{t('table.headers.length')}</span>
                    {companionSortField === 'length' ? (
                      companionSortDir === 'asc' ? (
                        <ArrowUp className="w-3 h-3 shrink-0" />
                      ) : (
                        <ArrowDown className="w-3 h-3 shrink-0" />
                      )
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40 hover:opacity-100 shrink-0" />
                    )}
                  </div>
                </th>
                <th
                  onClick={() => handleCompanionSortToggle('quantity')}
                  className="py-2 px-3 cursor-pointer hover:bg-black/10 transition-colors select-none"
                  title={t('table.companion.sortByQtyTitle')}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span>{t('table.headers.quantity')}</span>
                    {companionSortField === 'quantity' ? (
                      companionSortDir === 'asc' ? (
                        <ArrowUp className="w-3 h-3 shrink-0" />
                      ) : (
                        <ArrowDown className="w-3 h-3 shrink-0" />
                      )
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40 hover:opacity-100 shrink-0" />
                    )}
                  </div>
                </th>
              </tr>
              {/* Summary Row */}
              <tr
                className={`text-white font-mono text-[11px] h-7 ${
                  isDemand
                    ? 'bg-rose-800 border-b border-rose-700'
                    : 'bg-slate-700 border-b border-slate-600'
                }`}
              >
                <td
                  className={`py-1 px-3 font-bold border-r ${
                    isDemand ? 'border-rose-700' : 'border-slate-600'
                  }`}
                >
                  {hasCalculated && companionTotalLength > 0
                    ? formatNumber(companionTotalLength, 0)
                    : '—'}
                </td>
                <td className="py-1 px-3">
                  {hasCalculated && companionTotalQty > 0
                    ? t('table.summary.totalCountPcs', {
                        count: formatNumber(companionTotalQty, 0),
                      })
                    : '—'}
                </td>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {sortedCompanionItems.length === 0 ? (
                <tr>
                  <td colSpan={2} className="py-8 text-center text-slate-400 text-xs">
                    {isStock
                      ? !hasCalculated
                        ? t('table.companion.emptyStockNotCalculated')
                        : t('table.companion.emptyStockAllUsed')
                      : !hasCalculated
                        ? t('table.companion.emptyDemandNotCalculated')
                        : '—'}
                  </td>
                </tr>
              ) : (
                sortedCompanionItems.map((comp: CompanionResultItem, idx: number) => (
                  <tr key={idx} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2 px-3 font-mono font-bold text-slate-800 border-r border-slate-200">
                      {comp.length}
                    </td>
                    <td
                      className={`py-2 px-3 font-mono font-bold ${
                        isDemand ? 'text-rose-700' : 'text-blue-700'
                      }`}
                    >
                      {comp.quantity}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dedicated Warehouse Upload & Analysis Modal */}
      {isStock && (
        <StockUploadModal
          isOpen={isStockUploadModalOpen}
          onClose={() => setIsStockUploadModalOpen(false)}
          currentMaterial={currentMaterial}
          onImportItems={(importedItems, selectedMatName, importMode, updateMatSettings) => {
            if (importMode === 'replace') {
              setItems(importedItems);
            } else {
              setItems((prev) => {
                const combined = [...prev, ...importedItems];
                return combined.map((it, idx) => ({ ...it, orderIndex: idx + 1 }));
              });
            }

            if (updateMatSettings && onMaterialChange) {
              onMaterialChange(selectedMatName, 'file');
            }

            showToast(
              t('toast.stockUploaded', {
                items: plural('common.plurals.items', importedItems.length, {
                  count: formatNumber(importedItems.length, 0),
                }),
                material: selectedMatName,
                mode:
                  importMode === 'replace'
                    ? t('toast.stockUploadModeReplace')
                    : t('toast.stockUploadModeAppend'),
              })
            );
          }}
        />
      )}

      {/* Remnant Export & Update Modal for Stock left */}
      {isStock && (
        <RemnantExportModal
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          remnants={filteredCompanionItems}
          currentMaterial={currentMaterial}
          onSuccessToast={showToast}
        />
      )}
    </div>
  );
};
