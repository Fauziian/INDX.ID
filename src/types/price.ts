export type CategoryId =
  | "semua"
  | "beras-biji"
  | "minyak-gula-gas"
  | "daging-telur-ikan-susu"
  | "bumbu-sayur-buah-olahan"
  | "bbm-oli-energi"
  | "harian-lainnya";

export type RegionId =
  | "nasional"
  | "aceh"
  | "sumatera-utara"
  | "sumatera-barat"
  | "riau"
  | "kepulauan-riau"
  | "jambi"
  | "sumatera-selatan"
  | "kepulauan-bangka-belitung"
  | "bengkulu"
  | "lampung"
  | "dki-jakarta"
  | "banten"
  | "jawa-barat"
  | "jawa-tengah"
  | "di-yogyakarta"
  | "jawa-timur"
  | "bali"
  | "nusa-tenggara-barat"
  | "nusa-tenggara-timur"
  | "kalimantan-barat"
  | "kalimantan-tengah"
  | "kalimantan-selatan"
  | "kalimantan-timur"
  | "kalimantan-utara"
  | "sulawesi-utara"
  | "gorontalo"
  | "sulawesi-tengah"
  | "sulawesi-barat"
  | "sulawesi-selatan"
  | "sulawesi-tenggara"
  | "maluku"
  | "maluku-utara"
  | "papua"
  | "papua-barat"
  | "papua-barat-daya"
  | "papua-selatan"
  | "papua-tengah"
  | "papua-pegunungan";

export type TimeframeId = "7H" | "30H" | "6B" | "1T" | "3T";

export type UpdateIntervalMode = "1s" | "5s" | "1m" | "manual";

export type FoodIntervalMode = "off" | "1d" | "1m" | "1j";

export type SyncStatus = "live" | "cached" | "fallback";

export type TickDirection = "up" | "down" | "flat";

export type CommodityDataKind =
  | "Feed pasar"
  | "Rekap harian"
  | "Rekap berkala"
  | "Acuan wilayah";

export interface DailyPoint {
  date: string; // YYYY-MM-DD
  price: number;
}

export interface MonthlyAverageRow {
  monthIndex: number; // 0..11 (Jan..Des)
  monthLabel: string; // "Jan", "Feb", ...
  y2024: number | null;
  y2025: number | null;
  y2026: number | null;
  diffNominal25vs26: number | null;
  diffPct25vs26: number | null;
  diffNominal24vs26: number | null;
  diffPct24vs26: number | null;
}

export interface RegionalPriceItem {
  regionId: RegionId;
  regionName: string;
  price: number;
  momPct: number;
  yoyPct: number;
  diffFromNationalPct: number;
  marketNote: string;
}

export interface GlobalIndonesiaPricingBreakdown {
  usdIdrRate: number;
  usdIdrDeltaPct: number;
  globalRefUsd: number;
  globalRefUnitLabel: string;
  globalRefLabel: string;
  globalEquivalentIdr: number;
  globalWeightPct: number;
  domesticAdjustmentPct: number;
  domesticFactorLabel: string;
  globalDriverDeltaPct: number;
  domesticDriverDeltaPct: number;
  tickDirection: TickDirection;
  tickDeltaNominal: number;
  lastTickAt: string;
}

export interface FuelCostPressureInfo {
  level: "Tinggi" | "Moderat" | "Terkendali";
  brentUsd: number;
  wtiUsd: number;
  icpUsd: number;
  usdIdrRate: number;
  combinedPressurePct: number;
  explanation: string;
}

export interface CommodityFeedMetadata {
  brentUsd: number;
  wtiUsd: number;
  icpUsd: number;
  usdIdrRate: number;
  litersPerBarrel: number;
  crudeSourceStatus: SyncStatus;
  externalFeedStatus: SyncStatus;
  lastSyncedAt: string;
}

export interface CommodityItem {
  id: string;
  code: string;
  name: string;
  shortSpec: string;
  thumbnailUrl: string;
  category: Exclude<CategoryId, "semua">;
  categoryLabel: string;
  unit: string;
  currentPrice: number;
  previousTickPrice: number;
  previousDayPrice: number;
  previousMonthPrice: number;
  previousYearPrice: number;
  dodNominal: number;
  dodPct: number;
  momNominal: number;
  momPct: number;
  yoyNominal: number;
  yoyPct: number;
  high52W: number;
  low52W: number;
  sourceName: string;
  updateFrequencyLabel: string;
  syncStatus: SyncStatus;
  lastUpdatedAt: string;
  pricingBreakdown: GlobalIndonesiaPricingBreakdown;
  sparkline30d: DailyPoint[];
  dailyHistory90d: DailyPoint[];
  monthlySeries: {
    y2024: (number | null)[];
    y2025: (number | null)[];
    y2026: (number | null)[];
  };
  monthlyMatrix: MonthlyAverageRow[];
  regionalBreakdown: RegionalPriceItem[];
  volatilityNote: string;
  seasonalDrivers: string[];
  isRegulatedRetail?: boolean;
  isGlobalBenchmark?: boolean;
  retailPolicyNote?: string;
  dataKindLabel?: CommodityDataKind;
  fuelCostPressure?: FuelCostPressureInfo;
}

export interface MarketMacroContext {
  usdIdrRate: number;
  usdIdrBaseRate: number;
  usdIdrDeltaPct: number;
  globalCommodityIndex: number;
  domesticLogisticsPressurePct: number;
  tickSequence: number;
  lastMacroTickAt: string;
  fxSourceStatus: SyncStatus;
}

export interface IndexSummary {
  headlineIndexValue: number;
  headlineIndexBaseYear: number;
  avgDodPct: number;
  avgMomPct: number;
  avgYoyPct: number;
  foodInflationYoyPct: number;
  risingCount: number;
  fallingCount: number;
  stableCount: number;
  totalTracked: number;
  lastSyncAt: string;
  activeRegionName: string;
  sourceHealth: {
    bapanas: SyncStatus;
    pihps: SyncStatus;
    globalFx: SyncStatus;
  };
}

export interface PriceDashboardResponse {
  region: RegionId;
  regionName: string;
  timeframe: TimeframeId;
  generatedAt: string;
  cacheHit: boolean;
  cacheTtlRemainingSec: number;
  macro: MarketMacroContext;
  summary: IndexSummary;
  feedMeta?: CommodityFeedMetadata;
  items: CommodityItem[];
}

export interface PriceTickPayload {
  region: RegionId;
  generatedAt: string;
  macro: MarketMacroContext;
  summary: IndexSummary;
  updates: Array<{
    id: string;
    currentPrice: number;
    previousTickPrice: number;
    dodNominal: number;
    dodPct: number;
    momNominal: number;
    momPct: number;
    yoyNominal: number;
    yoyPct: number;
    high52W: number;
    low52W: number;
    lastUpdatedAt: string;
    pricingBreakdown: GlobalIndonesiaPricingBreakdown;
  }>;
}
