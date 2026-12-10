import React, { useState } from 'react';
import {
  CuttingOptimizationResult,
  CuttingParams,
  PartDemand,
  StockBar,
} from '../types/cutting';
import { Printer, Tag, FileText, Download } from 'lucide-react';
import { getBatchRowSplit } from '../utils/cutting/metrics';
import { getOptimizationLabel, getSearchSpeedLabel } from '../constants/cuttingHelp';
import { useI18n } from '../i18n';
import { formatMeters, formatNumber } from '../utils/numberFormat';

interface PrintReportsProps {
  result: CuttingOptimizationResult | null;
  params: CuttingParams;
  demands: PartDemand[];
  stocks: StockBar[];
}

export const PrintReports: React.FC<PrintReportsProps> = ({
  result,
  params,
}) => {
  const { t, plural, locale } = useI18n();
  const [activeReport, setActiveReport] = useState<'work_order' | 'labels' | 'remnants'>(
    'work_order'
  );
  const labelSize = 'medium' as 'medium' | 'compact';
  const [highlightedCut, setHighlightedCut] = useState<{
    patternId: string;
    cutIndex: number;
  } | null>(null);

  if (!result || result.patterns.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center shadow-xs">
        <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-slate-800">
          {t('print.empty.title')}
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          {t('print.empty.description')}
        </p>
      </div>
    );
  }

  const mmUnit = t('common.units.mm');
  const mUnit = t('common.units.m');
  const pcsUnit = t('print.units.pcsNoDot');
  const trimMarker = t('results.output.card.trimMarker');
  const fmtDec = (val: number, decimals: number) =>
    locale === 'ru' ? val.toFixed(decimals) : formatNumber(val, decimals, locale);
  const fmtM = (mm: number, decimals: number) =>
    locale === 'ru' ? (mm / 1000).toFixed(decimals) : formatMeters(mm, decimals, locale);
  const fmtInt = (val: number) => formatNumber(val, 0, locale);
  const dateStr = new Date().toLocaleDateString(locale === 'en' ? 'en-US' : 'ru-RU');

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadHtml = () => {
    const escapeXml = (str: unknown) =>
      String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const safeOrder = escapeXml(params.orderNumber || '1');
    const safeProject = escapeXml(params.projectName || t('print.fallbacks.untitled'));
    const safeMat = escapeXml(params.materialName || t('table.export.defaultProfileName'));

    let cardsHtml = '';
    result.patterns.forEach((pattern) => {
      let progressiveStop = pattern.trimStart || 0;
      const kerfLoss = pattern.totalKerfLength ?? 0;
      const reusableRemnantMm = pattern.reusableLength || (pattern.isReusableWaste ? pattern.wasteLength : 0);
      const scrapPart = pattern.scrapLength ?? (pattern.isReusableWaste ? 0 : pattern.wasteLength);
      const offcutsMm = (pattern.trimStart || 0) + scrapPart;

      const offcutsDetail =
        pattern.trimStart > 0 && scrapPart > 0
          ? t('print.card.offcutsDetailWithTrim', {
              total: offcutsMm,
              mm: mmUnit,
              trim: pattern.trimStart,
              scrap: scrapPart,
            })
          : `${offcutsMm} ${mmUnit}`;
      const wasteText = `${t('print.card.offcutsLabel')} ${offcutsDetail} &middot; ${t('print.card.kerfLabel')} ${kerfLoss} ${mmUnit}`;

      const reusableBadge = pattern.isReusableWaste && reusableRemnantMm > 0
        ? ` &middot; ${t('print.card.reusableHtmlLabel')} <strong>${reusableRemnantMm} ${mmUnit}</strong>`
        : '';

      // --- Graphic Cutting Bar (SVG) for standalone HTML fidelity ---
      const stockL = Math.max(1, pattern.stockLength);
      const svgWidth = 1000;
      const svgHeight = 44;
      const sx = svgWidth / stockL;

      let graphicBarSvg = `<svg viewBox="0 0 ${svgWidth} ${svgHeight}" width="100%" height="${svgHeight}" preserveAspectRatio="none" style="display:block; border:1.5px solid #334155; border-radius:6px; overflow:hidden; background:#f8fafc;">`;

      let curX = 0;
      if (pattern.trimStart > 0) {
        const trimW = Math.max(14, pattern.trimStart * sx);
        graphicBarSvg += `
          <rect x="0" y="0" width="${trimW.toFixed(1)}" height="${svgHeight}" fill="#0f172a">
            <title>${t('print.card.trimTitle', { mm: pattern.trimStart, mmUnit })}</title>
          </rect>
          <text x="${(trimW / 2).toFixed(1)}" y="26" fill="#ffffff" font-size="11" font-family="monospace" font-weight="bold" text-anchor="middle">${trimMarker}</text>
        `;
        curX = pattern.trimStart * sx;
      }

      pattern.cuts.forEach((cut, cIdx) => {
        const cutW = cut.length * sx;
        const color = cut.color || '#93C5FD';
        const labelX = (curX + cutW / 2).toFixed(1);
        const showLength = cutW > 24;
        const showMark = cutW > 60 && cut.mark;
        const fallbackMark = t('print.card.partIndexFallback', { index: cIdx + 1 });

        graphicBarSvg += `
          <rect class="cut-rect" x="${curX.toFixed(1)}" y="0" width="${cutW.toFixed(1)}" height="${svgHeight}" fill="${color}" stroke="#0f172a" stroke-width="1.5" stroke-dasharray="3,2">
            <title>${escapeXml(cut.mark || fallbackMark)}: ${cut.length} ${mmUnit}</title>
          </rect>
        `;

        if (showLength) {
          const textY = showMark ? 19 : 26;
          graphicBarSvg += `
            <text x="${labelX}" y="${textY}" fill="#0f172a" font-size="11" font-family="monospace" font-weight="bold" text-anchor="middle">
              ${cut.length}
            </text>
          `;
        }

        if (showMark) {
          graphicBarSvg += `
            <text x="${labelX}" y="33" fill="#1e293b" font-size="9" font-family="sans-serif" font-weight="600" text-anchor="middle">
              ${escapeXml(cut.mark)}
            </text>
          `;
        }

        curX += (cut.length + params.bladeWidth) * sx;
      });

      if (pattern.wasteLength > 0 || (pattern.isReusableWaste && reusableRemnantMm > 0)) {
        const wasteW = Math.max(0, svgWidth - curX);
        const isReusable = pattern.isReusableWaste && reusableRemnantMm > 0;
        const displayTailMm = isReusable ? reusableRemnantMm : (pattern.scrapLength || pattern.wasteLength);
        const wasteFill = isReusable ? '#fef3c7' : '#e2e8f0';
        const wasteStroke = isReusable ? '#f59e0b' : '#94a3b8';
        const wasteTextColor = isReusable ? '#92400e' : '#475569';
        const wasteLabel = isReusable
          ? t('engine.mark.patternReusable', { length: displayTailMm })
          : t('results.output.card.scrapRemainder', { length: displayTailMm });

        graphicBarSvg += `
          <rect class="cut-rect" x="${curX.toFixed(1)}" y="0" width="${wasteW.toFixed(1)}" height="${svgHeight}" fill="${wasteFill}" stroke="${wasteStroke}" stroke-width="1.5">
            <title>${isReusable ? t('engine.mark.reusableRemnant') : t('print.card.scrapTitlePrefix')}: ${displayTailMm} ${mmUnit}</title>
          </rect>
        `;

        if (wasteW > 30) {
          graphicBarSvg += `
            <text x="${(curX + wasteW / 2).toFixed(1)}" y="26" fill="${wasteTextColor}" font-size="10" font-family="monospace" font-weight="bold" text-anchor="middle">
              ${wasteLabel}
            </text>
          `;
        }
      }

      graphicBarSvg += `</svg>`;

      let tableRows = '';
      if (pattern.trimStart > 0) {
        tableRows += `
          <tr style="background:#f8fafc; color:#64748b; font-style:italic;">
            <td style="text-align:center; font-family:monospace;">0</td>
            <td style="text-align:right; font-family:monospace; font-weight:bold;">${pattern.trimStart} ${mmUnit}</td>
            <td>${t('print.table.trimStartName')}</td>
            <td>${t('print.table.trimStartNote')}</td>
          </tr>`;
      }

      pattern.cuts.forEach((cut, idx) => {
        const stopPosition = progressiveStop + cut.length;
        progressiveStop = stopPosition + params.bladeWidth;

        tableRows += `
          <tr>
            <td style="text-align:center; font-family:monospace; font-weight:bold;">${idx + 1}</td>
            <td style="text-align:right; font-family:monospace; font-weight:bold; color:#1e40af; background:#eff6ff;">${stopPosition} ${mmUnit}</td>
            <td style="font-weight:600;">${escapeXml(cut.mark)} (${cut.length} ${mmUnit})</td>
            <td style="color:#64748b;">${escapeXml(cut.notes || '&mdash;')}</td>
          </tr>`;
      });

      if (reusableRemnantMm > 0 || scrapPart > 0) {
        const isReus = pattern.isReusableWaste && reusableRemnantMm > 0;
        const tailLen = isReus ? reusableRemnantMm : scrapPart;
        tableRows += `
          <tr style="background:${isReus ? '#fffbeb' : '#f8fafc'};">
            <td style="text-align:center; font-family:monospace; color:#94a3b8;">&mdash;</td>
            <td style="text-align:right; font-family:monospace; color:#475569;">${t('print.table.tailStop', { length: pattern.stockLength, mm: mmUnit })}</td>
            <td style="font-weight:bold; color:${isReus ? '#92400e' : '#475569'};">
              ${isReus ? t('print.table.tailReusable', { length: tailLen, mm: mmUnit }) : t('print.table.tailScrap', { length: tailLen, mm: mmUnit })}
            </td>
            <td style="font-size:11px;">${isReus ? t('print.table.tailReusableNoteHtml') : t('print.table.tailScrapNote')}</td>
          </tr>`;
      }

      const batchSize =
        params.groupSolutions !== false ? result.batchInfo?.batchSize : undefined;
      const split =
        batchSize && batchSize >= 2
          ? getBatchRowSplit(pattern.count, batchSize)
          : null;
      const showSingleBadge = split
        ? split.batchCount === 0
        : Boolean(pattern.isTailSingle);
      const countLabelHtml =
        split && split.batchCount > 0 && split.singleCount > 0
          ? t('results.output.card.batchSplitBadge', {
              total: pattern.count,
              batch: split.batchCount,
              single: split.singleCount,
            })
          : `${pattern.count} ${pcsUnit}`;
      const singleBadgeHtml = showSingleBadge
        ? ` <span style="background:#fef3c7; color:#78350f; border:1px solid #fcd34d; border-radius:4px; padding:1px 6px; font-size:10px; font-weight:600; margin-left:6px;">${t('results.output.card.singleBadge')}</span>`
        : '';

      cardsHtml += `
        <div class="card-block">
          <div class="card-header">
            <div>
              <span class="badge">${t('print.card.patternBadge', { index: pattern.patternIndex })}</span>
              <strong>${escapeXml(pattern.stockName)} &mdash; ${pattern.stockLength} ${mmUnit}</strong>
              &nbsp;&middot;&nbsp; ${t('print.card.barsCountLabel')} <strong>${countLabelHtml}</strong>${singleBadgeHtml}
            </div>
            <div style="font-family:monospace; font-size:12px;">
              <strong>${wasteText}</strong>${reusableBadge} &nbsp;&middot;&nbsp; ${t('print.card.kimLabel')} <strong>${pattern.efficiencyPercent}%</strong>
            </div>
          </div>

          <div class="cutting-bar-container">
            ${graphicBarSvg}
            <div class="bar-scale">
              <span>0 ${mmUnit}</span>
              <span style="font-family:sans-serif; font-weight:600; color:#334155;">
                ${t('print.html.barScaleLabel', { length: pattern.stockLength, mm: mmUnit, stockName: escapeXml(pattern.stockName) })} &bull; ${countLabelHtml}
              </span>
              <span>${pattern.stockLength} ${mmUnit}</span>
            </div>
          </div>

          <hr class="divider" />
          <table>
            <thead>
              <tr>
                <th style="width:48px; text-align:center;">${t('print.table.colCutNo')}</th>
                <th style="width:140px; text-align:right;">${t('print.table.colStopPosition')}</th>
                <th>${t('print.table.colMarkLen')}</th>
                <th>${t('table.headers.notes')}</th>
              </tr>
            </thead>
            <tbody>
              ${tableRows}
            </tbody>
          </table>
        </div>
      `;
    });

    const strategyLabel = getOptimizationLabel(params.strategy || 'variants', true, locale);
    const speedLabel = getSearchSpeedLabel(params.searchSpeed || 'standard', true, locale);
    let batchBannerHtml = '';
    if (result.batchInfo) {
      const { batchSize, batchBarsUsed, tailBarsUsed, nonMultipleDetails } = result.batchInfo;
      const packagesCount = Math.floor(batchBarsUsed / batchSize);
      const detailsSuffix =
        nonMultipleDetails.length > 0
          ? ` ${t('results.output.batch.nonMultipleWrapper', {
              size: batchSize,
              details: nonMultipleDetails
                .map((d) =>
                  t('results.output.batch.nonMultipleItem', {
                    length: d.length,
                    quantity: d.quantity,
                    tailQuantity: d.tailQuantity,
                  })
                )
                .join(', '),
            })}`
          : '';
      const batchSummaryHtml =
        tailBarsUsed > 0 || nonMultipleDetails.length > 0
          ? `<strong>${t('results.output.batch.title', { size: batchSize })}</strong> ${t('results.output.batch.mixedSummary', {
              barsInBatch: plural('results.output.batch.barsInBatch', batchBarsUsed),
              packagesParen: plural('results.output.batch.packagesParen', packagesCount),
              tailSingle: t('results.output.batch.tailSingle', { count: tailBarsUsed }),
            })}${escapeXml(detailsSuffix)}`
          : `<strong>${t('results.output.batch.title', { size: batchSize })}</strong> ${t('results.output.batch.allBatchSummary', {
              bars: plural('results.output.batch.barsWord', batchBarsUsed),
              packages: plural('results.output.batch.packagesWord', packagesCount),
            })}`;
      batchBannerHtml = `<div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:6px; padding:10px 14px; margin-bottom:16px; font-size:12px; color:#172554;">${batchSummaryHtml}</div>`;
    }

    const doc = `<!DOCTYPE html>
<html lang="${locale}">
<head>
  <meta charset="UTF-8">
  <title>${t('print.html.docTitle', { order: safeOrder })}</title>
  <style>
    body { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; margin: 24px; color: #0f172a; background: #fff; line-height: 1.4; }
    h1 { font-size: 18px; margin: 0 0 8px 0; text-transform: uppercase; font-weight: 800; letter-spacing: -0.02em; }
    .header-box { border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-start; }
    .meta-line { font-size: 12px; color: #475569; margin-top: 4px; }
    .divider { border: 0; border-top: 1px solid #e2e8f0; margin: 12px 0; }
    .thick-divider { border: 0; border-top: 2px solid #94a3b8; margin: 20px 0; }
    .summary-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px 14px; padding: 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; font-size: 12px; margin-bottom: 12px; }
    .geometry-box { background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px; padding: 12px; margin-bottom: 20px; font-size: 11px; }
    .geometry-title { font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; color: #334155; margin-bottom: 8px; font-size: 11px; }
    .geometry-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px 14px; }
    .geom-item { color: #475569; }
    .geom-item strong { color: #0f172a; }
    .card-block { border: 1px solid #94a3b8; border-radius: 8px; padding: 14px; margin-bottom: 20px; page-break-inside: avoid; break-inside: avoid; }
    .card-header { display: flex; justify-content: space-between; align-items: center; }
    .badge { background: #0f172a; color: #fff; padding: 2px 6px; border-radius: 4px; font-family: monospace; font-size: 11px; font-weight: bold; margin-right: 8px; }
    .cutting-bar-container { margin: 12px 0 14px 0; }
    .bar-scale { display: flex; justify-content: space-between; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; color: #64748b; margin-top: 4px; }
    .cut-rect { transition: opacity 0.15s; }
    .cut-rect:hover { opacity: 0.85; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 10px; }
    th { background: #f1f5f9; text-align: left; font-weight: bold; }
    @media print {
      body { margin: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      .card-block { border-color: #000; }
    }
  </style>
</head>
<body>
  <div class="header-box">
    <div>
      <h1>${t('print.header.title', { order: safeOrder })}</h1>
      <div class="meta-line">
        ${t('print.header.projectLabel')} <strong>${safeProject}</strong> &nbsp;&middot;&nbsp;
        ${t('print.header.materialLabel')} <strong>${safeMat}</strong> &nbsp;&middot;&nbsp;
        ${t('print.header.dateLabel')} <strong>${dateStr}</strong>
        ${params.orderComment ? `&nbsp;&middot;&nbsp; ${t('print.header.commentLabel')} <strong>${escapeXml(params.orderComment)}</strong>` : ''}
      </div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:11px; text-transform:uppercase; color:#64748b; font-weight:bold;">${t('print.header.overallKim')}</div>
      <div style="font-size:24px; font-weight:bold; font-family:monospace; color:#2563eb;">${result.overallEfficiencyPercent}%</div>
    </div>
  </div>

  <div class="summary-grid">
    <div>${t('print.summary.barsUsed')} <strong>${result.totalStockBarsUsed} ${pcsUnit} (${fmtM(result.totalStockLengthUsed, 1)} ${mUnit})</strong></div>
    <div>${t('print.summary.finishedParts')} <strong>${fmtM(result.totalPartsLength, 1)} ${mUnit}</strong></div>
    <div>${t('print.summary.reusableRemnant')} <strong>${fmtM(result.totalReusableLength, 1)} ${mUnit}</strong></div>
    <div>${t('print.summary.offcutsHtml')} <strong>${fmtM(result.totalScrapLength, 2)} ${mUnit} (${fmtInt(result.totalScrapLength)} ${mmUnit})</strong></div>
    <div>${t('print.summary.kerfHtml')} <strong>${fmtM(result.totalKerfLoss, 2)} ${mUnit} (${fmtInt(result.totalKerfLoss)} ${mmUnit})</strong></div>
    <div>${t('print.summary.totalWaste')} <strong>${fmtM(result.totalScrapLength + result.totalKerfLoss, 2)} ${mUnit}</strong></div>
  </div>

  <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:6px; padding:10px 14px; margin-bottom:16px; font-size:11px;">
    <div style="font-weight:800; text-transform:uppercase; letter-spacing:0.05em; color:#334155; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
      <span>${t('print.telemetry.title')}</span>
      <span style="font-family:monospace; font-weight:normal; color:#64748b;">${t('print.telemetry.runtime')}</span>
    </div>
    <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:6px 14px; color:#475569;">
      <div>${t('print.telemetry.cpuTime')} <strong style="font-family:monospace; color:#0f172a;">${fmtDec(result.calculationTimeMs, 1)} ${t('print.units.ms')} (${fmtDec(result.calculationTimeMs / 1000, 2)} ${t('print.units.sec')})</strong></div>
      <div>${t('print.telemetry.combinationsChecked')} <strong style="font-family:monospace; color:#0f172a;">${fmtInt(result.telemetry?.totalCombinationsChecked || result.patterns.length)}</strong></div>
      <div>${t('print.telemetry.jsHeapMemory')} <strong style="font-family:monospace; color:#0f172a;">${result.telemetry?.memoryUsedMb !== undefined ? `${result.telemetry.memoryUsedMb} ${t('print.units.mb')}` : t('print.telemetry.memoryOptimized')}</strong></div>
      <div>${t('print.telemetry.throughput')} <strong style="font-family:monospace; color:#0f172a;">${result.telemetry?.throughputPartsPerSecond || Math.round(result.patterns.length / Math.max(0.01, result.calculationTimeMs / 1000))} ${t('print.units.partsPerSec')}</strong></div>
    </div>
  </div>

  <div class="geometry-box">
    <div class="geometry-title">${t('print.geometry.title')}</div>
    <div class="geometry-grid">
      <div class="geom-item">${t('print.geometry.bladeWidth')} <strong>${params.bladeWidth} ${mmUnit}</strong></div>
      <div class="geom-item">${t('print.geometry.edgeTrim')} <strong>${params.trimStart} ${mmUnit}</strong></div>
      <div class="geom-item">${t('print.geometry.reusableMin')} <strong>${params.reusableRemnantMin ?? params.minReusableLength ?? 250} ${mmUnit}</strong></div>
      <div class="geom-item">${t('print.geometry.angle45')} <strong>${params.cutAngle45 ? t('print.geometry.angle45Yes') : t('print.geometry.angle45No')}</strong></div>
      <div class="geom-item">${t('print.geometry.cuttingMode')} <strong>${result.batchInfo ? t('print.geometry.modeBatchExact', { size: result.batchInfo.batchSize }) : params.dualProfileCut ? t('print.geometry.modeBatchAuto') : t('print.geometry.modeSingle')}</strong></div>
      <div class="geom-item">${t('print.geometry.strategy')} <strong>${strategyLabel}</strong></div>
      <div class="geom-item">${t('print.geometry.searchSpeed')} <strong>${speedLabel}</strong></div>
      <div class="geom-item">${t('print.geometry.stopAndKerf')} <strong>${t('print.geometry.includedInPatterns')}</strong></div>
    </div>
  </div>

  ${batchBannerHtml}

  <div class="cards-container">
    ${cardsHtml}
  </div>
</body>
</html>`;

    const blob = new Blob([doc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${t('print.html.fileNamePrefix')}_${safeOrder}_${safeMat.replace(/[/\\?%*:|"<>]/g, '_')}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Flatten all cut pieces across all patterns into individual labels
  interface FlatLabel {
    labelId: string;
    mark: string;
    length: number;
    color: string;
    notes?: string;
    barIndex: number;
    stockLength: number;
    pieceIndexOnBar: number;
    totalPiecesOnBar: number;
    material: string;
    project: string;
  }

  const flatLabels: FlatLabel[] = [];
  result.patterns.forEach((pattern) => {
    for (let barCopy = 1; barCopy <= pattern.count; barCopy++) {
      pattern.cuts.forEach((cut, pIdx) => {
        flatLabels.push({
          labelId: `${pattern.patternIndex}_${barCopy}_${cut.id}`,
          mark: cut.mark,
          length: cut.length,
          color: cut.color,
          notes: cut.notes,
          barIndex: pattern.patternIndex,
          stockLength: pattern.stockLength,
          pieceIndexOnBar: pIdx + 1,
          totalPiecesOnBar: pattern.cuts.length,
          material: params.materialName || t('print.fallbacks.materialPipe'),
          project: params.projectName || t('print.fallbacks.projectFallback'),
        });
      });
    }
  });

  return (
    <div className="space-y-6">
      {/* Top Controls Strip (Hidden during print) */}
      <div className="no-print bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        {/* Switcher */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
          <button
            onClick={() => setActiveReport('work_order')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeReport === 'work_order'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5 inline mr-1.5" />
            {t('print.tabs.workOrder')}
          </button>
          <button
            onClick={() => setActiveReport('labels')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeReport === 'labels'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Tag className="w-3.5 h-3.5 inline mr-1.5" />
            {t('print.tabs.labels', { count: flatLabels.length, pcs: pcsUnit })}
          </button>
          <button
            onClick={() => setActiveReport('remnants')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeReport === 'remnants'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t('print.tabs.remnants')}
          </button>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2">
          {activeReport === 'work_order' && (
            <button
              onClick={handleDownloadHtml}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors shadow-2xs cursor-pointer"
              title={t('print.actions.downloadHtmlTitle')}
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('print.actions.downloadHtml')}</span>
            </button>
          )}

          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-sm transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('print.actions.print')}</span>
          </button>
        </div>
      </div>

      {/* REPORT 1: Production Work Order */}
      {activeReport === 'work_order' && (
        <div id="printable-work-order" className="bg-white p-8 rounded-xl border border-slate-200 shadow-xs text-slate-900 print:border-0 print:p-0">
          {/* Header */}
          <div className="border-b-2 border-slate-900 pb-4 mb-6 flex justify-between items-start">
            <div>
              <h1 className="text-xl font-bold tracking-tight uppercase">
                {t('print.header.title', { order: params.orderNumber || '1' })}
              </h1>
              <div className="text-xs text-slate-600 mt-1 space-x-3">
                <span>
                  {t('print.header.projectLabel')} <strong>{params.projectName || t('print.fallbacks.untitled')}</strong>
                </span>
                <span>·</span>
                <span>
                  {t('print.header.materialLabel')} <strong>{params.materialName || t('print.fallbacks.rolledStock')}</strong>
                </span>
                <span>·</span>
                <span>{t('print.header.dateLabel')} <strong>{dateStr}</strong></span>
              </div>
            </div>

            <div className="text-right">
              <div className="text-xs font-semibold text-slate-500 uppercase">{t('print.header.overallKim')}</div>
              <div className="text-2xl font-bold font-mono text-blue-600">
                {result.overallEfficiencyPercent}%
              </div>
            </div>
          </div>

          {/* Quick Params & Waste Split */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs mb-6">
            <div>
              <span className="text-slate-500 block">{t('print.summary.bladeWidth')}</span>
              <strong className="font-mono">{params.bladeWidth} {mmUnit}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">{t('print.summary.edgeTrim')}</span>
              <strong className="font-mono">
                {params.trimStart} {mmUnit}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">{t('print.summary.totalBars')}</span>
              <strong className="font-mono">
                {result.totalStockBarsUsed} {pcsUnit} ({fmtM(result.totalStockLengthUsed, 1)} {mUnit})
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">{t('print.summary.reusableRemnant')}</span>
              <strong className="font-mono text-amber-700">
                {fmtM(result.totalReusableLength, 2)} {mUnit}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">{t('print.summary.finishedParts')}</span>
              <strong className="font-mono text-slate-900">
                {fmtM(result.totalPartsLength, 2)} {mUnit}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">{t('print.summary.offcutsWorkOrder')}</span>
              <strong className="font-mono text-rose-700">
                {fmtM(result.totalScrapLength, 2)} {mUnit} ({fmtInt(result.totalScrapLength)} {mmUnit})
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">{t('print.summary.kerfWorkOrder')}</span>
              <strong className="font-mono text-slate-700">
                {fmtM(result.totalKerfLoss, 2)} {mUnit} ({fmtInt(result.totalKerfLoss)} {mmUnit})
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">{t('print.summary.totalWaste')}</span>
              <strong className="font-mono text-slate-900">
                {fmtM(result.totalScrapLength + result.totalKerfLoss, 2)} {mUnit}
              </strong>
            </div>
          </div>

          {/* Resource Telemetry Passport */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs mb-6 space-y-1.5 print:border-slate-800">
            <div className="flex items-center justify-between text-slate-700 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200/80 pb-1">
              <span>{t('print.telemetry.title')}</span>
              <span className="font-mono text-slate-500 font-normal">
                {t('print.telemetry.runtime')}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-slate-600">
              <div>
                <span className="text-[10px] text-slate-400 block">{t('print.telemetry.cpuTime')}</span>
                <strong className="font-mono text-slate-900 text-xs">
                  {fmtDec(result.calculationTimeMs, 1)} {t('print.units.ms')} ({fmtDec(result.calculationTimeMs / 1000, 2)} {t('print.units.sec')})
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">{t('print.telemetry.combinationsChecked')}</span>
                <strong className="font-mono text-slate-900 text-xs">
                  {fmtInt(result.telemetry?.totalCombinationsChecked || result.patterns.length)}
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">{t('print.telemetry.jsHeapMemory')}</span>
                <strong className="font-mono text-slate-900 text-xs">
                  {result.telemetry?.memoryUsedMb !== undefined ? `${result.telemetry.memoryUsedMb} ${t('print.units.mb')}` : t('print.telemetry.memoryOptimized')}
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">{t('print.telemetry.throughput')}</span>
                <strong className="font-mono text-slate-900 text-xs">
                  {result.telemetry?.throughputPartsPerSecond || Math.round(result.patterns.length / Math.max(0.01, result.calculationTimeMs / 1000))} {t('print.units.partsPerSec')}
                </strong>
              </div>
            </div>
          </div>

          {/* Batch Summary Banner */}
          {result.batchInfo && (() => {
            const { batchSize, batchBarsUsed, tailBarsUsed, nonMultipleDetails } = result.batchInfo;
            const packagesCount = Math.floor(batchBarsUsed / batchSize);
            return (
              <div className="bg-blue-50/90 border border-blue-200 rounded-lg px-3.5 py-2.5 text-xs text-blue-950 mb-6 print:border-slate-800">
                {tailBarsUsed > 0 || nonMultipleDetails.length > 0 ? (
                  <>
                    <strong>{t('results.output.batch.title', { size: batchSize })}</strong>{' '}
                    {t('results.output.batch.mixedSummary', {
                      barsInBatch: plural('results.output.batch.barsInBatch', batchBarsUsed),
                      packagesParen: plural('results.output.batch.packagesParen', packagesCount),
                      tailSingle: t('results.output.batch.tailSingle', { count: tailBarsUsed }),
                    })}
                    {nonMultipleDetails.length > 0 && (
                      <>
                        {' '}
                        {t('results.output.batch.nonMultipleWrapper', {
                          size: batchSize,
                          details: nonMultipleDetails
                            .map((d) =>
                              t('results.output.batch.nonMultipleItem', {
                                length: d.length,
                                quantity: d.quantity,
                                tailQuantity: d.tailQuantity,
                              })
                            )
                            .join(', '),
                        })}
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <strong>{t('results.output.batch.title', { size: batchSize })}</strong>{' '}
                    {t('results.output.batch.allBatchSummary', {
                      bars: plural('results.output.batch.barsWord', batchBarsUsed),
                      packages: plural('results.output.batch.packagesWord', packagesCount),
                    })}
                  </>
                )}
              </div>
            );
          })()}

          {/* Cutting Maps List */}
          <div className="space-y-6">
            {result.patterns.map((pattern) => {
              let progressiveStop = pattern.trimStart || 0;
              const kerfLoss = pattern.totalKerfLength ?? 0;
              const reusableRemnantMm = pattern.reusableLength || (pattern.isReusableWaste ? pattern.wasteLength : 0);
              const scrapPart = pattern.scrapLength ?? (pattern.isReusableWaste ? 0 : pattern.wasteLength);
              const offcutsMm = (pattern.trimStart || 0) + scrapPart;

              const offcutsDetail =
                pattern.trimStart > 0 && scrapPart > 0
                  ? t('print.card.offcutsDetailWithTrim', {
                      total: offcutsMm,
                      mm: mmUnit,
                      trim: pattern.trimStart,
                      scrap: scrapPart,
                    })
                  : `${offcutsMm} ${mmUnit}`;

              const batchSize =
                params.groupSolutions !== false ? result.batchInfo?.batchSize : undefined;
              const split =
                batchSize && batchSize >= 2
                  ? getBatchRowSplit(pattern.count, batchSize)
                  : null;
              const showSingleBadge = split
                ? split.batchCount === 0
                : Boolean(pattern.isTailSingle);

              return (
                <div
                  key={pattern.id}
                  className="border border-slate-300 rounded-lg p-4 break-inside-avoid print:border-slate-800 space-y-3"
                >
                  <div className="flex flex-wrap justify-between items-center pb-2 border-b border-slate-200 gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bg-slate-900 text-white font-mono font-bold text-xs px-2 py-0.5 rounded">
                        {t('print.card.patternBadge', { index: pattern.patternIndex })}
                      </span>
                      <span className="text-sm font-bold text-slate-800">
                        {pattern.stockName} — {pattern.stockLength} {mmUnit}
                      </span>
                      <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded font-mono">
                        {t('print.card.barsCountLabel')}{' '}
                        {split && split.batchCount > 0 && split.singleCount > 0
                          ? t('results.output.card.batchSplitBadge', {
                              total: pattern.count,
                              batch: split.batchCount,
                              single: split.singleCount,
                            })
                          : `${pattern.count} ${pcsUnit}`}
                      </span>
                      {showSingleBadge && (
                        <span className="bg-amber-100 text-amber-900 border border-amber-300 font-semibold px-2 py-0.5 rounded text-[11px]">
                          {t('results.output.card.singleBadge')}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-700 font-mono">
                      {t('print.card.offcutsLabel')} <strong>{offcutsDetail}</strong> · {t('print.card.kerfLabel')} <strong>{kerfLoss} {mmUnit}</strong>
                      {pattern.isReusableWaste && reusableRemnantMm > 0 && (
                        <span className="text-amber-800 font-bold ml-1.5">
                          · {t('print.card.reusableInlineLabel')} {reusableRemnantMm} {mmUnit}
                        </span>
                      )}{' '}
                      · {t('print.card.kimLabel')} <strong>{pattern.efficiencyPercent}%</strong>
                    </div>
                  </div>

                  {/* Graphic cutting bar with interactive highlighting */}
                  <div className="my-2">
                    <div className="h-9 rounded-md overflow-hidden flex items-stretch border border-slate-700 bg-slate-100 shadow-2xs w-full relative">
                      {pattern.trimStart > 0 && (
                        <div
                          style={{
                            width: `${Math.max(1.8, (pattern.trimStart / pattern.stockLength) * 100)}%`,
                          }}
                          title={t('print.card.trimTitle', { mm: pattern.trimStart, mmUnit })}
                          className="bg-black text-white border-r-[10px] border-black flex items-center justify-center text-[10px] font-mono font-bold select-none shrink-0 min-w-[16px]"
                        >
                          {trimMarker}
                        </div>
                      )}

                      {(() => {
                        const hasAnyPatternHighlight =
                          highlightedCut !== null && highlightedCut.patternId === pattern.id;

                        return pattern.cuts.map((cut, cIdx) => {
                          const piecePercent = (cut.length / pattern.stockLength) * 100;
                          const isHighlighted =
                            highlightedCut?.patternId === pattern.id &&
                            highlightedCut?.cutIndex === cIdx;
                          const isDimmed = hasAnyPatternHighlight && !isHighlighted;

                          return (
                            <div
                              key={cut.id || cIdx}
                              onClick={() =>
                                setHighlightedCut((prev) =>
                                  prev?.patternId === pattern.id && prev?.cutIndex === cIdx
                                    ? null
                                    : { patternId: pattern.id, cutIndex: cIdx }
                                )
                              }
                              onMouseEnter={() =>
                                setHighlightedCut({ patternId: pattern.id, cutIndex: cIdx })
                              }
                              onMouseLeave={() => setHighlightedCut(null)}
                              style={{
                                width: `${piecePercent}%`,
                                backgroundColor: cut.color || '#93C5FD',
                              }}
                              title={t('print.card.pieceHighlightTitle', {
                                length: cut.length,
                                mm: mmUnit,
                                mark: cut.mark || '',
                              })}
                              className={`h-full flex items-center justify-center font-mono font-bold text-[11px] text-slate-950 border-r-[2px] border-dashed border-slate-900 px-0.5 shrink-0 select-none truncate cursor-pointer transition-all ${
                                isHighlighted
                                  ? 'ring-3 ring-blue-600 scale-105 z-20 brightness-110 shadow-lg font-black'
                                  : isDimmed
                                  ? 'opacity-25 grayscale brightness-90'
                                  : 'hover:brightness-105'
                              }`}
                            >
                              {piecePercent > 4 && <span>{cut.length}</span>}
                            </div>
                          );
                        });
                      })()}

                      {(pattern.isReusableWaste && reusableRemnantMm > 0 ? reusableRemnantMm > 0 : scrapPart > 0) && (
                        <div
                          style={{
                            width: `${(((pattern.isReusableWaste && reusableRemnantMm > 0 ? reusableRemnantMm : scrapPart) / pattern.stockLength) * 100)}%`,
                          }}
                          title={`${
                            pattern.isReusableWaste && reusableRemnantMm > 0
                              ? t('engine.mark.reusableRemnant')
                              : t('print.card.scrapTitlePrefix')
                          }: ${pattern.isReusableWaste && reusableRemnantMm > 0 ? reusableRemnantMm : scrapPart} ${mmUnit}`}
                          className={`h-full flex-1 flex items-center justify-center font-mono font-bold text-[10px] select-none px-1 border-l ${
                            highlightedCut?.patternId === pattern.id
                              ? 'opacity-25 grayscale brightness-90'
                              : ''
                          } ${
                            pattern.isReusableWaste && reusableRemnantMm > 0
                              ? 'bg-amber-100 text-amber-900 border-amber-400'
                              : 'bg-slate-200 text-slate-700 border-slate-400'
                          }`}
                        >
                          <span>
                            {pattern.isReusableWaste && reusableRemnantMm > 0
                              ? t('engine.mark.patternReusable', { length: reusableRemnantMm })
                              : t('results.output.card.scrapRemainder', { length: scrapPart })}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex justify-between items-center text-[10px] font-mono text-slate-500 mt-1 px-0.5">
                      <span>0 {mmUnit}</span>
                      <span>{pattern.stockLength} {mmUnit}</span>
                    </div>
                  </div>

                  {/* Cuts Table */}
                  <table className="w-full text-xs text-left border-collapse mt-2">
                    <thead className="bg-slate-100 text-slate-700 border-b border-slate-300">
                      <tr>
                        <th className="py-1.5 px-2 font-semibold w-12 text-center">{t('print.table.colCutNo')}</th>
                        <th className="py-1.5 px-2 font-semibold text-right w-36 bg-blue-50/60 text-blue-900">
                          {t('print.table.colStopPositionMm')}
                        </th>
                        <th className="py-1.5 px-2 font-semibold">{t('print.table.colMarkFull')}</th>
                        <th className="py-1.5 px-2 font-semibold">{t('table.headers.notes')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {pattern.trimStart > 0 && (
                        <tr className="bg-slate-50/50 text-slate-500 italic">
                          <td className="py-1 px-2 text-center font-mono">0</td>
                          <td className="py-1 px-2 text-right font-mono font-bold text-slate-800 bg-blue-50/30">
                            {pattern.trimStart} {mmUnit}
                          </td>
                          <td className="py-1 px-2">{t('print.table.trimStartName')}</td>
                          <td className="py-1 px-2">{t('print.table.trimStartNote')}</td>
                        </tr>
                      )}
                      {(() => {
                        const hasAnyPatternHighlight =
                          highlightedCut !== null && highlightedCut.patternId === pattern.id;

                        return pattern.cuts.map((cut, idx) => {
                          const stopPosition = progressiveStop + cut.length;
                          progressiveStop = stopPosition + params.bladeWidth;

                          const isRowHighlighted =
                            highlightedCut?.patternId === pattern.id &&
                            highlightedCut?.cutIndex === idx;
                          const isRowDimmed = hasAnyPatternHighlight && !isRowHighlighted;

                          return (
                            <tr
                              key={cut.id}
                              onClick={() =>
                                setHighlightedCut((prev) =>
                                  prev?.patternId === pattern.id && prev?.cutIndex === idx
                                    ? null
                                    : { patternId: pattern.id, cutIndex: idx }
                                )
                              }
                              onMouseEnter={() =>
                                setHighlightedCut({ patternId: pattern.id, cutIndex: idx })
                              }
                              onMouseLeave={() => setHighlightedCut(null)}
                              className={`transition-colors cursor-pointer ${
                                isRowHighlighted
                                  ? 'bg-blue-100 font-bold border-l-4 border-l-blue-600'
                                  : isRowDimmed
                                  ? 'text-slate-300 opacity-40'
                                  : 'hover:bg-slate-50'
                              }`}
                            >
                              <td
                                className={`py-1.5 px-2 text-center font-mono font-bold ${
                                  isRowDimmed ? 'text-slate-300' : ''
                                }`}
                              >
                                {idx + 1}
                              </td>
                              <td
                                className={`py-1.5 px-2 text-right font-mono font-bold ${
                                  isRowDimmed
                                    ? 'text-slate-300 bg-transparent'
                                    : 'text-blue-900 bg-blue-50/40'
                                }`}
                              >
                                {stopPosition} {mmUnit}
                              </td>
                              <td
                                className={`py-1.5 px-2 font-semibold ${
                                  isRowDimmed ? 'text-slate-300' : 'text-slate-900'
                                }`}
                              >
                                {cut.mark} ({cut.length} {mmUnit})
                              </td>
                              <td
                                className={`py-1.5 px-2 ${
                                  isRowDimmed ? 'text-slate-300' : 'text-slate-500'
                                }`}
                              >
                                {cut.notes || '—'}
                              </td>
                            </tr>
                          );
                        });
                      })()}
                      {(reusableRemnantMm > 0 || scrapPart > 0) && (
                        <tr className={pattern.isReusableWaste ? 'bg-amber-50/60' : 'bg-slate-50'}>
                          <td className="py-1 px-2 text-center font-mono text-slate-400">—</td>
                          <td className="py-1 px-2 text-right font-mono text-slate-500 bg-blue-50/20">
                            {t('print.table.tailStop', { length: pattern.stockLength, mm: mmUnit })}
                          </td>
                          <td className="py-1 px-2 font-semibold">
                            {pattern.isReusableWaste && reusableRemnantMm > 0
                              ? t('print.table.tailReusable', { length: reusableRemnantMm, mm: mmUnit })
                              : t('print.table.tailScrap', { length: scrapPart, mm: mmUnit })}
                          </td>
                          <td className="py-1 px-2 text-[11px]">
                            {pattern.isReusableWaste && reusableRemnantMm > 0
                              ? t('print.table.tailReusableNoteWorkOrder')
                              : t('print.table.tailScrapNote')}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>

          {/* Signatures block removed per Requirement 11 */}
        </div>
      )}

      {/* REPORT 2: Printable Component Labels */}
      {activeReport === 'labels' && (
        <div className="space-y-4">
          <div className="no-print text-xs text-slate-500 bg-blue-50 border border-blue-200 p-3 rounded-lg flex items-center justify-between">
            <span>
              {t('print.labels.bannerPrefix')}<strong>{plural('print.labels.labelsCount', flatLabels.length)}</strong>{t('print.labels.bannerSuffix')}
            </span>
          </div>

          <div
            className={`grid gap-3 print:gap-2 ${
              labelSize === 'medium'
                ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 print:grid-cols-3'
                : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 print:grid-cols-4'
            }`}
          >
            {flatLabels.map((lbl) => (
              <div
                key={lbl.labelId}
                className="border-2 border-slate-900 rounded-lg p-3 bg-white flex flex-col justify-between break-inside-avoid shadow-2xs print:shadow-none"
              >
                <div>
                  <div className="flex justify-between items-start border-b border-slate-300 pb-1.5 mb-1.5">
                    <span className="text-[10px] font-bold text-slate-500 uppercase">
                      {lbl.project}
                    </span>
                    <span className="text-[10px] font-mono font-bold bg-slate-900 text-white px-1.5 py-0.2 rounded">
                      {t('print.labels.cardTag', {
                        barIndex: lbl.barIndex,
                        pieceIndex: lbl.pieceIndexOnBar,
                        total: lbl.totalPiecesOnBar,
                      })}
                    </span>
                  </div>

                  <div className="my-1">
                    <div className="text-xl font-black font-mono tracking-tight text-slate-900">
                      {lbl.length} {mmUnit}
                    </div>
                    <div className="text-xs font-bold text-blue-700 truncate">{lbl.mark}</div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 text-[10px] text-slate-500 flex justify-between items-center">
                  <span className="truncate max-w-[120px]">{lbl.material}</span>
                  <span className="font-mono">{lbl.notes || '—'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* REPORT 3: Reusable Remnants Report */}
      {activeReport === 'remnants' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex justify-between items-center border-b pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {t('print.remnants.title')}
              </h2>
              <p className="text-xs text-slate-500">
                {t('print.remnants.orderLabel')} <strong>{params.orderNumber || '1'}</strong> · {t('print.remnants.materialLabel')}{' '}
                <strong>{params.materialName || t('table.export.defaultProfileName')}</strong>
              </p>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-500 block">{t('print.remnants.totalLabel')}</span>
              <strong className="text-base font-mono text-amber-700">
                {fmtM(result.totalReusableLength, 2)} {mUnit}
              </strong>
            </div>
          </div>

          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100 text-slate-700 border-b">
              <tr>
                <th className="py-2 px-3 w-12 text-center">{t('table.headers.index')}</th>
                <th className="py-2 px-3">{t('print.remnants.colSourcePattern')}</th>
                <th className="py-2 px-3 text-right">{t('print.remnants.colLengthMm')}</th>
                <th className="py-2 px-3 text-right">{t('export.excel.headers.quantityFull')}</th>
                <th className="py-2 px-3">{t('print.remnants.colWarehouseStatus')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {result.patterns
                .filter((p) => p.isReusableWaste && ((p.reusableLength || p.wasteLength) > 0))
                .map((p, idx) => {
                  const remLen = p.reusableLength || p.wasteLength;
                  return (
                    <tr key={p.id} className="hover:bg-amber-50/40">
                      <td className="py-2 px-3 text-center text-slate-400">{idx + 1}</td>
                      <td className="py-2 px-3 font-sans font-semibold">{t('print.card.patternBadge', { index: p.patternIndex })} ({p.stockLength} {mmUnit})</td>
                      <td className="py-2 px-3 text-right font-bold text-amber-800">{remLen}</td>
                      <td className="py-2 px-3 text-right font-bold text-blue-700">{p.count}</td>
                      <td className="py-2 px-3 font-sans text-slate-700">{t('print.remnants.statusReusable')}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
