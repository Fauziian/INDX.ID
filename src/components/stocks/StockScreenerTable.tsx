"use client";

import React from "react";
import { ArrowRight } from "lucide-react";
import { StockItem } from "@/types/stock";
import {
  formatStockPct,
  formatStockPrice,
  getActionBadgeStyle,
  getDecisionMatrixLabel,
  getMarketConditionStyle,
} from "./StockFormatters";

interface StockScreenerTableProps {
  items: StockItem[];
  tickSequence: number;
  usdIdrRate: number;
  showVsIhsg: boolean;
  onSelectStock: (stock: StockItem) => void;
}

export function StockScreenerTable({
  items,
  tickSequence,
  usdIdrRate,
  showVsIhsg,
  onSelectStock,
}: StockScreenerTableProps) {
  if (items.length === 0) {
    return (
      <div className="editorial-card rounded-xl p-12 text-center">
        <p className="text-[15px] font-semibold text-[#141413]">
          Tidak ada saham yang sesuai dengan filter atau pencarian Anda.
        </p>
        <p className="mt-1 text-[13px] text-[#666660]">
          Pilih &ldquo;Semua Saham&rdquo; atau bersihkan kotak pencarian.
        </p>
      </div>
    );
  }

  return (
    <div className="editorial-card overflow-hidden rounded-xl">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] border-collapse text-left">
          <thead>
            <tr className="border-b border-black/[0.08] bg-[#F7F6F3]/90">
              <th className="label-meta py-3 pl-5 pr-3">Perusahaan</th>
              <th className="label-meta px-3 py-3 text-right">
                Harga Hari Ini
              </th>
              <th className="label-meta px-3 py-3">Kondisi Pasar</th>
              <th className="label-meta py-3 pl-3 pr-5">
                Rekomendasi &amp; Alasan Singkat
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.06]">
            {items.map((stock) => {
              const actionStyle = getActionBadgeStyle(
                stock.actionRecommendation
              );
              const decisionBadge = getDecisionMatrixLabel(
                stock.actionRecommendation
              );
              const condStyle = getMarketConditionStyle(stock.marketCondition);
              const flashCls =
                stock.tickDirection === "up"
                  ? "animate-tick-up"
                  : stock.tickDirection === "down"
                  ? "animate-tick-down"
                  : "";

              const chgColor =
                stock.changePct > 0.05
                  ? "text-[#15803D]"
                  : stock.changePct < -0.05
                  ? "text-[#B91C1C]"
                  : "text-[#666660]";

              const idrApprox =
                stock.currency === "USD"
                  ? Math.round(stock.price * usdIdrRate)
                  : null;

              return (
                <tr
                  key={stock.symbol}
                  onClick={() => onSelectStock(stock)}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectStock(stock);
                    }
                  }}
                  className="group cursor-pointer transition-colors duration-150 hover:bg-[#F7F6F3]/80 focus:bg-[#F7F6F3]/80 focus:outline-none"
                >
                  {/* 1. Perusahaan (Kode + Nama + Sektor) */}
                  <td className="py-3.5 pl-5 pr-3">
                    <div className="flex items-center gap-3">
                      <span className="tactile-pill font-mono-num inline-flex min-w-[58px] items-center justify-center rounded-md border border-black/10 bg-[#F7F6F3] px-2 py-1 text-[12px] font-bold text-[#141413] group-hover:border-[#1E3A5F] group-hover:text-[#1E3A5F]">
                        {stock.symbol}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-[#141413] group-hover:text-[#1E3A5F]">
                          <span className="max-w-[240px] truncate">
                            {stock.name}
                          </span>
                        </div>
                        <div className="text-[12px] text-[#666660]">
                          {stock.sector}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* 2. Harga & Perubahan Hari Ini */}
                  <td
                    key={`sp-${stock.symbol}-${tickSequence}-${stock.price}`}
                    className={`px-3 py-3.5 text-right font-mono-num ${flashCls}`}
                  >
                    <div className="text-[14.5px] font-semibold text-[#141413]">
                      {formatStockPrice(stock.price, stock.currency)}
                    </div>
                    {idrApprox !== null && (
                      <div className="text-[11px] text-[#666660]">
                        ≈ Rp {idrApprox.toLocaleString("id-ID")}
                      </div>
                    )}
                    <div className={`text-[12px] font-semibold ${chgColor}`}>
                      {formatStockPct(stock.changePct)} hari ini
                    </div>
                  </td>

                  {/* 3. Kondisi Pasar & Arah vs IHSG */}
                  <td className="px-3 py-3.5">
                    <div className="flex flex-col items-start gap-1">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ${condStyle}`}
                      >
                        {stock.marketConditionLabel}
                      </span>
                      {showVsIhsg && (
                        <span className="text-[11px] text-[#666660]">
                          {stock.vsIhsgLabel}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* 4. Rekomendasi Aksi + Alasan + Tombol Cek Syarat */}
                  <td className="py-3.5 pl-3 pr-5">
                    <div className="flex flex-col items-start justify-between gap-2 lg:flex-row lg:items-center">
                      <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-2.5">
                        <span
                          className={`tactile-pill font-mono-num inline-flex shrink-0 items-center rounded-md border px-2 py-1 text-[11px] font-bold tracking-wide whitespace-nowrap ${actionStyle.badgeClass}`}
                        >
                          {decisionBadge.shortText}
                        </span>
                        <span className="text-[13px] leading-snug text-[#666660]">
                          {stock.plainReason}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectStock(stock);
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#1E3A5F]/20 bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#1E3A5F] transition-colors hover:border-[#1E3A5F] hover:bg-[#1E3A5F] hover:text-white"
                      >
                        <span>Analisis &amp; Syarat</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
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
