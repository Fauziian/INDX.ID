import { NextRequest } from "next/server";
import { generateFxTickPayload } from "@/lib/engine/fx-usdidr-engine";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function resolveIntervalMs(raw: string | null): number {
  if (raw === "1s") return 1000;
  if (raw === "1m") return 60000;
  return 5000;
}

export async function GET(req: NextRequest) {
  const intervalMs = resolveIntervalMs(req.nextUrl.searchParams.get("interval"));
  const encoder = new TextEncoder();
  let closed = false;
  let timer: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const pushFrame = (advance: boolean) => {
        if (closed) return;
        try {
          const payload = generateFxTickPayload(advance);
          controller.enqueue(
            encoder.encode(`event: tick\ndata: ${JSON.stringify(payload)}\n\n`)
          );
        } catch {
          closed = true;
          if (timer) clearInterval(timer);
        }
      };

      pushFrame(false);
      timer = setInterval(() => pushFrame(true), intervalMs);

      req.signal.addEventListener("abort", () => {
        closed = true;
        if (timer) clearInterval(timer);
        try {
          controller.close();
        } catch {
          // Abaikan
        }
      });
    },
    cancel() {
      closed = true;
      if (timer) clearInterval(timer);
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
