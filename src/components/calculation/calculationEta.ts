import {
  AppSettings,
  CalculationProgressInfo,
} from '../../types/cutting';
import { formatStageName } from '../../utils/engineMessages';
import { I18nContextValue, Locale } from '../../i18n';
import { EtaTrackerState } from './types';

type TranslateFn = I18nContextValue['t'];

export const formatStopwatch = (ms: number): string => {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const tenths = Math.floor((ms % 1000) / 100);
  const mm = minutes.toString().padStart(2, '0');
  const ss = seconds.toString().padStart(2, '0');
  return `${mm}:${ss}.${tenths}`;
};

export const formatDuration = (seconds: number, t: TranslateFn): string => {
  const safeSec = Math.max(0, Math.round(seconds));
  if (safeSec < 60) {
    return t('engine.status.durationSec', { sec: safeSec });
  }
  if (safeSec < 3600) {
    const m = Math.floor(safeSec / 60);
    const s = safeSec % 60;
    return t('engine.status.durationMinSec', { min: m, sec: s });
  }
  const h = Math.floor(safeSec / 3600);
  const m = Math.floor((safeSec % 3600) / 60);
  return t('engine.status.durationHourMin', { hour: h, min: m });
};

export const roundEtaSeconds = (rawSec: number): number => {
  const clamped = Math.max(0, rawSec);
  if (clamped < 60) {
    return Math.round(clamped);
  }
  return Math.round(clamped / 10) * 10;
};

export const getEtaOrStepDisplay = (
  progress: CalculationProgressInfo | null,
  runningGoal: AppSettings['optimizationGoal'],
  tracker: EtaTrackerState,
  t: TranslateFn,
  locale: Locale
): { label: string; value: string } => {
  const isBalance = Boolean(progress?.suitePhase) || runningGoal === 'balance';
  const etaLabel = isBalance
    ? t('engine.status.etaBalance')
    : t('engine.status.etaSearch');

  if (!progress) {
    return { label: etaLabel, value: t('engine.status.etaEstimating') };
  }
  const isMeasurable = Boolean(
    progress.hasMeasurableProgress &&
      progress.totalPasses &&
      progress.totalPasses > 0 &&
      progress.viewedPasses !== undefined
  );
  if (!isMeasurable) {
    const stepElapsedSec =
      tracker.phaseStartTsMs > 0
        ? Math.max(0, (performance.now() - tracker.phaseStartTsMs) / 1000)
        : 0;
    return {
      label: t('engine.status.etaCurrentStep'),
      value: t('engine.status.etaCurrentStepValue', {
        stage: formatStageName(progress, t, locale),
        duration: formatDuration(stepElapsedSec, t),
      }),
    };
  }
  if (progress.viewedPasses! >= progress.totalPasses!) {
    return {
      label: etaLabel,
      value:
        isBalance && progress.suitePhase !== 'bisection'
          ? t('engine.status.etaFinishingStage')
          : t('engine.status.etaFinishing'),
    };
  }
  const etaSec = tracker.lastDisplayedEtaSec;
  if (etaSec === null) {
    return { label: etaLabel, value: t('engine.status.etaEstimating') };
  }
  if (etaSec <= 0) {
    return { label: etaLabel, value: t('engine.status.etaFinishing') };
  }
  return {
    label: etaLabel,
    value: `~${formatDuration(etaSec, t)}`,
  };
};

