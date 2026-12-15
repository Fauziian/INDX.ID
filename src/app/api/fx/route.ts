import { NextResponse } from "next/server";
import { getUsdIdrSnapshot } from "@/lib/engine/fx-usdidr-engine";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getUsdIdrSnapshot(), {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
