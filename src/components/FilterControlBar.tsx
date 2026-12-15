"use client";

import React from "react";
import { LayoutGrid, MapPin, RefreshCw, Table2 } from "lucide-react";
import {
  FOOD_CATEGORIES,
  FOOD_INTERVAL_OPTIONS,
  REGIONS,
  TIMEFRAMES,
} from "@/lib/data/constants";
import {
  CategoryId,
  FoodIntervalMode,
  RegionId,
  TimeframeId,
} from "@/types/price";
import { formatTimeOnlyWIB } from "@/lib/format";

export type ViewMode = "cards" | "table";
export type SortOption =
  | "default"
  | "yoy-desc"
  | "mom-desc"
  | "mom-asc"
  | "price-desc"
  | "name-asc";

interface FilterControlBarProps {
  category: CategoryId;
  onCategoryChange: (cat: CategoryId) => void;
  region: RegionId;
  onRegionChange: (reg: RegionId) => void;
  timeframe: TimeframeId;
  onTimeframeChange: (tf: TimeframeId) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  sortBy: SortOption;
  onSortByChange: (sort: SortOption) => void;
  foodIntervalMode: FoodIntervalMode;
  onFoodIntervalModeChange: (mode: FoodIntervalMode) => void;
  foodStreamConnected: boolean;
  lastFoodUpdatedAt: string;
  isRefreshingFood: boolean;
  onRefreshFood: () => void;
  resultCount: number;
}

