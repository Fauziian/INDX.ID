import { NextRequest, NextResponse } from "next/server";
import { getStockDashboardData } from "@/lib/engine/stock-radar-engine";
import { StockMarketId } from "@/types/stock";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const market =
      searchParams.get("market") === "global"
        ? ("global" as StockMarketId)
        : ("idx" as StockMarketId);

    const payload = await getStockDashboardData(market);
    return NextResponse.json(payload, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal memuat data screener saham.";
    return NextResponse.json(
      { error: message, code: "STOCK_SERVICE_ERROR" },
      { status: 500 }
    );
  }
}
