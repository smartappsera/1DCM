import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const LOCALES_DIR = path.join(SRC_DIR, 'i18n', 'locales');
const MIGRATED_FILES = new Set([
  'src/components/Header.tsx',
  'src/components/SettingsSidebar.tsx',
  'src/components/DynamicInputBlock.tsx',
  'src/App.tsx',
  'src/components/ExcelPasteModal.tsx',
  'src/utils/inputValidation.ts',
  'src/utils/cuttingEngine.ts',
  'src/utils/cutting/steps.ts',
  'src/utils/cutting/strategies.ts',
  'src/workers/cuttingWorker.ts',
  'src/workers/passWorker.ts',
  'src/utils/wasteBreakdown.ts',
  'src/utils/hatchPatterns.ts',
  'src/utils/engineMessages.ts',
  'src/constants/cuttingHelp.ts',
  'src/components/CalculationProgressModal.tsx',
  'src/components/calculation/types.ts',
  'src/components/calculation/comparisonColumns.ts',
  'src/components/calculation/solutionSignature.ts',
  'src/components/calculation/calculationEta.ts',
  'src/components/calculation/calculationHelpers.ts',
  'src/components/calculation/calculationRunner.ts',
  'src/components/calculation/comparisonMetrics.ts',
  'src/components/calculation/useComparisonFilters.ts',
  'src/components/calculation/CalculationModalShell.tsx',
  'src/components/calculation/CalculationProgressView.tsx',
  'src/components/calculation/CalculationResultsView.tsx',
  'src/components/calculation/ComparisonFilterBar.tsx',
  'src/components/calculation/ComparisonTableHeader.tsx',
  'src/components/calculation/ComparisonTableRow.tsx',
  'src/components/calculation/ComparisonTable.tsx',
  'src/components/calculation/RemnantsTabView.tsx',
  'src/components/calculation/DeficitResolutionModal.tsx',
  'src/components/SolutionOutputView.tsx',
  'src/components/CuttingStatsTable.tsx',
  'src/components/PrintReports.tsx',
  'src/components/CalculationSpoiler.tsx',
  'src/components/PercentSlider.tsx',
  'src/utils/excelIO.ts',
  'src/components/StockUploadModal.tsx',
  'src/components/RemnantExportModal.tsx',
  'src/components/FeedbackDonationModal.tsx',
  'src/components/AuditTelemetryModal.tsx',
  'src/main.tsx',
]);

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"\\])\/\/[^\r\n]*/g, '$1');
}

const PLURAL_KEYS = new Set(['zero', 'one', 'two', 'few', 'many', 'other']);

function loadTsExport(filePath, exportName) {
  const source = fs.readFileSync(filePath, 'utf8');
  const transformed = esbuild.transformSync(source, {
    loader: 'ts',
    format: 'cjs',
    target: 'es2022',
  });
  const mod = { exports: {} };
  const sandbox = {
    module: mod,
    exports: mod.exports,
    require: () => ({}),
  };
  vm.runInNewContext(transformed.code, sandbox, { filename: filePath });
  return mod.exports[exportName];
}

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function isPluralNode(obj) {
  if (!isPlainObject(obj)) return false;
  const keys = Object.keys(obj);
  if (keys.length === 0 || typeof obj.other !== 'string') return false;
  return keys.every((k) => PLURAL_KEYS.has(k) && typeof obj[k] === 'string');
}

function collectKeySchema(obj, prefix = '', out = new Map()) {
  if (!isPlainObject(obj)) return out;
  for (const key of Object.keys(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    const val = obj[key];
    if (typeof val === 'string') {
      out.set(fullKey, 'string');
    } else if (isPluralNode(val)) {
      out.set(fullKey, 'plural');
    } else if (isPlainObject(val)) {
      collectKeySchema(val, fullKey, out);
    } else {
      out.set(fullKey, `invalid:${typeof val}`);
    }
  }
  return out;
}

function walkTsFiles(dir, result = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkTsFiles(fullPath, result);
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      result.push(fullPath);
    }
  }
  return result;
}

let hasErrors = false;

// 1. Verify 100% key parity between en.ts and ru.ts
const enDict = loadTsExport(path.join(LOCALES_DIR, 'en.ts'), 'en');
const ruDict = loadTsExport(path.join(LOCALES_DIR, 'ru.ts'), 'ru');

const enKeys = collectKeySchema(enDict);
const ruKeys = collectKeySchema(ruDict);

const missingInRu = [];
const extraInRu = [];
const typeMismatches = [];

for (const [key, kind] of enKeys.entries()) {
  if (!ruKeys.has(key)) {
    missingInRu.push(key);
  } else if (ruKeys.get(key) !== kind) {
    typeMismatches.push(`${key} (en: ${kind}, ru: ${ruKeys.get(key)})`);
  }
}

for (const key of ruKeys.keys()) {
  if (!enKeys.has(key)) {
    extraInRu.push(key);
  }
}

console.log(`i18n dictionaries: en=${enKeys.size} keys, ru=${ruKeys.size} keys`);

if (missingInRu.length > 0 || extraInRu.length > 0 || typeMismatches.length > 0) {
  hasErrors = true;
  if (missingInRu.length > 0) {
    console.error(`Missing keys in ru.ts (${missingInRu.length}):`, missingInRu);
  }
  if (extraInRu.length > 0) {
    console.error(`Extra keys in ru.ts (${extraInRu.length}):`, extraInRu);
  }
  if (typeMismatches.length > 0) {
    console.error(`Key type mismatches (${typeMismatches.length}):`, typeMismatches);
  }
} else {
  console.log('Dictionary key parity: OK (100% match)');
}

// 2. Scan .ts/.tsx outside src/i18n/locales/ for Cyrillic occurrences
const cyrillicRegex = /[а-яА-ЯёЁ]/g;
const allTsFiles = walkTsFiles(SRC_DIR)
  .filter((filePath) => !filePath.startsWith(LOCALES_DIR + path.sep))
  .sort();

const untranslatedFiles = [];
let totalCyrillicCount = 0;

for (const filePath of allTsFiles) {
  const relPath = path.relative(ROOT, filePath).replace(/\\/g, '/');
  const rawContent = fs.readFileSync(filePath, 'utf8');
  const content = stripComments(rawContent);
  const matches = content.match(cyrillicRegex);
  const count = matches ? matches.length : 0;

  if (MIGRATED_FILES.has(relPath) && count > 0) {
    hasErrors = true;
    console.error(`FAIL: Migrated file ${relPath} still contains ${count} Cyrillic characters!`);
  }

  if (count > 0) {
    untranslatedFiles.push({ relPath, count });
    totalCyrillicCount += count;
  }
}

console.log('\nFiles outside src/i18n/locales/ with Cyrillic (comments ignored, not yet translated):');
for (const item of untranslatedFiles) {
  console.log(`  ${item.relPath}: ${item.count}`);
}
console.log(
  `\nRemaining untranslated files: ${untranslatedFiles.length}, total Cyrillic occurrences: ${totalCyrillicCount}`
);
console.log(
  'Migrated files check (' +
    Array.from(MIGRATED_FILES).map((f) => path.basename(f)).join(', ') +
    '): ' +
    (hasErrors ? 'FAILED' : '0 Cyrillic (OK)')
);

if (hasErrors) {
  process.exit(1);
}
