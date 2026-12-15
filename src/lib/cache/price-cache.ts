interface CacheEntry<T> {
  value: T;
  createdAt: number;
  expiresAt: number;
}

class ServerPriceCache {
  private store = new Map<string, CacheEntry<unknown>>();

  get<T>(key: string): { value: T; ttlRemainingSec: number } | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    const now = Date.now();
    if (now >= entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return {
      value: entry.value as T,
      ttlRemainingSec: Math.max(0, Math.round((entry.expiresAt - now) / 1000)),
    };
  }

  set<T>(key: string, value: T, ttlSeconds: number): void {
    const now = Date.now();
    this.store.set(key, {
      value,
      createdAt: now,
      expiresAt: now + ttlSeconds * 1000,
    });
  }

  invalidateAll(): void {
    this.store.clear();
  }

  getSize(): number {
    return this.store.size;
  }
}

// Pertahankan instance tunggal di globalThis agar tidak ter-reset saat HMR dev
const globalForCache = globalThis as unknown as {
  __pantauHargaCache?: ServerPriceCache;
};

export const priceCache =
  globalForCache.__pantauHargaCache ?? new ServerPriceCache();

if (process.env.NODE_ENV !== "production") {
  globalForCache.__pantauHargaCache = priceCache;
}
