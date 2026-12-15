import { NextResponse } from "next/server";
import { generateFxTickPayload } from "@/lib/engine/fx-usdidr-engine";

export const dynamic = "force-dynamic";

export async function GET() {
  const payload = generateFxTickPayload(true);
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
