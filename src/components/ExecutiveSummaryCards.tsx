"use client";

import React from "react";
import { ArrowRight, HelpCircle } from "lucide-react";
import { CommodityItem, IndexSummary } from "@/types/price";
import { IhsgIndexSnapshot, StockItem, StockMarketCounts } from "@/types/stock";
import { formatPlainDiffLabel, formatRupiah } from "@/lib/format";
import { AppModuleId } from "./TopTickerBar";

interface ExecutiveSummaryCardsProps {
  foodSummary: IndexSummary;
  foodItems: CommodityItem[];
  ihsg: IhsgIndexSnapshot;
  idxCounts: StockMarketCounts;
  idxOpportunity: StockItem | null;
  idxWarning: StockItem | null;
  onNavigateModule: (mod: AppModuleId) => void;
  onOpenHighlightedStock: (symbol: string) => void;
}

export function ExecutiveSummaryCards({
  foodSummary,
  foodItems,
  ihsg,
  idxCounts,
  idxOpportunity,
  idxWarning,
  onNavigateModule,
  onOpenHighlightedStock,
}: ExecutiveSummaryCardsProps) {
  const topFoodMover =
    [...foodItems].sort(
      (a, b) => Math.abs(b.dodNominal) - Math.abs(a.dodNominal)
    )[0] ?? null;

  const foodStatusTitle =
    foodSummary.avgDodPct > 0.25 || foodSummary.avgMomPct > 0.9
      ? "Cenderung Naik Tipis"
      : foodSummary.avgDodPct < -0.25 || foodSummary.avgMomPct < -0.5
      ? "Cenderung Turun"
      : "Relatif Stabil";

  return (
    <section
      aria-label="Ringkasan Eksekutif Hari Ini"
      className="mx-auto max-w-[1360px] px-4 pt-6 sm:px-6 lg:px-8"
    >
      {/* Ringkasan Eksekutif 3 Kartu */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Kartu 1: Kondisi Harga Kebutuhan Hari Ini */}
        <button
          type="button"
          onClick={() => onNavigateModule("food")}
          className="editorial-card-interactive flex flex-col justify-between rounded-xl p-5 text-left"
        >
          <div>
            <div className="label-meta">1. Kondisi Harga Kebutuhan</div>
            <div className="mt-1.5 text-[19px] font-semibold tracking-tight text-[#141413]">
              {foodStatusTitle}
            </div>
            {topFoodMover && (
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#666660]">
                Contoh menonjol:{" "}
                <strong className="font-semibold text-[#141413]">
                  {topFoodMover.name}
                </strong>{" "}
                ({formatRupiah(topFoodMover.currentPrice)}/{topFoodMover.unit},{" "}
                {formatPlainDiffLabel(
                  topFoodMover.dodNominal,
                  "kemarin"
                ).toLowerCase()}
                ).
              </p>
            )}
          </div>
          <div className="mt-3 flex items-center gap-1 text-[12px] font-semibold text-[#1E3A5F]">
            <span>Lihat semua {foodItems.length} komoditas &amp; energi</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </div>
        </button>

        {/* Kartu 2: Arah Pasar Saham (IHSG) */}
        <button
          type="button"
          onClick={() => onNavigateModule("stocks-idx")}
          className="editorial-card-interactive flex flex-col justify-between rounded-xl p-5 text-left"
        >
          <div>
            <div className="label-meta">2. Arah Pasar Saham (IHSG)</div>
            <div className="mt-1.5 flex items-baseline gap-2.5">
              <span className="font-mono-num text-[21px] font-semibold text-[#141413]">
                {ihsg.value.toLocaleString("id-ID", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
              <span
                className={`font-mono-num text-[13px] font-semibold ${
                  ihsg.changePct >= 0 ? "text-[#15803D]" : "text-[#B91C1C]"
                }`}
              >
                {ihsg.changePct >= 0 ? "+" : ""}
                {ihsg.changePct.toFixed(2)}% • {ihsg.trendLabel}
              </span>
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#666660]">
              Dari {idxCounts.total} saham IDX:{" "}
              <strong className="text-[#15803D]">
                {idxCounts.gainers} naik
              </strong>
              , {idxCounts.stable} stabil, dan{" "}
              <strong className="text-[#B91C1C]">
                {idxCounts.losersAlert} turun tajam
              </strong>
              .
            </p>
          </div>
          <div className="mt-3 flex items-center gap-1 text-[12px] font-semibold text-[#1E3A5F]">
            <span>Buka grafik IHSG &amp; saham IDX</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </div>
        </button>

        {/* Kartu 3: Sorotan Peluang & Peringatan (Klik langsung buka drawer syarat & cut loss!) */}
        <div className="editorial-card flex flex-col justify-between rounded-xl p-5 text-left">
          <div>
            <div className="label-meta">3. Sorotan Peluang &amp; Peringatan</div>
            <div className="mt-2.5 space-y-2 text-[13px]">
              {idxOpportunity && (
                <button
                  type="button"
                  onClick={() => onOpenHighlightedStock(idxOpportunity.symbol)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-transparent px-2 py-1 -mx-2 text-left transition-colors duration-150 hover:border-[#15803D]/25 hover:bg-[#15803D]/[0.04]"
                >
                  <span className="truncate text-[#666660]">
                    Peluang:{" "}
                    <strong className="font-mono-num text-[#141413]">
                      {idxOpportunity.symbol}
                    </strong>{" "}
                    ({idxOpportunity.name})
                  </span>
                  <span className="tactile-pill shrink-0 rounded bg-[#15803D] px-2 py-0.5 font-mono-num text-[10.5px] font-bold text-white">
                    Akumulasi Terukur
                  </span>
                </button>
              )}
              {idxWarning && (
                <button
                  type="button"
                  onClick={() => onOpenHighlightedStock(idxWarning.symbol)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-transparent px-2 py-1 -mx-2 text-left transition-colors duration-150 hover:border-[#B91C1C]/25 hover:bg-[#B91C1C]/[0.04]"
                >
                  <span className="truncate text-[#666660]">
                    Waspada:{" "}
                    <strong className="font-mono-num text-[#141413]">
                      {idxWarning.symbol}
                    </strong>{" "}
                    ({idxWarning.name})
                  </span>
                  <span className="tactile-pill shrink-0 rounded bg-[#B91C1C] px-2 py-0.5 font-mono-num text-[10.5px] font-bold text-white">
                    Evaluasi Risiko
                  </span>
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (idxOpportunity) {
                onOpenHighlightedStock(idxOpportunity.symbol);
              } else {
                onNavigateModule("stocks-idx");
              }
            }}
            className="mt-3 inline-flex items-center gap-1 self-start text-[12px] font-semibold text-[#1E3A5F] hover:underline"
          >
            <span>Cek alasan &amp; syarat saham</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Panduan Singkat 1 Baris */}
      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-black/[0.06] bg-white/80 px-4 py-2 text-[12px] text-[#666660]">
        <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[#1E3A5F]" />
        <span>
          <strong className="font-semibold text-[#141413]">
            Cara membaca halaman ini:
          </strong>{" "}
          Warna <strong className="text-[#15803D]">hijau</strong> berarti harga
          pangan turun atau saham sehat; warna{" "}
          <strong className="text-[#B91C1C]">merah</strong> berarti harga
          pangan naik atau saham berisiko. Klik barang atau saham apa saja untuk
          membuka grafik lengkap &amp; kalkulator batas rugi.
        </span>
      </div>
    </section>
  );
}
