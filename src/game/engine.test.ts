import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeTechnicalTakeaway,
  buildDynamicChartDeck,
  classifyDirection,
  computeEMA,
  evaluatePrediction,
  getSpeedBonus,
  isCleanTrendPath,
} from './engine';
import {
  getAnalystRankBadge,
  normalizeDigits,
  parseHistoryItemStats,
  validatePersianName,
  validateStudentId,
} from './validation';
import { PAXG_REAL_SERIES, THRESHOLD_PCT } from '../data/paxgData';
import type { Candle } from './types';

function seededRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCandlesFromPct(basePrice: number, pcts: number[]): Candle[] {
  return pcts.map((p) => {
    const c = basePrice * (1 + p / 100);
    return { o: c, h: c, l: c, c, v: 100 };
  });
}

test('normalizeDigits converts Persian and Arabic numerals to ASCII digits', () => {
  assert.equal(normalizeDigits('۴۰۱۱۲۳۴۵۶'), '401123456');
  assert.equal(normalizeDigits('٤٠١١٢٣٤٥٦'), '401123456');
  assert.equal(normalizeDigits('401123456'), '401123456');
});

test('validateStudentId requires exact 9 digits and normalizes Persian input', () => {
  assert.equal(validateStudentId('').valid, false);
  assert.equal(validateStudentId('40112abc9').valid, false);
  assert.equal(validateStudentId('40112345').valid, false);
  const ok = validateStudentId('۴۰۱۱۲۳۴۵۶');
  assert.equal(ok.valid, true);
  assert.equal(ok.value, '401123456');
});

test('validatePersianName enforces full Persian name with at least 2 words', () => {
  assert.equal(validatePersianName('علی'), false);
  assert.equal(validatePersianName('Ali Mohammadi'), false);
  assert.equal(validatePersianName('علی 123'), false);
  assert.equal(validatePersianName('علی محمدی'), true);
  assert.equal(validatePersianName('سارا   کاظمی‌راد'), true);
});

test('isCleanTrendPath rejects opposite-zone reversals and allows clean directional continuations', () => {
  const base = 4000;

  // Clean UP: starts FLAT, breaks UP, pulls back to FLAT, ends UP (never touches DOWN < -0.11%)
  const cleanUp = makeCandlesFromPct(base, [
    0.02, 0.05, 0.14, 0.18, 0.08, 0.04, 0.12, 0.21, 0.25, 0.3,
  ]);
  assert.equal(isCleanTrendPath(base, cleanUp, 'UP'), true);

  // Reversal UP: dips into DOWN (-0.18%) before reversing to UP -> rejected
  const reversalUp = makeCandlesFromPct(base, [
    -0.05, -0.18, -0.12, 0.0, 0.08, 0.15, 0.22,
  ]);
  assert.equal(isCleanTrendPath(base, reversalUp, 'UP'), false);

  // Clean DOWN: starts FLAT, drops DOWN, consolidates FLAT, ends DOWN (never touches UP > +0.11%)
  const cleanDown = makeCandlesFromPct(base, [
    0.04, -0.02, -0.15, -0.09, -0.04, -0.16, -0.24, -0.28,
  ]);
  assert.equal(isCleanTrendPath(base, cleanDown, 'DOWN'), true);

  // Reversal DOWN: breaks into UP (+0.19%) then reverses to DOWN -> rejected
  const reversalDown = makeCandlesFromPct(base, [
    0.08, 0.19, 0.12, -0.02, -0.14, -0.22,
  ]);
  assert.equal(isCleanTrendPath(base, reversalDown, 'DOWN'), false);

  // Clean FLAT: stays tightly inside ±0.11%
  const cleanFlat = makeCandlesFromPct(base, [
    0.02, -0.03, 0.06, -0.05, 0.04, 0.01, -0.02, 0.03, -0.01, 0.02,
  ]);
  assert.equal(isCleanTrendPath(base, cleanFlat, 'FLAT'), true);

  // Whipsaw FLAT: crosses both +0.11% and -0.11% -> rejected
  const whipsawFlat = makeCandlesFromPct(base, [
    0.05, 0.13, 0.02, -0.13, -0.04, 0.01, 0.0, 0.02, -0.01, 0.0,
  ]);
  assert.equal(isCleanTrendPath(base, whipsawFlat, 'FLAT'), false);

  // Deep excursion FLAT: breaks out to +0.25% then reverses back to flat -> rejected
  const spikeFlat = makeCandlesFromPct(base, [
    0.05, 0.25, 0.14, 0.02, 0.01, -0.02, 0.0, 0.01, 0.02, 0.01,
  ]);
  assert.equal(isCleanTrendPath(base, spikeFlat, 'FLAT'), false);
});

