import {
  CategoryId,
  CommodityDataKind,
  CommodityItem,
  DailyPoint,
  IndexSummary,
  MarketMacroContext,
  MonthlyAverageRow,
  PriceDashboardResponse,
  PriceTickPayload,
  RegionId,
  RegionalPriceItem,
  SyncStatus,
  TimeframeId,
} from "@/types/price";
import { MONTH_LABELS_ID, REGIONS } from "@/lib/data/constants";
import {
  HISTORICAL_SEED_ITEMS,
  SeedCommodityDefinition,
} from "@/lib/data/historical-seed";
import { fetchNormalizedFoodPrices } from "@/lib/adapters/bapanas-adapter";
import {
  buildCommodityFeedMetadata,
  computeBbmCostPressure,
  getLiveEnergyAndCommodityFeed,
  LiveCrudeAndFeedSnapshot,
} from "@/lib/adapters/live-energy-commodities-adapter";
import { priceCache } from "@/lib/cache/price-cache";
import {
  advanceGlobalIndonesiaMarketTick,
  computeAdjustedPriceForItem,
  getMacroContextSnapshot,
  roundIndonesianPrice,
  syncExternalFxRateIfDue,
} from "@/lib/engine/global-indonesia-pricing";

// Tanggal referensi berjalan: 15 Desember 2026
const ANCHOR_DATE_STR = "2026-12-15";

function deterministicNoise(seedStr: string, step: number): number {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= step * 374761393;
  hash = Math.imul(hash, 668265263);
  const normalized = ((hash >>> 0) % 10000) / 10000;
  return (normalized - 0.5) * 2;
}

function getRegionMultiplier(
  seed: SeedCommodityDefinition,
  regionId: RegionId
): number {
  const region = REGIONS.find((r) => r.id === regionId) ?? REGIONS[0];
  if (regionId === "nasional") return 1;
  if (
    seed.isGlobalBenchmark ||
    seed.id === "bbm-pertalite" ||
    seed.id === "bbm-solar-biosolar" ||
    seed.id === "token-listrik-pln"
  ) {
    return 1;
  }
  if (seed.category === "bbm-oli-energi" && seed.isRegulatedRetail) {
    // Wilayah acuan Jawa Barat & Jabodetabek mengikuti harga fallback SPBU resmi persis (1.0)
    if (regionId === "dki-jakarta" || regionId === "jawa-barat") {
      return 1;
    }
    return 1 + (region.foodMultiplier - 1) * 0.2;
  }
  const microOffset = deterministicNoise(`${seed.id}-${regionId}`, 7) * 0.016;
  return region.foodMultiplier + microOffset;
}

function resolveCrudeFeedForItem(
  seedId: string,
  liveFeed?: LiveCrudeAndFeedSnapshot
): { usd: number; prevUsd: number } | null {
  if (!liveFeed) return null;
  if (seedId === "minyak-mentah-brent") {
    return { usd: liveFeed.brentUsd, prevUsd: liveFeed.brentPrevUsd };
  }
  if (seedId === "minyak-mentah-wti") {
    return { usd: liveFeed.wtiUsd, prevUsd: liveFeed.wtiPrevUsd };
  }
  if (seedId === "icp-minyak-indonesia") {
    return { usd: liveFeed.icpUsd, prevUsd: liveFeed.icpPrevUsd };
  }
  return null;
}

function resolveDataKindLabel(
  seed: SeedCommodityDefinition,
  regionId: RegionId
): CommodityDataKind {
  if (seed.id === "minyak-mentah-brent" || seed.id === "minyak-mentah-wti") {
    return "Feed pasar";
  }
  if (seed.isGlobalBenchmark || seed.isRegulatedRetail) {
    return regionId !== "nasional" && getRegionMultiplier(seed, regionId) !== 1
      ? "Acuan wilayah"
      : "Rekap berkala";
  }
  if (regionId !== "nasional") {
    return "Acuan wilayah";
  }
  return "Rekap harian";
}

