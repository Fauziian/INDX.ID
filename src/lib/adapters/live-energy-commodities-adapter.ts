import {
  CommodityFeedMetadata,
  FuelCostPressureInfo,
  SyncStatus,
} from "@/types/price";
import { getUsdIdrSnapshot } from "@/lib/engine/fx-usdidr-engine";

export const LITERS_PER_BARREL = 158.99;

export interface LiveCrudeAndFeedSnapshot {
  wtiUsd: number;
  wtiPrevUsd: number;
  brentUsd: number;
  brentPrevUsd: number;
  icpUsd: number;
  icpPrevUsd: number;
  usdIdrRate: number;
  crudeSourceStatus: SyncStatus;
  externalFeedStatus: SyncStatus;
  dynamicPricesById: Record<string, number>;
  lastSyncedAt: string;
}

interface FeedCacheState {
  data: LiveCrudeAndFeedSnapshot;
  fetchedAtMs: number;
}

const DEFAULT_WTI_USD = 76.98;
const DEFAULT_WTI_PREV_USD = 76.45;
const DEFAULT_BRENT_USD = 83.4;
const DEFAULT_BRENT_PREV_USD = 82.85;
const DEFAULT_ICP_USD = 95.11; // Acuan Kementerian ESDM (Nov 2026)
const DEFAULT_ICP_PREV_USD = 93.85;

const FEED_CACHE_TTL_MS = 120_000; // Revalidation 2 menit (dalam rentang 1–5 menit) untuk feed pasar minyak & sumber eksternal

const globalForCommodityFeed = globalThis as unknown as {
  __indxLiveCommodityFeed?: FeedCacheState;
};

