import { NextRequest, NextResponse } from "next/server";
import { generateLiveTickPayload } from "@/lib/services/price-service";
import { RegionId } from "@/types/price";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const region = (searchParams.get("region") ?? "nasional") as RegionId;
    const liveEnabled = searchParams.get("live") === "1";
    const payload = await generateLiveTickPayload(
      region,
      new Map(),
      true,
      liveEnabled
    );

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memproses tick harga.";
    return NextResponse.json(
      { error: message, code: "PRICE_TICK_ERROR" },
      { status: 500 }
    );
  }
}