test('buildDynamicChartDeck generates balanced clean-trend UP/FLAT/DOWN deck outside dead-zone', () => {
  const deck = buildDynamicChartDeck(PAXG_REAL_SERIES.candles, seededRng(42));
  assert.ok(deck.length >= 30, `Expected at least 30 clean charts, got ${deck.length}`);
  assert.equal(deck.length % 3, 0, 'Deck should be strictly balanced in multiples of 3');

  const counts = { UP: 0, FLAT: 0, DOWN: 0 };
  for (const item of deck) {
    assert.equal(item.history.length, 20);
    assert.equal(item.future.length, 20);
    counts[item.actualDirection] += 1;
    assert.ok(
      Math.abs(Math.abs(item.pctChange) - THRESHOLD_PCT) >= 0.035,
      `Found edge-zone item with pctChange=${item.pctChange}`
    );
    const startClose = item.history[item.history.length - 1].c;
    assert.equal(
      isCleanTrendPath(startClose, item.future, item.actualDirection),
      true,
      `Chart ${item.id} (${item.actualDirection}) violated clean trend rule`
    );
  }
  assert.equal(counts.UP, counts.FLAT);
  assert.equal(counts.FLAT, counts.DOWN);
});

test('evaluatePrediction applies speed bonuses, Fever x2 at streak >= 3, and caps timer at 60s', () => {
  const deck = buildDynamicChartDeck(PAXG_REAL_SERIES.candles, seededRng(7));
  const upItem = deck.find((d) => d.actualDirection === 'UP');
  assert.ok(upItem);

  // Fast answer, streak 2 -> becomes 3 (Fever x2!)
  const winOutcome = evaluatePrediction({
    item: upItem,
    userChoice: 'UP',
    reactionSec: 1.5,
    currentScore: 300,
    currentStreak: 2,
    currentTimeLeft: 58.0,
  });

  assert.equal(winOutcome.isCorrect, true);
  assert.equal(winOutcome.speedBonus, 100);
  assert.equal(winOutcome.multiplier, 2);
  assert.equal(winOutcome.earnedPoints, 400);
  assert.equal(winOutcome.newScore, 700);
  assert.equal(winOutcome.newStreak, 3);
  assert.equal(winOutcome.newTimeLeft, 60.0);
  assert.ok(winOutcome.takeaway.length > 10);

  // Wrong answer resets streak and deducts 5s
  const loseOutcome = evaluatePrediction({
    item: upItem,
    userChoice: 'DOWN',
    reactionSec: 3.0,
    currentScore: 700,
    currentStreak: 3,
    currentTimeLeft: 3.0,
  });

  assert.equal(loseOutcome.isCorrect, false);
  assert.equal(loseOutcome.earnedPoints, 0);
  assert.equal(loseOutcome.newStreak, 0);
  assert.equal(loseOutcome.newTimeLeft, 0);
});

test('getSpeedBonus tiers and classifyDirection work accurately', () => {
  assert.equal(getSpeedBonus(1.8), 100);
  assert.equal(getSpeedBonus(3.5), 60);
  assert.equal(getSpeedBonus(6.5), 30);
  assert.equal(getSpeedBonus(9.2), 10);

  assert.equal(classifyDirection(0.2), 'UP');
  assert.equal(classifyDirection(-0.2), 'DOWN');
  assert.equal(classifyDirection(0.05), 'FLAT');
});

test('computeEMA produces accurate exponential moving average and takeaway returns non-empty insight', () => {
  const sample = PAXG_REAL_SERIES.candles.slice(0, 20);
  const ema = computeEMA(sample, 7);
  assert.equal(ema.length, 20);
  assert.equal(ema[0], sample[0].c);
  assert.ok(ema.every((v) => Number.isFinite(v) && v > 4000));

  const deck = buildDynamicChartDeck(PAXG_REAL_SERIES.candles, seededRng(99));
  assert.ok(analyzeTechnicalTakeaway(deck[0]).length > 0);
});

test('parseHistoryItemStats and getAnalystRankBadge handle structured and string accuracy formats', () => {
  const parsed = parseHistoryItemStats({
    score: 1200,
    accuracy: '7/10 (70%) | skip:2',
    date: '1404/01/01',
  });
  assert.deepEqual(parsed, { correct: 7, wrong: 3, skipped: 2 });

  assert.equal(getAnalystRankBadge(0, 0).tier, 'novice');
  assert.equal(getAnalystRankBadge(60, 10).tier, 'master');
  assert.equal(getAnalystRankBadge(45, 10).tier, 'strategist');
  assert.equal(getAnalystRankBadge(38, 10).tier, 'analyst');
  assert.equal(getAnalystRankBadge(28, 10).tier, 'active');
  assert.equal(getAnalystRankBadge(15, 10).tier, 'apprentice');
});
