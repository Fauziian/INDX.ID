import React from "react";
import { getPriceDashboardData } from "@/lib/services/price-service";
import { getStockDashboardData } from "@/lib/engine/stock-radar-engine";
import { getUsdIdrSnapshot } from "@/lib/engine/fx-usdidr-engine";
import { PriceTerminalDashboard } from "@/components/PriceTerminalDashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [initialData, initialIdxStocks] = await Promise.all([
    getPriceDashboardData({
      region: "nasional",
      timeframe: "1T",
    }),
    getStockDashboardData("idx"),
  ]);
  const initialFx = getUsdIdrSnapshot();

  return (
    <PriceTerminalDashboard
      initialData={initialData}
      initialIdxStocks={initialIdxStocks}
      initialFx={initialFx}
    />
  );
}
