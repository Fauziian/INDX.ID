"use client";

import React from "react";
import { ChevronRight } from "lucide-react";
import { CommodityItem, TimeframeId } from "@/types/price";
import {
  formatPlainDiffLabel,
  formatRupiah,
  formatSignedPct,
  formatSignedRupiah,
} from "@/lib/format";
import {
  getCommodityImage,
  getCommodityImageStyle,
} from "@/lib/media/commodity-images";
import { ProductPhoto } from "./ProductPhoto";
import { SparklineChart } from "./SparklineChart";

interface CommodityComparisonTableProps {
  items: CommodityItem[];
  timeframe: TimeframeId;
  tickSequence: number;
  onSelectCommodity: (item: CommodityItem) => void;
}

export function CommodityComparisonTable({
  items,
  timeframe,
  tickSequence,
  onSelectCommodity,
}: CommodityComparisonTableProps) {
  if (items.length === 0) {
    return (
      <div className="editorial-card rounded-xl p-12 text-center">
        <p className="text-[15px] font-semibold text-[#141413]">
          Tidak ada komoditas pangan yang sesuai dengan pencarian Anda.
        </p>
      </div>
    );
  }

  return (
    <div className="editorial-card overflow-hidden rounded-xl">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] border-collapse text-left">
          <thead>
            <tr className="border-b border-black/[0.08] bg-[#F7F6F3]/90">
              <th className="label-meta py-3 pl-5 pr-3">Komoditas Pangan</th>
              <th className="label-meta px-3 py-3 text-right">Harga Hari Ini</th>
              <th className="label-meta px-3 py-3 text-right">Harga Kemarin</th>
              <th className="label-meta px-3 py-3">Selisih &amp; Status</th>
              <th className="label-meta px-3 py-3">vs Bulan &amp; Tahun Lalu</th>
              <th className="label-meta py-3 pl-3 pr-5 text-center">
                Grafik Tren
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.06]">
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

              const momTone =
                item.momNominal >= 25
                  ? "text-[#B91C1C]"
                  : item.momNominal <= -25
                  ? "text-[#15803D]"
                  : "text-[#666660]";

              const imgSpec = getCommodityImage(item);
              const imgStyle = getCommodityImageStyle(imgSpec);

              return (
                <tr
                  key={item.id}
                  onClick={() => onSelectCommodity(item)}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectCommodity(item);
                    }
                  }}
                  className="group cursor-pointer transition-colors duration-150 hover:bg-[#F7F6F3]/80 focus:outline-none"
                >
                  <td className="py-3.5 pl-5 pr-3">
                    <div className="flex items-center gap-3.5">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-black/10 bg-[#EFEDE8]">
                        <ProductPhoto
                          src={imgSpec.src}
                          alt={item.name}
                          imgStyle={imgStyle}
                          className="h-14 w-14 object-cover"
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-1 text-[14.5px] font-semibold text-[#141413] group-hover:text-[#1E3A5F]">
                          <span>{item.name}</span>
                          <ChevronRight className="h-3.5 w-3.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100" />
                        </div>
                        <div className="mt-0.5 text-[12px] text-[#666660]">
                          {item.categoryLabel} • {item.sourceName}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td
                    key={`tbl-p-${item.id}-${tickSequence}-${item.currentPrice}`}
                    className={`px-3 py-3.5 text-right ${flashCls}`}
                  >
                    <div className="font-mono-num text-[15px] font-semibold text-[#141413]">
                      {formatRupiah(item.currentPrice)}
                    </div>
                    <div className="text-[11.5px] text-[#666660]">
                      per {item.unit}
                    </div>
                  </td>

                  <td className="px-3 py-3.5 text-right font-mono-num text-[13.5px] text-[#666660]">
                    {formatRupiah(item.previousDayPrice)}
                  </td>

                  <td className="px-3 py-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-bold ${statusBadgeCls}`}
                      >
                        {statusLabel}
                      </span>
                      <span className="font-mono-num text-[12px] font-medium text-[#141413]">
                        {formatSignedRupiah(item.dodNominal)} (
                        {formatSignedPct(item.dodPct)})
                      </span>
                    </div>
                  </td>

                  <td className="px-3 py-3.5">
                    <div className={`text-[12.5px] font-medium ${momTone}`}>
                      {formatPlainDiffLabel(item.momNominal, "bulan lalu")}
                    </div>
                    <div className="text-[11.5px] text-[#666660]">
                      {formatPlainDiffLabel(item.yoyNominal, "tahun lalu")}
                    </div>
                  </td>

                  <td className="py-3.5 pl-3 pr-5">
                    <div className="flex justify-center">
                      <SparklineChart
                        item={item}
                        timeframe={timeframe}
                        width={96}
                        height={30}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
