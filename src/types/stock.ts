import { MarketMacroContext, TickDirection } from "./price";

export type StockMarketId = "idx" | "global";

export type StockRadarFilter =
  | "all"
  | "gainers"
  | "stable"
  | "losers-alert"
  | "healthy"
  | "vs-ihsg-aligned"
  | "vs-ihsg-contrarian"
  | "action-buy"
  | "action-hold"
  | "action-sell";

export type StockSignalType =
  | "strong"
  | "stable"
  | "speculative"
  | "downgrade";

export type StockMarketCondition = "uptrend" | "downtrend" | "sideways";

export type StockActionRecommendation = "BUY" | "HOLD" | "SELL";

export type StockActionTierLabel =
  | "Akumulasi Terukur (Potensi Menguat)"
  | "Akumulasi Bertahap (Valuasi & Dividen)"
  | "Pantau / Hold"
  | "Amankan Profit (Bertahap)"
  | "Waspada / Evaluasi Risiko";

export type VsIhsgAlignment = "aligned" | "contrarian" | "neutral";

export type StockChartTimeframe = "1HR" | "5HR" | "1BLN" | "1THN" | "5THN" | "Maks";

export type HealthVerdictStatus = "good" | "neutral" | "risk";

export interface StockHealthCriterion {
  key: "profitability" | "valuation" | "growth" | "dividendAnalyst";
  title: string;
  status: HealthVerdictStatus;
  badgeText: string;
  summary: string;
  metricDisplay: string;
}

export interface StockActionRuleCheck {
  id: string;
  label: string;
  severity: "pass" | "warn" | "fail";
  passed: boolean;
  actualValue: string;
  thresholdNote: string;
}

export interface StockCandlePoint {
  timeLabel: string;
  fullDateLabel: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  ma7: number | null;
  ma20: number | null;
  oscillator: number;
  signalMarker: "buy" | "sell" | null;
}

export interface IhsgIndexSnapshot {
  symbol: "^JKSE";
  name: string;
  value: number;
  previousClose: number;
  previousTickValue: number;
  changePoints: number;
  changePct: number;
  tickDirection: TickDirection;
  trendLabel: "Pasar Menguat" | "Konsolidasi" | "Tekanan Pasar";
  plainSummary: string;
  candles: StockCandlePoint[];
  lastUpdatedAt: string;
}

export interface StockItem {
  symbol: string;
  name: string;
  market: StockMarketId;
  currency: "IDR" | "USD";
  price: number;
  previousClosePrice: number;
  previousTickPrice: number;
  changePct: number;
  tickDirection: TickDirection;
  volumeDisplay: string;
  relativeVolume: number;
  marketCapDisplay: string;
  marketCapNumericBillions: number;
  peRatio: number | null;
  epsTtm: number | null;
  epsGrowthYoyPct: number | null;
  dividendYieldPct: number | null;
  sector: string;
  analystRating:
    | "Pembelian kuat"
    | "Pembelian"
    | "Netral"
    | "Penjualan"
    | "Penjualan kuat"
    | "Tidak ada peringkat";
  signal: StockSignalType;
  signalLabel: string;
  signalReason: string;
  marketCondition: StockMarketCondition;
  marketConditionLabel: string;
  actionRecommendation: StockActionRecommendation;
  actionLabel: string; // Ringkas: "Akumulasi" | "Pantau / Hold" | "Evaluasi Risiko" | "Amankan Profit"
  actionTierLabel: StockActionTierLabel;
  plainReason: string; // 1 kalimat sederhana untuk masyarakat awam
  targetProfitNote: string;
  stopLossNote: string;
  vsIhsg: VsIhsgAlignment;
  vsIhsgLabel: string;
  actionSummary: string;
  actionRules: StockActionRuleCheck[];
  healthChecklist: StockHealthCriterion[];
  candles: StockCandlePoint[];
  lastUpdatedAt: string;
}

export interface StockRadarHighlights {
  topGainer: StockItem | null;
  topStableDividend: StockItem | null;
  topDowngradeAlert: StockItem | null;
}

export interface StockMarketCounts {
  total: number;
  gainers: number;
  stable: number;
  losersAlert: number;
  healthy: number;
  buyCount: number;
  holdCount: number;
  sellCount: number;
}

export interface StockDashboardResponse {
  market: StockMarketId;
  marketLabel: string;
  generatedAt: string;
  macro: MarketMacroContext;
  ihsg: IhsgIndexSnapshot;
  counts: StockMarketCounts;
  highlights: StockRadarHighlights;
  sectors: string[];
  items: StockItem[];
}

export interface StockTickPayload {
  market: StockMarketId;
  generatedAt: string;
  macro: MarketMacroContext;
  ihsg: IhsgIndexSnapshot;
  counts: StockMarketCounts;
  highlights: StockRadarHighlights;
  updates: Array<{
    symbol: string;
    price: number;
    previousTickPrice: number;
    changePct: number;
    tickDirection: TickDirection;
    signal: StockSignalType;
    signalLabel: string;
    signalReason: string;
    marketCondition: StockMarketCondition;
    marketConditionLabel: string;
    actionRecommendation: StockActionRecommendation;
    actionLabel: string;
    actionTierLabel: StockActionTierLabel;
    plainReason: string;
    vsIhsg: VsIhsgAlignment;
    vsIhsgLabel: string;
    actionSummary: string;
    actionRules: StockActionRuleCheck[];
    lastUpdatedAt: string;
  }>;
}
