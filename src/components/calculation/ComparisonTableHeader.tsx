import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
} from 'lucide-react';
import { getComparisonMetricHelp } from '../../constants/cuttingHelp';
import { useI18n } from '../../i18n';
import { getComparisonColumnLabel } from './comparisonColumns';
import { ComparisonColumnKey, ComparisonSortField } from './types';

export interface ComparisonTableHeaderProps {
  visibleColSet: Set<ComparisonColumnKey>;
  sortField: ComparisonSortField;
  sortDirection: 'asc' | 'desc';
  onSortToggle: (field: ComparisonSortField) => void;
}

export const ComparisonTableHeader: React.FC<ComparisonTableHeaderProps> = ({
  visibleColSet,
  sortField,
  sortDirection,
  onSortToggle,
}) => {
  const { t, locale } = useI18n();

  const renderSortIndicator = (field: ComparisonSortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-40 group-hover:opacity-100 transition-opacity" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-blue-600" />
    ) : (
      <ArrowDown className="w-3 h-3 text-blue-600" />
    );
  };

  return (
    <thead>
      <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-left text-[11px] whitespace-nowrap select-none">
        {visibleColSet.has('index') && (
          <th
            onClick={() => onSortToggle('index')}
            className="py-2 px-2.5 cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap w-28"
          >
            <div className="flex items-center gap-1">
              <span>{getComparisonColumnLabel('index', t)}</span>
              {renderSortIndicator('index')}
            </div>
          </th>
        )}

        {visibleColSet.has('standardSize') && (
          <th
            onClick={() => onSortToggle('standardSize')}
            className="py-2 px-2.5 cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap w-22"
          >
            <div className="flex items-center gap-1">
              <span>{getComparisonColumnLabel('standardSize', t)}</span>
              {renderSortIndicator('standardSize')}
            </div>
          </th>
        )}

        {visibleColSet.has('strategy') && (
          <th
            onClick={() => onSortToggle('strategy')}
            className="py-2 px-2.5 cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap"
          >
            <div className="flex items-center gap-1">
              <span>{getComparisonColumnLabel('strategy', t)}</span>
              {renderSortIndicator('strategy')}
            </div>
          </th>
        )}

        {visibleColSet.has('comments') && (
          <th
            onClick={() => onSortToggle('comments')}
            className="py-2 px-2.5 cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap"
          >
            <div className="flex items-center gap-1">
              <span>{getComparisonColumnLabel('comments', t)}</span>
              {renderSortIndicator('comments')}
            </div>
          </th>
        )}

        {visibleColSet.has('speed') && (
          <th
            onClick={() => onSortToggle('speed')}
            className="py-2 px-2.5 cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap"
          >
            <div className="flex items-center gap-1">
              <span>{getComparisonColumnLabel('speed', t)}</span>
              {renderSortIndicator('speed')}
            </div>
          </th>
        )}

        {visibleColSet.has('multiThread') && (
          <th
            onClick={() => onSortToggle('multiThread')}
            className="py-2 px-2.5 cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap"
          >
            <div className="flex items-center gap-1">
              <span>{getComparisonColumnLabel('multiThread', t)}</span>
              {renderSortIndicator('multiThread')}
            </div>
          </th>
        )}

        {visibleColSet.has('exactSolver') && (
          <th
            onClick={() => onSortToggle('exactSolver')}
            className="py-2 px-2.5 cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap"
          >
            <div className="flex items-center gap-1">
              <span>{getComparisonColumnLabel('exactSolver', t)}</span>
              {renderSortIndicator('exactSolver')}
            </div>
          </th>
        )}

        {visibleColSet.has('prioritizeRemnants') && (
          <th
            onClick={() => onSortToggle('prioritizeRemnants')}
            className="py-2 px-2.5 cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap"
          >
            <div className="flex items-center gap-1">
              <span>{getComparisonColumnLabel('prioritizeRemnants', t)}</span>
              {renderSortIndicator('prioritizeRemnants')}
            </div>
          </th>
        )}

        {visibleColSet.has('remnantMinFill') && (
          <th
            onClick={() => onSortToggle('remnantMinFill')}
            className="py-2 px-2.5 cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap"
          >
            <div className="flex items-center gap-1">
              <span>{getComparisonColumnLabel('remnantMinFill', t)}</span>
              {renderSortIndicator('remnantMinFill')}
            </div>
          </th>
        )}

        {visibleColSet.has('shapeRemnants') && (
          <th
            onClick={() => onSortToggle('shapeRemnants')}
            className="py-2 px-2.5 cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap"
          >
            <div className="flex items-center gap-1">
              <span>{getComparisonColumnLabel('shapeRemnants', t)}</span>
              {renderSortIndicator('shapeRemnants')}
            </div>
          </th>
        )}

        {visibleColSet.has('bladeWidth') && (
          <th
            onClick={() => onSortToggle('bladeWidth')}
            className="py-2 px-2.5 text-right cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap"
          >
            <div className="flex items-center justify-end gap-1">
              <span>{getComparisonColumnLabel('bladeWidth', t)}</span>
              {renderSortIndicator('bladeWidth')}
            </div>
          </th>
        )}

        {visibleColSet.has('edgeTrim') && (
          <th
            onClick={() => onSortToggle('edgeTrim')}
            className="py-2 px-2.5 text-right cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap"
          >
            <div className="flex items-center justify-end gap-1">
              <span>{getComparisonColumnLabel('edgeTrim', t)}</span>
              {renderSortIndicator('edgeTrim')}
            </div>
          </th>
        )}

        {visibleColSet.has('reusableMin') && (
          <th
            onClick={() => onSortToggle('reusableMin')}
            className="py-2 px-2.5 text-right cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap"
          >
            <div className="flex items-center justify-end gap-1">
              <span>{getComparisonColumnLabel('reusableMin', t)}</span>
              {renderSortIndicator('reusableMin')}
            </div>
          </th>
        )}

        {visibleColSet.has('reusableMode') && (
          <th
            onClick={() => onSortToggle('reusableMode')}
            className="py-2 px-2.5 cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap"
          >
            <div className="flex items-center gap-1">
              <span>{getComparisonColumnLabel('reusableMode', t)}</span>
              {renderSortIndicator('reusableMode')}
            </div>
          </th>
        )}

        {visibleColSet.has('dualProfile') && (
          <th
            onClick={() => onSortToggle('dualProfile')}
            className="py-2 px-2.5 cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap"
          >
            <div className="flex items-center gap-1">
              <span>{getComparisonColumnLabel('dualProfile', t)}</span>
              {renderSortIndicator('dualProfile')}
            </div>
          </th>
        )}

        {visibleColSet.has('batchSize') && (
          <th
            onClick={() => onSortToggle('batchSize')}
            className="py-2 px-2.5 cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap"
          >
            <div className="flex items-center gap-1">
              <span>{getComparisonColumnLabel('batchSize', t)}</span>
              {renderSortIndicator('batchSize')}
            </div>
          </th>
        )}

        {visibleColSet.has('fillControl') && (
          <th
            onClick={() => onSortToggle('fillControl')}
            className="py-2 px-2.5 cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap"
          >
            <div className="flex items-center gap-1">
              <span>{getComparisonColumnLabel('fillControl', t)}</span>
              {renderSortIndicator('fillControl')}
            </div>
          </th>
        )}

        {visibleColSet.has('groupSolutions') && (
          <th
            onClick={() => onSortToggle('groupSolutions')}
            className="py-2 px-2.5 cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap"
          >
            <div className="flex items-center gap-1">
              <span>{getComparisonColumnLabel('groupSolutions', t)}</span>
              {renderSortIndicator('groupSolutions')}
            </div>
          </th>
        )}

        {visibleColSet.has('cuttingIndex') && (
          <th
            onClick={() => onSortToggle('cuttingIndex')}
            title={getComparisonMetricHelp('cuttingIndex', locale)}
            className="py-2 px-2 text-right cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap w-20"
          >
            <div className="flex items-center justify-end gap-1">
              <span className="text-emerald-900 font-bold">
                {getComparisonColumnLabel('cuttingIndex', t)}
              </span>
              {renderSortIndicator('cuttingIndex')}
            </div>
          </th>
        )}

        {visibleColSet.has('kim') && (
          <th
            onClick={() => onSortToggle('kim')}
            title={getComparisonMetricHelp('kim', locale)}
            className="py-2 px-2 text-right cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap w-20"
          >
            <div className="flex items-center justify-end gap-1">
              <span>{getComparisonColumnLabel('kim', t)}</span>
              {renderSortIndicator('kim')}
            </div>
          </th>
        )}

        {visibleColSet.has('netKim') && (
          <th
            onClick={() => onSortToggle('netKim')}
            title={getComparisonMetricHelp('netKim', locale)}
            className="py-2 px-2 text-right cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap w-20"
          >
            <div className="flex items-center justify-end gap-1">
              <span className="text-blue-900 font-bold">
                {getComparisonColumnLabel('netKim', t)}
              </span>
              {renderSortIndicator('netKim')}
            </div>
          </th>
        )}

        {visibleColSet.has('cards') && (
          <th
            onClick={() => onSortToggle('cards')}
            className="py-2 px-2.5 text-right cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap w-16"
          >
            <div className="flex items-center justify-end gap-1">
              <span>{getComparisonColumnLabel('cards', t)}</span>
              {renderSortIndicator('cards')}
            </div>
          </th>
        )}

        {visibleColSet.has('spent') && (
          <th
            onClick={() => onSortToggle('spent')}
            className="py-2 px-2.5 text-right cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap w-24"
          >
            <div className="flex items-center justify-end gap-1">
              <span>{getComparisonColumnLabel('spent', t)}</span>
              {renderSortIndicator('spent')}
            </div>
          </th>
        )}

        {visibleColSet.has('reusable') && (
          <th
            onClick={() => onSortToggle('reusable')}
            className="py-2 px-2.5 text-right cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap w-24"
          >
            <div className="flex items-center justify-end gap-1">
              <span>{getComparisonColumnLabel('reusable', t)}</span>
              {renderSortIndicator('reusable')}
            </div>
          </th>
        )}

        {visibleColSet.has('maxReusable') && (
          <th
            onClick={() => onSortToggle('maxReusable')}
            title={getComparisonMetricHelp('maxReusable', locale)}
            className="py-2 px-2.5 text-right cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap w-24"
          >
            <div className="flex items-center justify-end gap-1">
              <span>{getComparisonColumnLabel('maxReusable', t)}</span>
              {renderSortIndicator('maxReusable')}
            </div>
          </th>
        )}

        {visibleColSet.has('offcuts') && (
          <th
            onClick={() => onSortToggle('offcuts')}
            title={getComparisonMetricHelp('offcuts', locale)}
            className="py-2 px-2.5 text-right cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap w-22"
          >
            <div className="flex items-center justify-end gap-1">
              <span>{getComparisonColumnLabel('offcuts', t)}</span>
              {renderSortIndicator('offcuts')}
            </div>
          </th>
        )}

        {visibleColSet.has('maxOffcut') && (
          <th
            onClick={() => onSortToggle('maxOffcut')}
            title={getComparisonMetricHelp('maxOffcut', locale)}
            className="py-2 px-2.5 text-right cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap w-24"
          >
            <div className="flex items-center justify-end gap-1">
              <span>{getComparisonColumnLabel('maxOffcut', t)}</span>
              {renderSortIndicator('maxOffcut')}
            </div>
          </th>
        )}

        {visibleColSet.has('kerf') && (
          <th
            onClick={() => onSortToggle('kerf')}
            title={getComparisonMetricHelp('kerf', locale)}
            className="py-2 px-2.5 text-right cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap w-22"
          >
            <div className="flex items-center justify-end gap-1">
              <span>{getComparisonColumnLabel('kerf', t)}</span>
              {renderSortIndicator('kerf')}
            </div>
          </th>
        )}

        {visibleColSet.has('waste') && (
          <th
            onClick={() => onSortToggle('waste')}
            title={getComparisonMetricHelp('waste', locale)}
            className="py-2 px-2.5 text-right cursor-pointer hover:bg-slate-200 transition-colors group whitespace-nowrap w-22"
          >
            <div className="flex items-center justify-end gap-1">
              <span>{getComparisonColumnLabel('waste', t)}</span>
              {renderSortIndicator('waste')}
            </div>
          </th>
        )}

        {visibleColSet.has('select') && (
          <th className="py-2 px-3 text-center w-24 whitespace-nowrap">
            {getComparisonColumnLabel('select', t)}
          </th>
        )}
      </tr>
    </thead>
  );
};