async function fetchYahooCrudeUsd(symbol: "CL=F" | "BZ=F"): Promise<{
  price: number;
  prevClose: number;
} | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol
    )}?interval=1d&range=5d`;
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "INDX.ID/1.0 (+https://indx-id.vercel.app)",
      },
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    if (!res.ok) return null;

    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            regularMarketPrice?: number;
            chartPreviousClose?: number;
            previousClose?: number;
          };
          indicators?: {
            quote?: Array<{
              close?: Array<number | null>;
            }>;
          };
        }>;
      };
    };
    const result0 = json?.chart?.result?.[0];
    const meta = result0?.meta;
    const rawCloses = result0?.indicators?.quote?.[0]?.close ?? [];
    const validCloses = rawCloses.filter(
      (c): c is number => typeof c === "number" && Number.isFinite(c) && c > 20 && c < 250
    );

    const price =
      typeof meta?.regularMarketPrice === "number" && meta.regularMarketPrice > 20
        ? meta.regularMarketPrice
        : validCloses[validCloses.length - 1];

    if (typeof price !== "number" || price <= 20 || price >= 250) {
      return null;
    }

    // Prioritaskan penutupan kemarin (1 hari trading sebelumnya), bukan chartPreviousClose (awal rentang 5d)
    const yesterdayBar =
      validCloses.length >= 2 ? validCloses[validCloses.length - 2] : undefined;
    let prevClose =
      typeof meta?.previousClose === "number" && meta.previousClose > 20
        ? meta.previousClose
        : yesterdayBar ??
          (typeof meta?.chartPreviousClose === "number" &&
          Math.abs((price - meta.chartPreviousClose) / meta.chartPreviousClose) <= 0.08
            ? meta.chartPreviousClose
            : price);

    if (yesterdayBar && Math.abs((price - prevClose) / prevClose) > 0.12) {
      prevClose = yesterdayBar;
    }

    return {
      price: Number(price.toFixed(2)),
      prevClose: Number(prevClose.toFixed(2)),
    };
  } catch {
    return null;
  }
}

/**
 * Mendukung sumber eksternal dinamis (JSON atau Google Sheets / CSV publik)
 * lewat env `COMMODITIES_FEED_URL` atau `BBM_FEED_CSV_URL` sehingga perubahan harga
 * BBM, Oli, ICP, atau komoditas harian langsung tampil tanpa redeploy.
 */
async function fetchDynamicExternalCommodityOverrides(): Promise<{
  pricesById: Record<string, number>;
  icpUsdOverride?: number;
  status: SyncStatus;
}> {
  const feedUrl =
    process.env.COMMODITIES_FEED_URL ?? process.env.BBM_FEED_CSV_URL ?? "";
  if (!feedUrl) {
    return { pricesById: {}, status: "fallback" };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(feedUrl, {
      headers: { Accept: "application/json, text/csv, text/plain" },
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    if (!res.ok) {
      return { pricesById: {}, status: "fallback" };
    }

    const rawText = await res.text();
    const pricesById: Record<string, number> = {};
    let icpUsdOverride: number | undefined;

    const trimmed = rawText.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        for (const row of parsed) {
          if (row && typeof row === "object") {
            const rec = row as Record<string, unknown>;
            const id = String(rec.id ?? rec.slug ?? "").trim();
            const p = Number(rec.price ?? rec.currentPrice);
            if (id && Number.isFinite(p) && p > 0) pricesById[id] = p;
          }
        }
      } else if (parsed && typeof parsed === "object") {
        const obj = parsed as Record<string, unknown>;
        if (typeof obj.icpUsd === "number" && obj.icpUsd > 20) {
          icpUsdOverride = obj.icpUsd;
        }
        const dict =
          (obj.prices as Record<string, unknown>) ??
          (obj.items as Record<string, unknown>);
        if (Array.isArray(dict)) {
          for (const row of dict) {
            if (row && typeof row === "object") {
              const rec = row as Record<string, unknown>;
              const id = String(rec.id ?? "").trim();
              const p = Number(rec.price ?? rec.currentPrice);
              if (id && Number.isFinite(p) && p > 0) pricesById[id] = p;
            }
          }
        } else if (dict && typeof dict === "object") {
          for (const [k, v] of Object.entries(dict)) {
            const p = Number(v);
            if (k && Number.isFinite(p) && p > 0) pricesById[k.trim()] = p;
          }
        }
      }
    } else {
      // Parse CSV sederhana: id,price (atau id;price)
      const lines = trimmed.split(/\r?\n/);
      for (const line of lines) {
        const clean = line.trim();
        if (!clean || clean.startsWith("#")) continue;
        const parts = clean.split(/[,;]/).map((s) => s.trim().replace(/^"|"$/g, ""));
        if (parts.length < 2) continue;
        const key = parts[0].toLowerCase();
        if (key === "id" || key === "kode" || key === "code") continue;
        const num = Number(parts[1].replace(/[^0-9.]/g, ""));
        if (key === "icp-usd" && Number.isFinite(num) && num > 20) {
          icpUsdOverride = num;
        } else if (key && Number.isFinite(num) && num > 0) {
          pricesById[key] = num;
        }
      }
    }

    return { pricesById, icpUsdOverride, status: "live" };
  } catch {
    return { pricesById: {}, status: "fallback" };
  }
}

export async function getLiveEnergyAndCommodityFeed(
  forceRefresh = false
): Promise<LiveCrudeAndFeedSnapshot> {
  const now = Date.now();
  const cached = globalForCommodityFeed.__indxLiveCommodityFeed;
  if (!forceRefresh && cached && now - cached.fetchedAtMs < FEED_CACHE_TTL_MS) {
    const fxSnap = getUsdIdrSnapshot();
    return {
      ...cached.data,
      usdIdrRate: fxSnap.rate,
    };
  }

  const mode = process.env.DATA_SOURCE_MODE ?? "live-with-fallback";
  const fxSnap = getUsdIdrSnapshot();

  let wti = { price: DEFAULT_WTI_USD, prevClose: DEFAULT_WTI_PREV_USD };
  let brent = { price: DEFAULT_BRENT_USD, prevClose: DEFAULT_BRENT_PREV_USD };
  let crudeSourceStatus: SyncStatus = "fallback";
  let externalFeedStatus: SyncStatus = "fallback";
  let dynamicPricesById: Record<string, number> = {};
  let icpUsd = Number(process.env.ICP_USD_OVERRIDE ?? DEFAULT_ICP_USD);
  if (!Number.isFinite(icpUsd) || icpUsd <= 20) icpUsd = DEFAULT_ICP_USD;

  if (mode !== "fallback-only") {
    const [wtiLive, brentLive, extFeed] = await Promise.all([
      fetchYahooCrudeUsd("CL=F"),
      fetchYahooCrudeUsd("BZ=F"),
      fetchDynamicExternalCommodityOverrides(),
    ]);

    if (wtiLive || brentLive) {
      crudeSourceStatus = "live";
    }
    if (wtiLive) wti = wtiLive;
    if (brentLive) brent = brentLive;

    dynamicPricesById = extFeed.pricesById;
    externalFeedStatus = extFeed.status;
    if (extFeed.icpUsdOverride) icpUsd = extFeed.icpUsdOverride;
  }

  const snapshot: LiveCrudeAndFeedSnapshot = {
    wtiUsd: wti.price,
    wtiPrevUsd: wti.prevClose,
    brentUsd: brent.price,
    brentPrevUsd: brent.prevClose,
    icpUsd,
    icpPrevUsd: DEFAULT_ICP_PREV_USD,
    usdIdrRate: fxSnap.rate,
    crudeSourceStatus,
    externalFeedStatus,
    dynamicPricesById,
    lastSyncedAt: new Date(now).toISOString(),
  };

  globalForCommodityFeed.__indxLiveCommodityFeed = {
    data: snapshot,
    fetchedAtMs: now,
  };

  return snapshot;
}

export function buildCommodityFeedMetadata(
  feed: LiveCrudeAndFeedSnapshot
): CommodityFeedMetadata {
  return {
    brentUsd: feed.brentUsd,
    wtiUsd: feed.wtiUsd,
    icpUsd: feed.icpUsd,
    usdIdrRate: feed.usdIdrRate,
    litersPerBarrel: LITERS_PER_BARREL,
    crudeSourceStatus: feed.crudeSourceStatus,
    externalFeedStatus: feed.externalFeedStatus,
    lastSyncedAt: feed.lastSyncedAt,
  };
}

/**
 * Menghitung Indikator Tekanan Biaya BBM dari kombinasi tren minyak dunia (Brent/WTI) & kurs USD/IDR.
 */
export function computeBbmCostPressure(
  feed: LiveCrudeAndFeedSnapshot
): FuelCostPressureInfo {
  const brentChgPct =
    feed.brentPrevUsd > 0
      ? ((feed.brentUsd - feed.brentPrevUsd) / feed.brentPrevUsd) * 100
      : 0;
  const wtiChgPct =
    feed.wtiPrevUsd > 0
      ? ((feed.wtiUsd - feed.wtiPrevUsd) / feed.wtiPrevUsd) * 100
      : 0;
  const fxBaseline = 16500;
  const fxStressPct = ((feed.usdIdrRate - fxBaseline) / fxBaseline) * 100;
  const oilBaselineUsd = 75;
  const oilStressPct = ((feed.brentUsd - oilBaselineUsd) / oilBaselineUsd) * 100;

  const combinedPressurePct = Number(
    (fxStressPct * 0.55 + oilStressPct * 0.45 + (brentChgPct + wtiChgPct) * 0.25).toFixed(
      1
    )
  );

  const level: FuelCostPressureInfo["level"] =
    combinedPressurePct >= 10
      ? "Tinggi"
      : combinedPressurePct >= 3
      ? "Moderat"
      : "Terkendali";

  const explanation =
    level === "Tinggi"
      ? `Tekanan biaya keekonomian BBM tergolong tinggi karena Brent berada di US$ ${feed.brentUsd.toFixed(
          2
        )}/barel (WTI US$ ${feed.wtiUsd.toFixed(
          2
        )}) disertai kurs USD/IDR Rp ${feed.usdIdrRate.toLocaleString(
          "id-ID"
        )}. Penyesuaian harga eceran SPBU tetap mengikuti evaluasi berkala dan kebijakan energi resmi, bukan berubah otomatis tiap menit.`
      : level === "Moderat"
      ? `Tekanan biaya BBM berada di level moderat dengan Brent US$ ${feed.brentUsd.toFixed(
          2
        )}/barel dan kurs Rp ${feed.usdIdrRate.toLocaleString(
          "id-ID"
        )}. Evaluasi penyesuaian harga eceran dilakukan berkala sesuai kebijakan energi.`
      : `Tekanan biaya BBM relatif terkendali. Harga ritel SPBU tetap mengikuti penetapan dan evaluasi berkala resmi pemerintah/badan usaha.`;

  return {
    level,
    brentUsd: feed.brentUsd,
    wtiUsd: feed.wtiUsd,
    icpUsd: feed.icpUsd,
    usdIdrRate: feed.usdIdrRate,
    combinedPressurePct,
    explanation,
  };
}
