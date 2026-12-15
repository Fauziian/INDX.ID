"use client";

import React, { useEffect } from "react";
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  Info,
  Scale,
  ShieldAlert,
  TrendingUp,
  X,
} from "lucide-react";
import { MarketMacroContext } from "@/types/price";
import {
  IhsgIndexSnapshot,
  StockActionRuleCheck,
  StockHealthCriterion,
  StockItem,
} from "@/types/stock";
import {
  buildStockThreePillarAnalysis,
  PillarStatus,
  StockPillarMetric,
} from "@/lib/engine/stock-decision-analysis";
import { formatRupiah, formatTimestampWIB } from "@/lib/format";
import {
  describeRelativeVolume,
  formatStockEps,
  formatStockPct,
  formatStockPrice,
  getActionBadgeStyle,
  getDecisionMatrixLabel,
  getMarketConditionStyle,
} from "./StockFormatters";
import { StockTradingChart } from "./StockTradingChart";
import { StockCutLossCalculator } from "./StockCutLossCalculator";

interface StockHealthDrawerProps {
  stock: StockItem | null;
  ihsgDrawerOpen: boolean;
  ihsg: IhsgIndexSnapshot;
  macro: MarketMacroContext;
  onClose: () => void;
}

export function StockHealthDrawer({
  stock,
  ihsgDrawerOpen,
  ihsg,
  macro,
  onClose,
}: StockHealthDrawerProps) {
  const isOpen = Boolean(stock) || ihsgDrawerOpen;

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Tampilan Drawer Khusus IHSG
  if (ihsgDrawerOpen && !stock) {
    return (
      <div
        className="fixed inset-0 z-50 flex justify-end bg-[#141413]/40 backdrop-blur-[2px]"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label="Grafik dan kondisi IHSG"
      >
        <div
          className="flex h-full w-full max-w-[840px] flex-col border-l border-black/10 bg-[#F6F5F2]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-4 border-b border-black/[0.08] bg-white px-6 py-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono-num rounded-md bg-[#141413] px-2 py-0.5 text-[12px] font-bold text-white">
                  {ihsg.symbol}
                </span>
                <span className="label-meta text-[#1E3A5F]">
                  {ihsg.trendLabel}
                </span>
              </div>
              <h2 className="mt-1.5 text-[21px] font-semibold text-[#141413]">
                {ihsg.name}
              </h2>
              <p className="mt-1 text-[13px] text-[#666660]">
                {ihsg.plainSummary}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel IHSG"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white text-[#666660] hover:border-[#141413] hover:text-[#141413]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-6">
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

            <div className="editorial-card grid grid-cols-3 divide-x divide-black/[0.06] rounded-xl">
              <MetricBox
                label="Posisi IHSG"
                value={ihsg.value.toLocaleString("id-ID", {
                  minimumFractionDigits: 2,
                })}
              />
              <MetricBox
                label="Penutupan Kemarin"
                value={ihsg.previousClose.toLocaleString("id-ID", {
                  minimumFractionDigits: 2,
                })}
              />
              <MetricBox
                label="Perubahan Hari Ini"
                value={`${ihsg.changePoints >= 0 ? "+" : ""}${
                  ihsg.changePoints
                } (${ihsg.changePct >= 0 ? "+" : ""}${ihsg.changePct.toFixed(
                  2
                )}%)`}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!stock) return null;

  const actionStyle = getActionBadgeStyle(stock.actionRecommendation);
  const decisionBadge = getDecisionMatrixLabel(stock.actionRecommendation);
  const condStyle = getMarketConditionStyle(stock.marketCondition);
  const analysis = buildStockThreePillarAnalysis(stock);
  const chgColor =
    stock.changePct > 0.05
      ? "text-[#15803D]"
      : stock.changePct < -0.05
      ? "text-[#B91C1C]"
      : "text-[#666660]";

  const idrEquivalent =
    stock.currency === "USD" ? Math.round(stock.price * macro.usdIdrRate) : null;

  const passedCount = stock.actionRules.filter((r) => r.passed).length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141413]/40 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Rincian & cek kesehatan ${stock.symbol}`}
    >
      <div
        className="flex h-full w-full max-w-[860px] flex-col border-l border-black/10 bg-[#F6F5F2]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Sticky */}
        <div className="flex items-start justify-between gap-4 border-b border-black/[0.08] bg-white px-6 py-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-num rounded-md bg-[#141413] px-2 py-0.5 text-[12px] font-bold text-white">
                {stock.symbol}
              </span>
              <span
                className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${condStyle}`}
              >
                {stock.marketConditionLabel}
              </span>
              <span
                className={`font-mono-num rounded-md border px-2 py-0.5 text-[11px] font-bold tracking-wide ${actionStyle.badgeClass}`}
              >
                {decisionBadge.shortText}
              </span>
              <span className="rounded-md border border-black/10 bg-[#F7F6F3] px-2 py-0.5 text-[11px] font-semibold text-[#141413]">
                {stock.actionTierLabel}
              </span>
              <span className="text-black/20">•</span>
              <span className="label-meta text-[#1E3A5F]">{stock.sector}</span>
            </div>
            <h2 className="mt-1.5 text-[21px] font-semibold tracking-tight text-[#141413]">
              {stock.name}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <span className="font-mono-num text-[22px] font-semibold text-[#141413]">
                {formatStockPrice(stock.price, stock.currency)}
              </span>
              <span
                className={`font-mono-num text-[14px] font-semibold ${chgColor}`}
              >
                ({formatStockPct(stock.changePct)} hari ini)
              </span>
              {idrEquivalent !== null && (
                <span className="font-mono-num text-[12.5px] text-[#666660]">
                  ≈ {formatRupiah(idrEquivalent)}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel detail saham"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white text-[#666660] transition-colors duration-150 hover:border-[#141413] hover:text-[#141413]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Konten Scrollable */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* 1. Grafik Candlestick Menyatu dengan Volume & MA */}
          <StockTradingChart
            target={{
              symbol: stock.symbol,
              name: stock.name,
              price: stock.price,
              previousClosePrice: stock.previousClosePrice,
              changePct: stock.changePct,
              currency: stock.currency,
              candles: stock.candles,
              lastUpdatedAt: stock.lastUpdatedAt,
            }}
          />

          {/* 2. Matriks Keputusan: INVEST / HOLD / SELL + Alasan & Syarat di Balik Keputusan */}
          <div
            className={`editorial-card overflow-hidden rounded-xl border-l-4 ${actionStyle.cardBorderClass}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] bg-[#F6F5F2]/70 px-5 py-3.5">
              <div>
                <div className="label-meta">
                  MATRIKS KEPUTUSAN INVESTOR • {passedCount}/
                  {stock.actionRules.length} SYARAT TERPENUHI
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span
                    className={`font-mono-num rounded-md border px-2 py-0.5 text-[11px] font-bold ${actionStyle.badgeClass}`}
                  >
                    {analysis.decisionCode}
                  </span>
                  <h3 className="text-[15px] font-semibold text-[#141413]">
                    {analysis.decisionTitle}
                  </h3>
                </div>
              </div>
              <span className="font-mono-num text-[11px] text-[#666660]">
                Update: {formatTimestampWIB(stock.lastUpdatedAt)}
              </span>
            </div>

            <div className="space-y-3 border-b border-black/[0.06] bg-white px-5 py-4">
              <p className="text-[13.5px] font-medium leading-relaxed text-[#141413]">
                {analysis.decisionHeadline}
              </p>
              <div className="rounded-lg border border-[#1E3A5F]/20 bg-[#1E3A5F]/[0.04] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#141413]">
                {analysis.strategyAdvice}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="rounded-lg border border-[#15803D]/20 bg-[#15803D]/[0.05] px-3 py-2 text-[12px]">
                  <span className="font-semibold text-[#15803D]">
                    Target Profit:{" "}
                  </span>
                  <span className="font-mono-num text-[#141413]">
                    {stock.targetProfitNote}
                  </span>
                </div>
                <div className="rounded-lg border border-[#B91C1C]/20 bg-[#B91C1C]/[0.05] px-3 py-2 text-[12px]">
                  <span className="font-semibold text-[#B91C1C]">
                    Batas Risiko (Stop Loss):{" "}
                  </span>
                  <span className="font-mono-num text-[#141413]">
                    {stock.stopLossNote}
                  </span>
                </div>
              </div>

              {/* Alasan & Syarat di Balik Keputusan */}
              <div className="grid grid-cols-1 gap-3 pt-1 lg:grid-cols-3">
                <div className="rounded-lg border border-[#15803D]/20 bg-[#15803D]/[0.03] p-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#15803D]">
                    Poin Pendukung
                  </div>
                  <ul className="mt-1.5 space-y-1.5 text-[12px] leading-snug text-[#141413]">
                    {analysis.decisionReasons.supportingPoints.map((pt, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#15803D]" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-[#B91C1C]/20 bg-[#B91C1C]/[0.03] p-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#B91C1C]">
                    Poin Waspada &amp; Risiko
                  </div>
                  <ul className="mt-1.5 space-y-1.5 text-[12px] leading-snug text-[#141413]">
                    {analysis.decisionReasons.warningPoints.map((pt, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B91C1C]" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-[#1E3A5F]/20 bg-[#1E3A5F]/[0.03] p-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#1E3A5F]">
                    Prasyarat Validasi Sinyal
                  </div>
                  <ul className="mt-1.5 space-y-1.5 text-[12px] leading-snug text-[#141413]">
                    {analysis.decisionReasons.validationPrerequisites.map((pt, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1E3A5F]" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="divide-y divide-black/[0.06] bg-white">
              {stock.actionRules.map((rule) => (
                <RuleCheckRow key={rule.id} rule={rule} />
              ))}
            </div>
          </div>

          {/* 2A. Tiga Pilar Analisis Emiten / Saham */}
          <div className="space-y-3">
            <div className="px-0.5">
              <div className="label-meta">ANALISIS TERSTRUKTUR PER EMITEN</div>
              <h3 className="mt-0.5 text-[16px] font-semibold text-[#141413]">
                Tiga Pilar Evaluasi: Fundamental, Valuasi &amp; Teknikal
              </h3>
            </div>

            {/* Pilar 1: Kualitas Fundamental */}
            <PillarCard
              number="PILAR 1"
              title="Kualitas Fundamental (Kesehatan Bisnis)"
              icon={<Building2 className="h-4 w-4 text-[#1E3A5F]" />}
              status={analysis.fundamental.status}
              summary={analysis.fundamental.summary}
              note={analysis.fundamental.sectorContextNote}
              metrics={analysis.fundamental.metrics}
            />

            {/* Pilar 2: Valuasi & Margin of Safety */}
            <PillarCard
              number="PILAR 2"
              title={`Valuasi Harga (${analysis.valuation.valuationBand}) & Margin of Safety`}
              icon={<Scale className="h-4 w-4 text-[#1E3A5F]" />}
              status={analysis.valuation.status}
              summary={analysis.valuation.summary}
              metrics={analysis.valuation.metrics}
            />

            {/* Pilar 3: Teknikal & Likuiditas */}
            <PillarCard
              number="PILAR 3"
              title="Teknikal & Likuiditas (Momentum & Titik Pantau)"
              icon={<TrendingUp className="h-4 w-4 text-[#1E3A5F]" />}
              status={analysis.technical.status}
              summary={analysis.technical.summary}
              metrics={analysis.technical.metrics}
            />
          </div>

          {/* 2B. Kalkulator Cut Loss & Target Profit Interaktif */}
          <StockCutLossCalculator stock={stock} usdIdrRate={macro.usdIdrRate} />

          {/* 3. Checklist Sederhana: Cek Kesehatan Perusahaan */}
          <div className="editorial-card overflow-hidden rounded-xl">
            <div className="border-b border-black/[0.06] bg-[#F6F5F2]/70 px-5 py-3.5">
              <div className="label-meta">CEK KESEHATAN PERUSAHAAN</div>
              <h3 className="mt-0.5 text-[15px] font-semibold text-[#141413]">
                4 Indikator Fundamental Perusahaan
              </h3>
            </div>

            <div className="divide-y divide-black/[0.06]">
              {stock.healthChecklist.map((item) => (
                <ChecklistRow key={item.key} criterion={item} />
              ))}
            </div>
          </div>

          {/* 4. Data Perdagangan & Rasio Lengkap */}
          <div className="editorial-card overflow-hidden rounded-xl">
            <div className="border-b border-black/[0.06] px-5 py-3.5">
              <div className="label-meta">DATA RASIO &amp; PERDAGANGAN</div>
            </div>
            <div className="grid grid-cols-2 divide-x divide-y divide-black/[0.06] sm:grid-cols-3">
              <MetricBox label="Kapitalisasi Pasar" value={stock.marketCapDisplay} />
              <MetricBox label="Volume Transaksi" value={stock.volumeDisplay} />
              <MetricBox
                label="Aktivitas Volume"
                value={describeRelativeVolume(stock.relativeVolume)}
              />
              <MetricBox
                label="Rasio P/E (TTM)"
                value={
                  stock.peRatio !== null ? `${stock.peRatio.toFixed(2)}x` : "—"
                }
              />
              <MetricBox
                label="EPS Terdilusi (TTM)"
                value={formatStockEps(stock.epsTtm, stock.currency)}
              />
              <MetricBox
                label="Dividen Tahunan"
                value={
                  stock.dividendYieldPct !== null
                    ? `${stock.dividendYieldPct.toFixed(2)}%`
                    : "—"
                }
              />
            </div>
          </div>

          {/* 5. Ringkasan Edukasi Singkat Pemula & Disclaimer Riset */}
          <div className="editorial-card overflow-hidden rounded-xl">
            <div className="flex items-center gap-2 border-b border-black/[0.06] bg-[#F6F5F2]/70 px-5 py-3">
              <BookOpen className="h-4 w-4 text-[#1E3A5F]" />
              <div>
                <div className="label-meta">PANDUAN RINGKAS PEMULA</div>
                <h3 className="text-[14px] font-semibold text-[#141413]">
                  Cara Membaca Rasio &amp; Menghindari Keputusan Ikut-Ikutan
                </h3>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 bg-white p-4 sm:grid-cols-3 sm:px-5">
              {analysis.beginnerTips.map((tip) => (
                <div
                  key={tip.title}
                  className="rounded-lg border border-black/[0.07] bg-[#FAF9F6] p-3"
                >
                  <div className="text-[12px] font-semibold text-[#141413]">
                    {tip.title}
                  </div>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-[#666660]">
                    {tip.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-black/[0.08] bg-white px-4 py-3.5 text-[12px] leading-relaxed text-[#666660]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F]" />
            <div>
              <strong className="font-semibold text-[#141413]">
                Disclaimer Riset &amp; Edukasi:
              </strong>{" "}
              Seluruh analisis Tiga Pilar, matriks keputusan (INVEST / HOLD / SELL),
              estimasi nilai wajar, grafik, dan Kalkulator Cut Loss di INDX.ID bersifat
              informasi dan alat bantu riset pasar — bukan saran investasi pasti,
              ajakan mutlak membeli/menjual efek tertentu, maupun jaminan imbal hasil.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function RuleCheckRow({ rule }: { rule: StockActionRuleCheck }) {
  const badge =
    rule.severity === "pass"
      ? {
          icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" />,
          text: "LOLOS",
          cls: "bg-[#15803D]/10 text-[#15803D]",
        }
      : rule.severity === "warn"
      ? {
          icon: <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" />,
          text: "PERINGATAN",
          cls: "bg-[#B45309]/10 text-[#B45309]",
        }
      : {
          icon: <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" />,
          text: "GAGAL",
          cls: "bg-[#B91C1C]/10 text-[#B91C1C]",
        };

  return (
    <div className="flex items-start justify-between gap-3 px-5 py-3">
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5">{badge.icon}</div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-semibold text-[#141413]">
              {rule.label}
            </span>
            <span
              className={`font-mono-num rounded px-1.5 py-0.5 text-[10px] font-bold ${badge.cls}`}
            >
              {badge.text}
            </span>
          </div>
          <p className="mt-0.5 text-[12px] text-[#666660]">
            {rule.thresholdNote}
          </p>
        </div>
      </div>
      <div className="font-mono-num shrink-0 text-right text-[12px] font-semibold text-[#141413]">
        {rule.actualValue}
      </div>
    </div>
  );
}

function ChecklistRow({ criterion }: { criterion: StockHealthCriterion }) {
  const icon =
    criterion.status === "good" ? (
      <CheckCircle2 className="h-5 w-5 shrink-0 text-[#15803D]" />
    ) : criterion.status === "risk" ? (
      <AlertCircle className="h-5 w-5 shrink-0 text-[#B91C1C]" />
    ) : (
      <Info className="h-5 w-5 shrink-0 text-[#1E3A5F]" />
    );

  const badgeCls =
    criterion.status === "good"
      ? "bg-[#15803D]/10 text-[#15803D]"
      : criterion.status === "risk"
      ? "bg-[#B91C1C]/10 text-[#B91C1C]"
      : "bg-[#1E3A5F]/10 text-[#1E3A5F]";

  return (
    <div className="flex items-start justify-between gap-4 p-4 sm:px-5">
      <div className="flex items-start gap-3">
        <div className="mt-0.5">{icon}</div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[14px] font-semibold text-[#141413]">
              {criterion.title}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${badgeCls}`}
            >
              {criterion.badgeText}
            </span>
          </div>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#666660]">
            {criterion.summary}
          </p>
        </div>
      </div>
      <div className="font-mono-num shrink-0 text-right text-[12.5px] font-semibold text-[#141413]">
        {criterion.metricDisplay}
      </div>
    </div>
  );
}

