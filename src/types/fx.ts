import { TickDirection } from "./price";

export type FxTimeframeId =
  | "1HR"
  | "5HR"
  | "1BLN"
  | "1THN"
  | "5THN"
  | "Maks";

export type FxChartMode = "candlestick" | "area";

export interface FxCandlePoint {
  label: string;
  isoDate: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface FxUsdIdrSnapshot {
  symbol: "USD/IDR";
  pairLabel: string;
  rate: number;
  previousClose: number;
  previousTickRate: number;
  changePoints: number;
  changePct: number;
  dayOpen: number;
  dayHigh: number;
  dayLow: number;
  tickDirection: TickDirection;
  plainStatusLabel: string;
  plainExplanation: string;
  sourceLabel: string;
  lastUpdatedAt: string;
  seriesByTimeframe: Record<FxTimeframeId, FxCandlePoint[]>;
}

export interface FxTickPayload {
  generatedAt: string;
  snapshot: Omit<FxUsdIdrSnapshot, "seriesByTimeframe">;
}
