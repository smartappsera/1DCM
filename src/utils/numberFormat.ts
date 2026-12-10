/**
 * Shared deterministic number formatting utilities for comparison tables and exports.
 * Visual formatting uses typographic minus (\u2212) for negatives,
 * non-breaking space (\u00A0) + comma (,) in Russian, and comma (,) + dot (.) in English.
 */

import type { Locale } from '../i18n/types';

export const NBSP = '\u00A0';
export const MINUS_SIGN = '\u2212';

export function formatNumber(
  value: number,
  decimals = 2,
  locale: Locale = 'ru'
): string {
  if (!Number.isFinite(value)) return '0';
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(value * factor) / factor;
  const isNegative = rounded < 0;
  const fixed = Math.abs(rounded).toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  const thousandsSep = locale === 'en' ? ',' : NBSP;
  const decimalSep = locale === 'en' ? '.' : ',';
  const withSeparators = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, thousandsSep);
  const sign = isNegative ? MINUS_SIGN : '';
  return decPart !== undefined
    ? `${sign}${withSeparators}${decimalSep}${decPart}`
    : `${sign}${withSeparators}`;
}

export function formatNumberRu(value: number, decimals = 2): string {
  return formatNumber(value, decimals, 'ru');
}

export function formatMeters(
  mm: number,
  decimals = 2,
  locale: Locale = 'ru'
): string {
  return formatNumber(mm / 1000, decimals, locale);
}

export interface FormattedDelta {
  text: string;
  isZero: boolean;
  sign: -1 | 0 | 1;
}

export function roundToDecimals(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(value * factor) / factor;
  return rounded === 0 ? 0 : rounded;
}

export function formatDelta(
  delta: number,
  decimals = 2,
  locale: Locale = 'ru',
  unitSuffix = ''
): FormattedDelta {
  if (!Number.isFinite(delta)) {
    return { text: '=', isZero: true, sign: 0 };
  }
  const rounded = roundToDecimals(delta, decimals);
  if (rounded === 0) {
    return { text: '=', isZero: true, sign: 0 };
  }
  if (rounded > 0) {
    return {
      text: `+${formatNumber(rounded, decimals, locale)}${unitSuffix}`,
      isZero: false,
      sign: 1,
    };
  }
  return {
    text: `${formatNumber(rounded, decimals, locale)}${unitSuffix}`,
    isZero: false,
    sign: -1,
  };
}

export function formatDeltaRu(
  delta: number,
  decimals = 2,
  unitSuffix = ''
): FormattedDelta {
  return formatDelta(delta, decimals, 'ru', unitSuffix);
}

export function formatNumberPlain(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '0';
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(value * factor) / factor;
  const normalized = rounded === 0 ? 0 : rounded;
  return normalized.toFixed(decimals);
}
