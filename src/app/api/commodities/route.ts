import { NextRequest, NextResponse } from "next/server";
import { getPriceDashboardData } from "@/lib/services/price-service";
import { CategoryId, RegionId, TimeframeId } from "@/types/price";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const region = (searchParams.get("region") ?? "nasional") as RegionId;
    const timeframe = (searchParams.get("timeframe") ?? "1T") as TimeframeId;
    const category = (searchParams.get("category") ?? "semua") as CategoryId;
    const query = searchParams.get("q") ?? "";
    const forceRefresh = searchParams.get("refresh") === "1";

    const payload = await getPriceDashboardData({
      region,
      timeframe,
      category,
      query,
      forceRefresh,
    });

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal mengambil data komoditas & energi terbaru.";
    return NextResponse.json(
      { error: message, code: "COMMODITIES_SERVICE_ERROR" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      region?: RegionId;
      timeframe?: TimeframeId;
    };

    const payload = await getPriceDashboardData({
      region: body.region ?? "nasional",
      timeframe: body.timeframe ?? "1T",
      forceRefresh: true,
    });

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menyegarkan sinkronisasi data komoditas.";
    return NextResponse.json(
      { error: message, code: "COMMODITIES_REFRESH_ERROR" },
      { status: 500 }
    );
  }
}
