import {
  CORRECT_TIME_BONUS,
  EDGE_BUFFER_PCT,
  MAX_TIME_SECONDS,
  PAXG_REAL_SERIES,
  THRESHOLD_PCT,
  WRONG_TIME_PENALTY,
} from '../data/paxgData';
import type { Candle, ChartItem, Direction, PredictionOutcome } from './types';

export function classifyDirection(pctChange: number, threshold = THRESHOLD_PCT): Direction {
  if (pctChange > threshold) return 'UP';
  if (pctChange < -threshold) return 'DOWN';
  return 'FLAT';
}

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const FLAT_MAX_EXCURSION_EXTRA = 0.065;
const FLAT_MIN_INSIDE_RATIO = 0.7;

/**
 * Verifies that the 20-candle future path follows a clean, unambiguous trend
 * without reversing through the opposite direction zone:
 * - UP: may move within FLAT <-> UP, but never drops into DOWN (< -threshold)
 * - DOWN: may move within FLAT <-> DOWN, but never rises into UP (> +threshold)
 * - FLAT: never whipsaws across both UP and DOWN, stays tightly range-bound near ±threshold
 */
export function isCleanTrendPath(
  startClose: number,
  future: Candle[],
  actualDirection: Direction,
  threshold = THRESHOLD_PCT
): boolean {
  if (future.length === 0 || startClose <= 0) return false;

  if (actualDirection === 'UP') {
    return future.every((c) => {
      const closePct = ((c.c - startClose) / startClose) * 100;
      const lowPct = ((c.l - startClose) / startClose) * 100;
      return closePct >= -threshold && lowPct >= -threshold;
    });
  }

  if (actualDirection === 'DOWN') {
    return future.every((c) => {
      const closePct = ((c.c - startClose) / startClose) * 100;
      const highPct = ((c.h - startClose) / startClose) * 100;
      return closePct <= threshold && highPct <= threshold;
    });
  }

  // FLAT: strictly no two-sided breakout whipsaw, bounded excursion, majority of closes inside ±threshold
  let touchedUp = false;
  let touchedDown = false;
  let insideCount = 0;
  const maxFlatExcursion = threshold + FLAT_MAX_EXCURSION_EXTRA;

  for (const c of future) {
    const closePct = ((c.c - startClose) / startClose) * 100;
    if (Math.abs(closePct) > maxFlatExcursion) {
      return false;
    }
    if (closePct > threshold) {
      touchedUp = true;
    } else if (closePct < -threshold) {
      touchedDown = true;
    } else {
      insideCount += 1;
    }
  }

  if (touchedUp && touchedDown) {
    return false;
  }

  return insideCount >= Math.ceil(future.length * FLAT_MIN_INSIDE_RATIO);
}

export function buildDynamicChartDeck(
  candles: Candle[] = PAXG_REAL_SERIES.candles,
  rng: () => number = Math.random
): ChartItem[] {
  const histLen = 20;
  const futLen = 20;
  const totalWindow = histLen + futLen;

  const upPool: ChartItem[] = [];
  const flatPool: ChartItem[] = [];
  const downPool: ChartItem[] = [];

  for (let i = 0; i <= candles.length - totalWindow; i += 1) {
    const history = candles.slice(i, i + histLen);
    const future = candles.slice(i + histLen, i + totalWindow);
    const startClose = history[history.length - 1].c;
    const endClose = future[future.length - 1].c;
    const pct = ((endClose - startClose) / startClose) * 100;
    const absPct = Math.abs(pct);

    if (Math.abs(absPct - THRESHOLD_PCT) < EDGE_BUFFER_PCT) {
      continue;
    }

    const actualDirection = classifyDirection(pct);
    if (!isCleanTrendPath(startClose, future, actualDirection)) {
      continue;
    }

    const item: ChartItem = {
      id: `paxg-${i + 1}`,
      assetName: PAXG_REAL_SERIES.assetName,
      period: `${PAXG_REAL_SERIES.period} (بازه #${i + 1})`,
      history,
      future,
      pctChange: pct,
      actualDirection,
    };

    if (pct >= THRESHOLD_PCT + EDGE_BUFFER_PCT) {
      upPool.push(item);
    } else if (pct <= -(THRESHOLD_PCT + EDGE_BUFFER_PCT)) {
      downPool.push(item);
    } else if (absPct <= THRESHOLD_PCT - EDGE_BUFFER_PCT) {
      flatPool.push(item);
    }
  }

  const sUp = shuffleArray(upPool, rng);
  const sFlat = shuffleArray(flatPool, rng);
  const sDown = shuffleArray(downPool, rng);

  const balancedCount = Math.min(sUp.length, sFlat.length, sDown.length);
  const deck: ChartItem[] = [];
  for (let idx = 0; idx < balancedCount; idx++) {
    deck.push(...shuffleArray([sUp[idx], sFlat[idx], sDown[idx]], rng));
  }
  return deck;
}

