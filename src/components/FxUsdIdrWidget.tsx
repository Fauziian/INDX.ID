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
  ChevronDown,
  ChevronUp,
  DollarSign,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  FxCandlePoint,
  FxChartMode,
  FxTimeframeId,
  FxUsdIdrSnapshot,
} from "@/types/fx";
import {
  FX_HISTORY_START_MS,
  buildFxWindowSeries,
  getFxStepMs,
} from "@/lib/engine/fx-usdidr-engine";
import { selectNonOverlappingTicks } from "@/lib/charts/axis-ticks";
import { buildBaselineAreaGeometry } from "@/lib/charts/baseline-area";
import { useChartZoomGesture } from "@/lib/charts/useChartZoomGesture";
import {
  formatLocalDateTimeWithTz,
  formatLocalHHmm,
  formatLocalShortDate,
  getLocalTimezoneLabel,
} from "@/lib/time/local-clock";

interface FxUsdIdrWidgetProps {
  fx: FxUsdIdrSnapshot;
}

const FX_TIMEFRAMES: FxTimeframeId[] = [
  "1HR",
  "5HR",
  "1BLN",
  "1THN",
  "5THN",
  "Maks",
];

function formatFxNum(val: number): string {
  return val.toLocaleString("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

interface FxZoomView {
  tf: FxTimeframeId;
  barCount: number;
  panMsAgo: number;
}

export function FxUsdIdrWidget({ fx }: FxUsdIdrWidgetProps) {
  const uid = useId().replace(/:/g, "");
  const fxAboveGradId = `fxAboveGrad-${uid}`;
  const fxBelowGradId = `fxBelowGrad-${uid}`;
  const fxAboveClipId = `fxAboveClip-${uid}`;
  const fxBelowClipId = `fxBelowClip-${uid}`;
  const [expanded, setExpanded] = useState(true);
  const [isPanning, setIsPanning] = useState(false);
  const [zoomView, setZoomView] = useState<FxZoomView>(() => ({
    tf: "1BLN",
    barCount: (fx.seriesByTimeframe["1BLN"] ?? []).length || 48,
    panMsAgo: 0,
  }));
  const [mode, setMode] = useState<FxChartMode>("candlestick");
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
  }, [fx.rate, fx.lastUpdatedAt]);

  const effectiveNowMs = useMemo(() => {
    if (clientNowMs !== null) return clientNowMs;
    const parsed = Date.parse(fx.lastUpdatedAt);
    return Number.isNaN(parsed) ? Date.now() : parsed;
  }, [clientNowMs, fx.lastUpdatedAt]);

  const tzLabel = useMemo(
    () => getLocalTimezoneLabel(new Date(effectiveNowMs)),
    [effectiveNowMs]
  );

  const tf = zoomView.tf;

  const handleSelectTimeframe = useCallback(
    (id: FxTimeframeId) => {
      changeSourceRef.current = "button";
      setHoverIdx(null);
      const len = (fx.seriesByTimeframe[id] ?? []).length || 48;
      setZoomView({ tf: id, barCount: len, panMsAgo: 0 });
    },
    [fx.seriesByTimeframe]
  );

  const handleResetPan = useCallback(() => {
    setHoverIdx(null);
    setZoomView((prev) => ({ ...prev, panMsAgo: 0 }));
  }, []);

  const handlePanDeltaPx = useCallback(
    (deltaPx: number, containerWidthPx: number) => {
      setHoverIdx(null);
      setZoomView((prev) => {
        const stepMs = getFxStepMs(prev.tf);
        const visibleSpanMs = Math.max(stepMs * 6, (prev.barCount - 1) * stepMs);
        const maxPanMsAgo = Math.max(
          0,
          effectiveNowMs - FX_HISTORY_START_MS - visibleSpanMs
        );
        if (maxPanMsAgo <= 0) {
          return prev.panMsAgo === 0 ? prev : { ...prev, panMsAgo: 0 };
        }
        // Geser kanan (deltaPx > 0) = lihat riwayat masa lalu; geser kiri = maju ke terkini
        const shiftMs =
          (deltaPx / Math.max(220, containerWidthPx)) * visibleSpanMs * 1.1;
        const nextPan = Math.max(
          0,
          Math.min(maxPanMsAgo, prev.panMsAgo + shiftMs)
        );
        return { ...prev, panMsAgo: nextPan < stepMs * 0.15 ? 0 : nextPan };
      });
    },
    [effectiveNowMs]
  );

  const handleZoomStep = useCallback(
    (direction: "in" | "out", steps: number) => {
      changeSourceRef.current = "gesture";
      setHoverIdx(null);
      setZoomView((prev) => {
        let next = prev;
        for (let s = 0; s < steps; s++) {
          const curIdx = FX_TIMEFRAMES.indexOf(next.tf);
          const curSeriesLen = (fx.seriesByTimeframe[next.tf] ?? []).length || 48;

          if (direction === "in") {
            const step = Math.max(4, Math.round(next.barCount * 0.17));
            const reduced = next.barCount - step;
            const threshold = Math.max(18, Math.round(curSeriesLen * 0.56));
            if (reduced < threshold && curIdx > 0) {
              const finerTf = FX_TIMEFRAMES[curIdx - 1];
              const finerLen = (fx.seriesByTimeframe[finerTf] ?? []).length || 42;
              next = { ...next, tf: finerTf, barCount: finerLen };
            } else {
              next = {
                ...next,
                barCount: Math.max(14, reduced),
              };
            }
          } else {
            const step = Math.max(4, Math.round(next.barCount * 0.2));
            const widened = next.barCount + step;
            if (widened > curSeriesLen && curIdx < FX_TIMEFRAMES.length - 1) {
              const widerTf = FX_TIMEFRAMES[curIdx + 1];
              const widerLen = (fx.seriesByTimeframe[widerTf] ?? []).length || 72;
              next = {
                ...next,
                tf: widerTf,
                barCount: Math.min(
                  widerLen,
                  Math.max(24, Math.round(widerLen * 0.68))
                ),
              };
            } else {
              next = {
                ...next,
                barCount: Math.min(curSeriesLen, widened),
              };
            }
          }

          // Pastikan panMsAgo tetap berada dalam batas riwayat untuk tf & barCount baru
          const nextStepMs = getFxStepMs(next.tf);
          const nextSpanMs = Math.max(nextStepMs * 6, (next.barCount - 1) * nextStepMs);
          const nextMaxPan = Math.max(
            0,
            effectiveNowMs - FX_HISTORY_START_MS - nextSpanMs
          );
          if (next.panMsAgo > nextMaxPan) {
            next = { ...next, panMsAgo: nextMaxPan };
          }
        }
        return next;
      });
    },
    [fx.seriesByTimeframe, effectiveNowMs]
  );

  const fxChartWrapRef = useChartZoomGesture<HTMLDivElement>({
    onZoomStep: handleZoomStep,
    onPanDeltaPx: handlePanDeltaPx,
    onPanStateChange: setIsPanning,
    enabled: expanded,
  });

  const isPanned = zoomView.panMsAgo > 0;

  const candles: FxCandlePoint[] = useMemo(() => {
    if (zoomView.panMsAgo > 0) {
      return buildFxWindowSeries({
        tf: zoomView.tf,
        barCount: zoomView.barCount,
        windowEndMs: Math.max(
          FX_HISTORY_START_MS,
          effectiveNowMs - zoomView.panMsAgo
        ),
        liveRate: fx.rate,
        dayOpen: fx.dayOpen,
        nowMs: effectiveNowMs,
      });
    }

    const base = fx.seriesByTimeframe[zoomView.tf] ?? [];
    if (base.length === 0) return [];
    const sliced = base.slice(-Math.min(zoomView.barCount, base.length));

    return sliced.map((c, idx) => {
      const isLast = idx === sliced.length - 1;
      const remaining = sliced.length - 1 - idx;

      let nextIso = c.isoDate;
      let nextLabel = c.label;

      if (zoomView.tf === "1HR") {
        const ptMs = effectiveNowMs - remaining * 15 * 60_000;
        nextIso = new Date(ptMs).toISOString();
        nextLabel = formatLocalHHmm(ptMs);
      } else if (zoomView.tf === "5HR") {
        const ptMs = effectiveNowMs - remaining * 3 * 3600_000;
        nextIso = new Date(ptMs).toISOString();
        nextLabel = formatLocalShortDate(ptMs);
      } else if (zoomView.tf === "1BLN") {
        const parsed = Date.parse(c.isoDate);
        if (!Number.isNaN(parsed)) {
          nextLabel = formatLocalShortDate(parsed);
        }
      }

      if (!isLast) {
        return { ...c, isoDate: nextIso, label: nextLabel };
      }
      return {
        ...c,
        isoDate: nextIso,
        label: nextLabel,
        close: fx.rate,
        high: Math.max(c.high, fx.rate),
        low: Math.min(c.low, fx.rate),
      };
    });
  }, [fx.seriesByTimeframe, fx.rate, fx.dayOpen, zoomView, effectiveNowMs]);

  const activeIdx =
    hoverIdx !== null && hoverIdx < candles.length
      ? hoverIdx
      : candles.length - 1;
  const activeCandle = candles[activeIdx];

  // Aturan warna sudut pandang Rupiah:
  // USD/IDR NAIK (Rupiah melemah) = MERAH (#B91C1C / #DC2626)
  // USD/IDR TURUN (Rupiah menguat) = HIJAU (#15803D / #16A34A)
  // USD/IDR STABIL (0,00%) = ABU-ABU NETRAL (#666660)
  const isUsdUp = fx.changePoints > 0.05;
  const isUsdDown = fx.changePoints < -0.05;

  const badgeCls = isUsdUp
    ? "border-[#B91C1C]/25 bg-[#B91C1C]/10 text-[#B91C1C]"
    : isUsdDown
    ? "border-[#15803D]/25 bg-[#15803D]/10 text-[#15803D]"
    : "border-black/15 bg-[#F7F6F3] text-[#666660]";

  const changeColor = isUsdUp
    ? "text-[#B91C1C]"
    : isUsdDown
    ? "text-[#15803D]"
    : "text-[#666660]";

  const flashCls =
    fx.tickDirection === "up"
      ? "animate-tick-up"
      : fx.tickDirection === "down"
      ? "animate-tick-down"
      : "";

  // Layout SVG Chart USD/IDR
  const svgW = 820;
  const svgH = 264;
  const padL = 10;
  const padR = 78;
  const plotW = svgW - padL - padR;
  const plotTop = 14;
  const plotBottom = 236;
  const plotH = plotBottom - plotTop;

  const priceVals = candles.flatMap((c) => [c.high, c.low]);
  const rawMin = priceVals.length > 0 ? Math.min(...priceVals) : fx.rate - 100;
  const rawMax = priceVals.length > 0 ? Math.max(...priceVals) : fx.rate + 100;
  const span = rawMax - rawMin || 50;
  const yMax = rawMax + span * 0.08;
  const yMin = Math.max(0, rawMin - span * 0.08);
  const ySpan = yMax - yMin || 1;

  const stepX = candles.length > 0 ? plotW / candles.length : 10;
  const bodyW = Math.max(3, stepX * 0.68);
  const xCenter = (idx: number) => padL + (idx + 0.5) * stepX;
  const yPrice = (val: number) =>
    plotTop + plotH - ((val - yMin) / ySpan) * plotH;

  const yLevels = Array.from({ length: 6 }, (_, i) => {
    const ratio = i / 5;
    const val = yMax - ratio * ySpan;
    return { val, y: plotTop + ratio * plotH };
  });

  const liveY = yPrice(fx.rate);
  const liveBadgeColor = isUsdUp
    ? "#B91C1C"
    : isUsdDown
    ? "#15803D"
    : "#666660";

  const axisTicks = selectNonOverlappingTicks({
    totalCount: candles.length,
    xCenter,
    plotLeft: padL,
    plotWidth: plotW,
    minSpacingPx: tf === "1HR" ? 76 : 92,
  }).filter((tick, idx, arr) => {
    if (idx === 0) return true;
    const prevLbl = candles[arr[idx - 1].index]?.label;
    const curLbl = candles[tick.index]?.label;
    return curLbl !== prevLbl;
  });

  // Sudut pandang Rupiah pada mode Garis:
  // USD/IDR di ATAS acuan (Rupiah melemah) = MERAH (#B91C1C)
  // USD/IDR di BAWAH acuan (Rupiah menguat) = HIJAU (#15803D)
  const fxAboveColor = "#B91C1C";
  const fxBelowColor = "#15803D";
  const baselinePrice = candles.length > 0 ? candles[0].open : fx.rate;
  const baselineGeo = useMemo(
    () =>
      buildBaselineAreaGeometry({
        values: candles.map((c) => c.close),
        xCenter,
        yPrice,
        baselineValue: baselinePrice,
      }),
    [candles, stepX, yMin, ySpan, baselinePrice]
  );
  const baselineY = baselineGeo.baselineY;
  const activeDotColor =
    activeCandle && activeCandle.close >= baselinePrice
      ? fxAboveColor
      : fxBelowColor;

  return (
    <section
      aria-label="Kurs Real-Time Dolar AS ke Rupiah (USD/IDR)"
      className="mx-auto max-w-[1360px] px-4 pt-4 sm:px-6 lg:px-8"
    >
      <div className="editorial-card overflow-hidden rounded-xl">
        {/* Baris Header Kurs USD/IDR Real-Time */}
        <div className="flex flex-col justify-between gap-3 border-b border-black/[0.06] bg-white px-5 py-4 lg:flex-row lg:items-center">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="tactile-pill inline-flex items-center gap-1 rounded bg-[#141413] px-2 py-0.5 font-mono-num text-[11px] font-bold text-white">
                <DollarSign className="h-3 w-3" />
                USD/IDR
              </span>
              <span className="text-[13.5px] font-semibold text-[#141413]">
                {fx.pairLabel}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeCls}`}
              >
                {fx.plainStatusLabel}
              </span>
            </div>

            <div
              key={`fx-${fx.rate}`}
              className={`flex flex-wrap items-baseline gap-3 -mx-1 rounded-lg px-1 py-0.5 ${flashCls}`}
            >
              <span className="font-mono-num text-[26px] font-semibold tracking-tight text-[#141413]">
                Rp {formatFxNum(fx.rate)}
              </span>
              <span
                className={`font-mono-num text-[13.5px] font-semibold ${changeColor}`}
              >
                {fx.changePoints >= 0 ? "+" : ""}
                {formatFxNum(fx.changePoints)} ({fx.changePct >= 0 ? "+" : ""}
                {fx.changePct.toFixed(2)}%)
              </span>
              <span className="hidden font-mono-num text-[11.5px] text-[#666660] sm:inline">
                O: {formatFxNum(fx.dayOpen)} • T: {formatFxNum(fx.dayHigh)} • R:{" "}
                {formatFxNum(fx.dayLow)}
              </span>
            </div>

            <p className="text-[12.5px] text-[#666660]">
              {fx.plainExplanation}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-black/15 bg-[#F7F6F3] px-3 text-[12px] font-semibold text-[#141413] transition-colors hover:border-[#1E3A5F] hover:text-[#1E3A5F]"
            >
              <CandlestickChart className="h-3.5 w-3.5" />
              <span>{expanded ? "Tutup Grafik Kurs" : "Lihat Grafik USD/IDR"}</span>
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Kanvas Grafik Kurs USD/IDR */}
        {expanded && candles.length > 0 && (
          <div className="bg-[#FAF9F6] p-3.5 sm:p-4">
            <div className="overflow-hidden rounded-lg border border-black/[0.06] bg-white">
              {/* Baris Kontrol Rentang Waktu, Zoom & Mode di Kanan (Seragam dengan Grafik IHSG/Saham) */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] bg-[#F6F5F2]/70 px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="font-mono-num rounded bg-[#141413] px-1.5 py-0.5 text-[10.5px] font-bold text-white">
                    USD/IDR
                  </span>
                  <span className="font-semibold text-[#141413]">
                    Grafik Kurs
                  </span>
                  <span className="font-mono-num font-semibold text-[#141413]">
                    {formatFxNum(fx.rate)}
                  </span>
                  <span className={`font-mono-num font-semibold ${changeColor}`}>
                    ({fx.changePct >= 0 ? "+" : ""}
                    {fx.changePct.toFixed(2).replace(".", ",")}%)
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div
                    role="group"
                    aria-label="Rentang waktu grafik kurs"
                    className="inline-flex flex-wrap items-center rounded-md border border-black/10 bg-white p-0.5"
                  >
                    {FX_TIMEFRAMES.map((id) => {
                      const active = tf === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => handleSelectTimeframe(id)}
                          className={`font-mono-num rounded px-2 py-0.5 text-[10.5px] font-semibold transition-colors duration-150 ${
                            active
                              ? "bg-[#141413] text-white"
                              : "text-[#666660] hover:text-[#141413]"
                          }`}
                        >
                          {id}
                        </button>
                      );
                    })}
                  </div>

                  <div
                    role="group"
                    aria-label="Kontrol zoom grafik kurs"
                    className="inline-flex items-center rounded-md border border-black/10 bg-white p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleZoomStep("in", 1)}
                      title="Perbesar grafik kurs (Zoom In)"
                      aria-label="Perbesar grafik kurs"
                      className="inline-flex h-5.5 w-5.5 items-center justify-center rounded text-[#666660] hover:bg-[#F7F6F3] hover:text-[#141413]"
                    >
                      <ZoomIn className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleZoomStep("out", 1)}
                      title="Perkecil grafik kurs (Zoom Out)"
                      aria-label="Perkecil grafik kurs"
                      className="inline-flex h-5.5 w-5.5 items-center justify-center rounded text-[#666660] hover:bg-[#F7F6F3] hover:text-[#141413]"
                    >
                      <ZoomOut className="h-3 w-3" />
                    </button>
                  </div>

                  <div
                    role="group"
                    aria-label="Mode tampilan grafik kurs"
                    className="inline-flex items-center rounded-md border border-black/10 bg-white p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setMode("candlestick")}
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10.5px] font-semibold transition-colors duration-150 ${
                        mode === "candlestick"
                          ? "bg-[#141413] text-white"
                          : "text-[#666660] hover:text-[#141413]"
                      }`}
                    >
                      <CandlestickChart className="h-3 w-3" />
                      <span>Candle</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("area")}
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10.5px] font-semibold transition-colors duration-150 ${
                        mode === "area"
                          ? "bg-[#141413] text-white"
                          : "text-[#666660] hover:text-[#141413]"
                      }`}
                    >
                      <Activity className="h-3 w-3" />
                      <span>Garis</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Bar Readout OHLC di Dalam Kartu Grafik (Tepat di Atas Kanvas Chart) */}
              {activeCandle && (
                <div className="font-mono-num flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] bg-white px-4 py-1.5 text-[11px] text-[#666660]">
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      suppressHydrationWarning
                      className="whitespace-nowrap font-semibold text-[#141413]"
                    >
                      {tf === "1HR" || tf === "5HR"
                        ? formatLocalDateTimeWithTz(
                            Date.parse(activeCandle.isoDate) || effectiveNowMs
                          )
                        : tf === "Maks"
                        ? (() => {
                            const ms = Date.parse(activeCandle.isoDate);
                            if (Number.isNaN(ms)) return `${activeCandle.label} (${tzLabel})`;
                            const d = new Date(ms);
                            const months = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
                            return `${months[d.getMonth()] ?? "Des"} ${d.getFullYear()} (${tzLabel})`;
                          })()
                        : `${activeCandle.label} (${tzLabel})`}
                    </span>
                    <span>
                      O:{" "}
                      <strong className="text-[#141413]">
                        {formatFxNum(activeCandle.open)}
                      </strong>
                    </span>
                    <span>
                      T:{" "}
                      <strong className="text-[#141413]">
                        {formatFxNum(activeCandle.high)}
                      </strong>
                    </span>
                    <span>
                      R:{" "}
                      <strong className="text-[#141413]">
                        {formatFxNum(activeCandle.low)}
                      </strong>
                    </span>
                    <span>
                      C:{" "}
                      <strong className="text-[#141413]">
                        {formatFxNum(activeCandle.close)}
                      </strong>
                    </span>
                  </div>
                  {isPanned && (
                    <button
                      type="button"
                      onClick={handleResetPan}
                      className="inline-flex items-center gap-1 rounded border border-[#1E3A5F]/25 bg-[#1E3A5F]/10 px-2 py-0.5 text-[10.5px] font-semibold text-[#1E3A5F] hover:bg-[#1E3A5F]/15"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Kembali ke Terkini</span>
                    </button>
                  )}
                </div>
              )}

              {/* SVG Grafik USD/IDR Menyatu dengan Sumbu Y Kanan (Scroll, Pinch Zoom & Geser Kiri/Kanan) */}
              <div
                ref={fxChartWrapRef}
                style={{ touchAction: "none" }}
                className={`bg-white px-2 pt-1 pb-2 ${
                  isPanning ? "cursor-grabbing" : "cursor-grab"
                }`}
              >
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="h-auto w-full select-none"
                role="img"
                aria-label="Grafik pergerakan kurs USD/IDR"
                onMouseLeave={() => setHoverIdx(null)}
              >
                <defs>
                  <linearGradient
                    id={fxAboveGradId}
                    gradientUnits="userSpaceOnUse"
                    x1="0"
                    y1={plotTop}
                    x2="0"
                    y2={Math.max(plotTop + 1, baselineY)}
                  >
                    <stop offset="0%" stopColor={fxAboveColor} stopOpacity="0.24" />
                    <stop offset="100%" stopColor={fxAboveColor} stopOpacity="0.06" />
                  </linearGradient>
                  <linearGradient
                    id={fxBelowGradId}
                    gradientUnits="userSpaceOnUse"
                    x1="0"
                    y1={Math.min(plotBottom - 1, baselineY)}
                    x2="0"
                    y2={plotBottom}
                  >
                    <stop offset="0%" stopColor={fxBelowColor} stopOpacity="0.06" />
                    <stop offset="100%" stopColor={fxBelowColor} stopOpacity="0.24" />
                  </linearGradient>
                  <clipPath id={fxAboveClipId}>
                    <rect
                      x={padL - 2}
                      y={plotTop - 4}
                      width={plotW + 4}
                      height={Math.max(0, baselineY - (plotTop - 4))}
                    />
                  </clipPath>
                  <clipPath id={fxBelowClipId}>
                    <rect
                      x={padL - 2}
                      y={baselineY}
                      width={plotW + 4}
                      height={Math.max(0, plotBottom + 4 - baselineY)}
                    />
                  </clipPath>
                </defs>

                {/* Gridlines horizontal + Sumbu Harga Kanan */}
                {yLevels.map((lvl, idx) => (
                  <g key={idx}>
                    <line
                      x1={padL}
                      x2={padL + plotW}
                      y1={lvl.y}
                      y2={lvl.y}
                      stroke="#141413"
                      strokeOpacity="0.06"
                      strokeWidth="1"
                    />
                    <text
                      x={padL + plotW + 8}
                      y={lvl.y + 3.5}
                      fontSize="10"
                      fontFamily="var(--font-jetbrains)"
                      fill="#666660"
                    >
                      {formatFxNum(lvl.val)}
                    </text>
                  </g>
                ))}

                {/* Garis vertikal halus pada posisi label waktu */}
                {axisTicks.map((tick) => (
                  <line
                    key={`vx-${tick.index}`}
                    x1={tick.x}
                    x2={tick.x}
                    y1={plotTop}
                    y2={plotBottom}
                    stroke="#141413"
                    strokeOpacity="0.04"
                    strokeWidth="1"
                  />
                ))}

                {/* Isi Grafik: Candlestick atau Garis & Area */}
                {mode === "candlestick" ? (
                  candles.map((c, idx) => {
                    const cx = xCenter(idx);
                    const yHigh = yPrice(c.high);
                    const yLow = yPrice(c.low);
                    const yOpen = yPrice(c.open);
                    const yClose = yPrice(c.close);
                    const diff = c.close - c.open;
                    // Sudut pandang Rupiah: USD/IDR naik = Merah, turun = Hijau, datar = Abu-abu
                    const color =
                      diff > 0.05
                        ? "#DC2626"
                        : diff < -0.05
                        ? "#16A34A"
                        : "#666660";
                    const topBody = Math.min(yOpen, yClose);
                    const hBody = Math.max(2, Math.abs(yClose - yOpen));

                    return (
                      <g key={`${c.isoDate}-${idx}`}>
                        {hoverIdx === idx && (
                          <rect
                            x={cx - stepX / 2}
                            y={plotTop}
                            width={stepX}
                            height={plotH}
                            fill="#1E3A5F"
                            fillOpacity="0.06"
                          />
                        )}
                        <line
                          x1={cx}
                          x2={cx}
                          y1={yHigh}
                          y2={yLow}
                          stroke={color}
                          strokeWidth="1.25"
                        />
                        <rect
                          x={cx - bodyW / 2}
                          y={topBody}
                          width={bodyW}
                          height={hBody}
                          rx="0.7"
                          fill={color}
                        />
                      </g>
                    );
                  })
                ) : (
                  <>
                    {/* Garis acuan baseline USD/IDR (kurs pembukaan rentang aktif) */}
                    <line
                      x1={padL}
                      x2={padL + plotW}
                      y1={baselineY}
                      y2={baselineY}
                      stroke="rgba(20, 20, 19, 0.26)"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                    {/* USD/IDR di ATAS acuan (Rupiah melemah) -> Merah */}
                    {baselineGeo.areaPath && (
                      <path
                        d={baselineGeo.areaPath}
                        fill={`url(#${fxAboveGradId})`}
                        clipPath={`url(#${fxAboveClipId})`}
                      />
                    )}
                    {baselineGeo.linePath && (
                      <path
                        d={baselineGeo.linePath}
                        fill="none"
                        stroke={fxAboveColor}
                        strokeWidth="2"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        clipPath={`url(#${fxAboveClipId})`}
                      />
                    )}
                    {/* USD/IDR di BAWAH acuan (Rupiah menguat) -> Hijau */}
                    {baselineGeo.areaPath && (
                      <path
                        d={baselineGeo.areaPath}
                        fill={`url(#${fxBelowGradId})`}
                        clipPath={`url(#${fxBelowClipId})`}
                      />
                    )}
                    {baselineGeo.linePath && (
                      <path
                        d={baselineGeo.linePath}
                        fill="none"
                        stroke={fxBelowColor}
                        strokeWidth="2"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        clipPath={`url(#${fxBelowClipId})`}
                      />
                    )}
                    {activeCandle && (
                      <circle
                        cx={xCenter(activeIdx)}
                        cy={yPrice(activeCandle.close)}
                        r="4"
                        fill={activeDotColor}
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    )}
                  </>
                )}

                {/* Garis Kurs Terkini Putus-Putus + Badge di Sumbu Kanan (tampil saat di ujung terkini) */}
                {!isPanned && liveY >= plotTop - 4 && liveY <= plotBottom + 4 && (
                  <g>
                    <line
                      x1={padL}
                      x2={padL + plotW}
                      y1={liveY}
                      y2={liveY}
                      stroke={liveBadgeColor}
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                    />
                    <rect
                      x={padL + plotW + 3}
                      y={liveY - 9}
                      width={72}
                      height={18}
                      rx="3"
                      fill={liveBadgeColor}
                    />
                    <text
                      x={padL + plotW + 39}
                      y={liveY + 3.5}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="var(--font-jetbrains)"
                      fill="#FFFFFF"
                    >
                      {formatFxNum(fx.rate)}
                    </text>
                  </g>
                )}

                {/* Label Bulan / Waktu Sumbu X Anti-Tumpang Tindih */}
                {axisTicks.map((tick) => (
                  <g key={`fx-lbl-${tick.index}`}>
                    <line
                      x1={tick.x}
                      x2={tick.x}
                      y1={plotBottom}
                      y2={plotBottom + 4}
                      stroke="#141413"
                      strokeOpacity="0.2"
                      strokeWidth="1"
                    />
                    <text
                      x={tick.x}
                      y={plotBottom + 16}
                      textAnchor={tick.anchor}
                      fontSize="10"
                      fontFamily="var(--font-jetbrains)"
                      suppressHydrationWarning
                      className="whitespace-nowrap"
                      fill="#666660"
                    >
                      {candles[tick.index]?.label ?? ""}
                    </text>
                  </g>
                ))}

                {/* Layer Hitbox Hover */}
                {candles.map((_, idx) => (
                  <rect
                    key={`fx-hb-${idx}`}
                    x={padL + idx * stepX}
                    y={plotTop}
                    width={stepX}
                    height={plotH}
                    fill="transparent"
                    className={isPanning ? "cursor-grabbing" : "cursor-grab"}
                    onMouseEnter={() => {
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
                      ? `Rentang: Maks sejak Jan 1991 (${candles.length} bar • ${tzLabel})`
                      : `Rentang: ${tf} (${candles.length} bar • ${tzLabel})`}
                  </span>
              </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
