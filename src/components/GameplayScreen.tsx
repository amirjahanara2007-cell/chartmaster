import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Flame,
  Grid3X3,
  Minus,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  XCircle,
} from 'lucide-react';
import { THRESHOLD_PCT, INITIAL_TIME_SECONDS } from '../data/paxgData';
import { directionToPersianLabel } from '../game/engine';
import type { ChartItem, Direction, GamePhase, PredictionOutcome } from '../game/types';
import { CandlestickChart, type HoveredCandleInfo } from './CandlestickChart';

interface FloatingToast {
  id: number;
  text: string;
  tone: 'emerald' | 'rose' | 'amber';
}

interface GameplayScreenProps {
  phase: GamePhase;
  chartItem: ChartItem;
  chartNumber: number;
  score: number;
  streak: number;
  timeLeft: number;
  outcome: PredictionOutcome | null;
  autoNextRemainingMs: number;
  autoNextTotalMs: number;
  floatingToast: FloatingToast | null;
  onBeginRound: () => void;
  onSubmitPrediction: (dir: Direction) => void;
  onSkipChart: () => void;
  onNextChart: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onExitToTitle: () => void;
}

interface DepthRow {
  price: number;
  size: number;
  fillPct: number;
}

export function GameplayScreen({
  phase,
  chartItem,
  chartNumber,
  score,
  streak,
  timeLeft,
  outcome,
  autoNextRemainingMs,
  autoNextTotalMs,
  floatingToast,
  onBeginRound,
  onSubmitPrediction,
  onSkipChart,
  onNextChart,
  onTogglePause,
  onRestart,
  onExitToTitle,
}: GameplayScreenProps) {
  const [showEma, setShowEma] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [hoveredCandle, setHoveredCandle] = useState<HoveredCandleInfo | null>(null);

  useEffect(() => {
    setHoveredCandle(null);
  }, [chartItem.id]);

  // Real market stats derived strictly from the 20 visible historical candles
  const marketStats = useMemo(() => {
    const hist = chartItem.history;
    const first = hist[0];
    const last = hist[hist.length - 1];
    let high = -Infinity;
    let low = Infinity;
    let totalVol = 0;
    for (const c of hist) {
      if (c.h > high) high = c.h;
      if (c.l < low) low = c.l;
      totalVol += c.v;
    }
    const changePct = first.o > 0 ? ((last.c - first.o) / first.o) * 100 : 0;
    const lastBull = last.c >= last.o;

    // Deterministic order book ladder anchored around last candle close & real candle spread/volume
    const tickStep = Math.max(0.15, (last.h - last.l) * 0.16);
    const avgVol = Math.max(1, totalVol / hist.length);
    const seed = Math.round(last.c * 100) % 97;

    const asks: DepthRow[] = [4, 3, 2, 1].map((lvl) => {
      const size = avgVol * (0.28 + (((seed + lvl * 17) % 13) / 15));
      return {
        price: last.c + lvl * tickStep,
        size,
        fillPct: Math.min(92, Math.round(24 + (((seed + lvl * 23) % 10) * 7.2))),
      };
    });

    const bids: DepthRow[] = [1, 2, 3, 4].map((lvl) => {
      const size = avgVol * (0.3 + (((seed + lvl * 19) % 13) / 15));
      return {
        price: last.c - lvl * tickStep,
        size,
        fillPct: Math.min(92, Math.round(26 + (((seed + lvl * 29) % 10) * 7.1))),
      };
    });

    return {
      lastClose: last.c,
      lastCandle: last,
      lastBull,
      changePct,
      high,
      low,
      totalVol,
      asks,
      bids,
    };
  }, [chartItem]);

  const isFever = streak >= 3;
  const isWaitingForPlay = phase === 'ready';
  const isPaused = phase === 'paused';
  const isRevealed = outcome !== null;
  const controlsDisabled = isWaitingForPlay || isPaused || isRevealed;

  const timerPct = Math.min(100, Math.max(0, (timeLeft / INITIAL_TIME_SECONDS) * 100));
  const isLowTime = timeLeft <= 10;
  const autoNextPct =
    autoNextTotalMs > 0 ? Math.max(0, Math.min(100, (autoNextRemainingMs / autoNextTotalMs) * 100)) : 0;

  const displayOhlc = hoveredCandle?.candle ?? marketStats.lastCandle;

  return (
    <section className="relative w-full max-w-[1440px] mx-auto px-2.5 sm:px-4 pb-2.5 sm:pb-3 flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
      {/* Transient Top Execution Notification Banner (Overlay — never shifts chart or crowds bottom CTA) */}
      {(isRevealed && outcome) || (!isRevealed && floatingToast) ? (
        <div className="pointer-events-none fixed top-14 inset-x-0 z-40 flex justify-center px-3">
          {isRevealed && outcome ? (
            <div
              key={`outcome-${chartItem.id}`}
              data-testid="top-outcome-banner"
              className={`top-transient-banner pointer-events-auto w-full max-w-2xl rounded-lg px-3.5 py-2 border shadow-2xl shadow-black/75 flex items-center justify-between gap-3 backdrop-blur-md ${
                outcome.isCorrect
                  ? 'bg-[#0d1f1a]/95 border-[#0ECB81]/60'
                  : 'bg-[#221016]/95 border-[#F6465D]/60'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {outcome.isCorrect ? (
                  <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-[#0ECB81] shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 sm:w-5 sm:h-5 text-[#F6465D] shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm font-black">
                    <span className={outcome.isCorrect ? 'text-[#0ECB81]' : 'text-[#F6465D]'}>
                      {outcome.isCorrect
                        ? outcome.multiplier > 1
                          ? 'پوزیشن سودده · ضریب ۲ برابر'
                          : 'معامله موفق!'
                        : 'استاپ‌لاس فعال شد'}
                    </span>
                    <span className="text-[#5E6673] font-normal" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[#EAECEF] font-semibold text-[11px] sm:text-xs">
                      {directionToPersianLabel(outcome.actualDirection)}
                    </span>
                  </div>
                  <p className="hidden sm:block text-[11px] text-[#B7BDC6] truncate mt-0.5">
                    {outcome.takeaway}
                  </p>
                </div>
              </div>

              <div className="text-left shrink-0 pl-1" dir="ltr">
                <div
                  className={`text-xs sm:text-sm font-mono font-extrabold tabular-nums leading-tight ${
                    outcome.pctChange > THRESHOLD_PCT
                      ? 'text-[#0ECB81]'
                      : outcome.pctChange < -THRESHOLD_PCT
                        ? 'text-[#F6465D]'
                        : 'text-[#F0B90B]'
                  }`}
                >
                  {outcome.pctChange >= 0 ? '+' : ''}
                  {outcome.pctChange.toFixed(2)}%
                </div>
                <div className="text-[10px] sm:text-[11px] font-mono text-[#EAECEF] tabular-nums">
                  {outcome.earnedPoints > 0 ? `+${outcome.earnedPoints} PTS` : '0 PTS'}
                  <span
                    className={outcome.timeDelta >= 0 ? ' text-[#0ECB81]' : ' text-[#F6465D]'}
                  >
                    {' '}
                    {outcome.timeDelta >= 0
                      ? `+${outcome.timeDelta.toFixed(1)}s`
                      : `${outcome.timeDelta.toFixed(1)}s`}
                  </span>
                </div>
              </div>
            </div>
          ) : floatingToast ? (
            <div
              key={`toast-${floatingToast.id}`}
              className={`top-transient-banner rounded-lg px-4 py-1.5 border shadow-xl shadow-black/60 font-mono font-extrabold text-xs sm:text-sm whitespace-nowrap backdrop-blur-md ${
                floatingToast.tone === 'emerald'
                  ? 'bg-[#0d1f1a]/95 border-[#0ECB81]/60 text-[#0ECB81]'
                  : floatingToast.tone === 'rose'
                    ? 'bg-[#221016]/95 border-[#F6465D]/60 text-[#F6465D]'
                    : 'bg-[#1f1a0d]/95 border-[#F0B90B]/60 text-[#F0B90B]'
              }`}
              dir="ltr"
            >
              {floatingToast.text}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Pro Exchange Market Ticker + Session Account Bar */}
      <div
        className={`bg-[#12161C] border border-[#2B3139] rounded-lg px-3 py-2 shrink-0 transition-all ${
          isFever ? 'fever-active' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          {/* Right side (RTL): Pair Symbol, Live Mark Price & 20-bar Market Stats */}
          <div className="flex items-center gap-3 sm:gap-5 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <div className="w-7 h-7 rounded-full bg-[#F0B90B]/15 border border-[#F0B90B]/40 flex items-center justify-center font-mono text-[11px] font-black text-[#F0B90B]">
                Au
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-extrabold text-xs sm:text-sm text-[#EAECEF]" dir="ltr">
                    {isRevealed ? 'PAXG/USDT' : `MARKET #${chartNumber}`}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#2B3139] text-[#F0B90B] font-mono text-[9px] font-bold">
                    15m
                  </span>
                </div>
                <div className="text-[10px] text-[#848E9C] truncate max-w-[140px] sm:max-w-[220px]">
                  {isRevealed ? chartItem.period : 'جفت‌ارز ناشناس · دیتای واقعی'}
                </div>
              </div>
            </div>

            {/* Live Mark Price */}
            <div className="hidden sm:flex flex-col pr-4 border-r border-[#2B3139]" dir="ltr">
              <span
                className={`text-base font-mono font-extrabold tabular-nums leading-tight ${
                  marketStats.lastBull ? 'text-[#0ECB81]' : 'text-[#F6465D]'
                }`}
              >
                {isWaitingForPlay ? '----.--' : marketStats.lastClose.toFixed(2)}
              </span>
              <span className="text-[10px] font-mono text-[#848E9C] tabular-nums">
                Last Close
              </span>
            </div>

            {/* 20-Bar Market Telemetry Strip (Desktop) */}
            <div className="hidden xl:flex items-center gap-5 text-[11px] font-mono tabular-nums" dir="ltr">
              <div>
                <div className="text-[10px] text-[#848E9C]">20-Bar Chg</div>
                <div
                  className={`font-bold ${
                    marketStats.changePct >= 0 ? 'text-[#0ECB81]' : 'text-[#F6465D]'
                  }`}
                >
                  {isWaitingForPlay
                    ? '---'
                    : `${marketStats.changePct >= 0 ? '+' : ''}${marketStats.changePct.toFixed(2)}%`}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#848E9C]">20-Bar High</div>
                <div className="font-semibold text-[#EAECEF]">
                  {isWaitingForPlay ? '----' : marketStats.high.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#848E9C]">20-Bar Low</div>
                <div className="font-semibold text-[#EAECEF]">
                  {isWaitingForPlay ? '----' : marketStats.low.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#848E9C]">20-Bar Vol</div>
                <div className="font-semibold text-[#EAECEF]">
                  {isWaitingForPlay ? '---' : marketStats.totalVol.toFixed(1)}
                </div>
              </div>
            </div>
          </div>

          {/* Left side (RTL): Account PnL Score, Streak Leverage, Countdown Timer & Pause */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {/* Score (PnL) */}
            <div className="text-left">
              <div className="text-[10px] text-[#848E9C]">امتیاز کل (PnL)</div>
              <div
                data-testid="hud-score"
                className="text-base sm:text-lg font-mono font-extrabold text-[#0ECB81] tabular-nums leading-tight"
                dir="ltr"
              >
                {score.toLocaleString('en-US')}
              </div>
            </div>

            {/* Streak / Fever Leverage */}
            <div className="hidden xs:flex sm:flex flex-col items-end pr-3 border-r border-[#2B3139]">
              <div className="flex items-center gap-1 text-[10px] font-bold">
                <Flame
                  className={`w-3.5 h-3.5 ${
                    isFever ? 'text-[#F0B90B] fill-[#F0B90B]' : 'text-[#5E6673]'
                  }`}
                />
                <span className={isFever ? 'text-[#F0B90B]' : 'text-[#848E9C]'}>
                  {isFever ? 'FEVER 2x' : 'زنجیره'}
                </span>
                <span className="font-mono tabular-nums text-[#EAECEF]" dir="ltr">
                  {streak}
                </span>
              </div>
              <div className="flex items-center gap-1 mt-1" aria-hidden="true">
                {[0, 1, 2].map((pip) => (
                  <span
                    key={pip}
                    className={`h-1 w-4 rounded-sm transition-colors ${
                      streak > pip
                        ? isFever
                          ? 'bg-[#F0B90B]'
                          : 'bg-[#0ECB81]'
                        : 'bg-[#2B3139]'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Countdown Timer */}
            <div className="text-left pr-3 border-r border-[#2B3139]">
              <div className="text-[10px] text-[#848E9C]">زمان معامله</div>
              <div
                data-testid="hud-timer"
                className={`text-base sm:text-lg font-mono font-extrabold tabular-nums leading-tight ${
                  isLowTime ? 'text-[#F6465D]' : 'text-[#EAECEF]'
                }`}
                dir="ltr"
              >
                {timeLeft.toFixed(1)}s
              </div>
            </div>

            {/* Pause Button */}
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              tabIndex={-1}
              aria-label={isPaused ? 'ادامه بازی' : 'توقف موقت بازی'}
              title="توقف موقت (Esc / P)"
              className="w-8 h-8 rounded-md bg-[#1E2329] hover:bg-[#2B3139] border border-[#2B3139] text-[#EAECEF] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              {isPaused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Thin Exchange Timer Progress Line */}
        <div className="w-full h-1 bg-[#0B0E11] rounded-full overflow-hidden mt-2">
          <div
            className={`h-full transition-[width] duration-100 ${
              isLowTime ? 'bg-[#F6465D]' : isFever ? 'bg-[#F0B90B]' : 'bg-[#0ECB81]'
            }`}
            style={{ width: `${timerPct}%` }}
          />
        </div>
      </div>

      {/* Main Trading Terminal Grid: Chart Workspace + Pro Order Book & Execution Panel */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2 overflow-hidden">
        {/* Primary Candlestick Chart Terminal (9 cols on desktop — never shrinks on reveal) */}
        <div className="lg:col-span-9 bg-[#12161C] border border-[#2B3139] rounded-lg p-2 sm:p-2.5 flex flex-col gap-2 min-h-0 relative overflow-hidden">
          {/* TradingView-style Chart Sub-Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-1.5 border-b border-[#22272F] shrink-0">
            {/* Timeframes & Technical Indicator Toggles */}
            <div className="flex items-center gap-1.5">
              <div className="hidden sm:flex items-center gap-0.5 text-[11px] font-mono pl-2 border-l border-[#2B3139]" dir="ltr">
                <span className="px-1.5 py-0.5 text-[#5E6673]">5m</span>
                <span className="px-1.5 py-0.5 rounded bg-[#2B3139] text-[#F0B90B] font-bold">15m</span>
                <span className="px-1.5 py-0.5 text-[#5E6673]">1H</span>
                <span className="px-1.5 py-0.5 text-[#5E6673]">4H</span>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setShowEma((v) => !v);
                }}
                aria-pressed={showEma}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer ${
                  showEma
                    ? 'bg-[#F0B90B]/15 border-[#F0B90B]/45 text-[#F0B90B]'
                    : 'bg-[#181A20] border-[#2B3139] text-[#848E9C] hover:text-[#EAECEF]'
                }`}
              >
                <Activity className="w-3 h-3" />
                <span className="font-mono">EMA(7)</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setShowGrid((v) => !v);
                }}
                aria-pressed={showGrid}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer ${
                  showGrid
                    ? 'bg-[#2B3139] border-[#474D57] text-[#EAECEF]'
                    : 'bg-[#181A20] border-[#2B3139] text-[#848E9C] hover:text-[#EAECEF]'
                }`}
              >
                <Grid3X3 className="w-3 h-3" />
                <span>شبکه</span>
              </button>
            </div>

            {/* Live TradingView OHLCV Readout */}
            <div
              className="flex items-center gap-2 sm:gap-3 text-[10px] sm:text-[11px] font-mono tabular-nums text-[#848E9C] overflow-hidden"
              dir="ltr"
            >
              {isWaitingForPlay ? (
                <span className="text-[#5E6673]">PAXGUSDT · 15m · READY</span>
              ) : (
                <>
                  <span>
                    O <strong className="text-[#EAECEF]">{displayOhlc.o.toFixed(2)}</strong>
                  </span>
                  <span>
                    H <strong className="text-[#0ECB81]">{displayOhlc.h.toFixed(2)}</strong>
                  </span>
                  <span>
                    L <strong className="text-[#F6465D]">{displayOhlc.l.toFixed(2)}</strong>
                  </span>
                  <span>
                    C{' '}
                    <strong
                      className={
                        displayOhlc.c >= displayOhlc.o ? 'text-[#0ECB81]' : 'text-[#F6465D]'
                      }
                    >
                      {displayOhlc.c.toFixed(2)}
                    </strong>
                  </span>
                  <span className="hidden sm:inline">
                    Vol <strong className="text-[#EAECEF]">{displayOhlc.v.toFixed(1)}</strong>
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Live Chart Canvas Stage (Always full height, zero vertical jump) */}
          <div className="relative flex-1 min-h-[190px]">
            <CandlestickChart
              chartItem={chartItem}
              showFuture={isRevealed}
              showEma={showEma}
              showGrid={showGrid}
              blurred={isWaitingForPlay}
              interactive={!isWaitingForPlay && !isPaused}
              onHoverCandle={setHoveredCandle}
            />

            {/* Ready-to-Trade Overlay */}
            {isWaitingForPlay && (
              <div className="absolute inset-0 z-20 bg-[#0B0E11]/78 rounded-md flex flex-col items-center justify-center p-4 text-center">
                <button
                  type="button"
                  data-start="true"
                  onClick={onBeginRound}
                  className="w-20 h-20 rounded-full bg-[#F0B90B] hover:bg-[#FCD535] text-[#0B0E11] flex items-center justify-center shadow-xl shadow-black/60 transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                  aria-label="شروع دور بازی"
                >
                  <Play className="w-9 h-9 fill-current -translate-x-0.5" />
                </button>
                <p className="mt-3.5 text-sm sm:text-base font-black text-[#EAECEF]">
                  ترمینال معاملاتی آماده است — برای شروع کلیک کنید
                </p>
                <p className="text-xs text-[#848E9C] mt-1">
                  تایمر ۵۰ ثانیه‌ای بلافاصله با باز شدن بازار فعال می‌شود · کلید Enter یا Space
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Desktop Pro Exchange Sidebar: Order Book Depth + Order Execution Ticket (3 cols) */}
        <aside className="hidden lg:flex lg:col-span-3 flex-col gap-2 min-h-0 overflow-hidden">
          {/* Live Order Book Panel */}
          <div className="bg-[#12161C] border border-[#2B3139] rounded-lg p-2.5 flex flex-col gap-1.5 shrink-0">
            <div className="flex items-center justify-between text-[11px] border-b border-[#22272F] pb-1.5">
              <span className="font-bold text-[#EAECEF]">دفتر سفارشات</span>
              <span className="font-mono text-[10px] text-[#848E9C]">Order Book</span>
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono text-[#5E6673] px-1" dir="ltr">
              <span>Price (USDT)</span>
              <span>Size (PAXG)</span>
            </div>

            {/* Sell Orders (Asks) */}
            <div className={`flex flex-col gap-0.5 ${isWaitingForPlay ? 'opacity-35 blur-[2px]' : ''}`}>
              {marketStats.asks.map((row, idx) => (
                <div
                  key={`ask-${idx}`}
                  className="relative flex items-center justify-between text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-[3px] overflow-hidden"
                  dir="ltr"
                >
                  <div
                    className="absolute inset-y-0 right-0 bg-[#F6465D]/14 pointer-events-none"
                    style={{ width: `${row.fillPct}%` }}
                  />
                  <span className="relative z-10 text-[#F6465D] font-semibold">
                    {row.price.toFixed(2)}
                  </span>
                  <span className="relative z-10 text-[#B7BDC6]">{row.size.toFixed(2)}</span>
                </div>
              ))}
            </div>

            {/* Spread / Mark Price Row */}
            <div
              className="flex items-center justify-between py-1 px-1.5 my-0.5 bg-[#0B0E11] border-y border-[#22272F] font-mono tabular-nums"
              dir="ltr"
            >
              <span
                className={`text-sm font-extrabold ${
                  marketStats.lastBull ? 'text-[#0ECB81]' : 'text-[#F6465D]'
                }`}
              >
                {isWaitingForPlay ? '----.--' : marketStats.lastClose.toFixed(2)}
              </span>
              <span className="text-[10px] text-[#848E9C]">±{THRESHOLD_PCT}% Band</span>
            </div>

            {/* Buy Orders (Bids) */}
            <div className={`flex flex-col gap-0.5 ${isWaitingForPlay ? 'opacity-35 blur-[2px]' : ''}`}>
              {marketStats.bids.map((row, idx) => (
                <div
                  key={`bid-${idx}`}
                  className="relative flex items-center justify-between text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-[3px] overflow-hidden"
                  dir="ltr"
                >
                  <div
                    className="absolute inset-y-0 right-0 bg-[#0ECB81]/14 pointer-events-none"
                    style={{ width: `${row.fillPct}%` }}
                  />
                  <span className="relative z-10 text-[#0ECB81] font-semibold">
                    {row.price.toFixed(2)}
                  </span>
                  <span className="relative z-10 text-[#B7BDC6]">{row.size.toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Exchange Order Ticket — Switches cleanly to zero-travel Next Chart CTA upon reveal */}
          <div className="bg-[#12161C] border border-[#2B3139] rounded-lg p-3 flex-1 min-h-0 flex flex-col justify-between gap-2.5 overflow-y-auto">
            <div className="flex flex-col gap-2.5">
              {/* Ticket Header Tab */}
              <div className="flex items-center justify-between border-b border-[#22272F] pb-2">
                <span className="text-xs font-extrabold text-[#F0B90B] border-b-2 border-[#F0B90B] pb-2 -mb-2.5">
                  {isRevealed ? 'نتیجه و ادامه معامله' : 'ثبت سفارش بازار'}
                </span>
                <span className="font-mono text-[10px] text-[#848E9C]" dir="ltr">
                  Market · 20 Bars
                </span>
              </div>

              {isRevealed && outcome ? (
                /* Zero-travel Next Chart CTA right where the user's cursor already is */
                <div className="flex flex-col gap-2.5 pt-1">
                  <button
                    type="button"
                    data-testid="desktop-next-chart-btn"
                    onClick={onNextChart}
                    className="relative w-full min-h-[64px] rounded-md overflow-hidden bg-[#F0B90B] hover:bg-[#FCD535] active:scale-[0.99] text-[#0B0E11] px-4 py-3 font-black text-base flex items-center justify-between transition-all cursor-pointer shadow-lg shadow-black/40"
                  >
                    <div
                      className="absolute inset-y-0 right-0 bg-black/15 pointer-events-none"
                      style={{ width: `${100 - autoNextPct}%` }}
                    />
                    <span className="relative z-10 flex items-center gap-2">
                      <span>چارت بعدی</span>
                      <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
                    </span>
                    <span
                      className="relative z-10 font-mono text-xs font-extrabold bg-[#0B0E11]/15 px-2 py-0.5 rounded tabular-nums"
                      dir="ltr"
                    >
                      {(autoNextRemainingMs / 1000).toFixed(1)}s
                    </span>
                  </button>

                  <div className="rounded-md bg-[#0B0E11] border border-[#22272F] p-2.5 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[#848E9C]">جهت واقعی</span>
                      <span className="font-bold text-[#EAECEF]">
                        {directionToPersianLabel(outcome.actualDirection)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between font-mono tabular-nums">
                      <span className="text-[#848E9C] font-sans">تغییر ۲۰ کندل</span>
                      <span
                        className={`font-extrabold ${
                          outcome.pctChange > THRESHOLD_PCT
                            ? 'text-[#0ECB81]'
                            : outcome.pctChange < -THRESHOLD_PCT
                              ? 'text-[#F6465D]'
                              : 'text-[#F0B90B]'
                        }`}
                        dir="ltr"
                      >
                        {outcome.pctChange >= 0 ? '+' : ''}
                        {outcome.pctChange.toFixed(2)}%
                      </span>
                    </div>
                    <p className="text-[11px] text-[#848E9C] leading-relaxed pt-1 border-t border-[#22272F]">
                      {outcome.takeaway}
                    </p>
                  </div>
                </div>
              ) : (
                /* Execution Order Buttons */
                <div className="flex flex-col gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={controlsDisabled}
                    onClick={() => onSubmitPrediction('UP')}
                    className="w-full min-h-[52px] rounded-md bg-[#0ECB81] hover:bg-[#17d98c] active:scale-[0.99] text-[#0B0E11] px-3 py-2 flex items-center justify-between transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shadow-sm"
                  >
                    <div className="flex items-center gap-1.5">
                      <ArrowUp className="w-4 h-4 stroke-[2.6] shrink-0" />
                      <span className="text-sm font-black">خرید · افزایش</span>
                    </div>
                    <div className="text-left font-mono" dir="ltr">
                      <div className="text-[11px] font-extrabold leading-none">
                        &gt; +{THRESHOLD_PCT}%
                      </div>
                      <div className="text-[9px] font-bold opacity-75 mt-0.5">LONG · ↑</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={controlsDisabled}
                    onClick={() => onSubmitPrediction('FLAT')}
                    className="w-full min-h-[48px] rounded-md bg-[#F0B90B]/15 hover:bg-[#F0B90B]/25 border border-[#F0B90B]/60 active:scale-[0.99] text-[#F0B90B] px-3 py-2 flex items-center justify-between transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center gap-1.5">
                      <Minus className="w-4 h-4 stroke-[2.6] shrink-0" />
                      <span className="text-sm font-black">رنج · ثابت</span>
                    </div>
                    <div className="text-left font-mono" dir="ltr">
                      <div className="text-[11px] font-extrabold leading-none">
                        ±{THRESHOLD_PCT}%
                      </div>
                      <div className="text-[9px] font-bold opacity-80 mt-0.5">RANGE · →</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={controlsDisabled}
                    onClick={() => onSubmitPrediction('DOWN')}
                    className="w-full min-h-[52px] rounded-md bg-[#F6465D] hover:bg-[#ff566c] active:scale-[0.99] text-white px-3 py-2 flex items-center justify-between transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shadow-sm"
                  >
                    <div className="flex items-center gap-1.5">
                      <ArrowDown className="w-4 h-4 stroke-[2.6] shrink-0" />
                      <span className="text-sm font-black">فروش · کاهش</span>
                    </div>
                    <div className="text-left font-mono" dir="ltr">
                      <div className="text-[11px] font-extrabold leading-none">
                        &lt; -{THRESHOLD_PCT}%
                      </div>
                      <div className="text-[9px] font-bold opacity-85 mt-0.5">SHORT · ↓</div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* Skip & Hotkey Footer */}
            <div className="flex flex-col gap-2 pt-2 border-t border-[#22272F]">
              {!isRevealed && (
                <button
                  type="button"
                  disabled={controlsDisabled}
                  onClick={onSkipChart}
                  className="w-full min-h-[38px] py-1.5 px-3 rounded-md bg-[#1E2329] hover:bg-[#2B3139] border border-[#2B3139] text-[#EAECEF] text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <SkipForward className="w-3.5 h-3.5 text-[#848E9C]" />
                    <span>رد چارت (حفظ زنجیره)</span>
                  </span>
                  <span className="font-mono text-[#F6465D] font-bold tabular-nums" dir="ltr">
                    -2.0s
                  </span>
                </button>
              )}

              <div className="flex items-center justify-between text-[10px] text-[#5E6673] font-mono px-0.5" dir="ltr">
                <span>{isRevealed ? 'Enter / Space: Next' : 'Space: Skip'}</span>
                <span>Esc: Pause</span>
                <span>M: Mute</span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Bottom Exchange Execution Dock (< lg only — cleanly swaps to Next Chart on reveal) */}
      <div className="lg:hidden shrink-0 flex flex-col gap-1.5">
        {isRevealed && outcome ? (
          <button
            type="button"
            data-testid="mobile-next-chart-btn"
            onClick={onNextChart}
            className="relative w-full min-h-[58px] rounded-md overflow-hidden bg-[#F0B90B] hover:bg-[#FCD535] active:scale-[0.99] text-[#0B0E11] px-4 py-3 font-black text-base flex items-center justify-between transition-all cursor-pointer shadow-lg shadow-black/40"
          >
            <div
              className="absolute inset-y-0 right-0 bg-black/15 pointer-events-none"
              style={{ width: `${100 - autoNextPct}%` }}
            />
            <span className="relative z-10 flex items-center gap-2">
              <span>چارت بعدی</span>
              <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
            </span>
            <span
              className="relative z-10 font-mono text-xs font-extrabold bg-[#0B0E11]/15 px-2.5 py-1 rounded tabular-nums"
              dir="ltr"
            >
              {(autoNextRemainingMs / 1000).toFixed(1)}s
            </span>
          </button>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={controlsDisabled}
                onClick={() => onSubmitPrediction('UP')}
                className="min-h-[56px] rounded-md bg-[#0ECB81] hover:bg-[#17d98c] text-[#0B0E11] py-2 px-2 flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <div className="flex items-center gap-1">
                  <ArrowUp className="w-4 h-4 stroke-[2.6] shrink-0" />
                  <span className="text-sm font-black">افزایش</span>
                </div>
                <span className="text-[10px] font-mono font-bold tabular-nums opacity-85" dir="ltr">
                  &gt; +{THRESHOLD_PCT}%
                </span>
              </button>

              <button
                type="button"
                disabled={controlsDisabled}
                onClick={() => onSubmitPrediction('FLAT')}
                className="min-h-[56px] rounded-md bg-[#F0B90B]/15 border border-[#F0B90B]/60 text-[#F0B90B] py-2 px-2 flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <div className="flex items-center gap-1">
                  <Minus className="w-4 h-4 stroke-[2.6] shrink-0" />
                  <span className="text-sm font-black">ثابت</span>
                </div>
                <span className="text-[10px] font-mono font-bold tabular-nums opacity-85" dir="ltr">
                  ±{THRESHOLD_PCT}%
                </span>
              </button>

              <button
                type="button"
                disabled={controlsDisabled}
                onClick={() => onSubmitPrediction('DOWN')}
                className="min-h-[56px] rounded-md bg-[#F6465D] hover:bg-[#ff566c] text-white py-2 px-2 flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <div className="flex items-center gap-1">
                  <ArrowDown className="w-4 h-4 stroke-[2.6] shrink-0" />
                  <span className="text-sm font-black">کاهش</span>
                </div>
                <span className="text-[10px] font-mono font-bold tabular-nums opacity-90" dir="ltr">
                  &lt; -{THRESHOLD_PCT}%
                </span>
              </button>
            </div>

            <button
              type="button"
              disabled={controlsDisabled}
              onClick={onSkipChart}
              className="w-full min-h-[38px] py-1.5 px-3 rounded-md bg-[#12161C] hover:bg-[#1E2329] border border-[#2B3139] text-[#EAECEF] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <SkipForward className="w-3.5 h-3.5 text-[#848E9C]" />
              <span>رد کردن این چارت (حفظ زنجیره)</span>
              <span className="font-mono text-[#F6465D] font-bold tabular-nums" dir="ltr">
                -2.0s
              </span>
            </button>
          </>
        )}
      </div>

      {/* Pause Modal */}
      {isPaused && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pauseModalTitle"
          className="fixed inset-0 z-50 bg-[#0B0E11]/85 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm bg-[#12161C] border border-[#2B3139] rounded-xl p-5 flex flex-col gap-4 shadow-2xl">
            <div className="text-center">
              <h2 id="pauseModalTitle" className="text-lg font-black text-[#EAECEF]">
                معاملات متوقف شد
              </h2>
              <p className="text-xs text-[#848E9C] mt-1">
                زمان و پوزیشن‌های شما حفظ شده است. هر زمان آماده بودید ادامه دهید.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-center bg-[#0B0E11] border border-[#2B3139] rounded-lg p-3">
              <div>
                <div className="text-[11px] text-[#848E9C]">امتیاز فعلی</div>
                <div className="text-base font-mono font-extrabold text-[#0ECB81] tabular-nums mt-0.5">
                  {score.toLocaleString('en-US')}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#848E9C]">زمان باقی‌مانده</div>
                <div
                  className="text-base font-mono font-extrabold text-[#EAECEF] tabular-nums mt-0.5"
                  dir="ltr"
                >
                  {timeLeft.toFixed(1)}s
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onTogglePause}
                className="w-full min-h-[44px] rounded-lg bg-[#F0B90B] hover:bg-[#FCD535] text-[#0B0E11] font-black text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>ادامه معامله</span>
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full min-h-[42px] rounded-lg bg-[#1E2329] hover:bg-[#2B3139] border border-[#2B3139] text-[#EAECEF] font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>شروع مجدد از ابتدا</span>
              </button>
              <button
                type="button"
                onClick={onExitToTitle}
                className="w-full min-h-[40px] rounded-lg bg-transparent hover:bg-[#1E2329] text-[#848E9C] hover:text-[#EAECEF] font-semibold text-xs transition-colors cursor-pointer"
              >
                بازگشت به صفحه اصلی
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
