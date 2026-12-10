import {
  AppSettings,
  FullOptimizationSolution,
} from '../../types/cutting';
import { computeCuttingIndexFromSolution } from '../../utils/cuttingEngine';
import { CuttingInputValidationResult } from '../../utils/inputValidation';
import {
  CalculationRunBadgeCode,
  CalculationRunTitleCode,
} from '../../utils/engineMessages';
import type { SuiteItemCode, SuiteItemParams } from '../../types/cutting';
import { DynamicRowItem } from '../DynamicInputBlock';

export interface CalculationRun {
  id: string;
  index: number;
  title: string;
  titleCode?: CalculationRunTitleCode;
  badge?: string;
  badgeCode?: CalculationRunBadgeCode;
  note?: string;
  suiteCode?: SuiteItemCode;
  suiteParams?: SuiteItemParams;
  resultSignature?: string;
  alsoFoundWith?: string[];
  alsoFoundWithSettings?: AppSettings[];
  timestamp: number;
  settings: AppSettings;
  solution: FullOptimizationSolution;
  inputSignature?: string;
  isBaseline?: boolean;
  standardSize?: number;
}

export interface CalculationProgressModalProps {
  isOpen: boolean;
  onClose: () => void;
  solution: FullOptimizationSolution | null;
  settings: AppSettings;
  lastSolvedSettings?: AppSettings | null;
  inputSignature?: string;
  savedRuns?: CalculationRun[];
  onSaveRuns?: (runs: CalculationRun[]) => void;
  onExecuteCalculation: (customSettings?: AppSettings) => FullOptimizationSolution | null;
  onApplySolutionAndSettings?: (sol: FullOptimizationSolution, newSettings: AppSettings) => void;
  onGoToResults: () => void;
  isSettingsOpen?: boolean;
  calcTriggerNonce?: number;
  stockItems?: DynamicRowItem[];
  demandItems?: DynamicRowItem[];
  onValidationFailed?: (validation: CuttingInputValidationResult) => void;
}

export type ComparisonColumnKey =
  | 'index'
  | 'standardSize'
  | 'strategy'
  | 'comments'
  | 'speed'
  | 'multiThread'
  | 'exactSolver'
  | 'prioritizeRemnants'
  | 'remnantMinFill'
  | 'shapeRemnants'
  | 'bladeWidth'
  | 'edgeTrim'
  | 'reusableMin'
  | 'reusableMode'
  | 'dualProfile'
  | 'batchSize'
  | 'fillControl'
  | 'groupSolutions'
  | 'cuttingIndex'
  | 'kim'
  | 'netKim'
  | 'cards'
  | 'spent'
  | 'reusable'
  | 'maxReusable'
  | 'offcuts'
  | 'maxOffcut'
  | 'kerf'
  | 'waste'
  | 'select';

export interface ComparisonColumnDef {
  key: ComparisonColumnKey;
  label: string;
}

export type ComparisonSortField =
  | 'index'
  | 'standardSize'
  | 'strategy'
  | 'comments'
  | 'speed'
  | 'multiThread'
  | 'exactSolver'
  | 'prioritizeRemnants'
  | 'remnantMinFill'
  | 'shapeRemnants'
  | 'bladeWidth'
  | 'edgeTrim'
  | 'reusableMin'
  | 'reusableMode'
  | 'dualProfile'
  | 'batchSize'
  | 'fillControl'
  | 'groupSolutions'
  | 'cuttingIndex'
  | 'kim'
  | 'netKim'
  | 'cards'
  | 'spent'
  | 'reusable'
  | 'maxReusable'
  | 'offcuts'
  | 'maxOffcut'
  | 'kerf'
  | 'waste'
  | 'unplaced';

export type DuplicateNotice =
  | { kind: 'unchanged' }
  | {
      kind: 'matchedExisting';
      run: CalculationRun;
    }
  | {
      kind: 'suiteBestMatched';
      addedCount: number;
      run: CalculationRun;
    }
  | {
      kind: 'suitePartialMatched';
      addedCount: number;
      run: CalculationRun;
    };

export interface ClearUndoState {
  previousRuns: CalculationRun[];
  previousActiveRunId: string;
  keptRun: CalculationRun;
}

export interface EtaTrackerState {
  phaseKey: string;
  phaseStartTsMs: number;
  suiteStartTsMs: number;
  samples: Array<{ tsMs: number; passes: number }>;
  etaHistory: number[];
  lastDisplayedEtaSec: number | null;
}

export interface RunMetricValues {
  cuttingIndexInfo: ReturnType<typeof computeCuttingIndexFromSolution>;
  cuttingIndexScale: number;
  kim: number;
  netKim: number;
  cards: number;
  spentMm: number;
  reusableMm: number;
  maxRemnantMm: number;
  offcutsMm: number;
  maxOffcutMm: number;
  kerfMm: number;
  wasteMm: number;
}

export interface ColumnThemeRanges {
  validCount: number;
  minCards: number | null;
  maxCards: number | null;
  minSpent: number | null;
  maxSpent: number | null;
  minOffcuts: number | null;
  maxOffcuts: number | null;
  minMaxOffcut: number | null;
  maxMaxOffcut: number | null;
  minKerf: number | null;
  maxKerf: number | null;
  minWaste: number | null;
  maxWaste: number | null;
}

export interface CutRemnantSummaryItem {
  length: number;
  count: number;
  totalLengthMeters: number;
  barIndices: number[];
  barSizes: number[];
}
