import {
  GlobalIndonesiaPricingBreakdown,
  MarketMacroContext,
  RegionId,
  SyncStatus,
  TickDirection,
} from "@/types/price";
import { SeedCommodityDefinition } from "@/lib/data/historical-seed";
import { getUsdIdrSnapshot } from "@/lib/engine/fx-usdidr-engine";

interface LiveMarketEngineState {
  usdIdrBaseRate: number;
  usdIdrRate: number;
  globalCommodityDriftPct: number;
  domesticLogisticsDriftPct: number;
  itemDriftsPct: Record<string, number>;
  lastTickMs: number;
  lastFxFetchMs: number;
  fxSourceStatus: SyncStatus;
  tickSequence: number;
  lastMacroTickAt: string;
}

const FX_FETCH_COOLDOWN_MS = 15 * 60 * 1000; // Rate-limit protection: maks 1x per 15 menit
const MIN_TICK_STEP_MS = 850; // Cegah spam komputasi jika banyak koneksi SSE paralel

const globalForEngine = globalThis as unknown as {
  __pantauMarketEngine?: LiveMarketEngineState;
};

function createInitialState(): LiveMarketEngineState {
  const initialFx = getUsdIdrSnapshot().rate || 18431.4;
  return {
    usdIdrBaseRate: initialFx,
    usdIdrRate: initialFx,
    globalCommodityDriftPct: 0,
    domesticLogisticsDriftPct: 0,
    itemDriftsPct: {},
    lastTickMs: Date.now(),
    lastFxFetchMs: 0,
    fxSourceStatus: "fallback",
    tickSequence: 1,
    lastMacroTickAt: new Date().toISOString(),
  };
}

function getEngineState(): LiveMarketEngineState {
  if (!globalForEngine.__pantauMarketEngine) {
    globalForEngine.__pantauMarketEngine = createInitialState();
  }
  return globalForEngine.__pantauMarketEngine;
}

/**
 * Mengambil kurs USD/IDR acuan dari API terbuka dengan rate-limit cooldown & fallback.
 */
export async function syncExternalFxRateIfDue(): Promise<void> {
  const state = getEngineState();
  const now = Date.now();
  if (now - state.lastFxFetchMs < FX_FETCH_COOLDOWN_MS) {
    return;
  }
  state.lastFxFetchMs = now;

  const mode = process.env.DATA_SOURCE_MODE ?? "live-with-fallback";
  const fxUrl =
    process.env.GLOBAL_FX_API_URL ?? "https://open.er-api.com/v6/latest/USD";

  if (mode === "fallback-only") {
    state.fxSourceStatus = "fallback";
    return;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1600);
    const res = await fetch(fxUrl, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);

    if (res.ok) {
      const json = (await res.json()) as {
        rates?: { IDR?: number };
      };
      const idr = json?.rates?.IDR;
      if (typeof idr === "number" && idr > 10000 && idr < 25000) {
        state.usdIdrBaseRate = Math.round(idr);
        if (Math.abs(state.usdIdrRate - state.usdIdrBaseRate) > 300) {
          state.usdIdrRate = state.usdIdrBaseRate;
        }
        state.fxSourceStatus = "live";
        return;
      }
    }
  } catch {
    // Tetap gunakan fallback aman jika sandbox/jaringan eksternal terbatas
  }
  state.fxSourceStatus = "fallback";
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function pseudoRandomSigned(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  const frac = x - Math.floor(x);
  return frac * 2 - 1;
}

/**
 * Memajukan timestamp sinkronisasi serta mengatur pergerakan mikro pasar pangan lokal
 * hanya ketika mode interval pangan aktif (`liveEnabled = true`), tanpa dikaitkan dengan kurs USD/IDR.
 */
export function advanceGlobalIndonesiaMarketTick(
  itemIds: string[],
  forceAdvance = false,
  liveEnabled = false
): MarketMacroContext {
  const state = getEngineState();
  const now = Date.now();

  if (forceAdvance || now - state.lastTickMs >= MIN_TICK_STEP_MS) {
    state.tickSequence += 1;
    state.lastTickMs = now;
    state.lastMacroTickAt = new Date(now).toISOString();

    const fxSnap = getUsdIdrSnapshot();
    // Sinkron dengan kurs USD/IDR aplikasi (~Rp 18.427 - 18.431 per USD)
    state.usdIdrBaseRate = fxSnap.rate;
    state.usdIdrRate = fxSnap.rate;
    state.globalCommodityDriftPct = 0;

    if (!liveEnabled) {
      state.domesticLogisticsDriftPct = 0;
      state.itemDriftsPct = {};
    } else {
      const seq = state.tickSequence;
      state.domesticLogisticsDriftPct = clamp(
        state.domesticLogisticsDriftPct * 0.92 +
          pseudoRandomSigned(seq * 3.1) * 0.08,
        -0.45,
        0.45
      );
      itemIds.forEach((id, idx) => {
        const selector = Math.abs(pseudoRandomSigned(seq * 5.7 + idx * 13.1));
        const prevDrift = state.itemDriftsPct[id] ?? 0;
        if (selector > 0.45) {
          const step = pseudoRandomSigned(seq * 7.3 + idx * 17.9) * 0.28;
          state.itemDriftsPct[id] = clamp(prevDrift * 0.88 + step, -1.2, 1.2);
        } else {
          state.itemDriftsPct[id] = prevDrift * 0.96;
        }
      });
    }
  }

  return getMacroContextSnapshot();
}

