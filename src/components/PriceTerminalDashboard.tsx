"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import {
  CategoryId,
  CommodityItem,
  FoodIntervalMode,
  MarketMacroContext,
  PriceDashboardResponse,
  PriceTickPayload,
  RegionId,
  TimeframeId,
  UpdateIntervalMode,
} from "@/types/price";
import { StockDashboardResponse, StockTickPayload } from "@/types/stock";
import { FxTickPayload, FxUsdIdrSnapshot } from "@/types/fx";
import { AppModuleId, TopTickerBar } from "./TopTickerBar";
import { ExecutiveSummaryCards } from "./ExecutiveSummaryCards";
import { FxUsdIdrWidget } from "./FxUsdIdrWidget";
import {
  FilterControlBar,
  SortOption,
  ViewMode,
} from "./FilterControlBar";
import { CommodityComparisonTable } from "./CommodityComparisonTable";
import { CommodityCardGrid } from "./CommodityCardGrid";
import { DetailSlideOverDrawer } from "./DetailSlideOverDrawer";
import { StockScreenerDashboard } from "./stocks/StockScreenerDashboard";

interface PriceTerminalDashboardProps {
  initialData: PriceDashboardResponse;
  initialIdxStocks: StockDashboardResponse;
  initialFx: FxUsdIdrSnapshot;
}

