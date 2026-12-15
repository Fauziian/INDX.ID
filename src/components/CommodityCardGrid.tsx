"use client";

import React from "react";
import { CommodityItem, TimeframeId } from "@/types/price";
import { TIMEFRAMES } from "@/lib/data/constants";
import {
  formatPlainDiffLabel,
  formatRupiah,
  formatSignedPct,
  formatUsd,
} from "@/lib/format";
import {
  getCommodityImage,
  getCommodityImageStyle,
} from "@/lib/media/commodity-images";
import { ProductPhoto } from "./ProductPhoto";
import { SparklineChart } from "./SparklineChart";

interface CommodityCardGridProps {
  items: CommodityItem[];
  timeframe: TimeframeId;
  tickSequence: number;
  onSelectCommodity: (item: CommodityItem) => void;
}

export function CommodityCardGrid({
  items,
  timeframe,
  tickSequence,
  onSelectCommodity,
}: CommodityCardGridProps) {
  if (items.length === 0) {
    return (
      <div className="editorial-card rounded-xl p-12 text-center">
        <p className="text-[15px] font-semibold text-[#141413]">
          Tidak ada bahan pangan yang sesuai dengan pencarian Anda.
        </p>
        <p className="mt-1 text-[13px] text-[#666660]">
          Coba ubah kata kunci pencarian di kotak atas atau pilih kategori
          &ldquo;Semua&rdquo;.
        </p>
      </div>
    );
  }

  const tfLabel =
    TIMEFRAMES.find((t) => t.id === timeframe)?.label ?? "1 Tahun";

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const dir = item.pricingBreakdown.tickDirection;
        const flashCls =
          dir === "up"
            ? "animate-tick-up"
            : dir === "down"
            ? "animate-tick-down"
            : "";

        const statusLabel =
          item.dodNominal >= 25
            ? "Naik"
            : item.dodNominal <= -25
            ? "Turun"
            : "Tetap";

        const statusBadgeCls =
          statusLabel === "Naik"
            ? "border-[#B91C1C]/25 bg-[#B91C1C]/[0.07] text-[#B91C1C]"
            : statusLabel === "Turun"
            ? "border-[#15803D]/25 bg-[#15803D]/[0.07] text-[#15803D]"
            : "border-black/10 bg-[#F7F6F3] text-[#666660]";

        const momSentence = formatPlainDiffLabel(item.momNominal, "bulan lalu");
        const momTone =
          item.momNominal >= 25
            ? "text-[#B91C1C]"
            : item.momNominal <= -25
            ? "text-[#15803D]"
            : "text-[#666660]";

        const imgSpec = getCommodityImage(item);
        const imgStyle = getCommodityImageStyle(imgSpec);

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectCommodity(item)}
            className="editorial-card-interactive group flex flex-col justify-between rounded-xl p-5 text-left"
          >
            <div>
              {/* 1. Foto Produk Asli Spesifik Item dengan Skeleton & Fallback */}
              <div className="relative h-40 w-full overflow-hidden rounded-lg border border-black/10 bg-[#EFEDE8]">
                <ProductPhoto
                  src={imgSpec.src}
                  alt={item.name}
                  imgStyle={imgStyle}
                  className="h-40 w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
                <span className="tactile-pill absolute left-2.5 top-2.5 rounded-md border border-black/10 bg-white/95 px-2 py-0.5 text-[10.5px] font-semibold text-[#141413]">
                  {item.categoryLabel}
                </span>
                <span
                  className={`font-mono-num absolute right-2.5 top-2.5 rounded-md border px-2 py-0.5 text-[10.5px] font-bold backdrop-blur-xs ${statusBadgeCls}`}
                >
                  {statusLabel}{" "}
                  {statusLabel !== "Tetap" ? formatSignedPct(item.dodPct) : ""}
                </span>
              </div>

              {/* 2. Nama Produk */}
              <h3 className="mt-4 text-[17px] font-semibold leading-snug tracking-tight text-[#141413] group-hover:text-[#1E3A5F]">
                {item.name}
              </h3>

              {/* 3. Harga Hari Ini Besar & Harga Kemarin */}
              <div
                key={`card-price-${item.id}-${tickSequence}-${item.currentPrice}`}
                className={`mt-2 -mx-1.5 rounded-lg px-1.5 py-1 ${flashCls}`}
              >
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono-num text-[23px] font-semibold tracking-tight text-[#141413]">
                    {formatRupiah(item.currentPrice)}
                  </span>
                  <span className="text-[12.5px] font-medium text-[#666660]">
                    / {item.unit}
                  </span>
                </div>
                {item.isGlobalBenchmark && (
                  <div className="font-mono-num mt-0.5 text-[11.5px] font-semibold text-[#1E3A5F]">
                    {formatUsd(item.pricingBreakdown.globalRefUsd)} / Barel • 1 barel ≈ 158,99 L
                  </div>
                )}
                <div className="mt-0.5 font-mono-num text-[11.5px] text-[#666660]">
                  Kemarin: {formatRupiah(item.previousDayPrice)} •{" "}
                  {formatPlainDiffLabel(item.dodNominal, "kemarin")}
                </div>
              </div>

              {/* 4. Perbandingan Sederhana vs Bulan Lalu */}
              <p className={`mt-1.5 text-[12.5px] font-medium ${momTone}`}>
                {momSentence}
              </p>
            </div>

            {/* Footer Minimalis: Tren Mini & Jenis Data */}
            <div className="mt-4 flex items-end justify-between gap-3 border-t border-black/[0.06] pt-3">
              <div>
                <div className="text-[11.5px] text-[#666660]">
                  Tren {tfLabel} • Klik rincian
                </div>
                {item.dataKindLabel && (
                  <div className="mt-0.5 text-[10.5px] font-medium text-[#1E3A5F]">
                    {item.dataKindLabel} • {item.sourceName}
                  </div>
                )}
              </div>
              <SparklineChart
                item={item}
                timeframe={timeframe}
                width={108}
                height={30}
              />
            </div>
          </button>
        );
      })}
    </div>
  );
}
