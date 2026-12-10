import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { en, type Dict } from './locales/en';
import { ru } from './locales/ru';
import type {
  Locale,
  LocaleOption,
  PluralForms,
  TranslationParams,
} from './types';
import {
  formatMeters as formatMetersWithLocale,
  formatNumber as formatNumberWithLocale,
} from '../utils/numberFormat';

export type { Locale, LocaleOption, PluralForms, TranslationParams } from './types';
export type { Dict } from './locales/en';

export const LOCALE_STORAGE_KEY = 'cutmaster_locale_v1';

export const SUPPORTED_LOCALES: readonly LocaleOption[] = [
  { code: 'en', label: 'English' },
  { code: 'ru', label: 'Русский' },
];

const DICTIONARIES: Readonly<Record<Locale, Dict>> = {
  en,
  ru,
};

type IsPluralForms<T> = T extends { readonly other: string }
  ? keyof T extends keyof PluralForms
    ? true
    : false
  : false;

type DotPrefix<P extends string, K extends string> = P extends '' ? K : `${P}.${K}`;

type LeafPaths<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? DotPrefix<Prefix, K>
    : IsPluralForms<T[K]> extends true
      ? never
      : T[K] extends object
        ? LeafPaths<T[K], DotPrefix<Prefix, K>>
        : never;
}[keyof T & string];

type PluralPaths<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? never
    : IsPluralForms<T[K]> extends true
      ? DotPrefix<Prefix, K>
      : T[K] extends object
        ? PluralPaths<T[K], DotPrefix<Prefix, K>>
        : never;
}[keyof T & string];

export type TranslationKey = LeafPaths<Dict>;
export type PluralKey = PluralPaths<Dict>;

const pluralRulesCache: Partial<Record<Locale, Intl.PluralRules>> = {};

function getPluralRules(locale: Locale): Intl.PluralRules {
  let rules = pluralRulesCache[locale];
  if (!rules) {
    rules = new Intl.PluralRules(locale);
    pluralRulesCache[locale] = rules;
  }
  return rules;
}

function getRawEntry(dict: Dict, key: string): unknown {
  const segments = key.split('.');
  let current: unknown = dict;
  for (let i = 0; i < segments.length; i++) {
    if (current === null || typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segments[i]];
  }
  return current;
}

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (fullMatch, name: string) => {
    const val = params[name];
    return val !== undefined ? String(val) : fullMatch;
  });
}

export function isSupportedLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'ru';
}

export function detectInitialLocale(): Locale {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (isSupportedLocale(stored)) {
        return stored;
      }
    }
  } catch {
    // Ignore storage access failures in restricted environments.
  }

  try {
    if (typeof navigator !== 'undefined') {
      const lang = (navigator.language || '').toLowerCase();
      if (lang.startsWith('ru') || lang.startsWith('uk')) {
        return 'ru';
      }
      if (lang) {
        return 'en';
      }
    }
  } catch {
    // Ignore navigator access failures.
  }

  return 'en';
}

export function tFor(
  locale: Locale,
  key: TranslationKey,
  params?: TranslationParams
): string {
  const dict = DICTIONARIES[locale] ?? DICTIONARIES.en;
  const localized = getRawEntry(dict, key);
  if (typeof localized === 'string' && localized.length > 0) {
    return interpolate(localized, params);
  }
  const fallback = getRawEntry(DICTIONARIES.en, key);
  if (typeof fallback === 'string') {
    return interpolate(fallback, params);
  }
  return key;
}

function isPluralFormsObject(value: unknown): value is PluralForms {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof (value as PluralForms).other === 'string'
  );
}

export function pluralFor(
  locale: Locale,
  key: PluralKey,
  count: number,
  params?: TranslationParams
): string {
  const dict = DICTIONARIES[locale] ?? DICTIONARIES.en;
  const localized = getRawEntry(dict, key);
  const fallback = getRawEntry(DICTIONARIES.en, key);

  const forms = isPluralFormsObject(localized)
    ? localized
    : isPluralFormsObject(fallback)
      ? fallback
      : undefined;

  if (!forms) {
    return String(count);
  }

  const category = getPluralRules(locale).select(count);
  const template =
    forms[category] ??
    forms.other ??
    (isPluralFormsObject(fallback) ? fallback[category] ?? fallback.other : String(count));

  const mergedParams: TranslationParams = params ? { count, ...params } : { count };
  return interpolate(template, mergedParams);
}

export interface I18nContextValue {
  locale: Locale;
  setLocale: (nextLocale: Locale) => void;
  t: (key: TranslationKey, params?: TranslationParams) => string;
  plural: (key: PluralKey, count: number, params?: TranslationParams) => string;
  formatNumber: (value: number, decimals?: number) => string;
  formatMeters: (mm: number, decimals?: number) => string;
}

const defaultLocale: Locale = 'en';

const I18nContext = createContext<I18nContextValue>({
  locale: defaultLocale,
  setLocale: () => {},
  t: (key, params) => tFor(defaultLocale, key, params),
  plural: (key, count, params) => pluralFor(defaultLocale, key, count, params),
  formatNumber: (value, decimals = 2) => formatNumberWithLocale(value, decimals, defaultLocale),
  formatMeters: (mm, decimals = 2) => formatMetersWithLocale(mm, decimals, defaultLocale),
});

export interface I18nProviderProps {
  children: React.ReactNode;
  initialLocale?: Locale;
}

export const I18nProvider: React.FC<I18nProviderProps> = ({ children, initialLocale }) => {
  const [locale, setLocaleState] = useState<Locale>(() => initialLocale ?? detectInitialLocale());

  const setLocale = useCallback((nextLocale: Locale) => {
    setLocaleState(nextLocale);
    try {
      if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, nextLocale);
      }
    } catch {
      // Ignore storage persistence errors.
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams) => tFor(locale, key, params),
    [locale]
  );

  const plural = useCallback(
    (key: PluralKey, count: number, params?: TranslationParams) =>
      pluralFor(locale, key, count, params),
    [locale]
  );

  const formatNumber = useCallback(
    (value: number, decimals = 2) => formatNumberWithLocale(value, decimals, locale),
    [locale]
  );

  const formatMeters = useCallback(
    (mm: number, decimals = 2) => formatMetersWithLocale(mm, decimals, locale),
    [locale]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t,
      plural,
      formatNumber,
      formatMeters,
    }),
    [locale, setLocale, t, plural, formatNumber, formatMeters]
  );

  return React.createElement(I18nContext.Provider, { value }, children);
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
