import React from 'react';
import {
  AppSettings,
  CalculationProgressInfo,
  DemandItem,
  FullOptimizationSolution,
  StockItem,
} from '../../types/cutting';
import {
  executeWorkerPool,
  getAvailableHelperThreadLimit,
  runBalanceSuite,
  SuiteItem,
} from '../../utils/cuttingEngine';
import { formatEngineError } from '../../utils/engineMessages';
import type { WorkerInMessage, WorkerOutMessage } from '../../workers/cuttingWorker';
import { I18nContextValue } from '../../i18n';
import { updateEtaTrackerOnProgress } from './calculationEta';
import { EtaTrackerState } from './types';

export interface LaunchWorkerCalculationParams {
  workerRef: React.MutableRefObject<Worker | null>;
  passWorkerPoolRef: React.MutableRefObject<Worker[]>;
  etaTrackerRef: React.MutableRefObject<EtaTrackerState>;
  isStoppingRef: React.MutableRefObject<boolean>;
  latestSolutionRef: React.MutableRefObject<FullOptimizationSolution | null>;
  stocks: StockItem[];
  demands: DemandItem[];
  settingsToRun: AppSettings;
  onExecuteCalculation: (customSettings?: AppSettings) => FullOptimizationSolution | null;
  onProgress: (payload: CalculationProgressInfo) => void;
  onSuiteDone: (suite: SuiteItem[], bestSolution: FullOptimizationSolution) => void;
  onDone: (solution: FullOptimizationSolution) => void;
  onSyncFallbackDone: () => void;
  t: I18nContextValue['t'];
}

export const launchWorkerCalculation = ({
  workerRef,
  passWorkerPoolRef,
  etaTrackerRef,
  isStoppingRef,
  latestSolutionRef,
  stocks,
  demands,
  settingsToRun,
  onExecuteCalculation,
  onProgress,
  onSuiteDone,
  onDone,
  onSyncFallbackDone,
  t,
}: LaunchWorkerCalculationParams): void => {
  try {
    const worker =
      workerRef.current ||
      new Worker(new URL('../../workers/cuttingWorker.ts', import.meta.url), {
        type: 'module',
      });
    workerRef.current = worker;

    worker.onmessage = (e: MessageEvent<WorkerOutMessage>) => {
      const msg = e.data;
      if (msg.type === 'PROGRESS') {
        const payload = msg.payload;
        const nowMs = performance.now();
        updateEtaTrackerOnProgress(etaTrackerRef.current, payload, nowMs);
        onProgress(payload);
      } else if (msg.type === 'RUN_POOL_IN_MAIN') {
        const { reqId, request } = msg.payload;
        void executeWorkerPool({
          poolCache: passWorkerPoolRef.current,
          createWorker: () =>
            new Worker(new URL('../../workers/passWorker.ts', import.meta.url), {
              type: 'module',
            }),
          request,
          maxHelpers: getAvailableHelperThreadLimit(),
          shouldAbort: () => isStoppingRef.current,
          onProgress: (progress) => {
            const progressMsg: WorkerInMessage = {
              type: 'POOL_PROGRESS',
              payload: { reqId, progress },
            };
            worker.postMessage(progressMsg);
          },
        }).then((result) => {
          const resultMsg: WorkerInMessage = {
            type: 'POOL_RESULT',
            payload: { reqId, result },
          };
          worker.postMessage(resultMsg);
        });
      } else if (msg.type === 'SUITE_DONE') {
        latestSolutionRef.current = msg.payload.bestSolution;
        onSuiteDone(msg.payload.suite, msg.payload.bestSolution);
      } else if (msg.type === 'DONE') {
        latestSolutionRef.current = msg.payload;
        onDone(msg.payload);
      } else if (msg.type === 'ERROR') {
        console.error('Worker returned error:', formatEngineError(msg.payload, t), msg.payload);
        if (settingsToRun.optimizationGoal === 'balance') {
          const bal = runBalanceSuite(stocks, demands, settingsToRun);
          onSuiteDone(bal.suite, bal.bestSolution);
        } else {
          const sol = onExecuteCalculation(settingsToRun);
          if (sol) onDone(sol);
          else onSyncFallbackDone();
        }
      }
    };

    worker.onerror = (err) => {
      console.warn('Worker runtime error, falling back to sync:', err);
      workerRef.current = null;
      if (settingsToRun.optimizationGoal === 'balance') {
        const bal = runBalanceSuite(stocks, demands, settingsToRun);
        onSuiteDone(bal.suite, bal.bestSolution);
      } else {
        const sol = onExecuteCalculation(settingsToRun);
        if (sol) onDone(sol);
        else onSyncFallbackDone();
      }
    };

    const startMsg: WorkerInMessage = {
      type: 'START',
      payload: {
        stockInput: stocks,
        demandInput: demands,
        settings: settingsToRun,
      },
    };
    worker.postMessage(startMsg);
  } catch (err) {
    console.warn('Worker spawn error, using synchronous execution:', err);
    setTimeout(() => {
      try {
        if (settingsToRun.optimizationGoal === 'balance') {
          const bal = runBalanceSuite(stocks, demands, settingsToRun);
          onSuiteDone(bal.suite, bal.bestSolution);
        } else {
          const sol = onExecuteCalculation(settingsToRun);
          if (sol) onDone(sol);
          else onSyncFallbackDone();
        }
      } catch (e) {
        console.error('Calculation execution error:', e);
        onSyncFallbackDone();
      }
    }, 50);
  }
};