export function getMacroContextSnapshot(): MarketMacroContext {
  const state = getEngineState();
  const fxSnap = getUsdIdrSnapshot();
  const liveUsdIdr = fxSnap.rate || state.usdIdrRate;
  state.usdIdrRate = liveUsdIdr;
  const usdIdrDeltaPct =
    fxSnap.previousClose > 0
      ? ((liveUsdIdr - fxSnap.previousClose) / fxSnap.previousClose) * 100
      : 0;

  return {
    usdIdrRate: liveUsdIdr,
    usdIdrBaseRate: fxSnap.previousClose || state.usdIdrBaseRate,
    usdIdrDeltaPct: Number(usdIdrDeltaPct.toFixed(3)),
    globalCommodityIndex: Number(
      (100 + state.globalCommodityDriftPct * 4).toFixed(2)
    ),
    domesticLogisticsPressurePct: Number(
      state.domesticLogisticsDriftPct.toFixed(2)
    ),
    tickSequence: state.tickSequence,
    lastMacroTickAt: state.lastMacroTickAt,
    fxSourceStatus: state.fxSourceStatus,
  };
}

export function roundIndonesianPrice(raw: number, unit?: string): number {
  if (unit === "kWh") {
    return Math.max(100, Math.round(raw));
  }
  if (unit === "Liter") {
    return Math.max(500, Math.round(raw / 50) * 50);
  }
  if (raw >= 500_000) {
    return Math.round(raw / 1_000) * 1_000;
  }
  if (raw >= 50_000) {
    return Math.round(raw / 500) * 500;
  }
  if (raw >= 15_000) {
    return Math.round(raw / 100) * 100;
  }
  return Math.max(500, Math.round(raw / 50) * 50);
}

/**
 * Menghitung harga terkini secara stabil dari referensi harian regional
 * tanpa menggerakkan harga pangan akibat fluktuasi kurs USD/IDR per detik/menit.
 */
export function computeAdjustedPriceForItem(params: {
  seed: SeedCommodityDefinition;
  regionId: RegionId;
  baseRegionalPrice: number;
  previousTickPrice?: number;
  liveGlobalUsdOverride?: number;
}): {
  adjustedPrice: number;
  breakdown: GlobalIndonesiaPricingBreakdown;
} {
  const state = getEngineState();
  const fxSnap = getUsdIdrSnapshot();
  const liveUsdIdr = fxSnap.rate || state.usdIdrRate;
  const { seed, baseRegionalPrice, previousTickPrice, liveGlobalUsdOverride } =
    params;

  let adjustedPrice: number;
  let adjustedGlobalUsd =
    typeof liveGlobalUsdOverride === "number" && liveGlobalUsdOverride > 0
      ? liveGlobalUsdOverride
      : seed.globalRefUsd;
  let domesticDriverDeltaPct = 0;

  if (seed.isGlobalBenchmark) {
    // Minyak mentah dunia (Brent, WTI, ICP): konversi langsung US$/Barel x kurs USD/IDR live
    const idrPerBarrel = adjustedGlobalUsd * liveUsdIdr;
    const microOilDrift =
      state.itemDriftsPct[seed.id] ?? 0;
    const rawWithMicro =
      microOilDrift !== 0 ? idrPerBarrel * (1 + (microOilDrift * 0.25) / 100) : idrPerBarrel;
    adjustedPrice = roundIndonesianPrice(rawWithMicro, seed.unit);
  } else {
    const itemLocalDrift = seed.isRegulatedRetail
      ? 0
      : state.itemDriftsPct[seed.id] ?? 0;
    domesticDriverDeltaPct = seed.isRegulatedRetail
      ? 0
      : state.domesticLogisticsDriftPct * 0.4 + itemLocalDrift;

    const adjustedRaw =
      !seed.isRegulatedRetail &&
      (itemLocalDrift !== 0 || state.domesticLogisticsDriftPct !== 0)
        ? baseRegionalPrice * (1 + domesticDriverDeltaPct / 100)
        : baseRegionalPrice;

    adjustedPrice = roundIndonesianPrice(adjustedRaw, seed.unit);
  }

  const prevPrice = previousTickPrice ?? adjustedPrice;
  const tickDeltaNominal = adjustedPrice - prevPrice;
  const tickDirection: TickDirection =
    tickDeltaNominal > 0 ? "up" : tickDeltaNominal < 0 ? "down" : "flat";

  const usdIdrDeltaPct =
    fxSnap.previousClose > 0
      ? ((liveUsdIdr - fxSnap.previousClose) / fxSnap.previousClose) * 100
      : 0;

  const globalEquivalentIdr = Math.round(adjustedGlobalUsd * liveUsdIdr);

  return {
    adjustedPrice,
    breakdown: {
      usdIdrRate: liveUsdIdr,
      usdIdrDeltaPct: Number(usdIdrDeltaPct.toFixed(3)),
      globalRefUsd: Number(adjustedGlobalUsd.toFixed(2)),
      globalRefUnitLabel: seed.globalRefUnitLabel,
      globalRefLabel: seed.globalRefLabel,
      globalEquivalentIdr,
      globalWeightPct: Math.round(seed.globalWeight * 100),
      domesticAdjustmentPct: seed.domesticAdjustmentPct,
      domesticFactorLabel: seed.domesticFactorLabel,
      globalDriverDeltaPct: 0,
      domesticDriverDeltaPct: Number(domesticDriverDeltaPct.toFixed(3)),
      tickDirection,
      tickDeltaNominal,
      lastTickAt: state.lastMacroTickAt,
    },
  };
}
