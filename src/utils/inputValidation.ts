import type { TranslationKey, TranslationParams } from '../i18n';

export type ValidationTable = 'stock' | 'demand';
export type ValidationField = 'length' | 'quantity';

export type ValidationErrorCode =
  | 'lengthMissing'
  | 'lengthNotPositive'
  | 'quantityMissing'
  | 'quantityMustBeInteger'
  | 'quantityMustBeIntegerNonNegative';

export interface ValidationErrorParams {
  readonly rowNumber: number;
}

export interface InputValidationError {
  table: ValidationTable;
  rowId: string;
  rowNumber: number;
  field: ValidationField;
  code: ValidationErrorCode;
  params: ValidationErrorParams;
}

export type ValidationWarningCode = 'pieceLongerThanStock';

export interface InputValidationWarning {
  code: ValidationWarningCode;
  params: {
    readonly length: number;
  };
}

export type DisabledReasonCode =
  | 'noActiveStock'
  | 'noDemand'
  | 'fillRequiredStock'
  | 'fillRequiredDemand';

export interface CuttingInputValidationResult {
  canCalculate: boolean;
  errors: InputValidationError[];
  warnings: InputValidationWarning[];
  reasonCode: DisabledReasonCode | null;
  reasonFirstError?: InputValidationError;
}

export interface ValidatableStockItem {
  id: string;
  orderIndex?: number;
  length: number;
  quantity: number;
  isStandard?: boolean;
  isStandardUnlimited?: boolean;
  isActive?: boolean;
}

export interface ValidatableDemandItem {
  id: string;
  orderIndex?: number;
  length: number;
  quantity: number;
}

export type TranslateFn = (key: TranslationKey, params?: TranslationParams) => string;

function isStandardStockRow(item: ValidatableStockItem): boolean {
  return Boolean(
    item.isStandard ||
      item.isStandardUnlimited ||
      item.length === 6000 ||
      item.length === 12000 ||
      item.length === 11700
  );
}

function isZeroOrEmpty(val: number): boolean {
  return !Number.isFinite(val) || val === 0;
}

