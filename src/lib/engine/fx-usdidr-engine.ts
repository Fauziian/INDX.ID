import { TickDirection } from "@/types/price";
import {
  FxCandlePoint,
  FxTickPayload,
  FxTimeframeId,
  FxUsdIdrSnapshot,
} from "@/types/fx";

interface LiveFxState {
  baseRate: number;
  previousClose: number;
  driftPct: number;
  prevTickRate: number;
  dayOpen: number;
  dayHigh: number;
  dayLow: number;
  tickSeq: number;
  lastTickMs: number;
  lastTickAt: string;
}

const FX_BASE_RATE = 18431.4;
const FX_PREV_CLOSE = 18403.3; // Selisih awal +28,1 (+0,15%)
const MIN_FX_TICK_MS = 850;

const globalForFx = globalThis as unknown as {
  __pantauFxEngine?: LiveFxState;
};

function getFxState(): LiveFxState {
  if (!globalForFx.__pantauFxEngine) {
    globalForFx.__pantauFxEngine = {
      baseRate: FX_BASE_RATE,
      previousClose: FX_PREV_CLOSE,
      driftPct: 0,
      prevTickRate: FX_BASE_RATE,
      dayOpen: 18403.3,
      dayHigh: 18442.6,
      dayLow: 18409.0,
      tickSeq: 1,
      lastTickMs: Date.now(),
      lastTickAt: new Date().toISOString(),
    };
  }
  return globalForFx.__pantauFxEngine;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function pseudoSigned(seed: number): number {
  const x = Math.sin(seed * 17.31 + 53.17) * 43758.5453;
  const frac = x - Math.floor(x);
  return frac * 2 - 1;
}

function roundFx(val: number): number {
  return Number(val.toFixed(1));
}

const TF_CONFIG: Record<
  FxTimeframeId,
  { count: number; startRate: number; dipRate: number; volPct: number; stepUnit: "hour" | "day" | "week" | "month" | "macro" }
> = {
  "1HR": { count: 42, startRate: 18404.0, dipRate: 18412.0, volPct: 0.0005, stepUnit: "hour" },
  "5HR": { count: 40, startRate: 18335.0, dipRate: 18290.0, volPct: 0.0011, stepUnit: "hour" },
  "1BLN": { count: 48, startRate: 18140.0, dipRate: 18080.0, volPct: 0.0018, stepUnit: "day" },
  "1THN": { count: 53, startRate: 16850.0, dipRate: 16620.0, volPct: 0.0034, stepUnit: "week" },
  "5THN": { count: 61, startRate: 14350.0, dipRate: 14250.0, volPct: 0.0055, stepUnit: "month" },
  Maks: { count: 144, startRate: 1905.0, dipRate: 2450.0, volPct: 0.012, stepUnit: "macro" },
};

// Titik jangkar historis USD/IDR sejak awal ketersediaan data grafik pasar Indonesia modern (Jan 1991)
export const FX_HISTORY_START_MS = Date.UTC(1991, 0, 15);
const USD_IDR_MACRO_ANCHORS: Array<[number, number]> = [
  [Date.UTC(1991, 0, 15), 1905],
  [Date.UTC(1993, 6, 15), 2095],
  [Date.UTC(1996, 6, 15), 2345],
  [Date.UTC(1997, 6, 15), 2520],
  [Date.UTC(1998, 0, 15), 10350],
  [Date.UTC(1998, 5, 15), 14950],
  [Date.UTC(1999, 6, 15), 6950],
  [Date.UTC(2001, 3, 15), 11450],
  [Date.UTC(2004, 0, 15), 8450],
  [Date.UTC(2008, 10, 15), 11950],
  [Date.UTC(2011, 7, 15), 8540],
  [Date.UTC(2013, 11, 15), 12180],
  [Date.UTC(2015, 8, 15), 14650],
  [Date.UTC(2018, 9, 15), 15220],
  [Date.UTC(2020, 3, 15), 16380],
  [Date.UTC(2021, 5, 15), 14260],
  [Date.UTC(2023, 9, 15), 15890],
  [Date.UTC(2025, 3, 15), 16850],
];

export function getFxStepMs(tf: FxTimeframeId): number {
  switch (tf) {
    case "1HR":
      return 15 * 60_000;
    case "5HR":
      return 3 * 3600_000;
    case "1BLN":
      return 86_400_000;
    case "1THN":
      return 7 * 86_400_000;
    case "5THN":
      return 30 * 86_400_000;
    case "Maks":
      return 91 * 86_400_000;
  }
}

function interpolateMacroUsdIdr(
  ptMs: number,
  liveRate: number,
  nowMs: number,
  dayOpen?: number
): number {
  const recentOpen = dayOpen ?? liveRate * 0.9985;
  const dynamicAnchors: Array<[number, number]> = (
    [
      ...USD_IDR_MACRO_ANCHORS.filter(([t]) => t < nowMs - 365 * 86_400_000),
      [nowMs - 365 * 86_400_000, 16850],
      [nowMs - 180 * 86_400_000, 17420],
      [nowMs - 90 * 86_400_000, 17915],
      [nowMs - 30 * 86_400_000, 18140],
      [nowMs - 7 * 86_400_000, 18310],
      [nowMs - 86_400_000, recentOpen],
      [nowMs, liveRate],
    ] as Array<[number, number]>
  ).sort((a, b) => a[0] - b[0]);

  if (ptMs <= dynamicAnchors[0][0]) return dynamicAnchors[0][1];
  for (let k = 1; k < dynamicAnchors.length; k++) {
    const [t0, v0] = dynamicAnchors[k - 1];
    const [t1, v1] = dynamicAnchors[k];
    if (ptMs <= t1) {
      const ratio = (ptMs - t0) / Math.max(1, t1 - t0);
      return v0 + (v1 - v0) * ratio;
    }
  }
  return liveRate;
}

/**
 * Membangun jendela seri FX untuk posisi geser historis (`windowEndMs < nowMs`)
 * dengan gelombang berbasis bucket waktu absolut agar candle tidak bergetar saat digeser.
 */
export function buildFxWindowSeries(params: {
  tf: FxTimeframeId;
  barCount: number;
  windowEndMs: number;
  liveRate: number;
  dayOpen: number;
  nowMs: number;
}): FxCandlePoint[] {
  const { tf, barCount, windowEndMs, liveRate, dayOpen, nowMs } = params;
  const cfg = TF_CONFIG[tf];
  const stepMs = getFxStepMs(tf);
  const count = Math.max(8, barCount);
  const points: FxCandlePoint[] = [];

  let prevClose = roundFx(
    interpolateMacroUsdIdr(
      Math.max(FX_HISTORY_START_MS, windowEndMs - count * stepMs),
      liveRate,
      nowMs,
      dayOpen
    )
  );

  for (let i = 0; i < count; i++) {
    const remaining = count - 1 - i;
    const rawPtMs = Math.max(FX_HISTORY_START_MS, windowEndMs - remaining * stepMs);
    // Kunci ke bucket waktu agar candle tetap stabil posisinya saat digeser kanan/kiri
    const snappedMs =
      stepMs >= 86_400_000
        ? Math.round(rawPtMs / stepMs) * stepMs
        : Math.round(rawPtMs / stepMs) * stepMs;
    const d = new Date(snappedMs);
    const isoDate = d.toISOString();

    let label = "";
    if (tf === "1HR") {
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      label = `${hh}:${mm}`;
    } else if (tf === "5HR" || tf === "1BLN") {
      const dd = String(d.getDate()).padStart(2, "0");
      label = `${dd} ${MONTHS_ID[d.getMonth()]}`;
    } else if (tf === "1THN") {
      label = `${MONTHS_ID[d.getMonth()]} '${String(d.getFullYear()).slice(2)}`;
    } else if (tf === "5THN") {
      label = `${MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`;
    } else {
      label = String(d.getFullYear());
    }

    const bucketSeed = Math.floor(snappedMs / stepMs);
    const guide = interpolateMacroUsdIdr(snappedMs, liveRate, nowMs, dayOpen);
    const wave =
      Math.sin(bucketSeed * 0.48 + tf.length) * guide * cfg.volPct * 0.75;
    const jitter =
      pseudoSigned(bucketSeed * 3.1 + tf.charCodeAt(0)) * guide * cfg.volPct;

    const open = roundFx(prevClose);
    const close = roundFx(guide + wave + jitter);
    const wickScale = Math.max(
      4,
      Math.abs(close - open) * 0.6 + guide * cfg.volPct * 0.55
    );
    const high = roundFx(Math.max(open, close) + wickScale);
    const low = roundFx(Math.min(open, close) - wickScale * 0.85);

    points.push({ label, isoDate, open, high, low, close });
    prevClose = close;
  }

  return points;
}

const MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function buildFxSeries(
  tf: FxTimeframeId,
  liveRate: number,
  dayOpen: number,
  nowMs: number = Date.now()
): FxCandlePoint[] {
  const cfg = TF_CONFIG[tf];
  const count = cfg.count;
  const points: FxCandlePoint[] = [];

  let prevClose = cfg.startRate;
  for (let i = 0; i < count; i++) {
    const remaining = count - 1 - i;
    const d = new Date(nowMs);
    let label = "";
    let isoDate = "";

    if (tf === "1HR") {
      // Intraday 1 Hari: mundur per 15 menit dari waktu realtime berjalan (nowMs)
      d.setTime(nowMs - remaining * 15 * 60_000);
      isoDate = d.toISOString();
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      label = `${hh}:${mm}`;
    } else if (tf === "5HR") {
      // 5 Hari: mundur per 3 jam dari waktu berjalan, label tanggal & bulan ringkas
      d.setTime(nowMs - remaining * 3 * 3600_000);
      isoDate = d.toISOString();
      const dd = String(d.getDate()).padStart(2, "0");
      label = `${dd} ${MONTHS_ID[d.getMonth()]}`;
    } else if (cfg.stepUnit === "day") {
      d.setDate(d.getDate() - remaining);
      isoDate = d.toISOString();
      label = `${d.getDate()} ${MONTHS_ID[d.getMonth()]}`;
    } else if (cfg.stepUnit === "week") {
      d.setDate(d.getDate() - remaining * 7);
      isoDate = d.toISOString();
      label = `${MONTHS_ID[d.getMonth()]} '${String(d.getFullYear()).slice(2)}`;
    } else if (cfg.stepUnit === "month") {
      d.setMonth(d.getMonth() - remaining);
      isoDate = d.toISOString();
      label = `${MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`;
    } else {
      // Rentang Maks: sejak awal data historis kurs USD/IDR (Jan 1991) hingga waktu sekarang
      const ptMs =
        FX_HISTORY_START_MS +
        (i / Math.max(1, count - 1)) * Math.max(86_400_000, nowMs - FX_HISTORY_START_MS);
      d.setTime(ptMs);
      isoDate = d.toISOString();
      label = String(d.getFullYear());
    }

    if (i === count - 1) {
      const open = roundFx(dayOpen);
      const close = roundFx(liveRate);
      const high = roundFx(Math.max(open, close, liveRate + 14.2));
      const low = roundFx(Math.min(open, close, dayOpen - 6.0));
      points.push({ label, isoDate, open, high, low, close });
      break;
    }

    let guide: number;
    if (tf === "Maks") {
      guide = interpolateMacroUsdIdr(d.getTime(), liveRate, nowMs);
    } else {
      const p = i / (count - 1);
      // Bentuk kurva realistis: sempat turun ke dipRate (~22% awal), lalu menguat bertahap ke liveRate
      if (p < 0.24) {
        const localT = p / 0.24;
        guide = cfg.startRate + (cfg.dipRate - cfg.startRate) * localT;
      } else {
        const localT = (p - 0.24) / 0.76;
        guide = cfg.dipRate + (liveRate - cfg.dipRate) * Math.pow(localT, 0.92);
      }
    }

    const wave = Math.sin(i * 0.48 + tf.length) * guide * cfg.volPct * 0.75;
    const jitter = pseudoSigned(i * 3.1 + tf.charCodeAt(0)) * guide * cfg.volPct;
    const rawClose = guide + wave + jitter;

    const open = roundFx(prevClose);
    const close = roundFx(
      i === count - 2 ? dayOpen : rawClose
    );
    const wickScale = Math.max(4, Math.abs(close - open) * 0.6 + guide * cfg.volPct * 0.55);
    const high = roundFx(Math.max(open, close) + wickScale);
    const low = roundFx(Math.min(open, close) - wickScale * 0.85);

    points.push({ label, isoDate, open, high, low, close });
    prevClose = close;
  }

  return points;
}

export function advanceFxMarketTick(force = false): void {
  const state = getFxState();
  const now = Date.now();
  if (!force && now - state.lastTickMs < MIN_FX_TICK_MS) {
    return;
  }

  const currentRate = roundFx(state.baseRate * (1 + state.driftPct / 100));
  state.prevTickRate = currentRate;
  state.tickSeq += 1;
  state.lastTickMs = now;
  state.lastTickAt = new Date(now).toISOString();

  // Gerak mikro USD/IDR real-time (±0.032% per tick, tanpa menyentuh harga pangan)
  const step = pseudoSigned(state.tickSeq * 2.13) * 0.032;
  state.driftPct = clamp(state.driftPct * 0.9 + step, -0.25, 0.25);

  const nextRate = roundFx(state.baseRate * (1 + state.driftPct / 100));
  state.dayHigh = Math.max(state.dayHigh, nextRate);
  state.dayLow = Math.min(state.dayLow, nextRate);
}

function buildCoreSnapshot(): Omit<FxUsdIdrSnapshot, "seriesByTimeframe"> {
  const state = getFxState();
  const rate = roundFx(state.baseRate * (1 + state.driftPct / 100));
  const changePoints = roundFx(rate - state.previousClose);
  const changePct = Number(
    ((changePoints / state.previousClose) * 100).toFixed(2)
  );

  const tickDirection: TickDirection =
    rate > state.prevTickRate
      ? "up"
      : rate < state.prevTickRate
      ? "down"
      : "flat";

  let plainStatusLabel = "Kurs Stabil";
  let plainExplanation =
    "Nilai tukar Dolar AS terhadap Rupiah hari ini stabil di Rp" +
    rate.toLocaleString("id-ID", { minimumFractionDigits: 1 }) +
    ".";

  if (changePoints > 0.05) {
    plainStatusLabel = "Rupiah Melemah Tipis";
    plainExplanation = `1 Dolar AS lebih mahal Rp${Math.abs(
      changePoints
    ).toLocaleString("id-ID", {
      minimumFractionDigits: 1,
    })} dibanding kemarin — perhatikan barang berbahan baku impor.`;
  } else if (changePoints < -0.05) {
    plainStatusLabel = "Rupiah Menguat";
    plainExplanation = `1 Dolar AS lebih murah Rp${Math.abs(
      changePoints
    ).toLocaleString("id-ID", {
      minimumFractionDigits: 1,
    })} dibanding kemarin — membantu meredam biaya barang impor.`;
  }

  return {
    symbol: "USD/IDR",
    pairLabel: "Dolar AS / Rupiah Indonesia",
    rate,
    previousClose: state.previousClose,
    previousTickRate: state.prevTickRate,
    changePoints,
    changePct,
    dayOpen: state.dayOpen,
    dayHigh: state.dayHigh,
    dayLow: state.dayLow,
    tickDirection,
    plainStatusLabel,
    plainExplanation,
    sourceLabel: "Pasar Valuta Asing Spot • INDX.ID FX",
    lastUpdatedAt: state.lastTickAt,
  };
}

export function getUsdIdrSnapshot(): FxUsdIdrSnapshot {
  const core = buildCoreSnapshot();
  const nowMs = Date.now();
  const timeframes: FxTimeframeId[] = [
    "1HR",
    "5HR",
    "1BLN",
    "1THN",
    "5THN",
    "Maks",
  ];
  const seriesByTimeframe = {} as Record<FxTimeframeId, FxCandlePoint[]>;
  for (const tf of timeframes) {
    seriesByTimeframe[tf] = buildFxSeries(tf, core.rate, core.dayOpen, nowMs);
  }

  return {
    ...core,
    seriesByTimeframe,
  };
}

export function generateFxTickPayload(advanceTick = true): FxTickPayload {
  if (advanceTick) {
    advanceFxMarketTick(false);
  }
  const snapshot = buildCoreSnapshot();
  return {
    generatedAt: snapshot.lastUpdatedAt,
    snapshot,
  };
}
