import { TickDirection } from "@/types/price";
import {
  IhsgIndexSnapshot,
  StockActionRecommendation,
  StockActionRuleCheck,
  StockActionTierLabel,
  StockCandlePoint,
  StockDashboardResponse,
  StockHealthCriterion,
  StockItem,
  StockMarketCondition,
  StockMarketCounts,
  StockMarketId,
  StockRadarHighlights,
  StockSignalType,
  StockTickPayload,
  VsIhsgAlignment,
} from "@/types/stock";
import { IDX_SEED_STOCKS, SeedStockDefinition } from "@/lib/data/stocks-idx";
import { GLOBAL_SEED_STOCKS } from "@/lib/data/stocks-global";
import { MONTH_LABELS_ID } from "@/lib/data/constants";
import {
  getMacroContextSnapshot,
  syncExternalFxRateIfDue,
} from "@/lib/engine/global-indonesia-pricing";

interface LiveStockState {
  driftsPct: Record<string, number>;
  ihsgDriftPct: number;
  ihsgPrevTickValue: number;
  lastTickMs: number;
  tickSeq: number;
  lastTickAt: string;
}

const MIN_STOCK_TICK_MS = 850;
const IHSG_BASE_VALUE = 5128.64;
const IHSG_PREV_CLOSE = 5170.5;

const globalForStocks = globalThis as unknown as {
  __pantauStockEngine?: LiveStockState;
};

function getStockEngineState(): LiveStockState {
  if (!globalForStocks.__pantauStockEngine) {
    globalForStocks.__pantauStockEngine = {
      driftsPct: {},
      ihsgDriftPct: 0,
      ihsgPrevTickValue: IHSG_BASE_VALUE,
      lastTickMs: Date.now(),
      tickSeq: 1,
      lastTickAt: new Date().toISOString(),
    };
  }
  const state = globalForStocks.__pantauStockEngine;
  // Pastikan state HMR/cache lama tidak bertahan di kisaran 7.1xx
  if (state.ihsgPrevTickValue > 6500 || state.ihsgPrevTickValue < 3000) {
    state.ihsgPrevTickValue = IHSG_BASE_VALUE;
    state.ihsgDriftPct = 0;
  }
  return state;
}

function pseudoRandomSigned(seed: number): number {
  const x = Math.sin(seed * 19.137 + 41.923) * 43758.5453;
  const frac = x - Math.floor(x);
  return frac * 2 - 1;
}