function buildDailyHistory90d(
  seed: SeedCommodityDefinition,
  regionId: RegionId,
  currentPrice: number,
  prevDayPrice: number,
  octAvg: number,
  novAvg: number
): DailyPoint[] {
  const points: DailyPoint[] = [];
  const anchor = new Date(`${ANCHOR_DATE_STR}T00:00:00Z`);
  const totalDays = 90;

  for (let offset = totalDays - 1; offset >= 0; offset--) {
    const d = new Date(anchor);
    d.setUTCDate(anchor.getUTCDate() - offset);
    const isoDate = d.toISOString().slice(0, 10);

    if (offset === 0) {
      points.push({ date: isoDate, price: currentPrice });
      continue;
    }
    if (offset === 1) {
      points.push({ date: isoDate, price: prevDayPrice });
      continue;
    }

    const progress = (totalDays - 1 - offset) / (totalDays - 1);
    let anchorCurve: number;
    if (progress < 0.45) {
      const t = progress / 0.45;
      anchorCurve = octAvg * (1 - t) + novAvg * t;
    } else {
      const t = (progress - 0.45) / 0.55;
      anchorCurve = novAvg * (1 - t) + currentPrice * t;
    }

    const wave =
      Math.sin((offset / totalDays) * Math.PI * 4) *
      seed.volatilityFactor *
      0.6;
    const noise =
      deterministicNoise(`${seed.id}-${regionId}`, offset) *
      seed.volatilityFactor;
    const raw = anchorCurve * (1 + wave + noise);
    points.push({
      date: isoDate,
      price: roundIndonesianPrice(raw, seed.unit),
    });
  }

  return points;
}