export function validateCuttingInput(
  stockItems: readonly ValidatableStockItem[],
  demandItems: readonly ValidatableDemandItem[]
): CuttingInputValidationResult {
  const errors: InputValidationError[] = [];
  const stockErrors: InputValidationError[] = [];
  const demandErrors: InputValidationError[] = [];
  const warnings: InputValidationWarning[] = [];

  let validStockCount = 0;
  let validDemandCount = 0;
  let maxValidStockLength = 0;
  const validDemandLengths: number[] = [];

  // 1. Validate enabled stock rows (isActive !== false)
  stockItems.forEach((item, idx) => {
    if (item.isActive === false) return;

    const rowNumber = item.orderIndex && item.orderIndex > 0 ? item.orderIndex : idx + 1;
    const isStandard = isStandardStockRow(item);

    if (!isStandard && isZeroOrEmpty(item.length) && isZeroOrEmpty(item.quantity)) {
      return;
    }

    let rowHasError = false;

    if (!Number.isFinite(item.length) || item.length <= 0) {
      const err: InputValidationError = {
        table: 'stock',
        rowId: item.id,
        rowNumber,
        field: 'length',
        code:
          Number.isFinite(item.length) && item.length < 0
            ? 'lengthNotPositive'
            : 'lengthMissing',
        params: { rowNumber },
      };
      errors.push(err);
      stockErrors.push(err);
      rowHasError = true;
    }

    if (isStandard) {
      if (
        !Number.isFinite(item.quantity) ||
        item.quantity < 0 ||
        !Number.isInteger(item.quantity)
      ) {
        const err: InputValidationError = {
          table: 'stock',
          rowId: item.id,
          rowNumber,
          field: 'quantity',
          code: 'quantityMustBeIntegerNonNegative',
          params: { rowNumber },
        };
        errors.push(err);
        stockErrors.push(err);
        rowHasError = true;
      }
    } else {
      if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
        const err: InputValidationError = {
          table: 'stock',
          rowId: item.id,
          rowNumber,
          field: 'quantity',
          code: 'quantityMissing',
          params: { rowNumber },
        };
        errors.push(err);
        stockErrors.push(err);
        rowHasError = true;
      } else if (!Number.isInteger(item.quantity)) {
        const err: InputValidationError = {
          table: 'stock',
          rowId: item.id,
          rowNumber,
          field: 'quantity',
          code: 'quantityMustBeInteger',
          params: { rowNumber },
        };
        errors.push(err);
        stockErrors.push(err);
        rowHasError = true;
      }
    }

    if (!rowHasError) {
      validStockCount += 1;
      if (item.length > maxValidStockLength) {
        maxValidStockLength = item.length;
      }
    }
  });

  // 2. Validate demand rows
  demandItems.forEach((item, idx) => {
    const rowNumber = item.orderIndex && item.orderIndex > 0 ? item.orderIndex : idx + 1;

    if (isZeroOrEmpty(item.length) && isZeroOrEmpty(item.quantity)) {
      return;
    }

    let rowHasError = false;

    if (!Number.isFinite(item.length) || item.length <= 0) {
      const err: InputValidationError = {
        table: 'demand',
        rowId: item.id,
        rowNumber,
        field: 'length',
        code:
          Number.isFinite(item.length) && item.length < 0
            ? 'lengthNotPositive'
            : 'lengthMissing',
        params: { rowNumber },
      };
      errors.push(err);
      demandErrors.push(err);
      rowHasError = true;
    }

    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
      const err: InputValidationError = {
        table: 'demand',
        rowId: item.id,
        rowNumber,
        field: 'quantity',
        code: 'quantityMissing',
        params: { rowNumber },
      };
      errors.push(err);
      demandErrors.push(err);
      rowHasError = true;
    } else if (!Number.isInteger(item.quantity)) {
      const err: InputValidationError = {
        table: 'demand',
        rowId: item.id,
        rowNumber,
        field: 'quantity',
        code: 'quantityMustBeInteger',
        params: { rowNumber },
      };
      errors.push(err);
      demandErrors.push(err);
      rowHasError = true;
    }

    if (!rowHasError) {
      validDemandCount += 1;
      validDemandLengths.push(item.length);
    }
  });

  // 3. Non-blocking warnings: demand piece longer than longest available enabled stock
  if (maxValidStockLength > 0) {
    const warnedLengths = new Set<number>();
    for (const len of validDemandLengths) {
      if (len > maxValidStockLength && !warnedLengths.has(len)) {
        warnedLengths.add(len);
        warnings.push({
          code: 'pieceLongerThanStock',
          params: { length: len },
        });
      }
    }
  }

  // 4. Can calculate & disabled reason code
  const canCalculate = validStockCount > 0 && validDemandCount > 0;
  let reasonCode: DisabledReasonCode | null = null;
  let reasonFirstError: InputValidationError | undefined;

  if (!canCalculate) {
    if (validStockCount === 0) {
      if (stockErrors.length > 0) {
        reasonCode = 'fillRequiredStock';
        reasonFirstError = stockErrors[0];
      } else {
        reasonCode = 'noActiveStock';
      }
    } else {
      if (demandErrors.length > 0) {
        reasonCode = 'fillRequiredDemand';
        reasonFirstError = demandErrors[0];
      } else {
        reasonCode = 'noDemand';
      }
    }
  }

  return {
    canCalculate,
    errors,
    warnings,
    reasonCode,
    ...(reasonFirstError ? { reasonFirstError } : {}),
  };
}

export function formatValidationError(
  error: InputValidationError,
  t: TranslateFn
): string {
  const tableLabel = t(
    error.table === 'stock' ? 'validation.tables.stock' : 'validation.tables.demand'
  );
  return t(`validation.errors.${error.code}`, {
    table: tableLabel,
    rowNumber: error.params.rowNumber,
  });
}

export function formatValidationWarning(
  warning: InputValidationWarning,
  t: TranslateFn
): string {
  return t(`validation.warnings.${warning.code}`, {
    length: warning.params.length,
  });
}

export function formatDisabledReason(
  result: Pick<CuttingInputValidationResult, 'canCalculate' | 'reasonCode' | 'reasonFirstError'>,
  t: TranslateFn
): string {
  if (result.canCalculate || !result.reasonCode) return '';
  if (result.reasonCode === 'fillRequiredStock' || result.reasonCode === 'fillRequiredDemand') {
    const firstErrorText = result.reasonFirstError
      ? formatValidationError(result.reasonFirstError, t)
      : '';
    return t('validation.disabled.fillRequired', { error: firstErrorText });
  }
  return t(`validation.disabled.${result.reasonCode}`);
}

export function formatValidationErrorsSummary(
  errors: readonly InputValidationError[],
  t: TranslateFn,
  maxLines = 6
): { lines: string[]; remainingCount: number } {
  const lines = errors.slice(0, maxLines).map((e) => formatValidationError(e, t));
  const remainingCount = Math.max(0, errors.length - maxLines);
  return { lines, remainingCount };
}