export function getSpeedBonus(reactionSec: number): number {
  if (reactionSec <= 2.0) return 100;
  if (reactionSec <= 4.0) return 60;
  if (reactionSec <= 7.0) return 30;
  return 10;
}

export function computeEMA(candles: Candle[], period: number): number[] {
  if (candles.length === 0) return [];
  const k = 2 / (period + 1);
  const result: number[] = [candles[0].c];
  for (let i = 1; i < candles.length; i++) {
    const prev = result[i - 1];
    result.push(candles[i].c * k + prev * (1 - k));
  }
  return result;
}

export function analyzeTechnicalTakeaway(item: ChartItem): string {
  const histVolAvg =
    item.history.reduce((sum, c) => sum + c.v, 0) / Math.max(1, item.history.length);
  const futVolAvg =
    item.future.reduce((sum, c) => sum + c.v, 0) / Math.max(1, item.future.length);
  const volRatio = histVolAvg > 0 ? futVolAvg / histVolAvg : 1;

  const lastHist = item.history[item.history.length - 1];
  const prevHist = item.history[item.history.length - 5] ?? item.history[0];
  const priorSlope = ((lastHist.c - prevHist.c) / prevHist.c) * 100;

  if (item.actualDirection === 'UP') {
    if (volRatio > 1.25) {
      return 'شکست صعودی همراه با جهش قابل‌توجه حجم معاملات تایید شد.';
    }
    if (priorSlope < -0.05) {
      return 'بازگشت از کف حمایتی و تغییر مومنتوم به نفع خریداران رخ داد.';
    }
    return 'تداوم روند صعودی و تثبیت قیمت بالای محدوده +۰.۱۱٪.';
  }

  if (item.actualDirection === 'DOWN') {
    if (volRatio > 1.25) {
      return 'فشار فروش سنگین با افزایش حجم باعث ریزش زیر مرز -۰.۱۱٪ شد.';
    }
    if (priorSlope > 0.05) {
      return 'تضعیف مومنتوم در سقف و بازگشت نزولی قیمت اتفاق افتاد.';
    }
    return 'تداوم فشار عرضه و بسته شدن کندل‌ها در محدوده نزولی.';
  }

  if (volRatio < 0.85) {
    return 'کاهش حجم معاملات موجب نوسان خنثی و تراکم قیمت در کانال ±۰.۱۱٪ شد.';
  }
  return 'تعادل میان خریداران و فروشندگان قیمت را داخل محدوده ثابت نگه داشت.';
}

export function evaluatePrediction(params: {
  item: ChartItem;
  userChoice: Direction;
  reactionSec: number;
  currentScore: number;
  currentStreak: number;
  currentTimeLeft: number;
}): PredictionOutcome {
  const { item, userChoice, reactionSec, currentScore, currentStreak, currentTimeLeft } = params;

  const actualDirection = item.actualDirection;
  const isCorrect = userChoice === actualDirection;
  const takeaway = analyzeTechnicalTakeaway(item);

  if (isCorrect) {
    const newStreak = currentStreak + 1;
    const speedBonus = getSpeedBonus(reactionSec);
    const multiplier = newStreak >= 3 ? 2 : 1;
    const earnedPoints = (100 + speedBonus) * multiplier;
    const timeDelta = CORRECT_TIME_BONUS;
    const newTimeLeft = Math.min(MAX_TIME_SECONDS, currentTimeLeft + timeDelta);

    return {
      userChoice,
      actualDirection,
      isCorrect: true,
      earnedPoints,
      speedBonus,
      multiplier,
      timeDelta,
      newScore: currentScore + earnedPoints,
      newStreak,
      newTimeLeft,
      pctChange: item.pctChange,
      reactionSec,
      takeaway,
    };
  }

  const timeDelta = -WRONG_TIME_PENALTY;
  const newTimeLeft = Math.max(0, currentTimeLeft + timeDelta);

  return {
    userChoice,
    actualDirection,
    isCorrect: false,
    earnedPoints: 0,
    speedBonus: 0,
    multiplier: 1,
    timeDelta,
    newScore: currentScore,
    newStreak: 0,
    newTimeLeft,
    pctChange: item.pctChange,
    reactionSec,
    takeaway,
  };
}

export function directionToPersianLabel(dir: Direction): string {
  if (dir === 'UP') return '▲ افزایش (صعودی)';
  if (dir === 'DOWN') return '▼ کاهش (نزولی)';
  return '■ ثابت (خنثی)';
}