function buildCommodityItem(
  seed: SeedCommodityDefinition,
  regionId: RegionId,
  livePriceOverride: number | undefined,
  syncStatus: SyncStatus,
  fetchedAt: string,
  liveFeed?: LiveCrudeAndFeedSnapshot
): CommodityItem {
  const mult = getRegionMultiplier(seed, regionId);

  const y2024 = seed.y2024.map((p) => roundIndonesianPrice(p * mult, seed.unit));
  const y2025 = seed.y2025.map((p) => roundIndonesianPrice(p * mult, seed.unit));
  const y2026 = seed.y2026.map((p) => roundIndonesianPrice(p * mult, seed.unit));

  const dynamicOverride = liveFeed?.dynamicPricesById[seed.id];
  const effectiveOverride = dynamicOverride ?? livePriceOverride;
  const crudeInfo = resolveCrudeFeedForItem(seed.id, liveFeed);

  const baseRegionalPrice = effectiveOverride
    ? roundIndonesianPrice(effectiveOverride, seed.unit)
    : y2026[11];

  const { adjustedPrice, breakdown } = computeAdjustedPriceForItem({
    seed,
    regionId,
    baseRegionalPrice,
    liveGlobalUsdOverride: crudeInfo?.usd,
  });

  const currentPrice = adjustedPrice;
  y2026[11] = currentPrice;

  const previousDayPrice =
    crudeInfo && liveFeed
      ? roundIndonesianPrice(crudeInfo.prevUsd * liveFeed.usdIdrRate, seed.unit)
      : roundIndonesianPrice(
          baseRegionalPrice / (1 + seed.latestDayDeltaPct / 100),
          seed.unit
        );
  const previousMonthPrice = y2026[10];
  const previousYearPrice = y2025[11];

  const dodNominal = currentPrice - previousDayPrice;
  const dodPct =
    previousDayPrice > 0 ? (dodNominal / previousDayPrice) * 100 : 0;

  const momNominal = currentPrice - previousMonthPrice;
  const momPct =
    previousMonthPrice > 0 ? (momNominal / previousMonthPrice) * 100 : 0;

  const yoyNominal = currentPrice - previousYearPrice;
  const yoyPct =
    previousYearPrice > 0 ? (yoyNominal / previousYearPrice) * 100 : 0;

  const dailyHistory90d = buildDailyHistory90d(
    seed,
    regionId,
    currentPrice,
    previousDayPrice,
    y2026[9],
    y2026[10]
  );

  const last12Months = [...y2025.slice(11), ...y2026];
  const last90Prices = dailyHistory90d.map((d) => d.price);
  const combined52W = [...last12Months, ...last90Prices, currentPrice];
  const high52W = Math.max(...combined52W);
  const low52W = Math.min(...combined52W);

  const monthlyMatrix: MonthlyAverageRow[] = MONTH_LABELS_ID.map(
    (monthLabel, idx) => {
      const p24 = y2024[idx] ?? null;
      const p25 = y2025[idx] ?? null;
      const p26 = y2026[idx] ?? null;

      const diffNominal25vs26 =
        p25 !== null && p26 !== null ? p26 - p25 : null;
      const diffPct25vs26 =
        p25 !== null && p26 !== null && p25 > 0
          ? ((p26 - p25) / p25) * 100
          : null;

      const diffNominal24vs26 =
        p24 !== null && p26 !== null ? p26 - p24 : null;
      const diffPct24vs26 =
        p24 !== null && p26 !== null && p24 > 0
          ? ((p26 - p24) / p24) * 100
          : null;

      return {
        monthIndex: idx,
        monthLabel,
        y2024: p24,
        y2025: p25,
        y2026: p26,
        diffNominal25vs26,
        diffPct25vs26,
        diffNominal24vs26,
        diffPct24vs26,
      };
    }
  );

  const nationalBase = livePriceOverride
    ? roundIndonesianPrice(livePriceOverride, seed.unit)
    : seed.y2026[11];

  const regionalBreakdown: RegionalPriceItem[] = REGIONS.filter(
    (r) => r.id !== "nasional"
  ).map((region) => {
    const rMult = getRegionMultiplier(seed, region.id);
    const rBase = roundIndonesianPrice(seed.y2026[11] * rMult, seed.unit);
    const { adjustedPrice: rPrice } = computeAdjustedPriceForItem({
      seed,
      regionId: region.id,
      baseRegionalPrice: rBase,
    });
    const rPrevMonth = roundIndonesianPrice(seed.y2026[10] * rMult, seed.unit);
    const rPrevYear = roundIndonesianPrice(seed.y2025[11] * rMult, seed.unit);

    const rMomPct =
      rPrevMonth > 0 ? ((rPrice - rPrevMonth) / rPrevMonth) * 100 : 0;
    const rYoyPct =
      rPrevYear > 0 ? ((rPrice - rPrevYear) / rPrevYear) * 100 : 0;
    const diffFromNationalPct =
      nationalBase > 0 ? ((rPrice - currentPrice) / currentPrice) * 100 : 0;

    return {
      regionId: region.id,
      regionName: region.name,
      price: rPrice,
      momPct: rMomPct,
      yoyPct: rYoyPct,
      diffFromNationalPct,
      marketNote: region.marketNote,
    };
  });

  return {
    id: seed.id,
    code: seed.code,
    name: seed.name,
    shortSpec: seed.shortSpec,
    thumbnailUrl: seed.thumbnailUrl,
    category: seed.category,
    categoryLabel: seed.categoryLabel,
    unit: seed.unit,
    currentPrice,
    previousTickPrice: currentPrice,
    previousDayPrice,
    previousMonthPrice,
    previousYearPrice,
    dodNominal,
    dodPct,
    momNominal,
    momPct,
    yoyNominal,
    yoyPct,
    high52W,
    low52W,
    sourceName: seed.sourceName,
    updateFrequencyLabel: seed.updateFrequencyLabel,
    syncStatus,
    lastUpdatedAt: fetchedAt,
    pricingBreakdown: breakdown,
    sparkline30d: dailyHistory90d.slice(-30),
    dailyHistory90d,
    monthlySeries: {
      y2024,
      y2025,
      y2026,
    },
    monthlyMatrix,
    regionalBreakdown,
    volatilityNote: seed.volatilityNote,
    seasonalDrivers: seed.seasonalDrivers,
    isRegulatedRetail: seed.isRegulatedRetail,
    isGlobalBenchmark: seed.isGlobalBenchmark,
    retailPolicyNote: seed.retailPolicyNote,
    dataKindLabel: resolveDataKindLabel(seed, regionId),
    fuelCostPressure:
      seed.id.startsWith("bbm-") && liveFeed
        ? computeBbmCostPressure(liveFeed)
        : undefined,
  };
}