export function FilterControlBar({
  category,
  onCategoryChange,
  region,
  onRegionChange,
  timeframe,
  onTimeframeChange,
  viewMode,
  onViewModeChange,
  sortBy,
  onSortByChange,
  foodIntervalMode,
  onFoodIntervalModeChange,
  foodStreamConnected,
  lastFoodUpdatedAt,
  isRefreshingFood,
  onRefreshFood,
  resultCount,
}: FilterControlBarProps) {
  const activeIntervalMeta =
    FOOD_INTERVAL_OPTIONS.find((o) => o.id === foodIntervalMode) ??
    FOOD_INTERVAL_OPTIONS[0];
  const isFoodLive = foodIntervalMode !== "off";

  return (
    <section
      aria-label="Filter Daftar Harga Pangan"
      className="mx-auto max-w-[1360px] px-4 pt-5 sm:px-6 lg:px-8"
    >
      <div className="editorial-card rounded-xl p-4">
        {/* Baris 1: Kategori, Wilayah, Rentang Grafik, Urutan, Kartu/Tabel */}
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          {/* Kiri: Kategori Pangan & Kebutuhan Pokok */}
          <div className="flex flex-wrap items-center gap-1.5">
            {FOOD_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onCategoryChange(cat.id)}
                  className={`rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition-all duration-150 ${
                    active
                      ? "tactile-pill border-[#141413] bg-[#141413] text-white"
                      : "border-black/10 bg-[#F7F6F3] text-[#666660] hover:border-black/25 hover:text-[#141413]"
                  }`}
                >
                  {cat.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Kanan: Wilayah, Grafik, Urutan, Mode Tampilan, Counter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex items-center">
              <MapPin className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#666660]" />
              <select
                value={region}
                onChange={(e) => onRegionChange(e.target.value as RegionId)}
                aria-label="Pilih wilayah"
                className="h-9 rounded-lg border border-black/10 bg-white pl-8.5 pr-7 text-[12.5px] font-medium text-[#141413] focus:border-[#1E3A5F] focus:outline-none"
              >
                {REGIONS.map((reg) => (
                  <option key={reg.id} value={reg.id}>
                    {reg.name}
                  </option>
                ))}
              </select>
            </div>

            <select
              value={timeframe}
              onChange={(e) => onTimeframeChange(e.target.value as TimeframeId)}
              aria-label="Rentang grafik"
              className="h-9 rounded-lg border border-black/10 bg-white px-2.5 text-[12.5px] font-medium text-[#141413] focus:border-[#1E3A5F] focus:outline-none"
            >
              {TIMEFRAMES.map((tf) => (
                <option key={tf.id} value={tf.id}>
                  Grafik: {tf.label}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value as SortOption)}
              aria-label="Urutkan komoditas"
              className="h-9 rounded-lg border border-black/10 bg-white px-2.5 text-[12.5px] font-medium text-[#141413] focus:border-[#1E3A5F] focus:outline-none"
            >
              <option value="default">Urut: Katalog Tetap</option>
              <option value="mom-desc">Urut: Kenaikan Terbesar</option>
              <option value="mom-asc">Urut: Penurunan Terbesar</option>
              <option value="price-desc">Urut: Harga Tertinggi</option>
              <option value="name-asc">Urut: Nama (A–Z)</option>
            </select>

            <div
              role="group"
              aria-label="Pilih tampilan"
              className="inline-flex h-9 items-center rounded-lg border border-black/10 bg-[#F7F6F3] p-0.5"
            >
              <button
                type="button"
                onClick={() => onViewModeChange("cards")}
                className={`inline-flex h-full items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium ${
                  viewMode === "cards"
                    ? "bg-white text-[#141413] shadow-xs"
                    : "text-[#666660] hover:text-[#141413]"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Kartu</span>
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange("table")}
                className={`inline-flex h-full items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium ${
                  viewMode === "table"
                    ? "bg-white text-[#141413] shadow-xs"
                    : "text-[#666660] hover:text-[#141413]"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                <span>Tabel</span>
              </button>
            </div>

            <span className="font-mono-num text-[12px] text-[#666660]">
              <strong className="font-semibold text-[#141413]">
                {resultCount}
              </strong>{" "}
              item
            </span>
          </div>
        </div>

        {/* Baris 2: Kontrol Interval Pembaruan Harga Pangan (Off / 1d / 1m / 1j + Refresh) */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-black/[0.06] pt-3">
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className="text-[#666660]">Sinkronisasi Sumber &amp; Pasar:</span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono-num text-[11px] font-semibold ${
                isFoodLive
                  ? foodStreamConnected
                    ? "border-[#15803D]/25 bg-[#15803D]/[0.07] text-[#15803D]"
                    : "border-[#B91C1C]/25 bg-[#B91C1C]/[0.07] text-[#B91C1C]"
                  : "border-black/10 bg-[#F7F6F3] text-[#666660]"
              }`}
            >
              <span className="relative flex h-1.5 w-1.5">
                {isFoodLive && foodStreamConnected && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#15803D] opacity-65" />
                )}
                <span
                  className={`relative inline-flex h-1.5 w-1.5 rounded-full ${
                    isFoodLive
                      ? foodStreamConnected
                        ? "bg-[#15803D]"
                        : "bg-[#B91C1C]"
                      : "bg-[#666660]"
                  }`}
                />
              </span>
              {activeIntervalMeta.badge}
            </span>
            <span
              suppressHydrationWarning
              className="font-mono-num text-[11.5px] text-[#666660]"
            >
              Terakhir: {formatTimeOnlyWIB(lastFoodUpdatedAt)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Pilih interval pembaruan harga pangan"
              className="inline-flex h-8 items-center rounded-lg border border-black/10 bg-[#F7F6F3] p-0.5"
            >
              {FOOD_INTERVAL_OPTIONS.map((opt) => {
                const active = foodIntervalMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.description}
                    onClick={() => onFoodIntervalModeChange(opt.id)}
                    className={`inline-flex h-full items-center gap-1 rounded-md px-2.5 font-mono-num text-[11.5px] font-medium transition-colors duration-150 ${
                      active
                        ? "bg-[#141413] text-white shadow-xs"
                        : "text-[#666660] hover:text-[#141413]"
                    }`}
                  >
                    <span>{opt.shortLabel}</span>
                    {opt.id !== "off" && (
                      <span className="hidden text-[10px] opacity-75 sm:inline">
                        ({opt.label.replace("Per ", "")})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onRefreshFood}
              disabled={isRefreshingFood}
              title="Segarkan harga pangan secara manual"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-black/10 bg-white px-2.5 text-[11.5px] font-semibold text-[#141413] transition-colors duration-150 hover:border-[#1E3A5F] hover:text-[#1E3A5F] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3 w-3 ${isRefreshingFood ? "animate-spin" : ""}`}
              />
              <span>Segarkan</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
