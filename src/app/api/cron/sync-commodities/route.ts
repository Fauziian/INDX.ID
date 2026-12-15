import { NextRequest, NextResponse } from "next/server";
import { getPriceDashboardData } from "@/lib/services/price-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { error: "Unauthorized cron invocation" },
        { status: 401 }
      );
    }
  }

  try {
    const synced = await getPriceDashboardData({
      region: "nasional",
      timeframe: "1T",
      forceRefresh: true,
    });

    return NextResponse.json(
      {
        ok: true,
        syncedAt: synced.generatedAt,
        totalItems: synced.items.length,
        feedMeta: synced.feedMeta ?? null,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menjalankan cron sinkronisasi komoditas.";
    return NextResponse.json(
      { ok: false, error: message },
      { status: 500 }
    );
  }
}
