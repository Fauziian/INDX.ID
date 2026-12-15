"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Activity,
  CandlestickChart,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { StockCandlePoint, StockChartTimeframe } from "@/types/stock";
import { selectNonOverlappingTicks } from "@/lib/charts/axis-ticks";
import { buildBaselineAreaGeometry } from "@/lib/charts/baseline-area";
import { useChartZoomGesture } from "@/lib/charts/useChartZoomGesture";
import {
  formatLocalDateTimeWithTz,
  formatLocalHHmm,
  getLocalTimezoneLabel,
} from "@/lib/time/local-clock";

export interface TradingChartTarget {
  symbol: string;
  name: string;
  price: number;
  previousClosePrice?: number;
  changePct: number;
  currency: "IDR" | "USD" | "PTS";
  candles: StockCandlePoint[];
  lastUpdatedAt?: string;
}

interface StockTradingChartProps {
  target: TradingChartTarget;
}

const BASE_STOCK_HORIZON_DAYS = 365;
const MAX_STOCK_HORIZON_DAYS = 3650;

const CHART_TIMEFRAMES: {
  id: StockChartTimeframe;
  label: string;
  days: number;
}[] = [
  { id: "1HR", label: "1 Hari (Intraday per Jam)", days: 1 },
  { id: "5HR", label: "5 Hari", days: 5 },
  { id: "1BLN", label: "1 Bulan", days: 30 },
  { id: "1THN", label: "1 Tahun", days: 365 },
  { id: "5THN", label: "5 Tahun", days: 1825 },
  { id: "Maks", label: "Maksimal (10 Tahun)", days: MAX_STOCK_HORIZON_DAYS },
];

const STOCK_MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function formatMultiDayAxisLabel(
  timestampMs: number,
  useMonthYear: boolean
): string {
  const d = new Date(timestampMs);
  const mon = STOCK_MONTHS_ID[d.getMonth()] ?? "Des";
  if (useMonthYear) {
    return `${mon} '${String(d.getFullYear()).slice(-2)}`;
  }
  const day = String(d.getDate()).padStart(2, "0");
  return `${day} ${mon}`;
}

function formatMultiDayFullLabel(timestampMs: number): string {
  const d = new Date(timestampMs);
  const day = String(d.getDate()).padStart(2, "0");
  const mon = STOCK_MONTHS_ID[d.getMonth()] ?? "Des";
  return `${day} ${mon} ${d.getFullYear()}`;
}