export const updateEtaTrackerOnProgress = (
  tracker: EtaTrackerState,
  payload: CalculationProgressInfo,
  nowMs: number
): void => {
  const isMeasurable = Boolean(
    payload.hasMeasurableProgress &&
      payload.totalPasses &&
      payload.totalPasses > 0 &&
      payload.viewedPasses !== undefined
  );
  const stepKeyDetail =
    payload.stageStepCode === 'balanceToleranceStep'
      ? `:${payload.stageStepParams?.tolerancePct ?? ''}`
      : payload.stageStepCode === 'balanceAdaptiveStep'
      ? `:${payload.stageStepParams?.capMeters ?? ''}`
      : '';
  const stepKey = payload.stageStepCode ? `${payload.stageStepCode}${stepKeyDetail}` : '';
  const nextPhaseKey = isMeasurable
    ? `M:${payload.suitePhase ?? payload.stage}:${payload.totalPasses}:${payload.suitePhaseScaleStart ?? ''}`
    : `U:${payload.suitePhase ?? payload.stage}:${stepKey}`;

  const lastSample = tracker.samples[tracker.samples.length - 1];
  const passesRestarted =
    isMeasurable &&
    lastSample !== undefined &&
    payload.viewedPasses !== undefined &&
    payload.viewedPasses < lastSample.passes;

  if (tracker.phaseKey !== nextPhaseKey || passesRestarted) {
    tracker.phaseKey = nextPhaseKey;
    tracker.phaseStartTsMs = nowMs;
    tracker.samples = isMeasurable
      ? [{ tsMs: nowMs, passes: payload.viewedPasses ?? 0 }]
      : [];
    tracker.etaHistory = [];
    tracker.lastDisplayedEtaSec = null;
  } else if (isMeasurable && payload.viewedPasses !== undefined) {
    const viewed = payload.viewedPasses;
    const total = payload.totalPasses || 0;
    const maxSamples = payload.suitePhase ? 24 : 10;
    if (!lastSample || viewed > lastSample.passes) {
      tracker.samples.push({ tsMs: nowMs, passes: viewed });
      if (tracker.samples.length > maxSamples) {
        tracker.samples.shift();
      }
    }

    if (payload.suitePhase) {
      // Balance ETA: sub-stage pass rate + remaining phases scale weight, smoothed & stability-guarded
      const phaseObsSec = (nowMs - tracker.phaseStartTsMs) / 1000;
      const totalElapsedSec = (nowMs - tracker.suiteStartTsMs) / 1000;
      const subProgressPct = total > 0 ? (viewed / total) * 100 : 0;

      if (
        phaseObsSec >= 10 &&
        subProgressPct >= 3 &&
        payload.percent >= 3 &&
        tracker.samples.length >= 4 &&
        total > 0 &&
        viewed > 0
      ) {
        const first = tracker.samples[0];
        const latest = tracker.samples[tracker.samples.length - 1];
        const deltaPasses = latest.passes - first.passes;
        const deltaSec = (latest.tsMs - first.tsMs) / 1000;
        const overallPhaseRate = viewed / phaseObsSec;
        const windowRate =
          deltaPasses > 0 && deltaSec >= 2 ? deltaPasses / deltaSec : 0;
        const effectiveRate =
          windowRate > 0
            ? 0.65 * overallPhaseRate + 0.35 * windowRate
            : overallPhaseRate;

        if (effectiveRate > 0) {
          const scaleStart = payload.suitePhaseScaleStart ?? 0;
          const scaleEnd = payload.suitePhaseScaleEnd ?? 100;
          const scaleSpan = Math.max(1, scaleEnd - scaleStart);
          const remainingPasses = Math.max(0, total - viewed);
          const subRemainingSec = remainingPasses / effectiveRate;
          const subTotalEstSec = phaseObsSec + subRemainingSec;
          const secPerScalePoint = subTotalEstSec / scaleSpan;
          const remainingScalePoints = Math.max(0, 100 - scaleEnd);
          const rawTotalEtaSec =
            subRemainingSec + remainingScalePoints * secPerScalePoint;

          const isObviouslyFalseLow =
            payload.percent < 50 &&
            (payload.suitePhase === 'front' || payload.percent < 35) &&
            rawTotalEtaSec < totalElapsedSec;

          if (!isObviouslyFalseLow) {
            tracker.etaHistory.push(rawTotalEtaSec);
            if (tracker.etaHistory.length > 8) {
              tracker.etaHistory.shift();
            }
            const avgEta =
              tracker.etaHistory.reduce((acc, v) => acc + v, 0) /
              tracker.etaHistory.length;
            const prevEta = tracker.lastDisplayedEtaSec;
            let smoothed =
              prevEta !== null ? prevEta * 0.65 + avgEta * 0.35 : avgEta;
            if (prevEta !== null && smoothed > prevEta) {
              smoothed =
                smoothed <= prevEta * 1.15 ? prevEta : prevEta * 1.15;
            }
            tracker.lastDisplayedEtaSec = roundEtaSeconds(smoothed);
          }
        }
      }
    } else if (
      tracker.samples.length >= 4 &&
      total > 0 &&
      viewed / total >= 0.05
    ) {
      const first = tracker.samples[0];
      const latest = tracker.samples[tracker.samples.length - 1];
      const deltaPasses = latest.passes - first.passes;
      const deltaSec = (latest.tsMs - first.tsMs) / 1000;
      const stageElapsedSec = (nowMs - tracker.phaseStartTsMs) / 1000;
      const rate =
        deltaPasses > 0 && deltaSec >= 0.05
          ? deltaPasses / deltaSec
          : latest.passes > 0 && stageElapsedSec >= 0.05
            ? latest.passes / stageElapsedSec
            : 0;

      if (rate > 0 && viewed > 0) {
        const remainingPasses = Math.max(0, total - viewed);
        const rawEtaSec = remainingPasses / rate;
        const roundedEta = roundEtaSeconds(rawEtaSec);
        const prevEta = tracker.lastDisplayedEtaSec;
        let nextEta = roundedEta;
        if (prevEta !== null && roundedEta > prevEta && roundedEta <= prevEta * 1.2) {
          nextEta = prevEta;
        }
        tracker.lastDisplayedEtaSec = nextEta;
      }
    }
  }
};
