"use client";

import React, { useState } from "react";
import { CandlestickChart, ChevronDown, ChevronUp } from "lucide-react";
import {
  IhsgIndexSnapshot,
  StockMarketCounts,
  StockMarketId,
} from "@/types/stock";
import { StockTradingChart } from "./StockTradingChart";

interface StockRadarSummaryCardsProps {
  market: StockMarketId;
  marketLabel: string;
  ihsg: IhsgIndexSnapshot;
  counts: StockMarketCounts;
}

export function StockRadarSummaryCards({
  market,
  marketLabel,
  ihsg,
  counts,
}: StockRadarSummaryCardsProps) {
  // IHSG langsung terbuka di halaman tanpa harus menekan tombol tersembunyi dulu
  const [chartExpanded, setChartExpanded] = useState(true);

  const isUp = ihsg.changePct > 0.05;
  const isDown = ihsg.changePct < -0.05;
  const ihsgColor = isUp
    ? "text-[#15803D]"
    : isDown
    ? "text-[#B91C1C]"
    : "text-[#1E3A5F]";

  const ihsgBadgeCls =
    ihsg.trendLabel === "Pasar Menguat"
      ? "border-[#15803D]/25 bg-[#15803D]/10 text-[#15803D]"
      : ihsg.trendLabel === "Tekanan Pasar"
      ? "border-[#B91C1C]/25 bg-[#B91C1C]/10 text-[#B91C1C]"
      : "border-[#1E3A5F]/25 bg-[#1E3A5F]/10 text-[#1E3A5F]";

  const flashCls =
    ihsg.tickDirection === "up"
      ? "animate-tick-up"
      : ihsg.tickDirection === "down"
      ? "animate-tick-down"
      : "";

  return (
    <section
      aria-label="Ringkasan Pasar Saham dan IHSG"
      className="mx-auto max-w-[1360px] px-4 pt-6 sm:px-6 lg:px-8"
    >
      {market === "idx" ? (
        <div className="editorial-card overflow-hidden rounded-xl">
          {/* Header IHSG + Ringkasan Saham Naik, Stabil, Turun */}
          <div className="flex flex-col justify-between gap-4 border-b border-black/[0.06] bg-white px-5 py-5 md:flex-row md:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="tactile-pill font-mono-num rounded bg-[#141413] px-2.5 py-0.5 text-[11px] font-bold text-white">
                  IHSG • ^JKSE (Indeks Harga Saham Gabungan)
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${ihsgBadgeCls}`}
                >
                  {ihsg.trendLabel}
                </span>
              </div>

              <div
                key={`ihsg-${ihsg.value}`}
                className={`flex flex-wrap items-baseline gap-3 -mx-1 rounded-lg px-1 py-0.5 ${flashCls}`}
              >
                <span className="font-mono-num text-[30px] font-semibold tracking-tight text-[#141413]">
                  {ihsg.value.toLocaleString("id-ID", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                <span
                  className={`font-mono-num text-[14.5px] font-semibold ${ihsgColor}`}
                >
                  {ihsg.changePoints >= 0 ? "+" : ""}
                  {ihsg.changePoints.toLocaleString("id-ID", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  ({ihsg.changePct >= 0 ? "+" : ""}
                  {ihsg.changePct.toFixed(2)}%)
                </span>
              </div>

              <p className="text-[13px] text-[#666660]">{ihsg.plainSummary}</p>
            </div>

            <div className="flex flex-col items-start gap-2.5 md:items-end">
              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                <span className="rounded-md border border-[#15803D]/20 bg-[#15803D]/[0.06] px-2.5 py-1 font-medium text-[#15803D]">
                  <strong className="font-mono-num">{counts.gainers}</strong>{" "}
                  Naik
                </span>
                <span className="rounded-md border border-[#1E3A5F]/20 bg-[#1E3A5F]/[0.06] px-2.5 py-1 font-medium text-[#1E3A5F]">
                  <strong className="font-mono-num">{counts.stable}</strong>{" "}
                  Stabil
                </span>
                <span className="rounded-md border border-[#B91C1C]/20 bg-[#B91C1C]/[0.06] px-2.5 py-1 font-medium text-[#B91C1C]">
                  <strong className="font-mono-num">{counts.losersAlert}</strong>{" "}
                  Turun Tajam
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[12px] text-[#666660]">
                  Aksi:{" "}
                  <strong className="text-[#15803D]">{counts.buyCount}</strong>{" "}
                  Akumulasi •{" "}
                  <strong className="text-[#1E3A5F]">{counts.holdCount}</strong>{" "}
                  Pantau / Hold •{" "}
                  <strong className="text-[#B91C1C]">{counts.sellCount}</strong>{" "}
                  Evaluasi Risiko
                </span>

                <button
                  type="button"
                  onClick={() => setChartExpanded((v) => !v)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-black/15 bg-[#F7F6F3] px-3 text-[12px] font-semibold text-[#141413] transition-colors hover:border-[#1E3A5F] hover:text-[#1E3A5F]"
                >
                  <CandlestickChart className="h-3.5 w-3.5" />
                  <span>
                    {chartExpanded ? "Tutup Grafik" : "Buka Grafik IHSG"}
                  </span>
                  {chartExpanded ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Grafik Candlestick + Volume IHSG Langsung Terbuka */}
          {chartExpanded && (
            <div className="bg-[#FAF9F6] p-3 sm:p-4">
              <StockTradingChart
                target={{
                  symbol: ihsg.symbol,
                  name: ihsg.name,
                  price: ihsg.value,
                  previousClosePrice: ihsg.previousClose,
                  changePct: ihsg.changePct,
                  currency: "PTS",
                  candles: ihsg.candles,
                  lastUpdatedAt: ihsg.lastUpdatedAt,
                }}
              />
            </div>
          )}
        </div>
      ) : (
        /* Header Tenang Saham Global */
        <div className="editorial-card flex flex-col justify-between gap-3 rounded-xl p-5 md:flex-row md:items-center">
          <div>
            <div className="label-meta">{marketLabel}</div>
            <h2 className="mt-1 text-[20px] font-semibold tracking-tight text-[#141413]">
              Daftar Saham Global (USD &amp; Kurs Rupiah)
            </h2>
            <p className="mt-1 text-[13px] text-[#666660]">
              Pantau saham perusahaan teknologi &amp; global terkemuka lengkap
              dengan kurs Rupiah, sinyal aksi, dan kalkulator batas rugi.
            </p>
          </div>
          <div className="flex flex-col items-start gap-1.5 md:items-end">
            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              <span className="rounded-md border border-[#15803D]/20 bg-[#15803D]/[0.06] px-2.5 py-1 font-medium text-[#15803D]">
                <strong className="font-mono-num">{counts.gainers}</strong> Naik
              </span>
              <span className="rounded-md border border-[#1E3A5F]/20 bg-[#1E3A5F]/[0.06] px-2.5 py-1 font-medium text-[#1E3A5F]">
                <strong className="font-mono-num">{counts.stable}</strong> Stabil
              </span>
              <span className="rounded-md border border-[#B91C1C]/20 bg-[#B91C1C]/[0.06] px-2.5 py-1 font-medium text-[#B91C1C]">
                <strong className="font-mono-num">{counts.losersAlert}</strong>{" "}
                Turun Tajam
              </span>
            </div>
            <div className="text-[12px] text-[#666660]">
              <strong className="text-[#15803D]">{counts.buyCount}</strong>{" "}
              Akumulasi •{" "}
              <strong className="text-[#1E3A5F]">{counts.holdCount}</strong>{" "}
              Pantau / Hold •{" "}
              <strong className="text-[#B91C1C]">{counts.sellCount}</strong>{" "}
              Evaluasi Risiko
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