function buildSummary(
  items: CommodityItem[],
  regionName: string,
  lastSyncAt: string,
  sourceHealth: IndexSummary["sourceHealth"]
): IndexSummary {
  const avg = (vals: number[]) =>
    vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;

  const avgDodPct = avg(items.map((i) => i.dodPct));
  const avgMomPct = avg(items.map((i) => i.momPct));
  const avgYoyPct = avg(items.map((i) => i.yoyPct));

  const foodItems = items;
  const foodInflationYoyPct = avg(foodItems.map((i) => i.yoyPct));

  const indexValues = items.map((item) => {
    const base2024Avg = avg(
      item.monthlySeries.y2024.filter((v): v is number => v !== null)
    );
    return base2024Avg > 0 ? (item.currentPrice / base2024Avg) * 100 : 100;
  });

  const risingCount = items.filter((i) => i.momPct > 0.25).length;
  const fallingCount = items.filter((i) => i.momPct < -0.25).length;
  const stableCount = items.length - risingCount - fallingCount;

  return {
    headlineIndexValue: Number(avg(indexValues).toFixed(2)),
    headlineIndexBaseYear: 2024,
    avgDodPct: Number(avgDodPct.toFixed(2)),
    avgMomPct: Number(avgMomPct.toFixed(2)),
    avgYoyPct: Number(avgYoyPct.toFixed(2)),
    foodInflationYoyPct: Number(foodInflationYoyPct.toFixed(2)),
    risingCount,
    fallingCount,
    stableCount,
    totalTracked: items.length,
    lastSyncAt,
    activeRegionName: regionName,
    sourceHealth,
  };
}

