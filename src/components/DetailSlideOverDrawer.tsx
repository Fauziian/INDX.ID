"use client";

import React, { useEffect } from "react";
import { CheckCircle2, Fuel, Info, ShieldAlert, TrendingDown, TrendingUp, X } from "lucide-react";
import { CommodityItem } from "@/types/price";
import {
  formatPlainDiffLabel,
  formatRupiah,
  formatSignedPct,
  formatSignedRupiah,
  formatTimestampWIB,
  formatUsd,
} from "@/lib/format";
import {
  getCommodityImage,
  getCommodityImageStyle,
} from "@/lib/media/commodity-images";
import { ProductPhoto } from "./ProductPhoto";
import { SparklineChart } from "./SparklineChart";
import { MultiYearOverlayChart } from "./MultiYearOverlayChart";

interface DetailSlideOverDrawerProps {
  item: CommodityItem | null;
  regionName: string;
  onClose: () => void;
}

export function DetailSlideOverDrawer({
  item,
  regionName,
  onClose,
}: DetailSlideOverDrawerProps) {
  useEffect(() => {
    if (!item) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const imgSpec = getCommodityImage(item);
  const imgStyle = getCommodityImageStyle(imgSpec);
  const pb = item.pricingBreakdown;
  const domesticWeightPct = 100 - pb.globalWeightPct;

  // Penjelasan 1 kalimat yang mudah dipahami masyarakat awam
  const plainReasonSentence =
    pb.globalWeightPct >= 65
      ? `Harga barang ini sangat dipengaruhi (${pb.globalWeightPct}%) oleh patokan harga dunia (${formatUsd(
          pb.globalRefUsd
        )}) dan kurs Dolar AS (1 USD = ${formatRupiah(
          pb.usdIdrRate
        )}), ditambah sekitar ${pb.domesticAdjustmentPct.toFixed(
          1
        )}% biaya pajak serta pengiriman distributor resmi di Indonesia.`
      : `Sekitar ${domesticWeightPct}% harga barang ini ditentukan oleh kondisi pasokan panen, cuaca, dan ongkos angkut di Indonesia, sedangkan ${pb.globalWeightPct}% sisanya mengikuti acuan pasar dunia (${formatUsd(
          pb.globalRefUsd
        )}) dan kurs Rupiah.`;

  // Indikator skenario kemungkinan naik / stabil / turun (jangka pendek & ~10 hari ke depan)
  const scenarioData = (() => {
    const mom = item.momPct;
    const dod = item.dodPct;
    const isReg = Boolean(item.isRegulatedRetail);
    const fxPressure = pb.usdIdrRate >= 16500 ? 1 : 0;

    if (isReg) {
      const upScore = Math.min(45, Math.max(15, 22 + fxPressure * 12 + (mom > 0.5 ? 8 : 0)));
      const downScore = Math.min(25, Math.max(10, mom < -0.5 ? 20 : 12));
      const stableScore = 100 - upScore - downScore;
      return {
        dominant: "Stabil Berkala",
        dominantCls: "border-[#1E3A5F]/25 bg-[#1E3A5F]/10 text-[#1E3A5F]",
        upPct: upScore,
        stablePct: stableScore,
        downPct: downScore,
        shortTermNote:
          "Harga ritel cenderung tetap stabil harian selama belum ada pengumuman evaluasi berkala.",
        tenDayNote:
          fxPressure > 0
            ? "Dalam 10 hari ke depan tetap perlu mewaspadai tekanan kurs USD/IDR & minyak mentah dunia menjelang periode penyesuaian berikutnya."
            : "Skenario utama tetap stabil hingga tanggal evaluasi berkala berikutnya bila minyak dunia & kurs Rupiah terkendali.",
      };
    }

    const pressure = dod * 4 + mom * 1.8 + fxPressure * 4;
    const upScore = Math.round(Math.min(72, Math.max(18, 34 + pressure)));
    const downScore = Math.round(Math.min(68, Math.max(14, 28 - pressure * 0.85)));
    const stableScore = Math.max(10, 100 - upScore - downScore);
    const normUp = Math.round((upScore / (upScore + downScore + stableScore)) * 100);
    const normDown = Math.round((downScore / (upScore + downScore + stableScore)) * 100);
    const normStable = 100 - normUp - normDown;

    const dominant =
      normUp >= normStable && normUp >= normDown
        ? "Berpeluang Menguat / Naik"
        : normDown > normUp && normDown >= normStable
        ? "Berpeluang Terkoreksi / Turun"
        : "Cenderung Stabil";
    const dominantCls =
      dominant.includes("Naik")
        ? "border-[#B91C1C]/25 bg-[#B91C1C]/10 text-[#B91C1C]"
        : dominant.includes("Turun")
        ? "border-[#15803D]/25 bg-[#15803D]/10 text-[#15803D]"
        : "border-[#1E3A5F]/25 bg-[#1E3A5F]/10 text-[#1E3A5F]";

    return {
      dominant,
      dominantCls,
      upPct: normUp,
      stablePct: normStable,
      downPct: normDown,
      shortTermNote:
        dod > 0.2
          ? "Momentum jangka pendek menunjukkan tekanan kenaikan pasokan/permintaan."
          : dod < -0.2
          ? "Momentum jangka pendek sedikit melandai seiring tambahan pasokan."
          : "Pergerakan harian relatif tenang tanpa lonjakan mendadak.",
      tenDayNote:
        normUp > 45
          ? "Skenario ~10 hari ke depan: waspadai potensi kenaikan lanjutan jika permintaan atau biaya distribusi meningkat."
          : normDown > 42
          ? "Skenario ~10 hari ke depan: peluang penurunan bertahap terbuka apabila pasokan lancar."
          : "Skenario ~10 hari ke depan: diproyeksikan bergerak terbatas di kisaran rata-rata bulanan.",
    };
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141413]/40 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Rincian harga ${item.name}`}
    >
      <div
        className="flex h-full w-full max-w-[840px] flex-col border-l border-black/10 bg-[#F6F5F2]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Panel dengan Foto Asli */}
        <div className="flex items-start justify-between gap-4 border-b border-black/[0.08] bg-white px-6 py-5">
          <div className="flex items-start gap-4">
            <div className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-lg border border-black/10 bg-[#EFEDE8]">
              <ProductPhoto
                src={imgSpec.src}
                alt={item.name}
                imgStyle={imgStyle}
                className="h-[72px] w-[72px] object-cover"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-num rounded border border-black/10 bg-[#F6F5F2] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#141413]">
                  {item.code}
                </span>
                {item.dataKindLabel && (
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10.5px] font-semibold ${
                      item.dataKindLabel === "Feed pasar"
                        ? "border-[#15803D]/25 bg-[#15803D]/10 text-[#15803D]"
                        : "border-[#1E3A5F]/20 bg-[#1E3A5F]/[0.08] text-[#1E3A5F]"
                    }`}
                  >
                    {item.dataKindLabel}
                  </span>
                )}
                <span className="label-meta">{item.categoryLabel}</span>
                <span className="text-black/20">•</span>
                <span className="label-meta text-[#1E3A5F]">{regionName}</span>
              </div>
              <h2 className="mt-1 text-[22px] font-semibold tracking-tight text-[#141413]">
                {item.name}
              </h2>
              <p className="text-[13px] text-[#666660]">{item.shortSpec}</p>
              <div
                suppressHydrationWarning
                className="font-mono-num mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[#666660]"
              >
                <span>Sumber: {item.sourceName}</span>
                <span>•</span>
                <span>Terakhir diperbarui: {formatTimestampWIB(item.lastUpdatedAt)}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel rincian"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white text-[#666660] transition-colors duration-150 hover:border-[#141413] hover:text-[#141413]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Konten Scrollable */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Kartu Ringkasan Harga */}
          <div className="editorial-card grid grid-cols-2 divide-y divide-black/[0.06] rounded-xl sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-4">
              <div className="label-meta">Harga Saat Ini</div>
              <div className="font-mono-num mt-1.5 text-[20px] font-semibold text-[#141413]">
                {formatRupiah(item.currentPrice)}
              </div>
              <div className="mt-0.5 text-[11.5px] text-[#666660]">
                per {item.unit}
              </div>
            </div>

            <div className="p-4">
              <div className="label-meta">Dibanding Kemarin</div>
              <div
                className={`mt-1.5 text-[14px] font-semibold ${
                  Math.abs(item.dodNominal) < 25
                    ? "text-[#666660]"
                    : item.dodNominal > 0
                    ? "text-[#B91C1C]"
                    : "text-[#15803D]"
                }`}
              >
                {formatPlainDiffLabel(item.dodNominal, "kemarin")}
              </div>
              <div className="font-mono-num mt-0.5 text-[11.5px] text-[#666660]">
                {formatSignedPct(item.dodPct)}
              </div>
            </div>

            <div className="p-4">
              <div className="label-meta">Dibanding Bulan Lalu</div>
              <div
                className={`mt-1.5 text-[14px] font-semibold ${
                  Math.abs(item.momNominal) < 25
                    ? "text-[#666660]"
                    : item.momNominal > 0
                    ? "text-[#B91C1C]"
                    : "text-[#15803D]"
                }`}
              >
                {formatPlainDiffLabel(item.momNominal, "bulan lalu")}
              </div>
              <div className="font-mono-num mt-0.5 text-[11.5px] text-[#666660]">
                {formatSignedPct(item.momPct)}
              </div>
            </div>

            <div className="p-4">
              <div className="label-meta">Dibanding Tahun Lalu</div>
              <div
                className={`mt-1.5 text-[14px] font-semibold ${
                  Math.abs(item.yoyNominal) < 25
                    ? "text-[#666660]"
                    : item.yoyNominal > 0
                    ? "text-[#B91C1C]"
                    : "text-[#15803D]"
                }`}
              >
                {formatPlainDiffLabel(item.yoyNominal, "tahun lalu")}
              </div>
              <div className="font-mono-num mt-0.5 text-[11.5px] text-[#666660]">
                {formatSignedPct(item.yoyPct)}
              </div>
            </div>
          </div>

          {/* Rincian Faktor Penyebab Harga dengan Penjelasan 1 Kalimat Awam */}
          <div className="editorial-card overflow-hidden rounded-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] bg-[#F6F5F2]/60 px-5 py-3.5">
              <div>
                <div className="label-meta">PENYEBAB PERGERAKAN HARGA</div>
                <h3 className="text-[15px] font-semibold text-[#141413]">
                  Faktor Global (USD) &amp; Biaya Distribusi Indonesia
                </h3>
              </div>
              <span suppressHydrationWarning className="font-mono-num text-[11.5px] text-[#666660]">
                Terakhir diperbarui: {formatTimestampWIB(pb.lastTickAt)}
              </span>
            </div>

            <div className="border-b border-black/[0.06] bg-white px-5 py-3.5">
              <p className="text-[13.5px] leading-relaxed text-[#141413]">
                {plainReasonSentence}
              </p>
            </div>

            <div className="grid grid-cols-1 divide-y divide-black/[0.06] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="p-4">
                <div className="label-meta text-[#1E3A5F]">
                  Acuan Harga Global
                </div>
                <div className="font-mono-num mt-1 text-[16px] font-semibold text-[#141413]">
                  {formatUsd(pb.globalRefUsd)}
                  {item.isGlobalBenchmark ? " / Barel" : ""}
                </div>
                <div className="mt-0.5 text-[12px] text-[#666660]">
                  {pb.globalRefLabel} (setara{" "}
                  <span className="font-mono-num font-medium text-[#141413]">
                    {formatRupiah(pb.globalEquivalentIdr)}
                  </span>
                  )
                </div>
                {item.isGlobalBenchmark && (
                  <div className="font-mono-num mt-1 text-[11px] font-medium text-[#1E3A5F]">
                    1 barel ≈ 158,99 liter (≈{" "}
                    {formatRupiah(Math.round(item.currentPrice / 158.99))}/L mentah)
                  </div>
                )}
              </div>

              <div className="p-4">
                <div className="label-meta text-[#1E3A5F]">Kurs Rupiah</div>
                <div className="font-mono-num mt-1 text-[16px] font-semibold text-[#141413]">
                  {formatRupiah(pb.usdIdrRate)}
                </div>
                <div className="mt-0.5 text-[12px] text-[#666660]">
                  1 USD hari ini ({formatSignedPct(pb.usdIdrDeltaPct, 2)})
                </div>
              </div>

              <div className="p-4">
                <div className="label-meta">Biaya Distribusi Lokal ID</div>
                <div className="font-mono-num mt-1 text-[16px] font-semibold text-[#141413]">
                  +{pb.domesticAdjustmentPct.toFixed(1)}%
                </div>
                <div className="mt-0.5 text-[12px] text-[#666660]">
                  {pb.domesticFactorLabel}
                </div>
              </div>
            </div>
          </div>

          {/* Indikator Tekanan Biaya BBM (Khusus Item BBM) */}
          {item.fuelCostPressure && (
            <div className="editorial-card overflow-hidden rounded-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] bg-[#F6F5F2]/60 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <Fuel className="h-4 w-4 text-[#1E3A5F]" />
                  <div>
                    <div className="label-meta">
                      INDIKATOR TEKANAN BIAYA BBM (BRENT/WTI + KURS USD/IDR)
                    </div>
                    <h3 className="text-[15px] font-semibold text-[#141413]">
                      Tekanan Eksternal Harga BBM
                    </h3>
                  </div>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    item.fuelCostPressure.level === "Tinggi"
                      ? "border-[#B91C1C]/25 bg-[#B91C1C]/10 text-[#B91C1C]"
                      : item.fuelCostPressure.level === "Moderat"
                      ? "border-[#B45309]/25 bg-[#B45309]/10 text-[#B45309]"
                      : "border-[#15803D]/25 bg-[#15803D]/10 text-[#15803D]"
                  }`}
                >
                  Tekanan {item.fuelCostPressure.level} (
                  {item.fuelCostPressure.combinedPressurePct >= 0 ? "+" : ""}
                  {item.fuelCostPressure.combinedPressurePct.toFixed(1)}%)
                </span>
              </div>

              <div className="space-y-3 bg-white p-5">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-lg border border-black/[0.07] bg-[#FAF9F6] px-3 py-2.5">
                    <div className="label-meta">Brent (BZ=F)</div>
                    <div className="font-mono-num mt-1 text-[14px] font-semibold text-[#141413]">
                      {formatUsd(item.fuelCostPressure.brentUsd)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-black/[0.07] bg-[#FAF9F6] px-3 py-2.5">
                    <div className="label-meta">WTI (CL=F)</div>
                    <div className="font-mono-num mt-1 text-[14px] font-semibold text-[#141413]">
                      {formatUsd(item.fuelCostPressure.wtiUsd)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-black/[0.07] bg-[#FAF9F6] px-3 py-2.5">
                    <div className="label-meta">ICP (ESDM)</div>
                    <div className="font-mono-num mt-1 text-[14px] font-semibold text-[#141413]">
                      {formatUsd(item.fuelCostPressure.icpUsd)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-black/[0.07] bg-[#FAF9F6] px-3 py-2.5">
                    <div className="label-meta">Kurs USD/IDR</div>
                    <div className="font-mono-num mt-1 text-[14px] font-semibold text-[#141413]">
                      {formatRupiah(item.fuelCostPressure.usdIdrRate)}
                    </div>
                  </div>
                </div>
                <p className="text-[12.5px] leading-relaxed text-[#141413]">
                  {item.fuelCostPressure.explanation}
                </p>
              </div>
            </div>
          )}

          {/* Skenario Kemungkinan Pergerakan Harga (Jangka Pendek & ~10 Hari ke Depan) */}
          <div className="editorial-card overflow-hidden rounded-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] bg-[#F6F5F2]/60 px-5 py-3.5">
              <div>
                <div className="label-meta">
                  INDIKATOR SKENARIO PERGERAKAN (JANGKA PENDEK &amp; ~10 HARI KE DEPAN)
                </div>
                <h3 className="text-[15px] font-semibold text-[#141413]">
                  Estimasi Arah Kewaspadaan Harga
                </h3>
              </div>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${scenarioData.dominantCls}`}
              >
                {scenarioData.dominant}
              </span>
            </div>

            <div className="space-y-3.5 bg-white p-5">
              {/* Bar Probabilitas Skenario */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-lg border border-[#B91C1C]/20 bg-[#B91C1C]/[0.04] p-3">
                  <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#B91C1C]">
                    <span className="inline-flex items-center gap-1">
                      <TrendingUp className="h-3.5 w-3.5" />
                      Kemungkinan Naik
                    </span>
                    <span className="font-mono-num">{scenarioData.upPct}%</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/5">
                    <div
                      className="h-full bg-[#B91C1C]"
                      style={{ width: `${scenarioData.upPct}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-lg border border-[#1E3A5F]/20 bg-[#1E3A5F]/[0.04] p-3">
                  <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#1E3A5F]">
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Kemungkinan Stabil
                    </span>
                    <span className="font-mono-num">{scenarioData.stablePct}%</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/5">
                    <div
                      className="h-full bg-[#1E3A5F]"
                      style={{ width: `${scenarioData.stablePct}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-lg border border-[#15803D]/20 bg-[#15803D]/[0.04] p-3">
                  <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#15803D]">
                    <span className="inline-flex items-center gap-1">
                      <TrendingDown className="h-3.5 w-3.5" />
                      Kemungkinan Turun
                    </span>
                    <span className="font-mono-num">{scenarioData.downPct}%</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/5">
                    <div
                      className="h-full bg-[#15803D]"
                      style={{ width: `${scenarioData.downPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 text-[12.5px] text-[#666660] sm:grid-cols-2">
                <div className="rounded-lg border border-black/[0.06] bg-[#FAF9F6] px-3.5 py-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#141413]">
                    Jangka Pendek (1–3 Hari)
                  </div>
                  <p className="mt-1 leading-relaxed">{scenarioData.shortTermNote}</p>
                </div>
                <div className="rounded-lg border border-black/[0.06] bg-[#FAF9F6] px-3.5 py-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#141413]">
                    Proyeksi Kewaspadaan (~10 Hari)
                  </div>
                  <p className="mt-1 leading-relaxed">{scenarioData.tenDayNote}</p>
                </div>
              </div>

              {(item.isRegulatedRetail || item.retailPolicyNote) && (
                <div className="flex items-start gap-2 rounded-lg border border-[#1E3A5F]/20 bg-[#1E3A5F]/[0.05] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#141413]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F]" />
                  <div>
                    <strong>Transparansi Kebijakan &amp; Acuan:</strong>{" "}
                    {item.retailPolicyNote ??
                      "Untuk BBM dan Oli, harga ritel tidak bergerak otomatis setiap menit seperti aset bursa, melainkan dipengaruhi kebijakan/penyesuaian berkala serta tekanan eksternal seperti harga minyak mentah dunia dan kurs USD/IDR—sehingga indikator pergerakan ditampilkan sebagai estimasi skenario kewaspadaan, bukan kepastian harga resmi."}
                  </div>
                </div>
              )}

              {!item.isRegulatedRetail && (
                <div className="flex items-start gap-2 rounded-lg border border-black/[0.07] bg-[#FAF9F6] px-3.5 py-2 text-[11.5px] text-[#666660]">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1E3A5F]" />
                  <span>
                    Indikator di atas merupakan estimasi skenario kewaspadaan berbasis tren historis dan tekanan distribusi, bukan kepastian harga resmi esok hari.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Tren Harian (30 Hari Terakhir) & Rentang 1 Tahun */}
          <div className="editorial-card flex flex-col justify-between gap-4 rounded-xl p-5 sm:flex-row sm:items-center">
            <div>
              <div className="label-meta">TREN HARIAN (30 HARI TERAKHIR)</div>
              <div className="mt-1.5 text-[14px] font-semibold text-[#141413]">
                Kemarin:{" "}
                <span className="font-mono-num">
                  {formatRupiah(item.previousDayPrice)}
                </span>
              </div>
              <div className="mt-1 font-mono-num text-[12px] text-[#666660]">
                Rentang 1 tahun: {formatRupiah(item.low52W)} –{" "}
                {formatRupiah(item.high52W)}
              </div>
            </div>
            <SparklineChart
              item={item}
              timeframe="30H"
              width={220}
              height={54}
            />
          </div>

          {/* Grafik Perbandingan Lengkap: Tahun Ini vs Tahun Lalu vs 2 Tahun Lalu */}
          <div className="editorial-card rounded-xl p-1">
            <MultiYearOverlayChart item={item} />
          </div>

          {/* Tabel Rincian Harga per Bulan dan per Tahun */}
          <div className="editorial-card overflow-hidden rounded-xl">
            <div className="border-b border-black/[0.06] px-5 py-3.5">
              <div className="label-meta">
                RINCIAN HARGA PER BULAN &amp; PER TAHUN
              </div>
              <h3 className="mt-0.5 text-[15px] font-semibold text-[#141413]">
                Perbandingan Harga Januari–Desember (2024 vs 2025 vs 2026)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-black/[0.08] bg-[#F6F5F2]/80">
                    <th className="label-meta py-2.5 pl-5 pr-2">Bulan</th>
                    <th className="label-meta px-2 py-2.5 text-right">
                      Tahun 2024
                    </th>
                    <th className="label-meta px-2 py-2.5 text-right">
                      Tahun 2025
                    </th>
                    <th className="label-meta px-2 py-2.5 text-right">
                      Tahun Ini (2026)
                    </th>
                    <th className="label-meta px-2 py-2.5 text-right">
                      Selisih vs 2025
                    </th>
                    <th className="label-meta py-2.5 pl-2 pr-5 text-right">
                      Perubahan (%)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.06] font-mono-num text-[12.5px]">
                  {item.monthlyMatrix.map((row) => {
                    const isCurrentMonth = row.monthIndex === 11;
                    return (
                      <tr
                        key={row.monthLabel}
                        className={
                          isCurrentMonth
                            ? "bg-[#1E3A5F]/[0.05] font-semibold"
                            : "hover:bg-[#F6F5F2]/60"
                        }
                      >
                        <td className="py-2.5 pl-5 pr-2 font-sans text-[12.5px] font-medium text-[#141413]">
                          {row.monthLabel}
                          {isCurrentMonth && (
                            <span className="ml-2 rounded bg-[#141413] px-1.5 py-0.5 font-mono-num text-[9.5px] text-white">
                              SAAT INI
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-2.5 text-right text-[#666660]">
                          {row.y2024 !== null ? formatRupiah(row.y2024) : "—"}
                        </td>
                        <td className="px-2 py-2.5 text-right text-[#1E3A5F]">
                          {row.y2025 !== null ? formatRupiah(row.y2025) : "—"}
                        </td>
                        <td className="px-2 py-2.5 text-right font-semibold text-[#141413]">
                          {row.y2026 !== null ? formatRupiah(row.y2026) : "—"}
                        </td>
                        <td
                          className={`px-2 py-2.5 text-right ${
                            (row.diffNominal25vs26 ?? 0) > 0
                              ? "text-[#B91C1C]"
                              : (row.diffNominal25vs26 ?? 0) < 0
                              ? "text-[#15803D]"
                              : "text-[#666660]"
                          }`}
                        >
                          {row.diffNominal25vs26 !== null
                            ? formatSignedRupiah(row.diffNominal25vs26)
                            : "—"}
                        </td>
                        <td
                          className={`py-2.5 pl-2 pr-5 text-right font-semibold ${
                            (row.diffPct25vs26 ?? 0) > 0.25
                              ? "text-[#B91C1C]"
                              : "text-[#15803D]"
                          }`}
                        >
                          {row.diffPct25vs26 !== null
                            ? formatSignedPct(row.diffPct25vs26)
                            : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Perbandingan Harga Antar Daerah */}
          <div className="editorial-card overflow-hidden rounded-xl">
            <div className="border-b border-black/[0.06] px-5 py-3.5">
              <div className="label-meta">PERBANDINGAN HARGA ANTAR DAERAH</div>
              <h3 className="mt-0.5 text-[15px] font-semibold text-[#141413]">
                Harga di 38 Provinsi Indonesia (Sabang–Merauke)
              </h3>
            </div>
            <div className="max-h-[340px] overflow-auto">
              <table className="w-full min-w-[540px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-black/[0.08] bg-[#F6F5F2]/80">
                    <th className="label-meta py-2.5 pl-5 pr-2">Provinsi</th>
                    <th className="label-meta px-2 py-2.5 text-right">Harga</th>
                    <th className="label-meta px-2 py-2.5 text-right">
                      Selisih vs Nasional
                    </th>
                    <th className="label-meta py-2.5 pl-2 pr-5">
                      Kondisi Pasar Lokal
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.06] text-[12.5px]">
                  {item.regionalBreakdown.map((reg) => (
                    <tr key={reg.regionId} className="hover:bg-[#F6F5F2]/60">
                      <td className="py-2.5 pl-5 pr-2 font-medium text-[#141413]">
                        {reg.regionName}
                      </td>
                      <td className="font-mono-num px-2 py-2.5 text-right font-semibold text-[#141413]">
                        {formatRupiah(reg.price)}
                      </td>
                      <td
                        className={`font-mono-num px-2 py-2.5 text-right font-medium ${
                          reg.diffFromNationalPct > 1
                            ? "text-[#B91C1C]"
                            : reg.diffFromNationalPct < -1
                            ? "text-[#15803D]"
                            : "text-[#666660]"
                        }`}
                      >
                        {formatSignedPct(reg.diffFromNationalPct)}
                      </td>
                      <td className="py-2.5 pl-2 pr-5 text-[12px] text-[#666660]">
                        {reg.marketNote}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Catatan & Pola Musiman */}
          <div className="editorial-card rounded-xl p-5">
            <div className="label-meta">KENAPA HARGA BERUBAH?</div>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#141413]">
              {item.volatilityNote}
            </p>
            <div className="mt-3.5 border-t border-black/[0.06] pt-3.5">
              <div className="label-meta mb-2">Pola Musiman yang Sering Terjadi</div>
              <ul className="space-y-1.5 text-[12.5px] text-[#666660]">
                {item.seasonalDrivers.map((driver, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono-num text-[#1E3A5F]">—</span>
                    <span>{driver}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
