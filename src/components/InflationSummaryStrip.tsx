"use client";

import React from "react";
import { ArrowDownRight, ArrowUpRight, DollarSign } from "lucide-react";
import { CommodityItem, IndexSummary, MarketMacroContext } from "@/types/price";
import {
  formatPlainDiffLabel,
  formatRupiah,
  formatSignedRupiah,
} from "@/lib/format";

interface InflationSummaryStripProps {
  summary: IndexSummary;
  macro: MarketMacroContext;
  items: CommodityItem[];
  onSelectCommodity: (item: CommodityItem) => void;
}

export function InflationSummaryStrip({
  summary,
  macro,
  items,
  onSelectCommodity,
}: InflationSummaryStripProps) {
  // Status bahasa awam untuk hero ringkasan pasar
  const marketMoodHeadline =
    summary.avgDodPct > 0.2 || summary.avgMomPct > 0.8
      ? "Harga Hari Ini Cenderung Naik Tipis"
      : summary.avgDodPct < -0.2 || summary.avgMomPct < -0.5
      ? "Harga Hari Ini Cenderung Turun"
      : "Harga Hari Ini Relatif Stabil";

  const topRiser = [...items].sort((a, b) => b.momPct - a.momPct)[0] ?? null;
  const topFaller = [...items].sort((a, b) => a.momPct - b.momPct)[0] ?? null;

  const usdDiffNominal = macro.usdIdrRate - macro.usdIdrBaseRate;

  return (
    <section
      aria-label="Ringkasan Kondisi Harga Hari Ini"
      className="mx-auto max-w-[1360px] px-4 pt-7 sm:px-6 lg:px-8"
    >
      {/* Hero Editorial Ringkas & Berwibawa */}
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <p className="label-meta mb-1.5">
            RINGKASAN PASAR HARI INI • {summary.activeRegionName}
          </p>
          <h1 className="text-[26px] font-semibold tracking-tight text-[#141413] sm:text-[32px] sm:leading-[1.15]">
            {marketMoodHeadline}
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#666660]">
            Pantau harga rata-rata{" "}
            <strong className="font-semibold text-[#141413]">
              {summary.totalTracked} komoditas pangan harian
            </strong>{" "}
            secara langsung.{" "}
            <span className="text-[#B91C1C]">
              {summary.risingCount} barang naik
            </span>
            ,{" "}
            <span className="text-[#15803D]">
              {summary.fallingCount} turun harga
            </span>
            , dan {summary.stableCount} stabil dibanding bulan lalu.
          </p>
        </div>
      </div>

      {/* 3 Kartu Sorotan Bahasa Awam */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Sorotan 1: Komoditas Paling Naik */}
        {topRiser && (
          <button
            type="button"
            onClick={() => onSelectCommodity(topRiser)}
            className="editorial-card-interactive flex items-center gap-3.5 rounded-xl p-4 text-left"
          >
            <img
              src={topRiser.thumbnailUrl}
              alt={topRiser.name}
              referrerPolicy="no-referrer"
              className="h-14 w-14 shrink-0 rounded-lg border border-black/10 object-cover"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#B91C1C]">
                <ArrowUpRight className="h-3.5 w-3.5" />
                <span>Paling Naik Bulan Ini</span>
              </div>
              <div className="mt-0.5 truncate text-[15px] font-semibold text-[#141413]">
                {topRiser.name}
              </div>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[12.5px]">
                <span className="font-mono-num font-semibold text-[#141413]">
                  {formatRupiah(topRiser.currentPrice)}/{topRiser.unit}
                </span>
                <span className="font-medium text-[#B91C1C]">
                  {formatPlainDiffLabel(topRiser.momNominal, "bulan lalu")}
                </span>
              </div>
            </div>
          </button>
        )}

        {/* Sorotan 2: Komoditas Turun Harga */}
        {topFaller && (
          <button
            type="button"
            onClick={() => onSelectCommodity(topFaller)}
            className="editorial-card-interactive flex items-center gap-3.5 rounded-xl p-4 text-left"
          >
            <img
              src={topFaller.thumbnailUrl}
              alt={topFaller.name}
              referrerPolicy="no-referrer"
              className="h-14 w-14 shrink-0 rounded-lg border border-black/10 object-cover"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#15803D]">
                <ArrowDownRight className="h-3.5 w-3.5" />
                <span>Turun Harga / Lebih Hemat</span>
              </div>
              <div className="mt-0.5 truncate text-[15px] font-semibold text-[#141413]">
                {topFaller.name}
              </div>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[12.5px]">
                <span className="font-mono-num font-semibold text-[#141413]">
                  {formatRupiah(topFaller.currentPrice)}/{topFaller.unit}
                </span>
                <span className="font-medium text-[#15803D]">
                  {formatPlainDiffLabel(topFaller.momNominal, "bulan lalu")}
                </span>
              </div>
            </div>
          </button>
        )}

        {/* Sorotan 3: Kurs Rupiah Hari Ini */}
        <div className="editorial-card flex items-center gap-3.5 rounded-xl p-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-black/10 bg-[#F6F5F2] text-[#1E3A5F]">
            <DollarSign className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1E3A5F]">
              Kurs Rupiah Hari Ini
            </div>
            <div className="font-mono-num mt-0.5 text-[17px] font-semibold text-[#141413]">
              1 USD = {formatRupiah(macro.usdIdrRate)}
            </div>
            <div className="mt-0.5 text-[12px] text-[#666660]">
              {usdDiffNominal === 0 ? (
                <span>
                Stabil • Memengaruhi harga kedelai &amp; bahan baku impor
              </span>
              ) : (
                <span>
                  Berubah{" "}
                  <strong
                    className={`font-mono-num ${
                      usdDiffNominal > 0 ? "text-[#B91C1C]" : "text-[#15803D]"
                    }`}
                  >
                    {formatSignedRupiah(usdDiffNominal)}
                  </strong>{" "}
                  hari ini
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