export async function getPriceDashboardData(options: {
  region?: RegionId;
  timeframe?: TimeframeId;
  category?: CategoryId;
  query?: string;
  forceRefresh?: boolean;
}): Promise<PriceDashboardResponse> {
  const region: RegionId =
    REGIONS.some((r) => r.id === options.region) && options.region
      ? options.region
      : "nasional";
  const timeframe: TimeframeId = options.timeframe ?? "1T";
  const cacheKey = `dashboard:${region}`;
  const regionObj = REGIONS.find((r) => r.id === region) ?? REGIONS[0];

  await syncExternalFxRateIfDue();
  const liveFeed = await getLiveEnergyAndCommodityFeed(
    Boolean(options.forceRefresh)
  );

  if (options.forceRefresh) {
    priceCache.invalidateAll();
    advanceGlobalIndonesiaMarketTick(
      HISTORICAL_SEED_ITEMS.map((i) => i.id),
      true
    );
  }

  let baseItems: CommodityItem[];
  let summary: IndexSummary;
  let generatedAt: string;
  let cacheHit = false;
  let ttlRemainingSec = 0;

  const cached = priceCache.get<{
    items: CommodityItem[];
    summary: IndexSummary;
    generatedAt: string;
  }>(cacheKey);

  const macro: MarketMacroContext = getMacroContextSnapshot();

  if (cached && !options.forceRefresh) {
    // Tetap sinkronkan harga ke state tick pasar & live crude/feed terbaru
    baseItems = cached.value.items.map((item) => {
      const seed = HISTORICAL_SEED_ITEMS.find((s) => s.id === item.id);
      if (!seed) return item;
      const mult = getRegionMultiplier(seed, region);
      const dynamicOverride = liveFeed.dynamicPricesById[seed.id];
      const baseRegional = dynamicOverride
        ? roundIndonesianPrice(dynamicOverride, seed.unit)
        : roundIndonesianPrice(seed.y2026[11] * mult, seed.unit);
      const crudeInfo = resolveCrudeFeedForItem(seed.id, liveFeed);

      const { adjustedPrice, breakdown } = computeAdjustedPriceForItem({
        seed,
        regionId: region,
        baseRegionalPrice: baseRegional,
        previousTickPrice: item.currentPrice,
        liveGlobalUsdOverride: crudeInfo?.usd,
      });

      const previousDayPrice = crudeInfo
        ? roundIndonesianPrice(crudeInfo.prevUsd * liveFeed.usdIdrRate, seed.unit)
        : item.previousDayPrice;
      const dodNominal = adjustedPrice - previousDayPrice;
      const dodPct =
        previousDayPrice > 0 ? (dodNominal / previousDayPrice) * 100 : 0;
      const momNominal = adjustedPrice - item.previousMonthPrice;
      const momPct =
        item.previousMonthPrice > 0
          ? (momNominal / item.previousMonthPrice) * 100
          : 0;
      const yoyNominal = adjustedPrice - item.previousYearPrice;
      const yoyPct =
        item.previousYearPrice > 0
          ? (yoyNominal / item.previousYearPrice) * 100
          : 0;

      const updatedY2026 = [...item.monthlySeries.y2026];
      updatedY2026[11] = adjustedPrice;
      const updatedSpark =
        item.sparkline30d.length > 0
          ? [
              ...item.sparkline30d.slice(0, -1),
              {
                ...item.sparkline30d[item.sparkline30d.length - 1],
                price: adjustedPrice,
              },
            ]
          : item.sparkline30d;

      return {
        ...item,
        syncStatus: crudeInfo
          ? liveFeed.crudeSourceStatus
          : dynamicOverride
          ? liveFeed.externalFeedStatus
          : item.syncStatus === "live"
          ? "cached"
          : item.syncStatus,
        previousTickPrice: item.currentPrice,
        previousDayPrice,
        currentPrice: adjustedPrice,
        dodNominal,
        dodPct,
        momNominal,
        momPct,
        yoyNominal,
        yoyPct,
        high52W: Math.max(item.high52W, adjustedPrice),
        low52W: Math.min(item.low52W, adjustedPrice),
        pricingBreakdown: breakdown,
        monthlySeries: { ...item.monthlySeries, y2026: updatedY2026 },
        sparkline30d: updatedSpark,
        dataKindLabel: resolveDataKindLabel(seed, region),
        fuelCostPressure: seed.id.startsWith("bbm-")
          ? computeBbmCostPressure(liveFeed)
          : item.fuelCostPressure,
      };
    });
    summary = buildSummary(
      baseItems,
      regionObj.name,
      macro.lastMacroTickAt,
      cached.value.summary.sourceHealth
    );
    generatedAt = macro.lastMacroTickAt;
    cacheHit = true;
    ttlRemainingSec = cached.ttlRemainingSec;
  } else {
    const foodSnap = await fetchNormalizedFoodPrices(
      region,
      Boolean(options.forceRefresh)
    );

    generatedAt = new Date().toISOString();
    baseItems = HISTORICAL_SEED_ITEMS.map((seed) => {
      const override = foodSnap.pricesById.get(seed.id);
      const hasDynamic = Boolean(liveFeed.dynamicPricesById[seed.id]);
      const status: SyncStatus = seed.isGlobalBenchmark
        ? liveFeed.crudeSourceStatus
        : hasDynamic
        ? liveFeed.externalFeedStatus
        : seed.sourceName === "Bapanas"
        ? foodSnap.bapanasStatus
        : foodSnap.pihpsStatus;
      return buildCommodityItem(
        seed,
        region,
        override,
        status,
        generatedAt,
        liveFeed
      );
    });

    summary = buildSummary(baseItems, regionObj.name, generatedAt, {
      bapanas: foodSnap.bapanasStatus,
      pihps: foodSnap.pihpsStatus,
      globalFx: macro.fxSourceStatus,
    });

    const foodTtl = Number(process.env.PRICE_CACHE_TTL_FOOD_SECONDS ?? 3600);
    const elecTtl = Number(
      process.env.PRICE_CACHE_TTL_ELECTRONICS_SECONDS ?? 21600
    );
    const effectiveTtl = Math.min(foodTtl, elecTtl);

    priceCache.set(
      cacheKey,
      { items: baseItems, summary, generatedAt },
      effectiveTtl
    );
    ttlRemainingSec = effectiveTtl;
  }

  let filtered = baseItems;
  if (options.category && options.category !== "semua") {
    filtered = filtered.filter((item) => item.category === options.category);
  }
  if (options.query && options.query.trim().length > 0) {
    const q = options.query.trim().toLowerCase();
    filtered = filtered.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q) ||
        item.shortSpec.toLowerCase().includes(q)
    );
  }

  return {
    region,
    regionName: regionObj.name,
    timeframe,
    generatedAt,
    cacheHit,
    cacheTtlRemainingSec: ttlRemainingSec,
    macro,
    summary,
    feedMeta: buildCommodityFeedMetadata(liveFeed),
    items: filtered,
  };
}