export function PriceTerminalDashboard({
  initialData,
  initialIdxStocks,
  initialFx,
}: PriceTerminalDashboardProps) {
  const [activeModule, setActiveModule] = useState<AppModuleId>("food");
  const [dashboard, setDashboard] =
    useState<PriceDashboardResponse>(initialData);
  const [idxSnapshot, setIdxSnapshot] =
    useState<StockDashboardResponse>(initialIdxStocks);
  const [fxSnapshot, setFxSnapshot] = useState<FxUsdIdrSnapshot>(initialFx);
  const [sharedMacro, setSharedMacro] = useState<MarketMacroContext>(
    initialData.macro
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [category, setCategory] = useState<CategoryId>("semua");
  const [region, setRegion] = useState<RegionId>(initialData.region);
  const [timeframe, setTimeframe] = useState<TimeframeId>(
    initialData.timeframe
  );
  const [intervalMode, setIntervalMode] = useState<UpdateIntervalMode>("5s");
  const [foodIntervalMode, setFoodIntervalMode] =
    useState<FoodIntervalMode>("off");
  const [streamConnected, setStreamConnected] = useState(false);
  const [foodStreamConnected, setFoodStreamConnected] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [sortBy, setSortBy] = useState<SortOption>("default");
  const [pinnedOrderIds, setPinnedOrderIds] = useState<string[]>(() =>
    initialData.items.map((i) => i.id)
  );
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [requestedStockSymbol, setRequestedStockSymbol] = useState<
    string | null
  >(null);
  const [isLoadingRegion, setIsLoadingRegion] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fallbackTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const isCommoditySection = activeModule === "food";

  const applyTickPayload = useCallback((tick: PriceTickPayload) => {
    setSharedMacro(tick.macro);
    setDashboard((prev) => {
      if (prev.region !== tick.region) return prev;
      const updateMap = new Map(tick.updates.map((u) => [u.id, u]));

      const nextItems = prev.items.map((item) => {
        const upd = updateMap.get(item.id);
        if (!upd) return item;

        const nextY2026 = [...item.monthlySeries.y2026];
        nextY2026[11] = upd.currentPrice;

        const nextSpark = item.sparkline30d.map((pt, idx) =>
          idx === item.sparkline30d.length - 1
            ? { ...pt, price: upd.currentPrice }
            : pt
        );

        const nextMatrix = item.monthlyMatrix.map((row) => {
          if (row.monthIndex !== 11) return row;
          const diffNominal25vs26 =
            row.y2025 !== null ? upd.currentPrice - row.y2025 : null;
          const diffPct25vs26 =
            row.y2025 !== null && row.y2025 > 0
              ? ((upd.currentPrice - row.y2025) / row.y2025) * 100
              : null;
          const diffNominal24vs26 =
            row.y2024 !== null ? upd.currentPrice - row.y2024 : null;
          const diffPct24vs26 =
            row.y2024 !== null && row.y2024 > 0
              ? ((upd.currentPrice - row.y2024) / row.y2024) * 100
              : null;
          return {
            ...row,
            y2026: upd.currentPrice,
            diffNominal25vs26,
            diffPct25vs26,
            diffNominal24vs26,
            diffPct24vs26,
          };
        });

        return {
          ...item,
          currentPrice: upd.currentPrice,
          previousTickPrice: upd.previousTickPrice,
          dodNominal: upd.dodNominal,
          dodPct: upd.dodPct,
          momNominal: upd.momNominal,
          momPct: upd.momPct,
          yoyNominal: upd.yoyNominal,
          yoyPct: upd.yoyPct,
          high52W: upd.high52W,
          low52W: upd.low52W,
          lastUpdatedAt: upd.lastUpdatedAt,
          pricingBreakdown: upd.pricingBreakdown,
          monthlySeries: {
            ...item.monthlySeries,
            y2026: nextY2026,
          },
          sparkline30d: nextSpark,
          monthlyMatrix: nextMatrix,
        };
      });

      return {
        ...prev,
        generatedAt: tick.generatedAt,
        macro: tick.macro,
        summary: {
          ...prev.summary,
          ...tick.summary,
          sourceHealth: prev.summary.sourceHealth,
        },
        items: nextItems,
      };
    });
  }, []);

  useEffect(() => {
    if (fallbackTimerRef.current) {
      clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }

    if (!isCommoditySection) {
      return;
    }

    let eventSource: EventSource | null = null;
    let disposed = false;

    if (foodIntervalMode === "off") {
      setFoodStreamConnected(false);
      // Sync berkala otomatis tiap 45 detik untuk harga minyak dunia (Brent/WTI/ICP), USD/IDR & feed dinamis
      const syncCommodities = async () => {
        if (disposed) return;
        try {
          const res = await fetch(
            `/api/commodities?region=${encodeURIComponent(
              region
            )}&timeframe=${encodeURIComponent(timeframe)}`
          );
          if (res.ok && !disposed) {
            const payload = (await res.json()) as PriceDashboardResponse;
            setDashboard(payload);
            setSharedMacro(payload.macro);
          }
        } catch {
          // Abaikan bila offline
        }
      };
      void syncCommodities();
      const autoSyncId = setInterval(() => void syncCommodities(), 45_000);
      return () => {
        disposed = true;
        clearInterval(autoSyncId);
      };
    }

    const startPolling = (ms: number) => {
      if (fallbackTimerRef.current) clearInterval(fallbackTimerRef.current);
      const poll = async () => {
        if (disposed) return;
        try {
          const res = await fetch(
            `/api/prices/tick?region=${encodeURIComponent(region)}&live=1`
          );
          if (res.ok && !disposed) {
            const payload = (await res.json()) as PriceTickPayload;
            setFoodStreamConnected(true);
            applyTickPayload(payload);
          }
        } catch {
          if (!disposed) setFoodStreamConnected(false);
        }
      };
      void poll();
      fallbackTimerRef.current = setInterval(() => void poll(), ms);
    };

    if (foodIntervalMode === "1m") {
      startPolling(60_000);
    } else if (foodIntervalMode === "1j") {
      startPolling(3_600_000);
    } else if (typeof EventSource !== "undefined") {
      const url = `/api/prices/stream?region=${encodeURIComponent(
        region
      )}&interval=${encodeURIComponent(foodIntervalMode)}&live=1`;
      eventSource = new EventSource(url);

      eventSource.addEventListener("tick", (evt) => {
        if (disposed) return;
        try {
          const payload = JSON.parse(
            (evt as MessageEvent<string>).data
          ) as PriceTickPayload;
          setFoodStreamConnected(true);
          applyTickPayload(payload);
        } catch {
          // Abaikan frame korup
        }
      });

      eventSource.onerror = () => {
        if (disposed) return;
        setFoodStreamConnected(false);
        eventSource?.close();
        eventSource = null;
        startPolling(1500);
      };
    } else {
      startPolling(1500);
    }

    return () => {
      disposed = true;
      eventSource?.close();
      if (fallbackTimerRef.current) {
        clearInterval(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
    };
  }, [isCommoditySection, foodIntervalMode, region, timeframe, applyTickPayload]);

  const handleStockTickSync = useCallback((tick: StockTickPayload) => {
    setSharedMacro((prev) => ({
      ...tick.macro,
      lastMacroTickAt: tick.generatedAt || prev.lastMacroTickAt,
    }));
    if (tick.market === "idx") {
      setIdxSnapshot((prev) => ({
        ...prev,
        ihsg: { ...prev.ihsg, ...tick.ihsg, candles: prev.ihsg.candles },
        counts: tick.counts,
        highlights: tick.highlights,
      }));
    }
  }, []);

  const applyFxTick = useCallback((tick: FxTickPayload) => {
    setFxSnapshot((prev) => ({
      ...prev,
      ...tick.snapshot,
      seriesByTimeframe: prev.seriesByTimeframe,
    }));
    setSharedMacro((prev) => ({
      ...prev,
      lastMacroTickAt: tick.generatedAt,
    }));
  }, []);

  useEffect(() => {
    if (intervalMode === "manual") {
      if (isCommoditySection) setStreamConnected(false);
      return;
    }

    let fxEs: EventSource | null = null;
    let fxTimer: ReturnType<typeof setInterval> | null = null;
    let disposed = false;

    const startFxPolling = (ms: number) => {
      const poll = async () => {
        if (disposed) return;
        try {
          const res = await fetch("/api/fx/tick");
          if (res.ok && !disposed) {
            const payload = (await res.json()) as FxTickPayload;
            applyFxTick(payload);
            if (isCommoditySection) setStreamConnected(true);
          }
        } catch {
          // Abaikan sementara
        }
      };
      void poll();
      fxTimer = setInterval(() => void poll(), ms);
    };

    if (intervalMode === "1m") {
      startFxPolling(60_000);
    } else if (typeof EventSource !== "undefined") {
      fxEs = new EventSource(`/api/fx/stream?interval=${intervalMode}`);
      fxEs.addEventListener("tick", (evt) => {
        if (disposed) return;
        try {
          const payload = JSON.parse(
            (evt as MessageEvent<string>).data
          ) as FxTickPayload;
          applyFxTick(payload);
          if (isCommoditySection) setStreamConnected(true);
        } catch {
          // Abaikan frame rusak
        }
      });
      fxEs.onerror = () => {
        if (disposed) return;
        fxEs?.close();
        fxEs = null;
        startFxPolling(intervalMode === "1s" ? 2000 : 5000);
      };
    } else {
      startFxPolling(intervalMode === "1s" ? 1500 : 5000);
    }

    return () => {
      disposed = true;
      fxEs?.close();
      if (fxTimer) clearInterval(fxTimer);
    };
  }, [intervalMode, isCommoditySection, applyFxTick]);

  async function handleRegionChange(nextRegion: RegionId) {
    setRegion(nextRegion);
    setIsLoadingRegion(true);
    setErrorMessage(null);
    try {
      const res = await fetch(
        `/api/prices?region=${encodeURIComponent(
          nextRegion
        )}&timeframe=${encodeURIComponent(timeframe)}`
      );
      if (!res.ok) {
        throw new Error(`Gagal memuat data wilayah (${res.status}).`);
      }
      const payload = (await res.json()) as PriceDashboardResponse;
      setDashboard(payload);
      setSharedMacro(payload.macro);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Terjadi kendala saat mengganti wilayah."
      );
    } finally {
      setIsLoadingRegion(false);
    }
  }

  async function handleManualRefresh() {
    setIsRefreshing(true);
    setErrorMessage(null);
    try {
      if (isCommoditySection) {
        if (foodIntervalMode !== "off") {
          const tickRes = await fetch(
            `/api/prices/tick?region=${encodeURIComponent(region)}&live=1`
          );
          if (!tickRes.ok) {
            throw new Error(`Penyegaran data gagal (${tickRes.status}).`);
          }
          const tickPayload = (await tickRes.json()) as PriceTickPayload;
          applyTickPayload(tickPayload);
        } else {
          const res = await fetch("/api/commodities", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ region, timeframe }),
          });
          if (!res.ok) {
            throw new Error(`Penyegaran data gagal (${res.status}).`);
          }
          const payload = (await res.json()) as PriceDashboardResponse;
          setDashboard(payload);
          setSharedMacro(payload.macro);
        }
      } else {
        const market = activeModule === "stocks-global" ? "global" : "idx";
        const res = await fetch(`/api/stocks/tick?market=${market}`);
        if (res.ok) {
          const payload = (await res.json()) as StockTickPayload;
          handleStockTickSync(payload);
        }
      }
      const fxRes = await fetch("/api/fx/tick");
      if (fxRes.ok) {
        const fxPayload = (await fxRes.json()) as FxTickPayload;
        applyFxTick(fxPayload);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Gagal menyegarkan data dari layanan server."
      );
    } finally {
      setIsRefreshing(false);
    }
  }

  const latestItemsRef = useRef(dashboard.items);
  latestItemsRef.current = dashboard.items;

  useEffect(() => {
    const base = [...latestItemsRef.current];
    if (sortBy !== "default") {
      base.sort((a, b) => {
        if (sortBy === "yoy-desc") return b.yoyPct - a.yoyPct;
        if (sortBy === "mom-desc") return b.momPct - a.momPct;
        if (sortBy === "mom-asc") return a.momPct - b.momPct;
        if (sortBy === "price-desc") return b.currentPrice - a.currentPrice;
        return a.name.localeCompare(b.name, "id");
      });
    }
    setPinnedOrderIds(base.map((i) => i.id));
  }, [sortBy, region]);

  const filteredItems = useMemo(() => {
    const orderIndex = new Map(pinnedOrderIds.map((id, idx) => [id, idx]));
    let list = dashboard.items;

    if (category !== "semua") {
      list = list.filter((item) => item.category === category);
    }

    if (searchQuery.trim().length > 0) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.code.toLowerCase().includes(q) ||
          item.categoryLabel.toLowerCase().includes(q) ||
          item.shortSpec.toLowerCase().includes(q)
      );
    }

    return [...list].sort(
      (a, b) => (orderIndex.get(a.id) ?? 999) - (orderIndex.get(b.id) ?? 999)
    );
  }, [dashboard.items, activeModule, category, searchQuery, pinnedOrderIds]);

  const selectedItem: CommodityItem | null = useMemo(() => {
    if (!selectedItemId) return null;
    return dashboard.items.find((item) => item.id === selectedItemId) ?? null;
  }, [dashboard.items, selectedItemId]);

  const idxOpportunity = useMemo(
    () =>
      idxSnapshot.items.find((i) => i.actionRecommendation === "BUY") ??
      idxSnapshot.highlights.topStableDividend,
    [idxSnapshot]
  );

  const idxWarning = useMemo(
    () =>
      idxSnapshot.highlights.topDowngradeAlert ??
      idxSnapshot.items.find((i) => i.actionRecommendation === "SELL") ??
      null,
    [idxSnapshot]
  );

  return (
    <div className="min-h-screen bg-[#F7F6F3] text-[#141413]">
      <TopTickerBar
        activeModule={activeModule}
        onModuleChange={(mod) => {
          setActiveModule(mod);
          setSearchQuery("");
        }}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        macro={sharedMacro}
        intervalMode={intervalMode}
        onIntervalModeChange={setIntervalMode}
        streamConnected={streamConnected}
        isRefreshing={isRefreshing}
        onManualRefresh={handleManualRefresh}
      />

      <main className="pb-16">
        {/* Ringkasan Eksekutif 3 Kartu + Panduan 1 Baris */}
        <ExecutiveSummaryCards
          foodSummary={dashboard.summary}
          foodItems={dashboard.items}
          ihsg={idxSnapshot.ihsg}
          idxCounts={idxSnapshot.counts}
          idxOpportunity={idxOpportunity}
          idxWarning={idxWarning}
          onNavigateModule={(mod) => {
            setActiveModule(mod);
            setSearchQuery("");
          }}
          onOpenHighlightedStock={(symbol) => {
            setActiveModule("stocks-idx");
            setSearchQuery("");
            setRequestedStockSymbol(symbol);
          }}
        />

        {/* Widget Khusus Kurs USD/IDR Real-Time + Grafik 9 Rentang Waktu */}
        <FxUsdIdrWidget fx={fxSnapshot} />

        {isCommoditySection ? (
          <>
            <FilterControlBar
              category={category}
              onCategoryChange={setCategory}
              region={region}
              onRegionChange={handleRegionChange}
              timeframe={timeframe}
              onTimeframeChange={setTimeframe}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              sortBy={sortBy}
              onSortByChange={setSortBy}
              foodIntervalMode={foodIntervalMode}
              onFoodIntervalModeChange={setFoodIntervalMode}
              foodStreamConnected={foodStreamConnected}
              lastFoodUpdatedAt={dashboard.generatedAt}
              isRefreshingFood={isRefreshing}
              onRefreshFood={() => void handleManualRefresh()}
              resultCount={filteredItems.length}
            />

            {errorMessage && (
              <div className="mx-auto max-w-[1360px] px-4 pt-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#B91C1C]/30 bg-[#B91C1C]/5 px-4 py-3 text-[13px] text-[#B91C1C]">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setErrorMessage(null)}
                    className="text-[12px] font-semibold underline"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            )}

            <section
              aria-label="Katalog Harga Barang"
              className="mx-auto max-w-[1360px] px-4 pt-5 sm:px-6 lg:px-8"
            >
              <div
                className={`transition-opacity duration-150 ${
                  isLoadingRegion
                    ? "pointer-events-none opacity-55"
                    : "opacity-100"
                }`}
              >
                {viewMode === "cards" ? (
                  <CommodityCardGrid
                    items={filteredItems}
                    timeframe={timeframe}
                    tickSequence={dashboard.macro.tickSequence}
                    onSelectCommodity={(item) => setSelectedItemId(item.id)}
                  />
                ) : (
                  <CommodityComparisonTable
                    items={filteredItems}
                    timeframe={timeframe}
                    tickSequence={dashboard.macro.tickSequence}
                    onSelectCommodity={(item) => setSelectedItemId(item.id)}
                  />
                )}
              </div>
            </section>
          </>
        ) : (
          <StockScreenerDashboard
            market={activeModule === "stocks-global" ? "global" : "idx"}
            initialData={idxSnapshot}
            searchQuery={searchQuery}
            intervalMode={intervalMode}
            requestedSymbol={requestedStockSymbol}
            onRequestedSymbolHandled={() => setRequestedStockSymbol(null)}
            onStreamStatusChange={setStreamConnected}
            onTickSync={handleStockTickSync}
          />
        )}
      </main>

      <footer className="border-t border-black/[0.08] bg-white">
        <div className="mx-auto flex max-w-[1360px] flex-col justify-between gap-2 px-4 py-5 text-[12px] text-[#666660] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <strong className="font-semibold text-[#141413]">INDX.ID</strong> —
            Platform pantau harga kebutuhan pokok masyarakat &amp; edukasi pasar
            saham Indonesia (IHSG/IDX) dan Global. Data bersifat informasi
            referensi dan alat bantu manajemen risiko, bukan kepastian untung.
          </div>
          <div className="font-mono-num shrink-0">
            1 USD = Rp{" "}
            {fxSnapshot.rate.toLocaleString("id-ID", {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}
          </div>
        </div>
      </footer>

      <DetailSlideOverDrawer
        item={selectedItem}
        regionName={dashboard.regionName}
        onClose={() => setSelectedItemId(null)}
      />
    </div>
  );
}
