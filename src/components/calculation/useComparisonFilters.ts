import { useEffect, useMemo, useRef, useState } from 'react';
import {
  COMPARISON_COLUMNS,
  COMPARISON_COLUMNS_STORAGE_KEY,
  loadInitialVisibleColumns,
} from './comparisonColumns';
import { ComparisonColumnKey, ComparisonSortField } from './types';

export const useComparisonFilters = () => {
  const [sortField, setSortField] = useState<ComparisonSortField>('cuttingIndex');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [filterStatus, setFilterStatus] = useState<'all' | 'complete' | 'unplaced'>('all');
  const [filterStrategy, setFilterStrategy] = useState<string>('all');
  const [filterStandardSize, setFilterStandardSize] = useState<'all' | '12000' | '6000'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [visibleColumns, setVisibleColumns] = useState<ComparisonColumnKey[]>(loadInitialVisibleColumns);
  const [comparisonDisplayMode, setComparisonDisplayMode] = useState<'absolute' | 'delta'>('absolute');
  const [isColumnsMenuOpen, setIsColumnsMenuOpen] = useState<boolean>(false);
  const columnsMenuRef = useRef<HTMLDivElement | null>(null);

  const visibleColSet = useMemo(() => new Set<ComparisonColumnKey>(visibleColumns), [visibleColumns]);

  useEffect(() => {
    try {
      localStorage.setItem(COMPARISON_COLUMNS_STORAGE_KEY, JSON.stringify(visibleColumns));
    } catch {
      // Ignore storage quota errors
    }
  }, [visibleColumns]);

  useEffect(() => {
    if (!isColumnsMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (columnsMenuRef.current && !columnsMenuRef.current.contains(e.target as Node)) {
        setIsColumnsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isColumnsMenuOpen]);

  const toggleVisibleColumn = (colKey: ComparisonColumnKey) => {
    setVisibleColumns((prev) => {
      const exists = prev.includes(colKey);
      if (exists) {
        if (prev.length <= 1) return prev;
        return prev.filter((k) => k !== colKey);
      }
      const nextSet = new Set<ComparisonColumnKey>([...prev, colKey]);
      return COMPARISON_COLUMNS.map((c) => c.key).filter((k) => nextSet.has(k));
    });
  };

  const handleSortToggle = (field: ComparisonSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      const defaultDesc =
        field === 'cuttingIndex' ||
        field === 'kim' ||
        field === 'netKim' ||
        field === 'maxReusable' ||
        field === 'reusable';
      setSortDirection(defaultDesc ? 'desc' : 'asc');
    }
  };

  const resetFilters = () => {
    setFilterStatus('all');
    setFilterStrategy('all');
    setFilterStandardSize('all');
    setSearchQuery('');
  };

  return {
    sortField,
    sortDirection,
    filterStatus,
    setFilterStatus,
    filterStrategy,
    setFilterStrategy,
    filterStandardSize,
    setFilterStandardSize,
    searchQuery,
    setSearchQuery,
    visibleColumns,
    setVisibleColumns,
    visibleColSet,
    comparisonDisplayMode,
    setComparisonDisplayMode,
    isColumnsMenuOpen,
    setIsColumnsMenuOpen,
    columnsMenuRef,
    toggleVisibleColumn,
    handleSortToggle,
    resetFilters,
  };
};