/**
 * Menghasilkan payload tick ringan untuk pembaruan per detik (SSE) atau per menit (polling).
 * Menghitung ulang DoD, MoM, YoY, dan 52W High/Low secara konsisten.
 */
export async function generateLiveTickPayload(
  regionInput: RegionId,
  previousPrices: Map<string, number>,
  advanceTick = true,
  liveEnabled = false
): Promise<PriceTickPayload> {
  const region: RegionId = REGIONS.some((r) => r.id === regionInput)
    ? regionInput
    : "nasional";
  const regionObj = REGIONS.find((r) => r.id === region) ?? REGIONS[0];

  await syncExternalFxRateIfDue();
  const liveFeed = await getLiveEnergyAndCommodityFeed(false);

  const macro =
    advanceTick || !liveEnabled
      ? advanceGlobalIndonesiaMarketTick(
          HISTORICAL_SEED_ITEMS.map((i) => i.id),
          !liveEnabled,
          liveEnabled
        )
      : getMacroContextSnapshot();

  const nowIso = macro.lastMacroTickAt;

  // Bangun seluruh item dengan harga tick terbaru untuk menghitung ulang summary & 52W
  const updatedItems: CommodityItem[] = HISTORICAL_SEED_ITEMS.map((seed) => {
    const mult = getRegionMultiplier(seed, region);
    const dynamicOverride = liveFeed.dynamicPricesById[seed.id];
    const baseRegional = dynamicOverride
      ? roundIndonesianPrice(dynamicOverride, seed.unit)
      : roundIndonesianPrice(seed.y2026[11] * mult, seed.unit);
    const prevTick = previousPrices.get(seed.id);
    const crudeInfo = resolveCrudeFeedForItem(seed.id, liveFeed);

    const { adjustedPrice, breakdown } = computeAdjustedPriceForItem({
      seed,
      regionId: region,
      baseRegionalPrice: baseRegional,
      previousTickPrice: prevTick,
      liveGlobalUsdOverride: crudeInfo?.usd,
    });

    const y2025 = seed.y2025.map((p) => roundIndonesianPrice(p * mult, seed.unit));
    const y2026 = seed.y2026.map((p) => roundIndonesianPrice(p * mult, seed.unit));
    const y2024 = seed.y2024.map((p) => roundIndonesianPrice(p * mult, seed.unit));
    y2026[11] = adjustedPrice;

    const previousDayPrice = crudeInfo
      ? roundIndonesianPrice(crudeInfo.prevUsd * liveFeed.usdIdrRate, seed.unit)
      : roundIndonesianPrice(
          baseRegional / (1 + seed.latestDayDeltaPct / 100),
          seed.unit
        );
    const previousMonthPrice = y2026[10];
    const previousYearPrice = y2025[11];

    const dodNominal = adjustedPrice - previousDayPrice;
    const dodPct =
      previousDayPrice > 0 ? (dodNominal / previousDayPrice) * 100 : 0;
    const momNominal = adjustedPrice - previousMonthPrice;
    const momPct =
      previousMonthPrice > 0 ? (momNominal / previousMonthPrice) * 100 : 0;
    const yoyNominal = adjustedPrice - previousYearPrice;
    const yoyPct =
      previousYearPrice > 0 ? (yoyNominal / previousYearPrice) * 100 : 0;

    const dailyHistory90d = buildDailyHistory90d(
      seed,
      region,
      adjustedPrice,
      previousDayPrice,
      y2026[9],
      y2026[10]
    );
    const combined52W = [
      y2025[11],
      ...y2026,
      ...dailyHistory90d.map((d) => d.price),
      adjustedPrice,
    ];
    const high52W = Math.max(...combined52W);
    const low52W = Math.min(...combined52W);

    return {
      id: seed.id,
      code: seed.code,
      name: seed.name,
      shortSpec: seed.shortSpec,
      thumbnailUrl: seed.thumbnailUrl,
      category: seed.category,
      categoryLabel: seed.categoryLabel,
      unit: seed.unit,
      currentPrice: adjustedPrice,
      previousTickPrice: prevTick ?? adjustedPrice,
      previousDayPrice,
      previousMonthPrice,
      previousYearPrice,
      dodNominal,
      dodPct,
      momNominal,
      momPct,
      yoyNominal,
      yoyPct,
      high52W,
      low52W,
      sourceName: seed.sourceName,
      updateFrequencyLabel: seed.updateFrequencyLabel,
      syncStatus: "cached",
      lastUpdatedAt: nowIso,
      pricingBreakdown: breakdown,
      sparkline30d: dailyHistory90d.slice(-30),
      dailyHistory90d,
      monthlySeries: { y2024, y2025, y2026 },
      monthlyMatrix: [],
      regionalBreakdown: [],
      volatilityNote: seed.volatilityNote,
      seasonalDrivers: seed.seasonalDrivers,
      isRegulatedRetail: seed.isRegulatedRetail,
      isGlobalBenchmark: seed.isGlobalBenchmark,
      retailPolicyNote: seed.retailPolicyNote,
      dataKindLabel: resolveDataKindLabel(seed, region),
      fuelCostPressure: seed.id.startsWith("bbm-")
        ? computeBbmCostPressure(liveFeed)
        : undefined,
    };
  });

  const summary = buildSummary(updatedItems, regionObj.name, nowIso, {
    bapanas: "fallback",
    pihps: "fallback",
    globalFx: macro.fxSourceStatus,
  });

  return {
    region,
    generatedAt: nowIso,
    macro,
    summary,
    updates: updatedItems.map((item) => ({
      id: item.id,
      currentPrice: item.currentPrice,
      previousTickPrice: item.previousTickPrice,
      dodNominal: item.dodNominal,
      dodPct: item.dodPct,
      momNominal: item.momNominal,
      momPct: item.momPct,
      yoyNominal: item.yoyNominal,
      yoyPct: item.yoyPct,
      high52W: item.high52W,
      low52W: item.low52W,
      lastUpdatedAt: item.lastUpdatedAt,
      pricingBreakdown: item.pricingBreakdown,
    })),
  };
}

export async function getCommodityDetailById(
  id: string,
  region: RegionId = "nasional"
): Promise<CommodityItem | null> {
  const data = await getPriceDashboardData({ region });
  return data.items.find((item) => item.id === id) ?? null;
}
