import { NextRequest } from "next/server";
import { generateStockTickPayload } from "@/lib/engine/stock-radar-engine";
import { StockMarketId } from "@/types/stock";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const market =
    searchParams.get("market") === "global"
      ? ("global" as StockMarketId)
      : ("idx" as StockMarketId);
  const intervalParam = searchParams.get("interval") ?? "5s";

  const intervalMs =
    intervalParam === "1s" ? 1000 : intervalParam === "1m" ? 60000 : 5000;

  const encoder = new TextEncoder();
  const previousPrices = new Map<string, number>();

  let timer: ReturnType<typeof setInterval> | null = null;
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const pushTick = async () => {
        if (closed) return;
        try {
          const payload = await generateStockTickPayload(
            market,
            previousPrices,
            true
          );
          for (const upd of payload.updates) {
            previousPrices.set(upd.symbol, upd.price);
          }
          controller.enqueue(
            encoder.encode(`event: tick\ndata: ${JSON.stringify(payload)}\n\n`)
          );
        } catch {
          if (!closed) {
            controller.enqueue(
              encoder.encode(
                `event: error\ndata: ${JSON.stringify({
                  message: "Gagal memperbarui tick saham",
                })}\n\n`
              )
            );
          }
        }
      };

      await pushTick();
      timer = setInterval(() => {
        void pushTick();
      }, intervalMs);

      request.signal.addEventListener("abort", () => {
        closed = true;
        if (timer) {
          clearInterval(timer);
          timer = null;
        }
        try {
          controller.close();
        } catch {
          // Stream sudah ditutup
        }
      });
    },
    cancel() {
      closed = true;
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
