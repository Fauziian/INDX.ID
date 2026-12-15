"use client";

import React from "react";
import { StockMarketCounts, StockMarketId, StockRadarFilter } from "@/types/stock";

export type StockSortOption =
  | "default"
  | "change-desc"
  | "change-asc"
  | "mcap-desc"
  | "div-desc";

interface StockFilterBarProps {
  market: StockMarketId;
  radarFilter: StockRadarFilter;
  onRadarFilterChange: (filter: StockRadarFilter) => void;
  counts: StockMarketCounts;
  sector: string;
  onSectorChange: (sec: string) => void;
  sectors: string[];
  sortBy: StockSortOption;
  onSortByChange: (sort: StockSortOption) => void;
  resultCount: number;
}

export function StockFilterBar({
  market,
  radarFilter,
  onRadarFilterChange,
  counts,
  sector,
  onSectorChange,
  sectors,
  sortBy,
  onSortByChange,
  resultCount,
}: StockFilterBarProps) {
  const pills: {
    id: StockRadarFilter;
    label: string;
    count?: number;
    tone: string;
  }[] = [
    {
      id: "all",
      label: "Semua Saham",
      count: counts.total,
      tone: "active-dark",
    },
    {
      id: "action-buy",
      label: "INVEST (Akumulasi)",
      count: counts.buyCount,
      tone: "active-green",
    },
    {
      id: "action-hold",
      label: "HOLD (Pantau)",
      count: counts.holdCount,
      tone: "active-slate",
    },
    {
      id: "action-sell",
      label: "SELL (Evaluasi Risiko)",
      count: counts.sellCount,
      tone: "active-red",
    },
    {
      id: "gainers",
      label: "Sedang Naik",
      count: counts.gainers,
      tone: "active-green",
    },
    {
      id: "stable",
      label: "Cenderung Stabil",
      count: counts.stable,
      tone: "active-slate",
    },
    ...(market === "idx"
      ? [
          {
            id: "vs-ihsg-aligned" as StockRadarFilter,
            label: "Sejalan IHSG",
            tone: "active-slate",
          },
          {
            id: "vs-ihsg-contrarian" as StockRadarFilter,
            label: "Melawan IHSG",
            tone: "active-dark",
          },
        ]
      : []),
  ];

  return (
    <section
      aria-label="Filter Saham"
      className="mx-auto max-w-[1360px] px-4 pt-4 sm:px-6 lg:px-8"
    >
      <div className="editorial-card flex flex-col justify-between gap-3 rounded-xl p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-1.5">
          {pills.map((pill) => {
            const active = radarFilter === pill.id;
            let activeCls = "border-[#141413] bg-[#141413] text-white";
            if (active && pill.tone === "active-green") {
              activeCls = "border-[#15803D] bg-[#15803D] text-white";
            } else if (active && pill.tone === "active-slate") {
              activeCls = "border-[#1E3A5F] bg-[#1E3A5F] text-white";
            } else if (active && pill.tone === "active-red") {
              activeCls = "border-[#B91C1C] bg-[#B91C1C] text-white";
            }

            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => onRadarFilterChange(pill.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors duration-150 ${
                  active
                    ? activeCls
                    : "border-black/10 bg-[#F6F5F2] text-[#666660] hover:border-black/25 hover:text-[#141413]"
                }`}
              >
                <span>{pill.label}</span>
                {typeof pill.count === "number" && (
                  <span
                    className={`font-mono-num rounded-full px-1.5 text-[10px] font-semibold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-black/[0.06] text-[#141413]"
                    }`}
                  >
                    {pill.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={sector}
            onChange={(e) => onSectorChange(e.target.value)}
            aria-label="Filter sektor"
            className="h-9 rounded-lg border border-black/10 bg-white px-2.5 text-[12.5px] font-medium text-[#141413] focus:border-[#1E3A5F] focus:outline-none"
          >
            <option value="all">Semua Sektor</option>
            {sectors.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => onSortByChange(e.target.value as StockSortOption)}
            aria-label="Urutkan emiten"
            className="h-9 rounded-lg border border-black/10 bg-white px-2.5 text-[12.5px] font-medium text-[#141413] focus:border-[#1E3A5F] focus:outline-none"
          >
            <option value="default">Urut: Posisi Tetap</option>
            <option value="change-desc">Urut: Kenaikan Tertinggi</option>
            <option value="change-asc">Urut: Penurunan Terdalam</option>
            <option value="mcap-desc">Urut: Perusahaan Terbesar</option>
            <option value="div-desc">Urut: Dividen Tertinggi</option>
          </select>

          <span className="text-[12px] text-[#666660]">
            <strong className="font-mono-num font-semibold text-[#141413]">
              {resultCount}
            </strong>{" "}
            saham
          </span>
        </div>
      </div>
    </section>
  );
}
