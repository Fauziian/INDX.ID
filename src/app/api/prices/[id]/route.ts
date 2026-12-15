import { NextRequest, NextResponse } from "next/server";
import { getCommodityDetailById } from "@/lib/services/price-service";
import { RegionId } from "@/types/price";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const region = (searchParams.get("region") ?? "nasional") as RegionId;

    const item = await getCommodityDetailById(id, region);
    if (!item) {
      return NextResponse.json(
        { error: "Komoditas atau produk tidak ditemukan.", code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    return NextResponse.json({ item, region }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal memuat detail komoditas.";
    return NextResponse.json(
      { error: message, code: "DETAIL_ERROR" },
      { status: 500 }
    );
  }
}