function PillarCard({
  number,
  title,
  icon,
  status,
  summary,
  note,
  metrics,
}: {
  number: string;
  title: string;
  icon: React.ReactNode;
  status: PillarStatus;
  summary: string;
  note?: string;
  metrics: StockPillarMetric[];
}) {
  const statusPill =
    status === "good"
      ? {
          text: "Kondisi Sehat",
          cls: "border-[#15803D]/25 bg-[#15803D]/10 text-[#15803D]",
        }
      : status === "risk"
      ? {
          text: "Perlu Waspada",
          cls: "border-[#B91C1C]/25 bg-[#B91C1C]/10 text-[#B91C1C]",
        }
      : {
          text: "Moderat / Netral",
          cls: "border-[#1E3A5F]/25 bg-[#1E3A5F]/10 text-[#1E3A5F]",
        };

  return (
    <div className="editorial-card overflow-hidden rounded-xl">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] bg-[#F6F5F2]/70 px-5 py-3">
        <div className="flex items-center gap-2">
          {icon}
          <div>
            <div className="label-meta">{number}</div>
            <h4 className="text-[14px] font-semibold text-[#141413]">{title}</h4>
          </div>
        </div>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusPill.cls}`}
        >
          {statusPill.text}
        </span>
      </div>

      <div className="space-y-3 bg-white p-4 sm:px-5">
        <p className="text-[12.5px] leading-relaxed text-[#141413]">{summary}</p>
        {note && (
          <div className="flex items-start gap-2 rounded-lg border border-black/[0.07] bg-[#FAF9F6] px-3 py-2 text-[11.5px] leading-relaxed text-[#666660]">
            <BarChart3 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1E3A5F]" />
            <span>{note}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {metrics.map((m) => {
            const dotCls =
              m.status === "good"
                ? "bg-[#15803D]"
                : m.status === "risk"
                ? "bg-[#B91C1C]"
                : "bg-[#1E3A5F]";
            return (
              <div
                key={m.label}
                className="flex items-start justify-between gap-3 rounded-lg border border-black/[0.07] bg-[#FAF9F6]/70 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotCls}`} />
                    <span className="text-[12px] font-semibold text-[#141413]">
                      {m.label}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[#666660]">
                    {m.benchmarkOrContext}
                  </div>
                </div>
                <div className="font-mono-num shrink-0 text-right text-[12px] font-semibold text-[#141413]">
                  {m.value}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function MetricBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-3.5">
      <div className="label-meta">{label}</div>
      <div className="font-mono-num mt-1 text-[13px] font-semibold text-[#141413]">
        {value}
      </div>
    </div>
  );
}
