import { memo, useEffect, useRef, useState } from 'react';
import { THRESHOLD_PCT } from '../data/paxgData';
import { computeEMA } from '../game/engine';
import type { Candle, ChartItem } from '../game/types';

export interface HoveredCandleInfo {
  index: number;
  isFuture: boolean;
  candle: Candle;
  changePct: number;
}

interface CandlestickChartProps {
  chartItem: ChartItem;
  showFuture: boolean;
  showEma?: boolean;
  showGrid?: boolean;
  blurred?: boolean;
  interactive?: boolean;
  previewMode?: boolean;
  onHoverCandle?: (info: HoveredCandleInfo | null) => void;
}

const BULL_COLOR = '#0ECB81';
const BEAR_COLOR = '#F6465D';
const GOLD_COLOR = '#F0B90B';

export const CandlestickChart = memo(function CandlestickChart({
  chartItem,
  showFuture,
  showEma = true,
  showGrid = true,
  blurred = false,
  interactive = true,
  previewMode = false,
  onHoverCandle,
}: CandlestickChartProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hoverIdxRef = useRef<number | null>(null);
  const revealCountRef = useRef<number>(showFuture ? chartItem.future.length : 0);
  const animFrameRef = useRef<number>(0);
  const [size, setSize] = useState({ width: 520, height: 260 });

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(260, Math.floor(rect.width));
      const h = Math.max(170, Math.floor(rect.height));
      setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    cancelAnimationFrame(animFrameRef.current);

    if (!showFuture) {
      revealCountRef.current = 0;
      draw();
      return;
    }

    if (previewMode) {
      revealCountRef.current = chartItem.future.length;
      draw();
      return;
    }

    const totalFuture = chartItem.future.length;
    const durationMs = 340;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      revealCountRef.current = Math.max(1, Math.round(eased * totalFuture));
      draw();
      if (progress < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        revealCountRef.current = totalFuture;
        draw();
      }
    };

    animFrameRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animFrameRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chartItem.id, showFuture, previewMode]);

  useEffect(() => {
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, showEma, showGrid, chartItem.id, showFuture]);

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas || !chartItem) return;

    const { width, height } = size;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const revealedFuture = showFuture
      ? chartItem.future.slice(0, Math.max(1, revealCountRef.current))
      : [];
    const visibleCandles = [...chartItem.history, ...revealedFuture];
    const totalSlots = chartItem.history.length + chartItem.future.length;

    const rangeCandles = showFuture
      ? [...chartItem.history, ...chartItem.future]
      : chartItem.history;

    let minPrice = Infinity;
    let maxPrice = -Infinity;
    let maxVol = 0;

    for (const c of rangeCandles) {
      if (c.l < minPrice) minPrice = c.l;
      if (c.h > maxPrice) maxPrice = c.h;
      if (c.v > maxVol) maxVol = c.v;
    }

    const lastHistClose = chartItem.history[chartItem.history.length - 1].c;
    const upperThreshold = lastHistClose * (1 + THRESHOLD_PCT / 100);
    const lowerThreshold = lastHistClose * (1 - THRESHOLD_PCT / 100);

    minPrice = Math.min(minPrice, lowerThreshold);
    maxPrice = Math.max(maxPrice, upperThreshold);

    const pricePad = (maxPrice - minPrice) * 0.14 || 1.2;
    minPrice -= pricePad;
    maxPrice += pricePad;

    const padLeft = 8;
    const padRight = width < 420 ? 60 : 72;
    const padTop = 14;
    const padBottom = 22;
    const plotW = width - padLeft - padRight;
    const totalPlotH = height - padTop - padBottom;
    const priceAreaH = totalPlotH * 0.74;
    const volAreaTop = padTop + priceAreaH + 8;
    const volAreaH = totalPlotH * 0.21;

    const priceToY = (p: number) => padTop + ((maxPrice - p) / (maxPrice - minPrice)) * priceAreaH;
    const slotW = plotW / totalSlots;
    const splitX = padLeft + chartItem.history.length * slotW;
    const futWidth = width - padRight - splitX;

    // 1. Exchange Price-Axis Separator & Bottom Time-Axis Separator
    ctx.strokeStyle = '#22272F';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(width - padRight + 0.5, 0);
    ctx.lineTo(width - padRight + 0.5, height);
    ctx.moveTo(0, height - padBottom + 0.5);
    ctx.lineTo(width, height - padBottom + 0.5);
    ctx.stroke();

    // 2. TradingView-style subtle grid + right price scale tick labels
    const rows = 5;
    for (let r = 0; r <= rows; r++) {
      const gy = Math.round(padTop + (priceAreaH / rows) * r) + 0.5;
      const tickPrice = maxPrice - ((maxPrice - minPrice) / rows) * r;

      if (showGrid) {
        ctx.strokeStyle = 'rgba(43, 49, 57, 0.52)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padLeft, gy);
        ctx.lineTo(width - padRight, gy);
        ctx.stroke();
      }

      // Subtle right-hand scale ticks (always visible like Binance/TradingView)
      ctx.save();
      ctx.direction = 'ltr';
      ctx.fillStyle = '#5E6673';
      ctx.font = '500 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(tickPrice.toFixed(1), width - 6, gy + 3);
      ctx.restore();
    }

    if (showGrid) {
      ctx.strokeStyle = 'rgba(43, 49, 57, 0.42)';
      ctx.lineWidth = 1;
      for (let c = 0; c <= totalSlots; c += 5) {
        const gx = Math.round(padLeft + c * slotW) + 0.5;
        ctx.beginPath();
        ctx.moveTo(gx, padTop);
        ctx.lineTo(gx, height - padBottom);
        ctx.stroke();
      }
    }

    // Bottom X-axis bar index labels (TradingView timeline strip)
    ctx.save();
    ctx.direction = 'ltr';
    ctx.fillStyle = '#5E6673';
    ctx.font = '500 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    const xTicks = [0, 5, 10, 15, 20, 25, 30, 35, 40];
    for (const t of xTicks) {
      if (width < 460 && t % 10 !== 0) continue;
      const tx = padLeft + t * slotW;
      const label = t === 20 ? 'NOW' : t < 20 ? `-${20 - t}` : `+${t - 20}`;
      ctx.fillStyle = t === 20 ? '#EAECEF' : '#5E6673';
      ctx.fillText(label, Math.min(width - padRight - 10, Math.max(padLeft + 10, tx)), height - 7);
    }
    ctx.restore();

    // 3. Shaded Future Region + ±0.11% Target Corridor
    const yUpper = priceToY(upperThreshold);
    const yBase = priceToY(lastHistClose);
    const yLower = priceToY(lowerThreshold);

    ctx.fillStyle = showFuture ? 'rgba(24, 26, 32, 0.35)' : 'rgba(24, 26, 32, 0.65)';
    ctx.fillRect(splitX, padTop, futWidth, priceAreaH);

    // Range zone tint (Binance gold subtle band)
    ctx.fillStyle = 'rgba(240, 185, 11, 0.065)';
    ctx.fillRect(splitX, yUpper, futWidth, Math.max(1, yLower - yUpper));

    // Long / Short subtle zones
    ctx.fillStyle = 'rgba(14, 203, 129, 0.032)';
    ctx.fillRect(splitX, padTop, futWidth, Math.max(0, yUpper - padTop));
    ctx.fillStyle = 'rgba(246, 70, 93, 0.032)';
    ctx.fillRect(splitX, yLower, futWidth, Math.max(0, padTop + priceAreaH - yLower));

    // Divider line between price and volume pane
    ctx.strokeStyle = '#22272F';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padLeft, volAreaTop - 4);
    ctx.lineTo(width - padRight, volAreaTop - 4);
    ctx.stroke();

    // Volume pane label (explicit LTR)
    ctx.save();
    ctx.direction = 'ltr';
    ctx.fillStyle = '#5E6673';
    ctx.font = '600 9px "JetBrains Mono", monospace';
    ctx.fillText('VOL (PAXG)', padLeft + 4, volAreaTop + 8);
    ctx.restore();

    // 4. Threshold horizontal guide lines + right-axis price tags (strict LTR)
    const drawAxisTag = (y: number, label: string, bg: string, fg: string) => {
      const boxW = padRight - 5;
      const boxH = 16;
      const x = width - padRight + 3;
      ctx.save();
      ctx.direction = 'ltr';
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(x, y - boxH / 2, boxW, boxH, 3);
      ctx.fill();
      ctx.fillStyle = fg;
      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + boxW / 2, y + 3.2);
      ctx.restore();
    };

    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;

    ctx.strokeStyle = 'rgba(14, 203, 129, 0.58)';
    ctx.beginPath();
    ctx.moveTo(padLeft, yUpper);
    ctx.lineTo(width - padRight, yUpper);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(132, 142, 156, 0.55)';
    ctx.beginPath();
    ctx.moveTo(padLeft, yBase);
    ctx.lineTo(width - padRight, yBase);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(246, 70, 93, 0.58)';
    ctx.beginPath();
    ctx.moveTo(padLeft, yLower);
    ctx.lineTo(width - padRight, yLower);
    ctx.stroke();
    ctx.restore();

    drawAxisTag(yUpper, `+${THRESHOLD_PCT}%`, 'rgba(14, 203, 129, 0.22)', '#0ECB81');
    drawAxisTag(yBase, lastHistClose.toFixed(1), '#2B3139', '#EAECEF');
    drawAxisTag(yLower, `-${THRESHOLD_PCT}%`, 'rgba(246, 70, 93, 0.22)', '#F6465D');

    // Vertical NOW split line between Past (20) and Future (20)
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = 'rgba(240, 185, 11, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(splitX, padTop);
    ctx.lineTo(splitX, height - padBottom);
    ctx.stroke();
    ctx.restore();

    // Future zone prompt when hidden
    if (!showFuture && futWidth > 72) {
      const futCenterX = splitX + futWidth / 2;
      ctx.save();
      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(234, 236, 239, 0.62)';
      ctx.font = '700 12px "Vazirmatn", sans-serif';
      ctx.fillText('۲۰ کندل آینده (بازه پیش‌بینی)', futCenterX, padTop + priceAreaH / 2 - (futWidth >= 185 ? 5 : -4));
      if (futWidth >= 185) {
        ctx.fillStyle = 'rgba(132, 142, 156, 0.6)';
        ctx.font = '500 10px "Vazirmatn", sans-serif';
        ctx.fillText('سفارش صعودی، ثابت یا نزولی ثبت کنید', futCenterX, padTop + priceAreaH / 2 + 13);
      }
      ctx.restore();
    }

    // 5. Binance Pro Candles & Volume Bars
    const bodyW = Math.max(3, Math.min(13, slotW * 0.64));
    visibleCandles.forEach((c, idx) => {
      const isBull = c.c >= c.o;
      const isFutureCandle = idx >= chartItem.history.length;
      const color = isBull ? BULL_COLOR : BEAR_COLOR;
      const centerX = padLeft + idx * slotW + slotW / 2;

      const yHigh = priceToY(c.h);
      const yLow = priceToY(c.l);
      const yOpen = priceToY(c.o);
      const yClose = priceToY(c.c);

      ctx.save();
      ctx.globalAlpha = isFutureCandle ? 1 : 0.94;

      // Crisp 1px/1.25px wick
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(centerX, yHigh);
      ctx.lineTo(centerX, yLow);
      ctx.stroke();

      // Candle Body
      const topY = Math.min(yOpen, yClose);
      const bodyH = Math.max(1.8, Math.abs(yClose - yOpen));
      ctx.fillStyle = color;
      ctx.fillRect(centerX - bodyW / 2, topY, bodyW, bodyH);

      // Volume Histogram
      const vRatio = maxVol > 0 ? c.v / maxVol : 0.2;
      const barH = Math.max(2, vRatio * volAreaH);
      ctx.globalAlpha = isFutureCandle ? 0.58 : 0.36;
      ctx.fillStyle = color;
      ctx.fillRect(centerX - bodyW / 2, volAreaTop + volAreaH - barH, bodyW, barH);
      ctx.restore();
    });

    // 6. Optional EMA(7) smooth gold line
    if (showEma && visibleCandles.length > 2) {
      const emaValues = computeEMA(visibleCandles, 7);
      ctx.save();
      ctx.strokeStyle = GOLD_COLOR;
      ctx.lineWidth = 1.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      emaValues.forEach((val, idx) => {
        const cx = padLeft + idx * slotW + slotW / 2;
        const cy = priceToY(val);
        if (idx === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
      ctx.restore();
    }

    // 7. Final close marker when full future is revealed
    if (showFuture && revealedFuture.length === chartItem.future.length) {
      const finalCandle = chartItem.future[chartItem.future.length - 1];
      const finalX = padLeft + (totalSlots - 1) * slotW + slotW / 2;
      const finalY = priceToY(finalCandle.c);
      const finalColor =
        chartItem.actualDirection === 'UP'
          ? BULL_COLOR
          : chartItem.actualDirection === 'DOWN'
            ? BEAR_COLOR
            : GOLD_COLOR;

      ctx.save();
      ctx.fillStyle = finalColor;
      ctx.beginPath();
      ctx.arc(finalX, finalY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0B0E11';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      const sign = chartItem.pctChange >= 0 ? '+' : '';
      drawAxisTag(
        finalY,
        `${sign}${chartItem.pctChange.toFixed(2)}%`,
        finalColor,
        chartItem.actualDirection === 'DOWN' ? '#FFFFFF' : '#0B0E11'
      );
    }

    // 8. Interactive TradingView Hover Crosshair + Y-axis Live Price Badge
    const hIdx = hoverIdxRef.current;
    if (interactive && hIdx !== null && hIdx >= 0 && hIdx < visibleCandles.length) {
      const c = visibleCandles[hIdx];
      const cx = padLeft + hIdx * slotW + slotW / 2;
      const cy = priceToY(c.c);

      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(234, 236, 239, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, padTop);
      ctx.lineTo(cx, height - padBottom);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(padLeft, cy);
      ctx.lineTo(width - padRight, cy);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#EAECEF';
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();

      drawAxisTag(cy, c.c.toFixed(1), '#474D57', '#FFFFFF');
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive || blurred) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;

    const padLeft = 8;
    const padRight = size.width < 420 ? 60 : 72;
    const plotW = size.width - padLeft - padRight;
    const totalSlots = chartItem.history.length + chartItem.future.length;
    const slotW = plotW / totalSlots;
    const idx = Math.floor((x - padLeft) / slotW);

    const visibleCount = showFuture
      ? chartItem.history.length + revealCountRef.current
      : chartItem.history.length;

    if (idx >= 0 && idx < visibleCount) {
      if (hoverIdxRef.current !== idx) {
        hoverIdxRef.current = idx;
        draw();
        if (onHoverCandle) {
          const allVisible = [...chartItem.history, ...chartItem.future];
          const candle = allVisible[idx];
          const changePct = ((candle.c - candle.o) / candle.o) * 100;
          onHoverCandle({
            index: idx + 1,
            isFuture: idx >= chartItem.history.length,
            candle,
            changePct,
          });
        }
      }
    } else if (hoverIdxRef.current !== null) {
      hoverIdxRef.current = null;
      draw();
      onHoverCandle?.(null);
    }
  };

  const handlePointerLeave = () => {
    if (hoverIdxRef.current !== null) {
      hoverIdxRef.current = null;
      draw();
      onHoverCandle?.(null);
    }
  };

  return (
    <div
      ref={wrapperRef}
      data-testid="candlestick-chart-container"
      className="relative w-full h-full min-h-[190px] overflow-hidden rounded-md bg-[#0B0E11] border border-[#22272F]"
    >
      <canvas
        ref={canvasRef}
        data-testid="candlestick-chart-canvas"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={`w-full h-full block transition-[filter,transform] duration-300 ${
          blurred ? 'blur-[6px] brightness-75 scale-[1.01]' : 'blur-0 brightness-100 scale-100'
        } ${interactive && !blurred ? 'cursor-crosshair' : ''}`}
      />
    </div>
  );
});
