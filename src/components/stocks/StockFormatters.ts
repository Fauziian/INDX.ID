import {
  StockActionRecommendation,
  StockItem,
  StockMarketCondition,
  StockSignalType,
} from "@/types/stock";

export function formatStockPrice(price: number, currency: "IDR" | "USD"): string {
  if (currency === "USD") {
    return `$${price.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `${Math.round(price).toLocaleString("id-ID")} IDR`;
}

export function formatStockPct(pct: number | null): string {
  if (pct === null || Number.isNaN(pct)) return "—";
  const sign = pct > 0 ? "+" : pct < 0 ? "−" : "";
  return `${sign}${Math.abs(pct).toLocaleString("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}

export function formatStockEps(
  eps: number | null,
  currency: "IDR" | "USD"
): string {
  if (eps === null || Number.isNaN(eps)) return "—";
  const sign = eps < 0 ? "−" : "";
  const formatted = Math.abs(eps).toLocaleString("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency === "USD" ? `${sign}$${formatted}` : `${sign}${formatted} IDR`;
}

export function getSignalBadgeStyle(signal: StockSignalType): {
  badgeClass: string;
  dotClass: string;
  borderLeftClass: string;
} {
  if (signal === "strong") {
    return {
      badgeClass:
        "border-[#15803D]/25 bg-[#15803D]/[0.08] text-[#15803D]",
      dotClass: "bg-[#15803D]",
      borderLeftClass: "border-l-[#15803D]",
    };
  }
  if (signal === "stable") {
    return {
      badgeClass:
        "border-[#1E3A5F]/25 bg-[#1E3A5F]/[0.08] text-[#1E3A5F]",
      dotClass: "bg-[#1E3A5F]",
      borderLeftClass: "border-l-[#1E3A5F]",
    };
  }
  if (signal === "speculative") {
    return {
      badgeClass:
        "border-[#B45309]/30 bg-[#B45309]/[0.09] text-[#B45309]",
      dotClass: "bg-[#D97706]",
      borderLeftClass: "border-l-[#D97706]",
    };
  }
  return {
    badgeClass:
      "border-[#B91C1C]/25 bg-[#B91C1C]/[0.08] text-[#B91C1C]",
    dotClass: "bg-[#B91C1C]",
    borderLeftClass: "border-l-[#B91C1C]",
  };
}

export function describeRelativeVolume(relVol: number): string {
  if (relVol >= 2.0) {
    return `Vol relatif ${relVol.toLocaleString("id-ID", {
      minimumFractionDigits: 2,
    })}x • Transaksi sangat ramai`;
  }
  if (relVol >= 0.8) {
    return `Vol relatif ${relVol.toLocaleString("id-ID", {
      minimumFractionDigits: 2,
    })}x • Likuiditas terjaga`;
  }
  return `Vol relatif ${relVol.toLocaleString("id-ID", {
    minimumFractionDigits: 2,
  })}x • Transaksi sepi, waspada`;
}

export function getAnalystBadgeClass(
  rating: StockItem["analystRating"]
): string {
  if (rating === "Pembelian kuat" || rating === "Pembelian") {
    return "text-[#15803D] font-semibold";
  }
  if (rating === "Penjualan" || rating === "Penjualan kuat") {
    return "text-[#B91C1C] font-semibold";
  }
  if (rating === "Netral") {
    return "text-[#1E3A5F] font-medium";
  }
  return "text-[#666660]";
}

export function getActionBadgeStyle(action: StockActionRecommendation): {
  badgeClass: string;
  cardBorderClass: string;
} {
  if (action === "BUY") {
    return {
      badgeClass:
        "border-[#15803D]/30 bg-[#15803D] text-white",
      cardBorderClass: "border-l-[#15803D]",
    };
  }
  if (action === "HOLD") {
    return {
      badgeClass:
        "border-[#1E3A5F]/25 bg-[#1E3A5F]/[0.1] text-[#1E3A5F]",
      cardBorderClass: "border-l-[#1E3A5F]",
    };
  }
  return {
    badgeClass:
      "border-[#B91C1C]/30 bg-[#B91C1C] text-white",
    cardBorderClass: "border-l-[#B91C1C]",
  };
}

export function getDecisionMatrixLabel(action: StockActionRecommendation): {
  code: "INVEST" | "HOLD" | "SELL";
  shortText: string;
} {
  if (action === "BUY") return { code: "INVEST", shortText: "INVEST • AKUMULASI" };
  if (action === "HOLD") return { code: "HOLD", shortText: "HOLD • PANTAU" };
  return { code: "SELL", shortText: "SELL • EVALUASI" };
}

export function getMarketConditionStyle(condition: StockMarketCondition): string {
  if (condition === "uptrend") {
    return "text-[#15803D] bg-[#15803D]/[0.08] border-[#15803D]/20";
  }
  if (condition === "downtrend") {
    return "text-[#B91C1C] bg-[#B91C1C]/[0.08] border-[#B91C1C]/20";
  }
  return "text-[#1E3A5F] bg-[#1E3A5F]/[0.07] border-[#1E3A5F]/20";
}
