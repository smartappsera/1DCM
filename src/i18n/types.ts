export type Locale = 'en' | 'ru';

export interface LocaleOption {
  readonly code: Locale;
  readonly label: string;
}

export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

export interface PluralForms {
  readonly zero?: string;
  readonly one?: string;
  readonly two?: string;
  readonly few?: string;
  readonly many?: string;
  readonly other: string;
}

export type TranslationParamValue = string | number;
export type TranslationParams = Readonly<Record<string, TranslationParamValue>>;
