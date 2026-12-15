"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Calculator, CheckCircle2, ShieldCheck } from "lucide-react";
import { StockItem } from "@/types/stock";
import { formatStockPrice } from "./StockFormatters";

interface StockCutLossCalculatorProps {
  stock: StockItem;
  usdIdrRate: number;
}

export function StockCutLossCalculator({
  stock,
  usdIdrRate,
}: StockCutLossCalculatorProps) {
  const isIdx = stock.currency === "IDR";
  const shareMultiplier = isIdx ? 100 : 1; // 1 lot IDX = 100 lembar
  const unitName = isIdx ? "lot" : "lembar";

  const [buyPriceInput, setBuyPriceInput] = useState<string>(() =>
    String(stock.price)
  );
  const [qtyInput, setQtyInput] = useState<string>(isIdx ? "5" : "10");
  const [cutLossPctInput, setCutLossPctInput] = useState<string>("5");
  const [takeProfitPctInput, setTakeProfitPctInput] = useState<string>("12");

  // Reset harga beli default saat berpindah emiten
  useEffect(() => {
    setBuyPriceInput(String(stock.price));
    setQtyInput(isIdx ? "5" : "10");
  }, [stock.symbol, isIdx]);

  const buyPrice = Math.max(0.01, Number(buyPriceInput) || stock.price);
  const qty = Math.max(1, Math.floor(Number(qtyInput) || 1));
  const cutLossPct = Math.min(50, Math.max(0.5, Number(cutLossPctInput) || 5));
  const takeProfitPct = Math.min(
    300,
    Math.max(1, Number(takeProfitPctInput) || 12)
  );

  const totalShares = qty * shareMultiplier;
  const totalCost = buyPrice * totalShares;
  const currentPositionValue = stock.price * totalShares;
  const unrealizedPnl = currentPositionValue - totalCost;
  const unrealizedPnlPct = totalCost > 0 ? (unrealizedPnl / totalCost) * 100 : 0;

  const stopLossPriceRaw = buyPrice * (1 - cutLossPct / 100);
  const takeProfitPriceRaw = buyPrice * (1 + takeProfitPct / 100);

  const stopLossPrice = isIdx
    ? Math.max(1, Math.round(stopLossPriceRaw))
    : Number(stopLossPriceRaw.toFixed(2));
  const takeProfitPrice = isIdx
    ? Math.max(1, Math.round(takeProfitPriceRaw))
    : Number(takeProfitPriceRaw.toFixed(2));

  const maxLossNominal = (buyPrice - stopLossPrice) * totalShares;
  const targetGainNominal = (takeProfitPrice - buyPrice) * totalShares;
  const riskRewardRatio = cutLossPct > 0 ? takeProfitPct / cutLossPct : 0;

  const hitStopLoss = stock.price <= stopLossPrice;
  const hitTakeProfit = stock.price >= takeProfitPrice;

  const formatMoney = (val: number) => {
    if (isIdx) {
      return `Rp ${Math.round(val).toLocaleString("id-ID")}`;
    }
    const idrApprox = Math.round(val * usdIdrRate);
    return `$${val.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} (≈ Rp ${idrApprox.toLocaleString("id-ID")})`;
  };

  return (
    <div className="editorial-card overflow-hidden rounded-xl">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] bg-[#F7F6F3]/80 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-[#1E3A5F]" />
          <div>
            <div className="label-meta">
              ALAT BANTU MANAJEMEN RISIKO &amp; KALKULATOR CUT LOSS
            </div>
            <h3 className="mt-0.5 text-[15px] font-semibold text-[#141413]">
              Simulasi Modal, Stop Loss &amp; Target Profit ({stock.symbol})
            </h3>
          </div>
        </div>
        <span className="font-mono-num rounded-md border border-black/10 bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#1E3A5F]">
          Risk : Reward = 1 : {riskRewardRatio.toFixed(1)}
        </span>
      </div>

      <div className="space-y-4 bg-white p-5">
        {/* Form Input Interaktif */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="label-meta block">
              Harga Beli Rata-Rata ({stock.currency})
            </span>
            <input
              type="number"
              min={1}
              step={isIdx ? 5 : 0.1}
              value={buyPriceInput}
              onChange={(e) => setBuyPriceInput(e.target.value)}
              className="font-mono-num mt-1.5 h-10 w-full rounded-lg border border-black/15 bg-[#FAF9F6] px-3 text-[13.5px] font-semibold text-[#141413] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
            />
          </label>

          <div className="block">
            <span className="label-meta block">
              Jumlah ({isIdx ? "Lot (100 lbr/lot)" : "Lembar"})
            </span>
            <input
              type="number"
              min={1}
              step={1}
              value={qtyInput}
              onChange={(e) => setQtyInput(e.target.value)}
              className="font-mono-num mt-1.5 h-10 w-full rounded-lg border border-black/15 bg-[#FAF9F6] px-3 text-[13.5px] font-semibold text-[#141413] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
            />
            <div className="mt-1.5 flex gap-1">
              {(isIdx ? [5, 10, 25, 50] : [5, 10, 25, 50]).map((presetQty) => (
                <button
                  key={presetQty}
                  type="button"
                  onClick={() => setQtyInput(String(presetQty))}
                  className={`font-mono-num rounded border px-1.5 py-0.5 text-[10.5px] font-semibold ${
                    Number(qtyInput) === presetQty
                      ? "border-[#1E3A5F] bg-[#1E3A5F] text-white"
                      : "border-black/10 bg-[#F7F6F3] text-[#666660] hover:text-[#141413]"
                  }`}
                >
                  {presetQty}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="label-meta block">Batas Cut Loss (%)</span>
            <div className="mt-1.5 flex items-center gap-1.5">
              <input
                type="number"
                min={0.5}
                max={50}
                step={0.5}
                value={cutLossPctInput}
                onChange={(e) => setCutLossPctInput(e.target.value)}
                className="font-mono-num h-10 w-full rounded-lg border border-[#B91C1C]/30 bg-[#B91C1C]/[0.03] px-3 text-[13.5px] font-semibold text-[#B91C1C] focus:border-[#B91C1C] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="mt-1.5 flex gap-1">
              {[3, 5, 8, 10].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setCutLossPctInput(String(pct))}
                  className={`font-mono-num rounded border px-1.5 py-0.5 text-[10.5px] font-semibold ${
                    Number(cutLossPctInput) === pct
                      ? "border-[#B91C1C] bg-[#B91C1C] text-white"
                      : "border-black/10 bg-[#F7F6F3] text-[#666660] hover:text-[#141413]"
                  }`}
                >
                  -{pct}%
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="label-meta block">Target Profit (%)</span>
            <div className="mt-1.5 flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                max={300}
                step={1}
                value={takeProfitPctInput}
                onChange={(e) => setTakeProfitPctInput(e.target.value)}
                className="font-mono-num h-10 w-full rounded-lg border border-[#15803D]/30 bg-[#15803D]/[0.03] px-3 text-[13.5px] font-semibold text-[#15803D] focus:border-[#15803D] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="mt-1.5 flex gap-1">
              {[8, 12, 20, 30].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setTakeProfitPctInput(String(pct))}
                  className={`font-mono-num rounded border px-1.5 py-0.5 text-[10.5px] font-semibold ${
                    Number(takeProfitPctInput) === pct
                      ? "border-[#15803D] bg-[#15803D] text-white"
                      : "border-black/10 bg-[#F7F6F3] text-[#666660] hover:text-[#141413]"
                  }`}
                >
                  +{pct}%
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Status Alert Posisi Saat Ini */}
        {hitStopLoss && (
          <div className="flex items-start gap-2.5 rounded-lg border border-[#B91C1C]/30 bg-[#B91C1C]/[0.06] px-4 py-3 text-[12.5px] text-[#B91C1C]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>Peringatan Batas Cut Loss:</strong> Harga pasar saat ini (
              <span className="font-mono-num font-semibold">
                {formatStockPrice(stock.price, stock.currency)}
              </span>
              ) sudah menyentuh atau di bawah batas jual pengaman Anda (
              <span className="font-mono-num font-semibold">
                {formatStockPrice(stopLossPrice, stock.currency)}
              </span>
              ). Pertimbangkan disiplin manajemen risiko agar kerugian tidak membesar.
            </div>
          </div>
        )}

        {hitTakeProfit && (
          <div className="flex items-start gap-2.5 rounded-lg border border-[#15803D]/30 bg-[#15803D]/[0.06] px-4 py-3 text-[12.5px] text-[#15803D]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>Target Profit Tercapai:</strong> Harga pasar sekarang
              sudah melampaui target keuntungan Anda. Anda bisa mempertimbangkan
              amankan keuntungan (<em>take profit</em>) secara bertahap.
            </div>
          </div>
        )}

        {/* 3 Hasil Perhitungan Utama */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-lg border border-black/[0.08] bg-[#FAF9F6] p-4">
            <div className="label-meta">
              Modal Masuk &amp; Estimasi Posisi ({qty} {unitName} / {totalShares.toLocaleString("id-ID")} lbr)
            </div>
            <div className="font-mono-num mt-1.5 text-[15px] font-semibold text-[#141413]">
              Modal: {formatMoney(totalCost)}
            </div>
            <div
              className={`font-mono-num mt-1 text-[12.5px] font-semibold ${
                unrealizedPnl > 0
                  ? "text-[#15803D]"
                  : unrealizedPnl < 0
                  ? "text-[#B91C1C]"
                  : "text-[#666660]"
              }`}
            >
              Posisi kini:{" "}
              {unrealizedPnl >= 0 ? "+" : "-"}
              {formatMoney(Math.abs(unrealizedPnl))} (
              {unrealizedPnlPct >= 0 ? "+" : ""}
              {unrealizedPnlPct.toFixed(2)}%)
            </div>
          </div>

          <div className="rounded-lg border border-[#B91C1C]/25 bg-[#B91C1C]/[0.04] p-4">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B91C1C]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Batas Harga Cut Loss (-{cutLossPct}%)</span>
            </div>
            <div className="font-mono-num mt-1.5 text-[18px] font-bold text-[#B91C1C]">
              {formatStockPrice(stopLossPrice, stock.currency)}
            </div>
            <div className="mt-1 text-[12px] text-[#666660]">
              Rugi maksimal terbatasi:{" "}
              <span className="font-mono-num font-semibold text-[#B91C1C]">
                -{formatMoney(maxLossNominal)}
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-[#15803D]/25 bg-[#15803D]/[0.04] p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#15803D]">
              Target Harga Take Profit (+{takeProfitPct}%)
            </div>
            <div className="font-mono-num mt-1.5 text-[18px] font-bold text-[#15803D]">
              {formatStockPrice(takeProfitPrice, stock.currency)}
            </div>
            <div className="mt-1 text-[12px] text-[#666660]">
              Potensi keuntungan:{" "}
              <span className="font-mono-num font-semibold text-[#15803D]">
                +{formatMoney(targetGainNominal)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
