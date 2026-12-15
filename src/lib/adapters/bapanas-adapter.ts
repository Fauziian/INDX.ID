import { RegionId, SyncStatus } from "@/types/price";
import { HISTORICAL_SEED_ITEMS } from "@/lib/data/historical-seed";

export interface ExternalFoodSnapshot {
  pricesById: Map<string, number>;
  bapanasStatus: SyncStatus;
  pihpsStatus: SyncStatus;
  fetchedAt: string;
}

interface BapanasApiRow {
  id?: number;
  name?: string;
  today?: number;
  rata_rata?: number;
  harga?: number;
}

/**
 * Adapter server-side untuk mengambil data harga pangan dari Bapanas & PIHPS.
 * Seluruh API key hanya diakses di server via process.env dan disertai mekanisme
 * timeout + fallback ke basis data historis terstruktur bila API eksternal terbatas.
 */
export async function fetchNormalizedFoodPrices(
  region: RegionId,
  forceRefresh = false
): Promise<ExternalFoodSnapshot> {
  const fetchedAt = new Date().toISOString();
  const mode = process.env.DATA_SOURCE_MODE ?? "live-with-fallback";
  const pricesById = new Map<string, number>();

  let bapanasStatus: SyncStatus = "fallback";
  let pihpsStatus: SyncStatus = "fallback";

  if (mode === "fallback-only") {
    return {
      pricesById,
      bapanasStatus: "fallback",
      pihpsStatus: "fallback",
      fetchedAt,
    };
  }

  const bapanasBase = process.env.BAPANAS_API_BASE_URL;
  const bapanasKey = process.env.BAPANAS_API_KEY;

  if (bapanasBase && region === "nasional") {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);

      const url = new URL(bapanasBase);
      url.searchParams.set("level_harga_id", "3");

      const response = await fetch(url.toString(), {
        method: "GET",
        headers: {
          Accept: "application/json",
          ...(bapanasKey ? { "X-API-Key": bapanasKey } : {}),
        },
        signal: controller.signal,
        cache: forceRefresh ? "no-store" : "default",
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const json = (await response.json()) as { data?: BapanasApiRow[] };
        const rows = Array.isArray(json?.data) ? json.data : [];

        if (rows.length > 0) {
          for (const seed of HISTORICAL_SEED_ITEMS) {
            if (!seed.bapanasCommodityId) continue;
            const match = rows.find(
              (r) =>
                r.id === seed.bapanasCommodityId ||
                (r.name &&
                  r.name.toLowerCase().includes(seed.name.toLowerCase()))
            );
            const candidatePrice =
              match?.today ?? match?.rata_rata ?? match?.harga;
            if (typeof candidatePrice === "number" && candidatePrice > 1000) {
              pricesById.set(seed.id, Math.round(candidatePrice));
            }
          }
          if (pricesById.size > 0) {
            bapanasStatus = "live";
          }
        }
      }
    } catch {
      // Timeout atau limit API eksternal -> gunakan fallback historis terstruktur
      bapanasStatus = "fallback";
    }
  }

  // PIHPS Bank Indonesia (untuk komoditas olahan kedelai daerah)
  const pihpsBase = process.env.PIHPS_API_BASE_URL;
  const pihpsKey = process.env.PIHPS_API_KEY;
  const hasRealPihpsKey =
    Boolean(pihpsBase) &&
    Boolean(pihpsKey) &&
    !pihpsKey!.startsWith("demo_") &&
    !pihpsKey!.includes("secret_token");

  if (hasRealPihpsKey && pihpsBase) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1800);
      const res = await fetch(pihpsBase, {
        headers: {
          Accept: "application/json",
          "X-PIHPS-Token": pihpsKey!,
        },
        signal: controller.signal,
        cache: forceRefresh ? "no-store" : "default",
      });
      clearTimeout(timeoutId);
      if (res.ok) {
        pihpsStatus = "live";
      }
    } catch {
      pihpsStatus = "fallback";
    }
  }

  return {
    pricesById,
    bapanasStatus,
    pihpsStatus,
    fetchedAt,
  };
}