function hashSymbol(sym: string): number {
  let h = 2166136261;
  for (let i = 0; i < sym.length; i++) {
    h ^= sym.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 10000;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function roundStockPrice(raw: number, market: StockMarketId): number {
  if (market === "global") {
    return Number(Math.max(0.5, raw).toFixed(2));
  }
  if (raw < 200) return Math.max(1, Math.round(raw));
  if (raw < 500) return Math.round(raw / 2) * 2;
  if (raw < 2000) return Math.round(raw / 5) * 5;
  if (raw < 5000) return Math.round(raw / 10) * 10;
  return Math.round(raw / 25) * 25;
}

export function isHealthyBlueChip(
  seed: SeedStockDefinition,
  currentChangePct: number
): boolean {
  const largeCap =
    seed.market === "idx"
      ? seed.marketCapNumericBillions >= 10_000
      : seed.marketCapNumericBillions >= 50;
  const maxPe = seed.market === "idx" ? 25 : 38;
  const goodPe =
    seed.peRatio !== null && seed.peRatio > 0 && seed.peRatio <= maxPe;
  const positiveEps = seed.epsTtm !== null && seed.epsTtm > 0;
  const positiveAnalyst =
    seed.analystRating === "Pembelian" ||
    seed.analystRating === "Pembelian kuat";
  const notCrashing = currentChangePct > -3.5;

  return largeCap && goodPe && positiveEps && positiveAnalyst && notCrashing;
}

export function classifyStockSignal(
  seed: SeedStockDefinition,
  livePrice: number,
  liveChangePct: number
): { signal: StockSignalType; label: string; reason: string } {
  const hasNegEps = seed.epsTtm !== null && seed.epsTtm < 0;
  const hasExtremePe = seed.peRatio !== null && seed.peRatio > 50;
  const sharpDrop = liveChangePct <= -3.0;
  const severeEpsDrop =
    seed.epsGrowthYoyPct !== null && seed.epsGrowthYoyPct <= -50;
  const sellRating =
    seed.analystRating === "Penjualan" ||
    seed.analystRating === "Penjualan kuat";
  const isPennyIdx = seed.market === "idx" && livePrice < 100;
  const lowLiquidity = seed.relativeVolume < 0.25;

  if (sellRating) {
    return {
      signal: "downgrade",
      label: "Tekanan Jual / Downgrade",
      reason: `Analis memberi peringkat "${seed.analystRating}" karena prospek ritel tertekan.`,
    };
  }
  if (sharpDrop || (severeEpsDrop && liveChangePct < -1.0)) {
    const reasons: string[] = [];
    if (sharpDrop)
      reasons.push(`turun ${Math.abs(liveChangePct).toFixed(2)}% hari ini`);
    if (severeEpsDrop)
      reasons.push(`laba turun ${seed.epsGrowthYoyPct?.toFixed(1)}% YoY`);
    if (hasNegEps) reasons.push("perusahaan masih rugi");
    return {
      signal: "downgrade",
      label: "Tekanan Jual / Downgrade",
      reason: `Risiko tinggi: ${reasons.join(", ")}.`,
    };
  }

  if (
    hasNegEps ||
    hasExtremePe ||
    isPennyIdx ||
    (liveChangePct >= 3.0 &&
      (lowLiquidity || seed.peRatio === null || seed.peRatio > 35))
  ) {
    const flags: string[] = [];
    if (hasNegEps) flags.push("laba perusahaan masih negatif");
    if (hasExtremePe) flags.push(`harga terlalu mahal (P/E ${seed.peRatio?.toFixed(1)}x)`);
    if (isPennyIdx) flags.push("saham harga kecil di bawah Rp100");
    if (lowLiquidity && liveChangePct >= 2.0)
      flags.push(`kenaikan pada transaksi sepi`);
    return {
      signal: "speculative",
      label: "Waspada Volatilitas",
      reason:
        flags.length > 0
          ? `Perlu hati-hati: ${flags.join(", ")}.`
          : "Pergerakan harga terlalu cepat dengan risiko tinggi.",
    };
  }

  if (isHealthyBlueChip(seed, liveChangePct)) {
    return {
      signal: "strong",
      label: "Fundamental Sehat",
      reason: `Perusahaan besar, untung stabil, dan banyak direkomendasikan analis.`,
    };
  }

  return {
    signal: "stable",
    label: "Cenderung Stabil",
    reason:
      Math.abs(liveChangePct) <= 0.75
        ? `Harga bergerak tenang${
            seed.dividendYieldPct && seed.dividendYieldPct >= 3
              ? ` dengan dividen ${seed.dividendYieldPct.toFixed(1)}% per tahun`
              : ""
          }.`
        : "Perusahaan mencetak untung dengan fluktuasi wajar.",
  };
}

export function classifyMarketCondition(
  seed: SeedStockDefinition,
  liveChangePct: number,
  signal: StockSignalType
): { condition: StockMarketCondition; label: string } {
  if (
    liveChangePct > 0.75 ||
    (liveChangePct >= 0.15 && (seed.epsGrowthYoyPct ?? 0) > 10)
  ) {
    return { condition: "uptrend", label: "Sedang Naik" };
  }
  if (
    liveChangePct <= -1.5 ||
    (liveChangePct < -0.5 && signal === "downgrade")
  ) {
    return { condition: "downtrend", label: "Turun" };
  }
  return { condition: "sideways", label: "Stabil" };
}

export function evaluateActionRuleEngine(
  seed: SeedStockDefinition,
  livePrice: number,
  liveChangePct: number,
  signal: StockSignalType
): {
  actionRecommendation: StockActionRecommendation;
  actionLabel: string;
  actionTierLabel: StockActionTierLabel;
  plainReason: string;
  targetProfitNote: string;
  stopLossNote: string;
  actionSummary: string;
  actionRules: StockActionRuleCheck[];
} {
  const ccy = seed.currency;
  const maxHealthyPe = seed.market === "idx" ? 25 : 38;
  const minBlueChipCap = seed.market === "idx" ? 10_000 : 50;

  const epsPositive = seed.epsTtm !== null && seed.epsTtm > 0;
  const ruleProfit: StockActionRuleCheck = {
    id: "profit",
    label: "Perusahaan Mencetak Untung (EPS > 0)",
    severity: epsPositive
      ? "pass"
      : seed.epsTtm !== null && seed.epsTtm < 0
      ? "fail"
      : "warn",
    passed: epsPositive,
    actualValue:
      seed.epsTtm !== null
        ? `${seed.epsTtm.toLocaleString("id-ID", {
            maximumFractionDigits: 2,
          })} ${ccy}`
        : "Data kosong",
    thresholdNote: "Wajib positif (> 0) agar terhindar dari perusahaan rugi.",
  };

  const hasReasonablePe =
    seed.peRatio !== null && seed.peRatio > 0 && seed.peRatio <= maxHealthyPe;
  const hasExtremePe = seed.peRatio !== null && seed.peRatio > 50;
  const ruleValuation: StockActionRuleCheck = {
    id: "valuation",
    label: `Harga Wajar (P/E ≤ ${maxHealthyPe}x)`,
    severity: hasReasonablePe
      ? "pass"
      : hasExtremePe || seed.peRatio === null
      ? "fail"
      : "warn",
    passed: hasReasonablePe,
    actualValue:
      seed.peRatio !== null ? `${seed.peRatio.toFixed(2)}x` : "Tidak ada P/E",
    thresholdNote:
      "P/E > 50x atau negatif menandakan harga sudah terlalu mahal.",
  };

  const sellRating =
    seed.analystRating === "Penjualan" ||
    seed.analystRating === "Penjualan kuat";
  const severeDrop = liveChangePct <= -3.0;
  const severeEpsCollapse =
    seed.epsGrowthYoyPct !== null && seed.epsGrowthYoyPct <= -50;
  const riskPass = !severeDrop && !severeEpsCollapse && !sellRating;
  const ruleRisk: StockActionRuleCheck = {
    id: "riskLimit",
    label: "Aman dari Tekanan Jual & Downgrade",
    severity: riskPass ? "pass" : "fail",
    passed: riskPass,
    actualValue: `${liveChangePct >= 0 ? "+" : ""}${liveChangePct.toFixed(2)}%`,
    thresholdNote:
      "Gagal bila turun > 3% sehari, rating Penjualan, atau laba anjlok > 50%.",
  };

  const hasGrowthOrBuy =
    (seed.epsGrowthYoyPct !== null && seed.epsGrowthYoyPct > 0) ||
    seed.analystRating === "Pembelian" ||
    seed.analystRating === "Pembelian kuat" ||
    (seed.dividendYieldPct !== null && seed.dividendYieldPct >= 4.0);
  const ruleMomentumGrowth: StockActionRuleCheck = {
    id: "momentumGrowth",
    label: "Laba Tumbuh, Dividen Tinggi, atau Didukung Analis",
    severity: hasGrowthOrBuy ? "pass" : "warn",
    passed: hasGrowthOrBuy,
    actualValue:
      seed.epsGrowthYoyPct !== null
        ? `Laba YoY ${
            seed.epsGrowthYoyPct >= 0 ? "+" : ""
          }${seed.epsGrowthYoyPct.toFixed(1)}% • ${seed.analystRating}`
        : seed.analystRating,
    thresholdNote:
      "Menunjukkan bisnis bertumbuh atau membagi hasil dividen rutin.",
  };

  const isPennyIdx = seed.market === "idx" && livePrice < 100;
  const liquidEnough = seed.relativeVolume >= 0.25 && !isPennyIdx;
  const ruleLiquidity: StockActionRuleCheck = {
    id: "liquidity",
    label: "Mudah Diperjualbelikan (Vol Relatif ≥ 0,25x)",
    severity: liquidEnough ? "pass" : isPennyIdx ? "fail" : "warn",
    passed: liquidEnough,
    actualValue: `${seed.relativeVolume.toFixed(2)}x${
      isPennyIdx ? " • < Rp100" : ""
    }`,
    thresholdNote:
      "Volume sepi atau harga di bawah Rp100 menyulitkan jual-beli aman.",
  };

  const actionRules = [
    ruleProfit,
    ruleValuation,
    ruleRisk,
    ruleMomentumGrowth,
    ruleLiquidity,
  ];

  const formatTarget = (mult: number) => {
    const p = roundStockPrice(livePrice * mult, seed.market);
    return seed.currency === "USD"
      ? `$${p.toFixed(2)}`
      : `Rp${Math.round(p).toLocaleString("id-ID")}`;
  };

  // 1. Waspada / Evaluasi Risiko (Risiko tinggi atau rugi/jatuh tajam)
  if (
    signal === "downgrade" ||
    !ruleRisk.passed ||
    (seed.epsTtm !== null && seed.epsTtm < 0)
  ) {
    const plainReason =
      seed.epsTtm !== null && seed.epsTtm < 0
        ? "Perusahaan masih mencatat rugi dan harga rentan turun lebih dalam."
        : sellRating
        ? "Banyak analis menyarankan evaluasi risiko karena tekanan kinerja berlanjut."
        : "Harga sedang turun tajam hari ini; pertimbangkan batas risiko / stop loss.";

    return {
      actionRecommendation: "SELL",
      actionLabel: "Evaluasi Risiko",
      actionTierLabel: "Waspada / Evaluasi Risiko",
      plainReason,
      targetProfitNote: "Tunggu tren berbalik naik di atas rata-rata mingguan",
      stopLossNote: `Batas aman keluar segera di bawah ${formatTarget(0.97)}`,
      actionSummary: plainReason,
      actionRules,
    };
  }

  // 2. Amankan Profit (Bertahap) — Valuasi P/E ekstrem (>50x)
  if (hasExtremePe) {
    const plainReason =
      "Harga saham sudah tergolong mahal dibanding labanya; pertimbangkan amankan profit bertahap.";
    return {
      actionRecommendation: "SELL",
      actionLabel: "Amankan Profit",
      actionTierLabel: "Amankan Profit (Bertahap)",
      plainReason,
      targetProfitNote: `Area ambil untung bertahap di ${formatTarget(1.03)}`,
      stopLossNote: `Amankan profit jika turun menembus ${formatTarget(0.96)}`,
      actionSummary: plainReason,
      actionRules,
    };
  }

  const isCheapHighDiv =
    ruleProfit.passed &&
    seed.peRatio !== null &&
    seed.peRatio <= 12 &&
    (seed.dividendYieldPct ?? 0) >= 5.0 &&
    ruleRisk.passed &&
    ruleLiquidity.passed;

  const isBlueChipVal =
    seed.marketCapNumericBillions >= minBlueChipCap &&
    seed.peRatio !== null &&
    seed.peRatio <= 15;

  // 3. Akumulasi Terukur atau Akumulasi Bertahap (Valuasi & Dividen)
  if (
    ruleProfit.passed &&
    ruleValuation.passed &&
    ruleRisk.passed &&
    ruleMomentumGrowth.passed &&
    ruleLiquidity.passed &&
    (liveChangePct >= 0 || isBlueChipVal)
  ) {
    if (isCheapHighDiv && liveChangePct <= 0.5) {
      const plainReason = `Perusahaan untung, valuasi tergolong murah, dan dividen ${seed.dividendYieldPct?.toFixed(
        1
      )}% setahun.`;
      return {
        actionRecommendation: "BUY",
        actionLabel: "Akumulasi (Dividen)",
        actionTierLabel: "Akumulasi Bertahap (Valuasi & Dividen)",
        plainReason,
        targetProfitNote: `Target wajar +12% menuju ${formatTarget(1.12)}`,
        stopLossNote: `Batas risiko (Stop Loss) di ${formatTarget(0.94)}`,
        actionSummary: plainReason,
        actionRules,
      };
    }

    const plainReason =
      "Perusahaan untung, valuasi masih wajar, dan likuiditas mendukung akumulasi bertahap.";
    return {
      actionRecommendation: "BUY",
      actionLabel: "Akumulasi Terukur",
      actionTierLabel: "Akumulasi Terukur (Potensi Menguat)",
      plainReason,
      targetProfitNote: `Target kenaikan +15% ke ${formatTarget(1.15)}`,
      stopLossNote: `Batas risiko (Stop Loss) di ${formatTarget(0.94)}`,
      actionSummary: plainReason,
      actionRules,
    };
  }

  // 4. Pantau / Hold
  const plainReason =
    "Perusahaan masih untung dan stabil, tapi belum ada dorongan naik yang kuat.";
  return {
    actionRecommendation: "HOLD",
    actionLabel: "Pantau / Hold",
    actionTierLabel: "Pantau / Hold",
    plainReason,
    targetProfitNote: `Tunggu tembus naik ke ${formatTarget(1.06)}`,
    stopLossNote: `Batas waspada jika turun ke ${formatTarget(0.95)}`,
    actionSummary: plainReason,
    actionRules,
  };
}

function buildIhsgCandles(
  liveValue: number,
  previousClosePrice: number
): StockCandlePoint[] {
  const count = 72;
  const anchor = new Date();
  const h = hashSymbol("^JKSE");

  // Milestone historis IHSG 1 tahun terakhir (berpuncak di sekitar 1 Des 2025 = 8.646,9380)
  const anchorsDaysAgo: Array<[number, number]> = [
    [379, 8646.938], // ~1 Des 2025
    [365, 8515.0],   // ~15 Des 2025
    [330, 8120.0],
    [290, 7680.0],
    [245, 7240.0],
    [200, 6890.0],
    [155, 6420.0],
    [110, 5960.0],
    [75, 5580.0],
    [40, 5340.0],
    [15, 5240.0],
    [1, previousClosePrice],
    [0, liveValue],
  ];

  const interpAnchor = (daysAgo: number): number => {
    for (let k = 0; k < anchorsDaysAgo.length - 1; k++) {
      const [d0, v0] = anchorsDaysAgo[k];
      const [d1, v1] = anchorsDaysAgo[k + 1];
      if (daysAgo <= d0 && daysAgo >= d1) {
        const span = d0 - d1 || 1;
        const t = (d0 - daysAgo) / span;
        return v0 + (v1 - v0) * t;
      }
    }
    return previousClosePrice;
  };

  const closes: number[] = [];
  for (let i = 0; i < count; i++) {
    if (i === count - 1) {
      closes.push(liveValue);
      continue;
    }
    if (i === count - 2) {
      closes.push(previousClosePrice);
      continue;
    }
    const daysAgo = ((count - 1 - i) / (count - 1)) * 365;
    const guide = interpAnchor(daysAgo);
    const wave =
      i === 0
        ? 0
        : Math.sin((i / count) * Math.PI * 10 + (h % 7)) * guide * 0.011 +
          pseudoRandomSigned(h + i * 3.1) * guide * 0.008;
    closes.push(Number((guide + wave).toFixed(2)));
  }

  const candles: StockCandlePoint[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(anchor);
    const daysAgo = Math.round(((count - 1 - i) / (count - 1)) * 365);
    d.setUTCDate(anchor.getUTCDate() - daysAgo);
    const day = String(d.getUTCDate()).padStart(2, "0");
    const mIdx = d.getUTCMonth();
    const mLabel = MONTH_LABELS_ID[mIdx] ?? "Des";
    const yrShort = String(d.getUTCFullYear()).slice(-2);

    const close = closes[i];
    const prevClose = i === 0 ? close : closes[i - 1];
    const open =
      i === count - 1
        ? previousClosePrice
        : Number(
            (prevClose * (1 + pseudoRandomSigned(h + i * 7.3) * 0.0035)).toFixed(2)
          );

    const bodyMax = Math.max(open, close);
    const bodyMin = Math.min(open, close);
    const wickSpread = Math.max(bodyMax * 0.007, Math.abs(close - open) * 0.55);
    const rawHigh = Number(
      (bodyMax + wickSpread * (0.4 + Math.abs(pseudoRandomSigned(h + i * 2.1)))).toFixed(2)
    );
    const high = i === 0 ? Math.max(rawHigh, 8646.94) : rawHigh;
    const low = Number(
      Math.max(
        1000,
        bodyMin - wickSpread * (0.4 + Math.abs(pseudoRandomSigned(h + i * 5.7)))
      ).toFixed(2)
    );

    const ma7 =
      i >= 6
        ? Number((closes.slice(i - 6, i + 1).reduce((a, b) => a + b, 0) / 7).toFixed(2))
        : null;
    const ma20 =
      i >= 19
        ? Number((closes.slice(i - 19, i + 1).reduce((a, b) => a + b, 0) / 20).toFixed(2))
        : null;

    const baseVol = 110;
    const volume = Math.round(
      baseVol *
        (0.65 + Math.abs(pseudoRandomSigned(h + i * 11.3)) * 1.05) *
        (i === count - 1 ? 1.15 : 1)
    );

    const refMa = ma20 ?? ma7 ?? close;
    const rawOsc = refMa > 0 ? ((close - refMa) / refMa) * 900 : 0;
    const oscillator = Number(clamp(rawOsc, -95, 95).toFixed(1));

    candles.push({
      timeLabel: `${mLabel} '${yrShort}`,
      fullDateLabel: `${day} ${mLabel} ${d.getUTCFullYear()}`,
      open,
      high,
      low,
      close,
      volume,
      ma7,
      ma20,
      oscillator,
      signalMarker: null,
    });
  }

  for (let i = 1; i < candles.length; i++) {
    const prevOsc = candles[i - 1].oscillator;
    const curOsc = candles[i].oscillator;
    if (prevOsc <= -10 && curOsc > -10) {
      candles[i].signalMarker = "buy";
    } else if (prevOsc >= 15 && curOsc < 15) {
      candles[i].signalMarker = "sell";
    }
  }

  return candles;
}

function buildStockCandles(
  symbolKey: string,
  basePrice: number,
  previousClosePrice: number,
  marketCondition: StockMarketCondition,
  relativeVolume: number,
  market: StockMarketId
): StockCandlePoint[] {
  // Maksimal 1 tahun terakhir (365 hari) sesuai kebijakan rentang historis saham
  const count = 72;
  const h = hashSymbol(symbolKey);
  const anchor = new Date();

  const startBias =
    marketCondition === "uptrend"
      ? -0.14
      : marketCondition === "downtrend"
      ? 0.16
      : 0.02;

  const closes: number[] = [];
  for (let i = 0; i < count; i++) {
    if (i === count - 1) {
      closes.push(basePrice);
      continue;
    }
    if (i === count - 2) {
      closes.push(previousClosePrice);
      continue;
    }
    const progress = i / (count - 2);
    const trendCurve = startBias * (1 - progress);
    const wave1 = Math.sin(progress * Math.PI * 3.5 + (h % 7)) * 0.032;
    const wave2 = Math.cos(progress * Math.PI * 8 + (h % 13)) * 0.015;
    const noise = pseudoRandomSigned(h + i * 3.1) * 0.014;
    const raw = previousClosePrice * (1 + trendCurve + wave1 + wave2 + noise);
    closes.push(roundStockPrice(raw, market));
  }

  const candles: StockCandlePoint[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(anchor);
    const daysAgo = Math.round(((count - 1 - i) / (count - 1)) * 365);
    d.setUTCDate(anchor.getUTCDate() - daysAgo);
    const day = String(d.getUTCDate()).padStart(2, "0");
    const mIdx = d.getUTCMonth();
    const mLabel = MONTH_LABELS_ID[mIdx] ?? "Des";
    const yrShort = String(d.getUTCFullYear()).slice(-2);

    const close = closes[i];
    const prevClose = i === 0 ? close : closes[i - 1];
    const open =
      i === count - 1
        ? previousClosePrice
        : roundStockPrice(
            prevClose * (1 + pseudoRandomSigned(h + i * 7.3) * 0.004),
            market
          );

    const bodyMax = Math.max(open, close);
    const bodyMin = Math.min(open, close);
    const wickSpread = Math.max(
      bodyMax * 0.009,
      Math.abs(close - open) * 0.65
    );
    const high = roundStockPrice(
      bodyMax + wickSpread * (0.4 + Math.abs(pseudoRandomSigned(h + i * 2.1))),
      market
    );
    const low = roundStockPrice(
      Math.max(
        market === "global" ? 0.5 : 1,
        bodyMin - wickSpread * (0.4 + Math.abs(pseudoRandomSigned(h + i * 5.7)))
      ),
      market
    );

    const ma7 =
      i >= 6
        ? Number(
            (
              closes.slice(i - 6, i + 1).reduce((a, b) => a + b, 0) / 7
            ).toFixed(2)
          )
        : null;
    const ma20 =
      i >= 19
        ? Number(
            (
              closes.slice(i - 19, i + 1).reduce((a, b) => a + b, 0) / 20
            ).toFixed(2)
          )
        : null;

    const baseVol = 100 * Math.max(0.25, relativeVolume);
    const moveBoost =
      Math.abs(close - open) / (open || 1) > 0.015 ? 1.65 : 1.0;
    const volume = Math.round(
      baseVol *
        moveBoost *
        (0.6 + Math.abs(pseudoRandomSigned(h + i * 11.3)) * 1.1) *
        (i === count - 1 ? 1.15 : 1)
    );

    const refMa = ma20 ?? ma7 ?? close;
    const rawOsc = refMa > 0 ? ((close - refMa) / refMa) * 900 : 0;
    const oscillator = Number(clamp(rawOsc, -95, 95).toFixed(1));

    candles.push({
      timeLabel: `${mLabel} '${yrShort}`,
      fullDateLabel: `${day} ${mLabel} ${d.getUTCFullYear()}`,
      open,
      high,
      low,
      close,
      volume,
      ma7,
      ma20,
      oscillator,
      signalMarker: null,
    });
  }

  for (let i = 1; i < candles.length; i++) {
    const prevOsc = candles[i - 1].oscillator;
    const curOsc = candles[i].oscillator;
    if (prevOsc <= -10 && curOsc > -10) {
      candles[i].signalMarker = "buy";
    } else if (prevOsc >= 15 && curOsc < 15) {
      candles[i].signalMarker = "sell";
    }
  }

  return candles;
}

export function buildStockHealthChecklist(
  seed: SeedStockDefinition
): StockHealthCriterion[] {
  const ccy = seed.currency;

  let prof: StockHealthCriterion;
  if (seed.epsTtm !== null && seed.epsTtm > 0) {
    prof = {
      key: "profitability",
      title: "Profitabilitas (Cetak Untung)",
      status: "good",
      badgeText: "Mencetak Untung",
      summary: "Perusahaan menghasilkan laba bersih positif per lembar saham.",
      metricDisplay: `EPS ${seed.epsTtm.toLocaleString("id-ID", {
        maximumFractionDigits: 2,
      })} ${ccy}`,
    };
  } else if (seed.epsTtm !== null && seed.epsTtm < 0) {
    prof = {
      key: "profitability",
      title: "Profitabilitas (Cetak Untung)",
      status: "risk",
      badgeText: "Masih Rugi",
      summary:
        "Laba per saham (EPS) tercatat negatif — perusahaan sedang mengalami kerugian.",
      metricDisplay: `EPS ${seed.epsTtm.toLocaleString("id-ID", {
        maximumFractionDigits: 2,
      })} ${ccy}`,
    };
  } else {
    prof = {
      key: "profitability",
      title: "Profitabilitas (Cetak Untung)",
      status: "neutral",
      badgeText: "Data Belum Lengkap",
      summary: "Laporan laba per saham (EPS TTM) belum tersedia atau nol.",
      metricDisplay: "EPS —",
    };
  }

  let val: StockHealthCriterion;
  if (seed.peRatio === null || seed.peRatio <= 0) {
    val = {
      key: "valuation",
      title: "Valuasi Harga (Rasio P/E)",
      status: "risk",
      badgeText: "Tidak Ada P/E",
      summary:
        "Rasio harga terhadap laba (P/E) tidak dapat dihitung karena laba negatif/kosong.",
      metricDisplay: "P/E —",
    };
  } else if (seed.peRatio < 15) {
    val = {
      key: "valuation",
      title: "Valuasi Harga (Rasio P/E)",
      status: "good",
      badgeText: "Murah / Wajar",
      summary:
        "Harga saham tergolong terjangkau dibanding kemampuan perusahaan mencetak laba.",
      metricDisplay: `P/E ${seed.peRatio.toFixed(2)}x`,
    };
  } else if (seed.peRatio <= 30) {
    val = {
      key: "valuation",
      title: "Valuasi Harga (Rasio P/E)",
      status: "neutral",
      badgeText: "Valuasi Sedang",
      summary:
        "Harga berada di rentang moderat; wajar untuk emiten bertumbuh atau defensif.",
      metricDisplay: `P/E ${seed.peRatio.toFixed(2)}x`,
    };
  } else {
    val = {
      key: "valuation",
      title: "Valuasi Harga (Rasio P/E)",
      status: "risk",
      badgeText: "Terlalu Mahal",
      summary:
        "P/E di atas 30x menandakan harga saham jauh lebih tinggi daripada labanya saat ini.",
      metricDisplay: `P/E ${seed.peRatio.toFixed(2)}x`,
    };
  }

  let growth: StockHealthCriterion;
  if (seed.epsGrowthYoyPct === null) {
    growth = {
      key: "growth",
      title: "Pertumbuhan Laba (YoY)",
      status: "neutral",
      badgeText: "Belum Tersedia",
      summary: "Perbandingan pertumbuhan laba tahunan belum dipublikasikan.",
      metricDisplay: "EPS YoY —",
    };
  } else if (seed.epsGrowthYoyPct > 0) {
    growth = {
      key: "growth",
      title: "Pertumbuhan Laba (YoY)",
      status: "good",
      badgeText: "Laba Tumbuh",
      summary: "Laba bersih perusahaan meningkat dibanding periode tahun lalu.",
      metricDisplay: `+${seed.epsGrowthYoyPct.toLocaleString("id-ID", {
        maximumFractionDigits: 2,
      })}%`,
    };
  } else {
    growth = {
      key: "growth",
      title: "Pertumbuhan Laba (YoY)",
      status: "risk",
      badgeText: "Laba Menyusut",
      summary:
        "Laba turun dibanding tahun lalu; perhatikan penyebab penurunan kinerja.",
      metricDisplay: `${seed.epsGrowthYoyPct.toLocaleString("id-ID", {
        maximumFractionDigits: 2,
      })}%`,
    };
  }

  const hasGoodDiv =
    seed.dividendYieldPct !== null && seed.dividendYieldPct >= 3.0;
  const hasBuyRating =
    seed.analystRating === "Pembelian" ||
    seed.analystRating === "Pembelian kuat";
  const hasSellRating =
    seed.analystRating === "Penjualan" ||
    seed.analystRating === "Penjualan kuat";

  const divStatus = hasSellRating
    ? "risk"
    : hasBuyRating || hasGoodDiv
    ? "good"
    : "neutral";

  const divStr =
    seed.dividendYieldPct !== null
      ? `${seed.dividendYieldPct.toFixed(2)}%`
      : "—";

  const divAnalyst: StockHealthCriterion = {
    key: "dividendAnalyst",
    title: "Dividen & Konsensus Analis",
    status: divStatus,
    badgeText: hasSellRating
      ? seed.analystRating
      : hasBuyRating
      ? seed.analystRating
      : hasGoodDiv
      ? "Dividen Menarik"
      : "Netral / Belum Dinilai",
    summary: `Imbal hasil dividen tahunan ${divStr} dengan konsensus analis: ${seed.analystRating}.`,
    metricDisplay: `Div ${divStr} • ${seed.analystRating}`,
  };

  return [prof, val, growth, divAnalyst];
}

export function advanceStockMarketTick(force = false): void {
  const state = getStockEngineState();
  const now = Date.now();
  if (!force && now - state.lastTickMs < MIN_STOCK_TICK_MS) {
    return;
  }

  const prevIhsgValue = Number(
    (IHSG_BASE_VALUE * (1 + state.ihsgDriftPct / 100)).toFixed(2)
  );
  state.ihsgPrevTickValue = prevIhsgValue;

  state.tickSeq += 1;
  state.lastTickMs = now;
  state.lastTickAt = new Date(now).toISOString();

  // Gerak mikro IHSG (±0.08% per tick)
  const ihsgStep = pseudoRandomSigned(state.tickSeq * 2.9) * 0.08;
  state.ihsgDriftPct = clamp(state.ihsgDriftPct * 0.9 + ihsgStep, -0.4, 0.4);

  const allSeeds = [...IDX_SEED_STOCKS, ...GLOBAL_SEED_STOCKS];
  allSeeds.forEach((seed, idx) => {
    const key = `${seed.market}:${seed.symbol}`;
    const selector = Math.abs(
      pseudoRandomSigned(state.tickSeq * 3.7 + idx * 11.1)
    );
    const prev = state.driftsPct[key] ?? 0;
    if (selector > 0.45) {
      const step = pseudoRandomSigned(state.tickSeq * 6.3 + idx * 17.9) * 0.14;
      state.driftsPct[key] = clamp(prev * 0.88 + step, -0.5, 0.5);
    } else {
      state.driftsPct[key] = prev * 0.96;
    }
  });
}

function buildIhsgSnapshot(includeCandles: boolean): IhsgIndexSnapshot {
  const state = getStockEngineState();
  const liveValue = Number(
    (IHSG_BASE_VALUE * (1 + state.ihsgDriftPct / 100)).toFixed(2)
  );
  const changePoints = Number((liveValue - IHSG_PREV_CLOSE).toFixed(2));
  const changePct = Number(
    ((changePoints / IHSG_PREV_CLOSE) * 100).toFixed(2)
  );
  const tickDirection: TickDirection =
    liveValue > state.ihsgPrevTickValue
      ? "up"
      : liveValue < state.ihsgPrevTickValue
      ? "down"
      : "flat";

  const trendLabel: IhsgIndexSnapshot["trendLabel"] =
    changePct > 0.25
      ? "Pasar Menguat"
      : changePct < -0.25
      ? "Tekanan Pasar"
      : "Konsolidasi";

  const plainSummary =
    trendLabel === "Pasar Menguat"
      ? "Indeks utama Bursa Indonesia bergerak positif ditopang saham bank dan energi besar."
      : trendLabel === "Tekanan Pasar"
      ? "Mayoritas saham sedang terkoreksi; fokus pada perusahaan untung dan tahan risiko."
      : "Pergerakan indeks cenderung datar; investor memilih saham stabil berdividen.";

  const condition: StockMarketCondition =
    changePct > 0.25 ? "uptrend" : changePct < -0.25 ? "downtrend" : "sideways";

  return {
    symbol: "^JKSE",
    name: "Indeks Harga Saham Gabungan (IHSG)",
    value: liveValue,
    previousClose: IHSG_PREV_CLOSE,
    previousTickValue: state.ihsgPrevTickValue,
    changePoints,
    changePct,
    tickDirection,
    trendLabel,
    plainSummary,
    candles: includeCandles
      ? buildIhsgCandles(liveValue, IHSG_PREV_CLOSE)
      : [],
    lastUpdatedAt: state.lastTickAt,
  };
}

function computeVsIhsg(
  stockChangePct: number,
  ihsgChangePct: number
): { vsIhsg: VsIhsgAlignment; vsIhsgLabel: string } {
  if (Math.abs(stockChangePct) <= 0.25) {
    return { vsIhsg: "neutral", vsIhsgLabel: "Netral" };
  }
  const ihsgPositive = ihsgChangePct >= 0;
  const stockPositive = stockChangePct > 0;
  if (ihsgPositive === stockPositive) {
    return { vsIhsg: "aligned", vsIhsgLabel: "Sejalan IHSG" };
  }
  return { vsIhsg: "contrarian", vsIhsgLabel: "Melawan IHSG" };
}

function buildStockItem(
  seed: SeedStockDefinition,
  ihsgChangePct: number,
  previousPrices?: Map<string, number>,
  includeCandles = true
): StockItem {
  const state = getStockEngineState();
  const key = `${seed.market}:${seed.symbol}`;
  const driftPct = state.driftsPct[key] ?? 0;

  const previousClosePrice =
    seed.changePct !== -100
      ? seed.price / (1 + seed.changePct / 100)
      : seed.price;

  const livePrice = roundStockPrice(
    seed.price * (1 + driftPct / 100),
    seed.market
  );
  const liveChangePct =
    previousClosePrice > 0
      ? Number(
          (
            ((livePrice - previousClosePrice) / previousClosePrice) *
            100
          ).toFixed(2)
        )
      : seed.changePct;

  const prevTick = previousPrices?.get(seed.symbol) ?? livePrice;
  const tickDirection: TickDirection =
    livePrice > prevTick ? "up" : livePrice < prevTick ? "down" : "flat";

  const { signal, label, reason } = classifyStockSignal(
    seed,
    livePrice,
    liveChangePct
  );
  const { condition, label: conditionLabel } = classifyMarketCondition(
    seed,
    liveChangePct,
    signal
  );
  const actionEval = evaluateActionRuleEngine(
    seed,
    livePrice,
    liveChangePct,
    signal
  );
  const { vsIhsg, vsIhsgLabel } = computeVsIhsg(liveChangePct, ihsgChangePct);

  const roundedPrevClose = roundStockPrice(previousClosePrice, seed.market);

  return {
    symbol: seed.symbol,
    name: seed.name,
    market: seed.market,
    currency: seed.currency,
    price: livePrice,
    previousClosePrice: roundedPrevClose,
    previousTickPrice: prevTick,
    changePct: liveChangePct,
    tickDirection,
    volumeDisplay: seed.volumeDisplay,
    relativeVolume: seed.relativeVolume,
    marketCapDisplay: seed.marketCapDisplay,
    marketCapNumericBillions: seed.marketCapNumericBillions,
    peRatio: seed.peRatio,
    epsTtm: seed.epsTtm,
    epsGrowthYoyPct: seed.epsGrowthYoyPct,
    dividendYieldPct: seed.dividendYieldPct,
    sector: seed.sector,
    analystRating: seed.analystRating,
    signal,
    signalLabel: label,
    signalReason: reason,
    marketCondition: condition,
    marketConditionLabel: conditionLabel,
    actionRecommendation: actionEval.actionRecommendation,
    actionLabel: actionEval.actionLabel,
    actionTierLabel: actionEval.actionTierLabel,
    plainReason: actionEval.plainReason,
    targetProfitNote: actionEval.targetProfitNote,
    stopLossNote: actionEval.stopLossNote,
    vsIhsg,
    vsIhsgLabel,
    actionSummary: actionEval.actionSummary,
    actionRules: actionEval.actionRules,
    healthChecklist: buildStockHealthChecklist(seed),
    candles: includeCandles
      ? buildStockCandles(
          seed.symbol,
          livePrice,
          roundedPrevClose,
          condition,
          seed.relativeVolume,
          seed.market
        )
      : [],
    lastUpdatedAt: state.lastTickAt,
  };
}

function computeCountsAndHighlights(
  items: StockItem[],
  seeds: SeedStockDefinition[]
): { counts: StockMarketCounts; highlights: StockRadarHighlights } {
  const seedMap = new Map(seeds.map((s) => [s.symbol, s]));

  const gainers = items.filter((i) => i.changePct > 0.05);
  const stable = items.filter(
    (i) =>
      Math.abs(i.changePct) <= 0.75 &&
      i.relativeVolume >= 0.1 &&
      (i.epsTtm === null || i.epsTtm >= 0)
  );
  const losersAlert = items.filter(
    (i) => i.changePct <= -3.0 || i.signal === "downgrade"
  );
  const healthy = items.filter((i) => {
    const s = seedMap.get(i.symbol);
    return s ? isHealthyBlueChip(s, i.changePct) : i.signal === "strong";
  });

  const buyCount = items.filter((i) => i.actionRecommendation === "BUY").length;
  const holdCount = items.filter(
    (i) => i.actionRecommendation === "HOLD"
  ).length;
  const sellCount = items.filter(
    (i) => i.actionRecommendation === "SELL"
  ).length;

  const topGainer =
    [...gainers].sort((a, b) => b.changePct - a.changePct)[0] ?? null;

  const stableDividendCandidates = items.filter(
    (i) =>
      i.signal !== "downgrade" &&
      i.signal !== "speculative" &&
      Math.abs(i.changePct) <= 1.2 &&
      (i.dividendYieldPct ?? 0) >= 2.0 &&
      (i.epsTtm ?? 0) > 0
  );
  const topStableDividend =
    [...stableDividendCandidates].sort(
      (a, b) => (b.dividendYieldPct ?? 0) - (a.dividendYieldPct ?? 0)
    )[0] ??
    stable[0] ??
    null;

  const topDowngradeAlert =
    [...losersAlert].sort((a, b) => a.changePct - b.changePct)[0] ??
    [...items].sort((a, b) => a.changePct - b.changePct)[0] ??
    null;

  return {
    counts: {
      total: items.length,
      gainers: gainers.length,
      stable: stable.length,
      losersAlert: losersAlert.length,
      healthy: healthy.length,
      buyCount,
      holdCount,
      sellCount,
    },
    highlights: {
      topGainer,
      topStableDividend,
      topDowngradeAlert,
    },
  };
}

export async function getStockDashboardData(
  market: StockMarketId
): Promise<StockDashboardResponse> {
  await syncExternalFxRateIfDue();
  const macro = getMacroContextSnapshot();
  const state = getStockEngineState();
  const ihsg = buildIhsgSnapshot(true);

  const seeds = market === "global" ? GLOBAL_SEED_STOCKS : IDX_SEED_STOCKS;
  const items = seeds.map((s) =>
    buildStockItem(s, ihsg.changePct, undefined, true)
  );
  const { counts, highlights } = computeCountsAndHighlights(items, seeds);
  const sectors = Array.from(new Set(seeds.map((s) => s.sector))).sort((a, b) =>
    a.localeCompare(b, "id")
  );

  return {
    market,
    marketLabel:
      market === "global"
        ? "Saham Global (US & Utama)"
        : "Saham Indonesia & IHSG",
    generatedAt: state.lastTickAt,
    macro,
    ihsg,
    counts,
    highlights,
    sectors,
    items,
  };
}

export async function generateStockTickPayload(
  market: StockMarketId,
  previousPrices: Map<string, number>,
  advanceTick = true
): Promise<StockTickPayload> {
  await syncExternalFxRateIfDue();
  if (advanceTick) {
    advanceStockMarketTick(false);
  }
  const macro = getMacroContextSnapshot();
  const state = getStockEngineState();
  const ihsg = buildIhsgSnapshot(false);
  const seeds = market === "global" ? GLOBAL_SEED_STOCKS : IDX_SEED_STOCKS;

  const items = seeds.map((s) =>
    buildStockItem(s, ihsg.changePct, previousPrices, false)
  );
  const { counts, highlights } = computeCountsAndHighlights(items, seeds);

  return {
    market,
    generatedAt: state.lastTickAt,
    macro,
    ihsg,
    counts,
    highlights,
    updates: items.map((item) => ({
      symbol: item.symbol,
      price: item.price,
      previousTickPrice: item.previousTickPrice,
      changePct: item.changePct,
      tickDirection: item.tickDirection,
      signal: item.signal,
      signalLabel: item.signalLabel,
      signalReason: item.signalReason,
      marketCondition: item.marketCondition,
      marketConditionLabel: item.marketConditionLabel,
      actionRecommendation: item.actionRecommendation,
      actionLabel: item.actionLabel,
      actionTierLabel: item.actionTierLabel,
      plainReason: item.plainReason,
      vsIhsg: item.vsIhsg,
      vsIhsgLabel: item.vsIhsgLabel,
      actionSummary: item.actionSummary,
      actionRules: item.actionRules,
      lastUpdatedAt: item.lastUpdatedAt,
    })),
  };
}