function formatChartVal(
  val: number,
  currency: "IDR" | "USD" | "PTS",
  withUnit = false
): string {
  if (currency === "USD") {
    return `$${val.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  if (currency === "PTS") {
    return val.toLocaleString("id-ID", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  const num = Math.round(val).toLocaleString("id-ID");
  return withUnit ? `${num} IDR` : num;
}

function hashSymbolSeed(sym: string): number {
  let h = 2166136261;
  for (let i = 0; i < sym.length; i++) {
    h ^= sym.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 10000;
}

function snapIntradayPrice(
  raw: number,
  currency: "IDR" | "USD" | "PTS"
): number {
  if (currency === "IDR") return Math.max(1, Math.round(raw));
  return Number(Math.max(0.01, raw).toFixed(2));
}

const IHSG_PEAK_DEC_2025_MS = Date.UTC(2025, 11, 1);
const IHSG_PEAK_DEC_2025_VALUE = 8646.938;

const IHSG_MACRO_ANCHORS: Array<[number, number]> = [
  [Date.UTC(2016, 11, 15), 5230],
  [Date.UTC(2018, 1, 15), 6590],
  [Date.UTC(2019, 6, 15), 6390],
  [Date.UTC(2020, 2, 24), 3937],
  [Date.UTC(2021, 10, 15), 6650],
  [Date.UTC(2022, 8, 15), 7240],
  [Date.UTC(2023, 5, 15), 6680],
  [Date.UTC(2024, 8, 19), 7905],
  [Date.UTC(2025, 2, 15), 6510],
  [Date.UTC(2025, 9, 15), 7850],
  [IHSG_PEAK_DEC_2025_MS, IHSG_PEAK_DEC_2025_VALUE],
];

function interpolateTargetHistoryClose(
  baseCandles: StockCandlePoint[],
  daysAgo: number,
  symbol = "",
  anchorNowMs: number = Date.now()
): number {
  const nBase = baseCandles.length;
  if (nBase === 0) return 0;
  const clampedDaysAgo = Math.max(0, Math.min(MAX_STOCK_HORIZON_DAYS, daysAgo));
  if (clampedDaysAgo <= BASE_STOCK_HORIZON_DAYS) {
    const basePos =
      (1 - clampedDaysAgo / BASE_STOCK_HORIZON_DAYS) * Math.max(0, nBase - 1);
    const loIdx = Math.max(0, Math.min(nBase - 1, Math.floor(basePos)));
    const hiIdx = Math.max(0, Math.min(nBase - 1, Math.ceil(basePos)));
    const frac = basePos - loIdx;
    return baseCandles[loIdx].close * (1 - frac) + baseCandles[hiIdx].close * frac;
  }

  // Kurva makro IHSG (^JKSE) dengan puncak 8.646,9380 di sekitar 1 Des 2025
  if (symbol === "^JKSE") {
    const ptMs = anchorNowMs - clampedDaysAgo * 86_400_000;
    const baseStartMs = anchorNowMs - BASE_STOCK_HORIZON_DAYS * 86_400_000;
    const anchors: Array<[number, number]> = [
      ...IHSG_MACRO_ANCHORS.filter(([t]) => t < baseStartMs),
      [baseStartMs, baseCandles[0].close],
    ];
    if (ptMs <= anchors[0][0]) return anchors[0][1];
    for (let k = 0; k < anchors.length - 1; k++) {
      const [t0, v0] = anchors[k];
      const [t1, v1] = anchors[k + 1];
      if (ptMs >= t0 && ptMs <= t1) {
        const ratio = (ptMs - t0) / (t1 - t0 || 1);
        return v0 + (v1 - v0) * ratio;
      }
    }
    return baseCandles[0].close;
  }

  // Ekstrapolasi halus ke belakang untuk rentang 5THN & Maks (> 1 tahun)
  const anchor = baseCandles[0].close;
  const extraYears = (clampedDaysAgo - BASE_STOCK_HORIZON_DAYS) / 365;
  const seed = hashSymbolSeed(symbol);
  const annualSlope = 0.04 + (seed % 7) * 0.008;
  const trendFactor = Math.max(0.35, 1 - extraYears * annualSlope);
  const cycleFactor =
    1 +
    Math.sin(extraYears * 2.15 + (seed % 19)) * 0.07 +
    Math.cos(extraYears * 0.95 + (seed % 11)) * 0.05;
  return Math.max(anchor * 0.25, anchor * trendFactor * cycleFactor);
}

/**
 * Menghasilkan 29 candle intraday mundur per 10 menit dari `windowEndMs`.
 * Saat `panMsAgo === 0`, titik paling kanan menunjukkan waktu & harga berjalan saat ini;
 * saat digeser ke masa lalu (`panMsAgo > 0`), mengambil riwayat pada bucket waktu yang stabil.
 */
function buildIntradaySessionCandles(
  symbol: string,
  currency: "IDR" | "USD" | "PTS",
  sessionOpen: number,
  livePrice: number,
  anchorNowMs: number,
  windowEndMs: number,
  baseCandles: StockCandlePoint[],
  isPanned: boolean
): StockCandlePoint[] {
  const seed = hashSymbolSeed(symbol);
  const slots = 29;
  const stepMs = 10 * 60_000;
  const rawCloses: number[] = [];
  const points: StockCandlePoint[] = [];

  const totalDelta = livePrice - sessionOpen;
  const volFactor = Math.max(Math.abs(totalDelta) * 0.25, sessionOpen * 0.0028);

  if (!isPanned) {
    let prevClose = sessionOpen;
    for (let i = 0; i < slots; i++) {
      const remainingSteps = slots - 1 - i;
      const barMs = anchorNowMs - remainingSteps * stepMs;
      const timeLabel = formatLocalHHmm(barMs);
      const fullDateLabel = formatLocalDateTimeWithTz(barMs);

      const progress = i / (slots - 1);
      const wave =
        Math.sin(i * 0.65 + (seed % 17)) * 0.55 +
        Math.cos(i * 1.15 + (seed % 7)) * 0.35;

      const closeVal =
        i === slots - 1
          ? snapIntradayPrice(livePrice, currency)
          : snapIntradayPrice(
              sessionOpen + totalDelta * Math.pow(progress, 0.9) + wave * volFactor,
              currency
            );

      const openVal = i === 0 ? snapIntradayPrice(sessionOpen, currency) : prevClose;
      const wickSpread = Math.max(
        Math.abs(closeVal - openVal) * 0.45,
        volFactor * 0.38
      );
      const highVal = snapIntradayPrice(
        Math.max(openVal, closeVal) + wickSpread,
        currency
      );
      const lowVal = snapIntradayPrice(
        Math.min(openVal, closeVal) - wickSpread * 0.85,
        currency
      );

      rawCloses.push(closeVal);
      const ma7Slice = rawCloses.slice(Math.max(0, i - 6), i + 1);
      const ma20Slice = rawCloses.slice(Math.max(0, i - 19), i + 1);
      const ma7 =
        i >= 6
          ? ma7Slice.reduce((a, b) => a + b, 0) / ma7Slice.length
          : null;
      const ma20 =
        i >= 19
          ? ma20Slice.reduce((a, b) => a + b, 0) / ma20Slice.length
          : null;

      const sessionWeight =
        i <= 5 || i >= 22 ? 1.45 : i >= 11 && i <= 15 ? 0.65 : 1.0;
      const volume = Math.round(
        100 * sessionWeight * (0.75 + Math.abs(Math.sin(i * 1.9 + seed)) * 0.8)
      );

      points.push({
        timeLabel,
        fullDateLabel,
        open: openVal,
        high: highVal,
        low: lowVal,
        close: closeVal,
        volume,
        ma7,
        ma20,
        oscillator: Number((closeVal - openVal).toFixed(2)),
        signalMarker: null,
      });

      prevClose = closeVal;
    }

    return points;
  }

  // Mode riwayat geser (panning) 1D: kunci gelombang pada bucket waktu 10-menitan agar stabil saat digeser
  const earliestMs = anchorNowMs - MAX_STOCK_HORIZON_DAYS * 86_400_000;
  for (let i = 0; i < slots; i++) {
    const remainingSteps = slots - 1 - i;
    const rawMs = Math.max(earliestMs, windowEndMs - remainingSteps * stepMs);
    const barMs = Math.round(rawMs / stepMs) * stepMs;
    const daysAgo = (anchorNowMs - barMs) / 86_400_000;
    const anchor =
      interpolateTargetHistoryClose(baseCandles, daysAgo, symbol, anchorNowMs) ||
      sessionOpen;
    const bucket = Math.floor(barMs / stepMs);
    const wave =
      Math.sin(bucket * 0.65 + (seed % 17)) * 0.55 +
      Math.cos(bucket * 1.15 + (seed % 7)) * 0.35;
    rawCloses.push(snapIntradayPrice(anchor + wave * volFactor, currency));
  }

  let prevClose = rawCloses[0] ?? sessionOpen;
  for (let i = 0; i < slots; i++) {
    const remainingSteps = slots - 1 - i;
    const rawMs = Math.max(earliestMs, windowEndMs - remainingSteps * stepMs);
    const barMs = Math.round(rawMs / stepMs) * stepMs;
    const timeLabel = formatLocalHHmm(barMs);
    const fullDateLabel = formatLocalDateTimeWithTz(barMs);

    const closeVal = rawCloses[i];
    const openVal = i === 0 ? snapIntradayPrice(closeVal * 0.9995, currency) : prevClose;
    const wickSpread = Math.max(
      Math.abs(closeVal - openVal) * 0.45,
      volFactor * 0.38
    );
    const highVal = snapIntradayPrice(Math.max(openVal, closeVal) + wickSpread, currency);
    const lowVal = snapIntradayPrice(
      Math.max(
        currency === "IDR" ? 1 : 0.01,
        Math.min(openVal, closeVal) - wickSpread * 0.85
      ),
      currency
    );

    const ma7Slice = rawCloses.slice(Math.max(0, i - 6), i + 1);
    const ma20Slice = rawCloses.slice(Math.max(0, i - 19), i + 1);
    const ma7 =
      i >= 6 ? ma7Slice.reduce((a, b) => a + b, 0) / ma7Slice.length : null;
    const ma20 =
      i >= 19 ? ma20Slice.reduce((a, b) => a + b, 0) / ma20Slice.length : null;

    const bucket = Math.floor(barMs / stepMs);
    const volume = Math.round(
      100 * (0.75 + Math.abs(Math.sin(bucket * 1.9 + seed)) * 0.8)
    );

    points.push({
      timeLabel,
      fullDateLabel,
      open: openVal,
      high: highVal,
      low: lowVal,
      close: closeVal,
      volume,
      ma7,
      ma20,
      oscillator: Number((closeVal - openVal).toFixed(2)),
      signalMarker: null,
    });

    prevClose = closeVal;
  }

  return points;
}

interface StockZoomView {
  tf: StockChartTimeframe;
  horizonDays: number;
  intradayBars: number;
  panMsAgo: number;
}

function mapDaysToStockTimeframe(days: number): StockChartTimeframe {
  if (days >= 2400) return "Maks";
  if (days >= 900) return "5THN";
  if (days >= 180) return "1THN";
  if (days >= 14) return "1BLN";
  return "5HR";
}

function buildMultiDayStockCandles(
  baseCandles: StockCandlePoint[],
  symbol: string,
  currency: "IDR" | "USD" | "PTS",
  sessionOpen: number,
  livePrice: number,
  anchorNowMs: number,
  horizonDays: number,
  panMsAgo: number
): StockCandlePoint[] {
  if (baseCandles.length === 0) return [];
  const clampedDays = Math.max(4, Math.min(MAX_STOCK_HORIZON_DAYS, horizonDays));
  const useMonthYear = clampedDays >= 180;
  const nBase = baseCandles.length;
  const isPanned = panMsAgo > 0;
  const earliestMs = anchorNowMs - MAX_STOCK_HORIZON_DAYS * 86_400_000;
  const windowEndMs = Math.max(
    earliestMs + clampedDays * 86_400_000,
    anchorNowMs - panMsAgo
  );

  // Untuk rentang tepat 1 tahun (365h) tanpa geser, gunakan bar 1Y langsung
  if (clampedDays === BASE_STOCK_HORIZON_DAYS && !isPanned) {
    return baseCandles.map((c, idx) => {
      const daysAgo = ((nBase - 1 - idx) / Math.max(1, nBase - 1)) * 365;
      const barMs = anchorNowMs - daysAgo * 86_400_000;
      const timeLabel = formatMultiDayAxisLabel(barMs, true);
      const fullDateLabel = formatMultiDayFullLabel(barMs);
      if (idx !== nBase - 1) {
        return { ...c, timeLabel, fullDateLabel };
      }
      return {
        ...c,
        timeLabel,
        fullDateLabel,
        close: livePrice,
        high: Math.max(c.high, livePrice, c.open),
        low: Math.min(c.low, livePrice, c.open),
      };
    });
  }

  // Untuk 5HR, 1BLN, 1THN (geser), 5THN, dan Maks (hingga 10 tahun)
  const barCount =
    clampedDays >= 1500
      ? 64
      : clampedDays >= 200
      ? 52
      : clampedDays >= 55
      ? 42
      : clampedDays >= 14
      ? 34
      : 26;
  const stepMs = (clampedDays * 86_400_000) / Math.max(1, barCount - 1);
  const seed = hashSymbolSeed(symbol);
  const rawCloses: number[] = [];
  const points: StockCandlePoint[] = [];

  let ihsgPeakBarIdx = -1;
  if (symbol === "^JKSE" && clampedDays >= 400) {
    let minDiff = Infinity;
    for (let i = 0; i < barCount; i++) {
      const remainingFrac = (barCount - 1 - i) / Math.max(1, barCount - 1);
      const barMs = Math.max(earliestMs, windowEndMs - remainingFrac * clampedDays * 86_400_000);
      const diff = Math.abs(barMs - IHSG_PEAK_DEC_2025_MS);
      if (diff < minDiff) {
        minDiff = diff;
        ihsgPeakBarIdx = i;
      }
    }
  }

  for (let i = 0; i < barCount; i++) {
    const remainingFrac = (barCount - 1 - i) / Math.max(1, barCount - 1);
    const rawBarMs = Math.max(earliestMs, windowEndMs - remainingFrac * clampedDays * 86_400_000);
    const barMs = Math.round(rawBarMs / stepMs) * stepMs;
    const daysAgo = Math.max(0, Math.min(MAX_STOCK_HORIZON_DAYS, (anchorNowMs - barMs) / 86_400_000));
    const interpClose = interpolateTargetHistoryClose(baseCandles, daysAgo, symbol, anchorNowMs);
    const bucket = Math.floor(barMs / stepMs);
    const microWave =
      i === ihsgPeakBarIdx
        ? 0
        : Math.sin(bucket * 0.95 + (seed % 19)) *
          interpClose *
          (clampedDays <= 14 ? 0.0028 : 0.0042);

    const closeVal =
      !isPanned && i === barCount - 1
        ? snapIntradayPrice(livePrice, currency)
        : i === ihsgPeakBarIdx
        ? Number(IHSG_PEAK_DEC_2025_VALUE.toFixed(2))
        : snapIntradayPrice(interpClose + microWave, currency);

    rawCloses.push(closeVal);
  }

  let prevClose = rawCloses[0] ?? sessionOpen;
  for (let i = 0; i < barCount; i++) {
    const remainingFrac = (barCount - 1 - i) / Math.max(1, barCount - 1);
    const rawBarMs = Math.max(earliestMs, windowEndMs - remainingFrac * clampedDays * 86_400_000);
    const barMs = Math.round(rawBarMs / stepMs) * stepMs;
    const timeLabel = formatMultiDayAxisLabel(barMs, useMonthYear);
    const fullDateLabel = formatMultiDayFullLabel(barMs);

    const closeVal = rawCloses[i];
    const openVal =
      !isPanned && i === barCount - 1
        ? snapIntradayPrice(sessionOpen, currency)
        : i === 0
        ? snapIntradayPrice(closeVal * 0.999, currency)
        : prevClose;

    const spread = Math.max(
      Math.abs(closeVal - openVal) * 0.55,
      closeVal * (clampedDays <= 14 ? 0.0032 : 0.006)
    );
    const highVal = snapIntradayPrice(Math.max(openVal, closeVal) + spread, currency);
    const lowVal = snapIntradayPrice(
      Math.max(
        currency === "IDR" ? 1 : 0.01,
        Math.min(openVal, closeVal) - spread * 0.85
      ),
      currency
    );

    const ma7Slice = rawCloses.slice(Math.max(0, i - 6), i + 1);
    const ma20Slice = rawCloses.slice(Math.max(0, i - 19), i + 1);
    const ma7 =
      i >= 6
        ? Number(
            (ma7Slice.reduce((a, b) => a + b, 0) / ma7Slice.length).toFixed(2)
          )
        : null;
    const ma20 =
      i >= 19
        ? Number(
            (ma20Slice.reduce((a, b) => a + b, 0) / ma20Slice.length).toFixed(2)
          )
        : null;

    const daysAgo = Math.max(0, Math.min(MAX_STOCK_HORIZON_DAYS, (anchorNowMs - barMs) / 86_400_000));
    const basePos = (1 - daysAgo / MAX_STOCK_HORIZON_DAYS) * (nBase - 1);
    const nearestIdx = Math.max(0, Math.min(nBase - 1, Math.round(basePos)));
    const bucket = Math.floor(barMs / stepMs);
    const volume = Math.max(
      10,
      Math.round(
        (baseCandles[nearestIdx]?.volume ?? 100) *
          (0.75 + Math.abs(Math.sin(bucket * 1.4 + seed)) * 0.55)
      )
    );

    points.push({
      timeLabel,
      fullDateLabel,
      open: openVal,
      high: highVal,
      low: lowVal,
      close: closeVal,
      volume,
      ma7,
      ma20,
      oscillator: Number((closeVal - openVal).toFixed(2)),
      signalMarker: null,
    });

    prevClose = closeVal;
  }

  return points;
}

export function StockTradingChart({ target }: StockTradingChartProps) {
  const uid = useId().replace(/:/g, "");
  const aboveGradId = `stockAboveGrad-${uid}`;
  const belowGradId = `stockBelowGrad-${uid}`;
  const aboveClipId = `stockAboveClip-${uid}`;
  const belowClipId = `stockBelowClip-${uid}`;
  const [chartMode, setChartMode] = useState<"candlestick" | "area">(
    "candlestick"
  );
  const [isPanning, setIsPanning] = useState(false);
  const [zoomView, setZoomView] = useState<StockZoomView>({
    tf: "1BLN",
    horizonDays: 30,
    intradayBars: 29,
    panMsAgo: 0,
  });
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [clientNowMs, setClientNowMs] = useState<number | null>(null);
  const changeSourceRef = useRef<"button" | "gesture">("button");

  useEffect(() => {
    setClientNowMs(Date.now());
    const id = setInterval(() => setClientNowMs(Date.now()), 10_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setClientNowMs(Date.now());
  }, [target.price, target.lastUpdatedAt]);

  const effectiveNowMs = useMemo(() => {
    if (clientNowMs !== null) return clientNowMs;
    const parsed = target.lastUpdatedAt ? Date.parse(target.lastUpdatedAt) : NaN;
    return Number.isNaN(parsed) ? Date.now() : parsed;
  }, [clientNowMs, target.lastUpdatedAt]);

  const tzLabel = useMemo(
    () => getLocalTimezoneLabel(new Date(effectiveNowMs)),
    [effectiveNowMs]
  );

  const tf = zoomView.tf;

  const handleSelectTimeframe = useCallback((id: StockChartTimeframe) => {
    changeSourceRef.current = "button";
    setHoverIdx(null);
    const presetDays = CHART_TIMEFRAMES.find((t) => t.id === id)?.days ?? 30;
    setZoomView((prev) =>
      id === "1HR"
        ? { ...prev, tf: "1HR", intradayBars: 29, panMsAgo: 0 }
        : {
            ...prev,
            tf: id,
            horizonDays: Math.min(MAX_STOCK_HORIZON_DAYS, presetDays),
            panMsAgo: 0,
          }
    );
  }, []);

  const handleResetPan = useCallback(() => {
    setHoverIdx(null);
    setZoomView((prev) => ({ ...prev, panMsAgo: 0 }));
  }, []);

  const handlePanDeltaPx = useCallback((deltaPx: number, containerWidthPx: number) => {
    setHoverIdx(null);
    setZoomView((prev) => {
      const visibleSpanMs =
        prev.tf === "1HR"
          ? Math.max(1, prev.intradayBars - 1) * 10 * 60_000
          : prev.horizonDays * 86_400_000;
      const maxPanMsAgo = Math.max(
        0,
        MAX_STOCK_HORIZON_DAYS * 86_400_000 - visibleSpanMs
      );
      if (maxPanMsAgo <= 0) {
        return prev.panMsAgo === 0 ? prev : { ...prev, panMsAgo: 0 };
      }
      const stepMs =
        prev.tf === "1HR" ? 10 * 60_000 : visibleSpanMs / 36;
      const shiftMs =
        (deltaPx / Math.max(220, containerWidthPx)) * visibleSpanMs * 1.1;
      const nextPan = Math.max(
        0,
        Math.min(maxPanMsAgo, prev.panMsAgo + shiftMs)
      );
      return {
        ...prev,
        panMsAgo: nextPan < stepMs * 0.25 ? 0 : nextPan,
      };
    });
  }, []);

  const handleZoomStep = useCallback((direction: "in" | "out", steps: number) => {
    changeSourceRef.current = "gesture";
    setHoverIdx(null);
    setZoomView((prev) => {
      let next = prev;
      for (let s = 0; s < steps; s++) {
        if (direction === "in") {
          if (next.tf === "1HR") {
            const step = Math.max(3, Math.round(next.intradayBars * 0.16));
            next = {
              ...next,
              intradayBars: Math.max(12, next.intradayBars - step),
            };
          } else {
            const step = Math.max(2, Math.round(next.horizonDays * 0.24));
            const reduced = next.horizonDays - step;
            if (reduced < 4) {
              next = {
                ...next,
                tf: "1HR",
                intradayBars: 29,
              };
            } else {
              next = {
                ...next,
                tf: mapDaysToStockTimeframe(reduced),
                horizonDays: reduced,
              };
            }
          }
        } else {
          if (next.tf === "1HR") {
            if (next.intradayBars < 29) {
              const step = Math.max(3, Math.round(next.intradayBars * 0.2));
              next = {
                ...next,
                intradayBars: Math.min(29, next.intradayBars + step),
              };
            } else {
              next = {
                ...next,
                tf: "5HR",
                horizonDays: 5,
              };
            }
          } else {
            const step = Math.max(3, Math.round(next.horizonDays * 0.26));
            const widened = Math.min(
              MAX_STOCK_HORIZON_DAYS,
              next.horizonDays + step
            );
            next = {
              ...next,
              tf: mapDaysToStockTimeframe(widened),
              horizonDays: widened,
            };
          }
        }

        const nextSpanMs =
          next.tf === "1HR"
            ? Math.max(1, next.intradayBars - 1) * 10 * 60_000
            : next.horizonDays * 86_400_000;
        const nextMaxPan = Math.max(
          0,
          MAX_STOCK_HORIZON_DAYS * 86_400_000 - nextSpanMs
        );
        if (next.panMsAgo > nextMaxPan) {
          next = { ...next, panMsAgo: nextMaxPan };
        }
      }
      return next;
    });
  }, []);

  const chartWrapRef = useChartZoomGesture<HTMLDivElement>({
    onZoomStep: handleZoomStep,
    onPanDeltaPx: handlePanDeltaPx,
    onPanStateChange: setIsPanning,
    enabled: target.candles.length >= 4,
  });

  const isPanned = zoomView.panMsAgo > 0;

  const sessionOpenPrice = useMemo(() => {
    if (typeof target.previousClosePrice === "number" && target.previousClosePrice > 0) {
      return target.previousClosePrice;
    }
    const last = target.candles[target.candles.length - 1];
    return last ? last.open : target.price;
  }, [target.previousClosePrice, target.candles, target.price]);

  const intradayCandles = useMemo(() => {
    return buildIntradaySessionCandles(
      target.symbol,
      target.currency,
      sessionOpenPrice,
      target.price,
      effectiveNowMs,
      effectiveNowMs - zoomView.panMsAgo,
      target.candles,
      zoomView.panMsAgo > 0
    );
  }, [
    target.symbol,
    target.currency,
    sessionOpenPrice,
    target.price,
    effectiveNowMs,
    zoomView.panMsAgo,
    target.candles,
  ]);

  const visibleCandles: StockCandlePoint[] = useMemo(() => {
    if (zoomView.tf === "1HR") {
      return intradayCandles.slice(
        -Math.min(zoomView.intradayBars, intradayCandles.length)
      );
    }

    return buildMultiDayStockCandles(
      target.candles,
      target.symbol,
      target.currency,
      sessionOpenPrice,
      target.price,
      effectiveNowMs,
      zoomView.horizonDays,
      zoomView.panMsAgo
    );
  }, [
    zoomView,
    intradayCandles,
    target.candles,
    target.symbol,
    target.currency,
    sessionOpenPrice,
    target.price,
    effectiveNowMs,
  ]);

  if (visibleCandles.length < 4) {
    return (
      <div className="editorial-card rounded-xl p-6 text-center text-[13px] text-[#666660]">
        Grafik candlestick belum tersedia.
      </div>
    );
  }

  const activeIdx =
    hoverIdx !== null && hoverIdx < visibleCandles.length
      ? hoverIdx
      : visibleCandles.length - 1;
  const activeCandle = visibleCandles[activeIdx];

  // Kanvas tunggal menyatu: Candle + MA + Volume di bawah + Sumbu Y di kanan
  const svgW = 740;
  const svgH = 314;
  const padL = 10;
  const padR = 76;
  const plotW = svgW - padL - padR;

  const plotTop = 14;
  const plotBottom = 282; // Ruang 32px untuk label waktu di bawah
  const plotH = plotBottom - plotTop;

  const priceVals: number[] = [];
  visibleCandles.forEach((c) => {
    priceVals.push(c.high, c.low);
    if (c.ma7 !== null) priceVals.push(c.ma7);
    if (c.ma20 !== null) priceVals.push(c.ma20);
  });
  const minP = Math.min(...priceVals);
  const maxP = Math.max(...priceVals);
  const rawSpan = maxP - minP || maxP * 0.02 || 1;
  const yMax = maxP + rawSpan * 0.08;
  const yMin = Math.max(0, minP - rawSpan * 0.24);
  const ySpan = yMax - yMin || 1;

  const maxVol = Math.max(...visibleCandles.map((c) => c.volume), 1);
  const volZoneH = plotH * 0.24;

  const stepX = plotW / visibleCandles.length;
  const bodyW = Math.max(3, stepX * 0.7);

  const xCenter = (idx: number) => padL + (idx + 0.5) * stepX;
  const yPrice = (val: number) =>
    plotTop + plotH - ((val - yMin) / ySpan) * plotH;

  const buildMaPath = (getter: (c: StockCandlePoint) => number | null) => {
    const pts: string[] = [];
    visibleCandles.forEach((c, idx) => {
      const v = getter(c);
      if (v === null) return;
      pts.push(
        `${pts.length === 0 ? "M" : "L"}${xCenter(idx).toFixed(1)},${yPrice(
          v
        ).toFixed(1)}`
      );
    });
    return pts.join(" ");
  };

  const ma7Path = buildMaPath((c) => c.ma7);
  const ma20Path = buildMaPath((c) => c.ma20);

  const stockAboveColor = "#15803D";
  const stockBelowColor = "#B91C1C";
  const baselinePrice = visibleCandles[0].open;
  const baselineGeo = buildBaselineAreaGeometry({
    values: visibleCandles.map((c) => c.close),
    xCenter,
    yPrice,
    baselineValue: baselinePrice,
  });
  const baselineY = baselineGeo.baselineY;

  const yTicks = [0.15, 0.35, 0.55, 0.75, 0.92].map((r) => yMin + r * ySpan);
  const liveY = yPrice(target.price);
  const liveColor =
    chartMode === "area"
      ? target.price >= baselinePrice
        ? stockAboveColor
        : stockBelowColor
      : target.changePct > 0.05
      ? stockAboveColor
      : target.changePct < -0.05
      ? stockBelowColor
      : "#1E3A5F";
  const activeDotColor =
    activeCandle.close >= baselinePrice ? stockAboveColor : stockBelowColor;

  // Pilih label sumbu X berjarak aman (>= 88px / 74px pada mode 1D jam) & tanpa duplikasi berdekatan
  const axisTicks = selectNonOverlappingTicks({
    totalCount: visibleCandles.length,
    xCenter,
    plotLeft: padL,
    plotWidth: plotW,
    minSpacingPx: tf === "1HR" ? 74 : 88,
    preferredPredicate:
      tf === "1HR" ? (idx) => idx % 4 === 0 : undefined,
  }).filter((tick, idx, arr) => {
    if (idx === 0) return true;
    const prevLbl = visibleCandles[arr[idx - 1].index]?.timeLabel;
    const curLbl = visibleCandles[tick.index]?.timeLabel;
    return curLbl !== prevLbl;
  });

  return (
    <div className="editorial-card overflow-hidden rounded-xl">
      {/* Header Chart Rapat */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] bg-[#F6F5F2]/70 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono-num rounded bg-[#141413] px-1.5 py-0.5 text-[11px] font-bold text-white">
            {target.symbol}
          </span>
          <span className="text-[13px] font-semibold text-[#141413]">
            {target.name}
          </span>
          <span className="font-mono-num text-[13px] font-semibold text-[#141413]">
            {formatChartVal(target.price, target.currency, true)}
          </span>
          <span
            className={`font-mono-num text-[12px] font-semibold ${
              target.changePct >= 0 ? "text-[#15803D]" : "text-[#B91C1C]"
            }`}
          >
            ({target.changePct >= 0 ? "+" : ""}
            {target.changePct.toFixed(2)}%)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Rentang waktu grafik"
            className="inline-flex items-center rounded-md border border-black/10 bg-white p-0.5"
          >
            {CHART_TIMEFRAMES.map((item) => {
              const active = tf === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  onClick={() => handleSelectTimeframe(item.id)}
                  className={`rounded px-2 py-0.5 font-mono-num text-[10.5px] font-semibold transition-colors duration-150 ${
                    active
                      ? "bg-[#141413] text-white"
                      : "text-[#666660] hover:text-[#141413]"
                  }`}
                >
                  {item.id}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Kontrol zoom grafik"
            className="inline-flex items-center rounded-md border border-black/10 bg-white p-0.5"
          >
            <button
              type="button"
              onClick={() => handleZoomStep("in", 1)}
              title="Perbesar grafik (Zoom In)"
              aria-label="Perbesar grafik"
              className="inline-flex h-5.5 w-5.5 items-center justify-center rounded text-[#666660] hover:bg-[#F7F6F3] hover:text-[#141413]"
            >
              <ZoomIn className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => handleZoomStep("out", 1)}
              title="Perkecil grafik (Zoom Out)"
              aria-label="Perkecil grafik"
              className="inline-flex h-5.5 w-5.5 items-center justify-center rounded text-[#666660] hover:bg-[#F7F6F3] hover:text-[#141413]"
            >
              <ZoomOut className="h-3 w-3" />
            </button>
          </div>

          <div
            role="group"
            aria-label="Mode tampilan grafik"
            className="inline-flex items-center rounded-md border border-black/10 bg-white p-0.5"
          >
            <button
              type="button"
              onClick={() => setChartMode("candlestick")}
              aria-pressed={chartMode === "candlestick"}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10.5px] font-semibold transition-colors duration-150 ${
                chartMode === "candlestick"
                  ? "bg-[#141413] text-white"
                  : "text-[#666660] hover:text-[#141413]"
              }`}
            >
              <CandlestickChart className="h-3 w-3" />
              Candle
            </button>
            <button
              type="button"
              onClick={() => setChartMode("area")}
              aria-pressed={chartMode === "area"}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10.5px] font-semibold transition-colors duration-150 ${
                chartMode === "area"
                  ? "bg-[#141413] text-white"
                  : "text-[#666660] hover:text-[#141413]"
              }`}
            >
              <Activity className="h-3 w-3" />
              Garis
            </button>
          </div>
        </div>
      </div>

      {/* Bar Readout OHLC Ringkas (menampilkan Tanggal + Jam penuh saat 1D) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] bg-white px-4 py-1.5 font-mono-num text-[11px]">
        <div className="flex flex-wrap items-center gap-3">
          <span
            suppressHydrationWarning
            className="whitespace-nowrap font-semibold text-[#141413]"
          >
            {activeCandle.fullDateLabel}
          </span>
          <span className="text-[#666660]">
            O:{" "}
            <strong className="text-[#141413]">
              {formatChartVal(activeCandle.open, target.currency)}
            </strong>
          </span>
          <span className="text-[#666660]">
            H:{" "}
            <strong className="text-[#15803D]">
              {formatChartVal(activeCandle.high, target.currency)}
            </strong>
          </span>
          <span className="text-[#666660]">
            L:{" "}
            <strong className="text-[#B91C1C]">
              {formatChartVal(activeCandle.low, target.currency)}
            </strong>
          </span>
          <span className="text-[#666660]">
            C:{" "}
            <strong className="text-[#141413]">
              {formatChartVal(activeCandle.close, target.currency)}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[10.5px]">
          <span className="text-[#2563EB]">
            MA7:{" "}
            {activeCandle.ma7 !== null
              ? formatChartVal(activeCandle.ma7, target.currency)
              : "—"}
          </span>
          <span className="text-[#1E3A5F]">
            MA20:{" "}
            {activeCandle.ma20 !== null
              ? formatChartVal(activeCandle.ma20, target.currency)
              : "—"}
          </span>
          {isPanned && (
            <button
              type="button"
              onClick={handleResetPan}
              className="inline-flex items-center gap-1 rounded border border-[#1E3A5F]/25 bg-[#1E3A5F]/10 px-2 py-0.5 font-sans text-[10.5px] font-semibold text-[#1E3A5F] hover:bg-[#1E3A5F]/15"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Kembali ke Terkini</span>
            </button>
          )}
        </div>
      </div>

      {/* Kanvas Menyatu Candlestick + Moving Average + Volume Overlay (Scroll, Pinch Zoom & Geser Kiri/Kanan) */}
      <div
        ref={chartWrapRef}
        style={{ touchAction: "none" }}
        className={`w-full bg-white px-2 pt-1 pb-2 ${
          isPanning ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="block h-auto w-full select-none"
          onMouseLeave={() => setHoverIdx(null)}
          role="img"
          aria-label={`Grafik ${
            chartMode === "area" ? "garis" : "candlestick"
          } dan volume ${target.symbol}`}
        >
          <defs>
            <linearGradient
              id={aboveGradId}
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1={plotTop}
              x2="0"
              y2={Math.max(plotTop + 1, baselineY)}
            >
              <stop offset="0%" stopColor={stockAboveColor} stopOpacity={0.24} />
              <stop offset="100%" stopColor={stockAboveColor} stopOpacity={0.06} />
            </linearGradient>
            <linearGradient
              id={belowGradId}
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1={Math.min(plotBottom - 1, baselineY)}
              x2="0"
              y2={plotBottom}
            >
              <stop offset="0%" stopColor={stockBelowColor} stopOpacity={0.06} />
              <stop offset="100%" stopColor={stockBelowColor} stopOpacity={0.24} />
            </linearGradient>
            <clipPath id={aboveClipId}>
              <rect
                x={padL - 2}
                y={plotTop - 4}
                width={plotW + 4}
                height={Math.max(0, baselineY - (plotTop - 4))}
              />
            </clipPath>
            <clipPath id={belowClipId}>
              <rect
                x={padL - 2}
                y={baselineY}
                width={plotW + 4}
                height={Math.max(0, plotBottom + 4 - baselineY)}
              />
            </clipPath>
          </defs>
          {/* Grid Halus & Sumbu Y Kanan */}
          {yTicks.map((tick, idx) => {
            const y = yPrice(tick);
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={y}
                  x2={svgW - padR}
                  y2={y}
                  stroke="rgba(20, 20, 19, 0.06)"
                  strokeWidth={1}
                />
                <text
                  x={svgW - padR + 6}
                  y={y + 3.5}
                  fill="#666660"
                  fontSize="9.5"
                  className="font-mono-num whitespace-nowrap"
                >
                  {formatChartVal(tick, target.currency)}
                </text>
              </g>
            );
          })}

          {/* Garis Sumbu Bawah */}
          <line
            x1={padL}
            y1={plotBottom}
            x2={svgW - padR}
            y2={plotBottom}
            stroke="rgba(20, 20, 19, 0.12)"
            strokeWidth={1}
          />

          {/* Crosshair Vertikal */}
          <line
            x1={xCenter(activeIdx)}
            y1={plotTop}
            x2={xCenter(activeIdx)}
            y2={plotBottom}
            stroke="rgba(30, 58, 95, 0.22)"
            strokeDasharray="3 3"
            strokeWidth={1}
          />

          {/* Histogram Volume Rapat di Bagian Bawah Kanvas yang Sama */}
          {visibleCandles.map((c, idx) => {
            const x = xCenter(idx);
            const isUp = c.close >= c.open;
            const color = isUp ? "#15803D" : "#B91C1C";
            const vH = Math.max(2, (c.volume / maxVol) * volZoneH);
            const vY = plotBottom - vH;
            return (
              <rect
                key={`v-${idx}`}
                x={x - bodyW / 2}
                y={vY}
                width={bodyW}
                height={vH}
                fill={color}
                fillOpacity={0.28}
              />
            );
          })}

          {/* Moving Average (MA-20 & MA-7) */}
          {ma20Path && (
            <path
              d={ma20Path}
              fill="none"
              stroke="#1E3A5F"
              strokeWidth={1.3}
              strokeDasharray="4 3"
              opacity={chartMode === "area" ? 0.45 : 0.75}
            />
          )}
          {ma7Path && (
            <path
              d={ma7Path}
              fill="none"
              stroke="#2563EB"
              strokeWidth={chartMode === "area" ? 1.2 : 1.6}
              strokeLinejoin="round"
              opacity={chartMode === "area" ? 0.5 : 1}
            />
          )}

          {/* Mode Candle (OHLC Rapat) atau Mode Garis (Line + Area) */}
          {chartMode === "candlestick" ? (
            visibleCandles.map((c, idx) => {
              const x = xCenter(idx);
              const isUp = c.close >= c.open;
              const color = isUp ? "#15803D" : "#B91C1C";

              const yHigh = yPrice(c.high);
              const yLow = yPrice(c.low);
              const yOpen = yPrice(c.open);
              const yClose = yPrice(c.close);
              const bodyTop = Math.min(yOpen, yClose);
              const bodyH = Math.max(1.8, Math.abs(yClose - yOpen));

              return (
                <g key={`c-${idx}`}>
                  <line
                    x1={x}
                    y1={yHigh}
                    x2={x}
                    y2={yLow}
                    stroke={color}
                    strokeWidth={1.25}
                  />
                  <rect
                    x={x - bodyW / 2}
                    y={bodyTop}
                    width={bodyW}
                    height={bodyH}
                    rx={0.8}
                    fill={color}
                  />
                </g>
              );
            })
          ) : (
            <>
              {/* Garis acuan baseline (harga pembukaan rentang aktif) */}
              <line
                x1={padL}
                y1={baselineY}
                x2={svgW - padR}
                y2={baselineY}
                stroke="rgba(20, 20, 19, 0.26)"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
              {/* Area & garis di ATAS acuan -> Hijau */}
              {baselineGeo.areaPath && (
                <path
                  d={baselineGeo.areaPath}
                  fill={`url(#${aboveGradId})`}
                  clipPath={`url(#${aboveClipId})`}
                />
              )}
              {baselineGeo.linePath && (
                <path
                  d={baselineGeo.linePath}
                  fill="none"
                  stroke={stockAboveColor}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  clipPath={`url(#${aboveClipId})`}
                />
              )}
              {/* Area & garis di BAWAH acuan -> Merah */}
              {baselineGeo.areaPath && (
                <path
                  d={baselineGeo.areaPath}
                  fill={`url(#${belowGradId})`}
                  clipPath={`url(#${belowClipId})`}
                />
              )}
              {baselineGeo.linePath && (
                <path
                  d={baselineGeo.linePath}
                  fill="none"
                  stroke={stockBelowColor}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  clipPath={`url(#${belowClipId})`}
                />
              )}
              <circle
                cx={xCenter(activeIdx)}
                cy={yPrice(activeCandle.close)}
                r={4}
                fill={activeDotColor}
                stroke="#FFFFFF"
                strokeWidth={1.6}
              />
            </>
          )}

          {/* Garis Harga Terkini Putus-Putus + Badge di Sumbu Kanan (tampil saat di ujung terkini) */}
          {!isPanned && (
            <>
              <line
                x1={padL}
                y1={liveY}
                x2={svgW - padR}
                y2={liveY}
                stroke={liveColor}
                strokeDasharray="4 3"
                strokeWidth={1.2}
              />
              <rect
                x={svgW - padR + 2}
                y={liveY - 9}
                width={71}
                height={18}
                rx={3}
                fill={liveColor}
              />
              <text
                x={svgW - padR + 37.5}
                y={liveY + 3.5}
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="9.5"
                fontWeight="600"
                className="font-mono-num whitespace-nowrap"
              >
                {formatChartVal(target.price, target.currency)}
              </text>
            </>
          )}

          {/* Label Waktu Bawah Anti-Tumpang Tindih */}
          {axisTicks.map((tick) => (
            <g key={`xt-${tick.index}`}>
              <line
                x1={tick.x}
                x2={tick.x}
                y1={plotBottom}
                y2={plotBottom + 4}
                stroke="rgba(20, 20, 19, 0.2)"
                strokeWidth={1}
              />
              <text
                x={tick.x}
                y={svgH - 9}
                textAnchor={tick.anchor}
                fill="#666660"
                fontSize="9.5"
                suppressHydrationWarning
                className="font-mono-num whitespace-nowrap"
              >
                {visibleCandles[tick.index]?.timeLabel ?? ""}
              </text>
            </g>
          ))}

          {/* Layer Hitbox Hover */}
          {visibleCandles.map((_, idx) => (
            <rect
              key={`hb-${idx}`}
              x={padL + idx * stepX}
              y={plotTop}
              width={stepX}
              height={plotBottom - plotTop}
              fill="transparent"
              className={isPanning ? "cursor-grabbing" : "cursor-grab"}
              onMouseEnter={() => {
                if (!isPanning) setHoverIdx(idx);
              }}
              onClick={() => {
                if (!isPanning) setHoverIdx(idx);
              }}
            />
          ))}
        </svg>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 px-2 text-[10.5px] text-[#666660]">
          <span>
            Geser kiri/kanan (drag klik kiri atau 1 jari) untuk melihat riwayat • Scroll/cubit untuk zoom
          </span>
          <span suppressHydrationWarning className="font-mono-num">
            {tf === "1HR"
              ? `Resolusi: Intraday (${tzLabel})`
              : tf === "Maks"
              ? `Rentang: Maks (${visibleCandles.length} bar • ${tzLabel})`
              : `Rentang: ${tf} (${visibleCandles.length} bar • ${tzLabel})`}
          </span>
        </div>
      </div>
    </div>
  );
}
