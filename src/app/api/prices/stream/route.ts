import { NextRequest } from "next/server";
import { generateLiveTickPayload } from "@/lib/services/price-service";
import { RegionId } from "@/types/price";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const region = (searchParams.get("region") ?? "nasional") as RegionId;
  const intervalParam = searchParams.get("interval") ?? "5s";
  const liveEnabled = searchParams.get("live") === "1";

  // Proteksi rate-limit: batas minimum 1000ms agar server tetap ringan
  const intervalMs =
    intervalParam === "1s" || intervalParam === "1d"
      ? 1000
      : intervalParam === "1m"
      ? 60000
      : intervalParam === "1j"
      ? 3600000
      : 5000;

  const encoder = new TextEncoder();
  const previousPrices = new Map<string, number>();

  let timer: ReturnType<typeof setInterval> | null = null;
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const pushTick = async () => {
        if (closed) return;
        try {
          const payload = await generateLiveTickPayload(
            region,
            previousPrices,
            true,
            liveEnabled
          );
          for (const upd of payload.updates) {
            previousPrices.set(upd.id, upd.currentPrice);
          }
          const chunk = `event: tick\ndata: ${JSON.stringify(payload)}\n\n`;
          controller.enqueue(encoder.encode(chunk));
        } catch {
          if (!closed) {
            const errChunk = `event: error\ndata: ${JSON.stringify({
              message: "Gagal membaca tick pasar",
            })}\n\n`;
            controller.enqueue(encoder.encode(errChunk));
          }
        }
      };

      // Kirim tick awal segera setelah koneksi terbuka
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
          // Stream sudah tertutup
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
