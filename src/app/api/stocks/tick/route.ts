import { NextRequest, NextResponse } from "next/server";
import { generateStockTickPayload } from "@/lib/engine/stock-radar-engine";
import { StockMarketId } from "@/types/stock";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const market =
      searchParams.get("market") === "global"
        ? ("global" as StockMarketId)
        : ("idx" as StockMarketId);

    const payload = await generateStockTickPayload(market, new Map(), true);
    return NextResponse.json(payload, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memproses tick saham.";
    return NextResponse.json(
      { error: message, code: "STOCK_TICK_ERROR" },
      { status: 500 }
    );
  }
}
