"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { UpdateIntervalMode } from "@/types/price";
import {
  StockDashboardResponse,
  StockMarketId,
  StockRadarFilter,
  StockTickPayload,
} from "@/types/stock";
import { StockRadarSummaryCards } from "./StockRadarSummaryCards";
import { StockFilterBar, StockSortOption } from "./StockFilterBar";
import { StockScreenerTable } from "./StockScreenerTable";
import { StockHealthDrawer } from "./StockHealthDrawer";

interface StockScreenerDashboardProps {
  market: StockMarketId;
  initialData: StockDashboardResponse;
  searchQuery: string;
  intervalMode: UpdateIntervalMode;
  requestedSymbol?: string | null;
  onRequestedSymbolHandled?: () => void;
  onStreamStatusChange: (connected: boolean) => void;
  onTickSync: (tick: StockTickPayload) => void;
}

export function StockScreenerDashboard({
  market,
  initialData,
  searchQuery,
  intervalMode,
  requestedSymbol,
  onRequestedSymbolHandled,
  onStreamStatusChange,
  onTickSync,
}: StockScreenerDashboardProps) {
  const [data, setData] = useState<StockDashboardResponse>(initialData);
  const [radarFilter, setRadarFilter] = useState<StockRadarFilter>("all");
  const [sector, setSector] = useState("all");
  const [sortBy, setSortBy] = useState<StockSortOption>("default");
  const [pinnedOrder, setPinnedOrder] = useState<string[]>(() =>
    initialData.items.map((i) => i.symbol)
  );
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [ihsgDrawerOpen, setIhsgDrawerOpen] = useState(false);
  const [isLoadingMarket, setIsLoadingMarket] = useState(false);

  const fallbackTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let cancelled = false;
    setSelectedSymbol(null);
    setIhsgDrawerOpen(false);
    setRadarFilter("all");
    setSector("all");
    setSortBy("default");

    async function loadMarket() {
      setIsLoadingMarket(true);
      try {
        const res = await fetch(`/api/stocks?market=${market}`);
        if (res.ok && !cancelled) {
          const payload = (await res.json()) as StockDashboardResponse;
          setData(payload);
          setPinnedOrder(payload.items.map((i) => i.symbol));
        }
      } finally {
        if (!cancelled) setIsLoadingMarket(false);
      }
    }

    if (data.market !== market) {
      void loadMarket();
    }
    return () => {
      cancelled = true;
    };
  }, [market, data.market]);

  const applyStockTick = useCallback(
    (tick: StockTickPayload) => {
      if (tick.market !== market) return;
      onTickSync(tick);
      setData((prev) => {
        if (prev.market !== tick.market) return prev;
        const map = new Map(tick.updates.map((u) => [u.symbol, u]));
        const nextItems = prev.items.map((item) => {
          const upd = map.get(item.symbol);
          if (!upd) return item;
          return {
            ...item,
            price: upd.price,
            previousTickPrice: upd.previousTickPrice,
            changePct: upd.changePct,
            tickDirection: upd.tickDirection,
            signal: upd.signal,
            signalLabel: upd.signalLabel,
            signalReason: upd.signalReason,
            marketCondition: upd.marketCondition,
            marketConditionLabel: upd.marketConditionLabel,
            actionRecommendation: upd.actionRecommendation,
            actionLabel: upd.actionLabel,
            actionTierLabel: upd.actionTierLabel,
            plainReason: upd.plainReason,
            vsIhsg: upd.vsIhsg,
            vsIhsgLabel: upd.vsIhsgLabel,
            actionSummary: upd.actionSummary,
            actionRules: upd.actionRules,
            lastUpdatedAt: upd.lastUpdatedAt,
          };
        });
        return {
          ...prev,
          generatedAt: tick.generatedAt,
          macro: tick.macro,
          ihsg: {
            ...prev.ihsg,
            ...tick.ihsg,
            candles: prev.ihsg.candles,
          },
          counts: tick.counts,
          highlights: tick.highlights,
          items: nextItems,
        };
      });
    },
    [market, onTickSync]
  );

  useEffect(() => {
    if (fallbackTimerRef.current) {
      clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }

    if (intervalMode === "manual") {
      onStreamStatusChange(false);
      return;
    }

    let es: EventSource | null = null;
    let disposed = false;

    const startPolling = (ms: number) => {
      if (fallbackTimerRef.current) clearInterval(fallbackTimerRef.current);
      const poll = async () => {
        if (disposed) return;
        try {
          const res = await fetch(`/api/stocks/tick?market=${market}`);
          if (res.ok && !disposed) {
            const payload = (await res.json()) as StockTickPayload;
            onStreamStatusChange(true);
            applyStockTick(payload);
          }
        } catch {
          if (!disposed) onStreamStatusChange(false);
        }
      };
      void poll();
      fallbackTimerRef.current = setInterval(() => void poll(), ms);
    };

    if (intervalMode === "1m") {
      startPolling(60_000);
    } else if (typeof EventSource !== "undefined") {
      es = new EventSource(
        `/api/stocks/stream?market=${market}&interval=${intervalMode}`
      );
      es.addEventListener("tick", (evt) => {
        if (disposed) return;
        try {
          const payload = JSON.parse(
            (evt as MessageEvent<string>).data
          ) as StockTickPayload;
          onStreamStatusChange(true);
          applyStockTick(payload);
        } catch {
          // Abaikan payload rusak
        }
      });
      es.onerror = () => {
        if (disposed) return;
        onStreamStatusChange(false);
        es?.close();
        es = null;
        startPolling(intervalMode === "1s" ? 2000 : 5000);
      };
    } else {
      startPolling(intervalMode === "1s" ? 1500 : 5000);
    }

    return () => {
      disposed = true;
      es?.close();
      if (fallbackTimerRef.current) {
        clearInterval(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
    };
  }, [intervalMode, market, applyStockTick, onStreamStatusChange]);

  const latestItemsRef = useRef(data.items);
  latestItemsRef.current = data.items;

  useEffect(() => {
    const base = [...latestItemsRef.current];
    if (
      sortBy === "change-desc" ||
      (sortBy === "default" && radarFilter === "gainers")
    ) {
      base.sort((a, b) => b.changePct - a.changePct);
    } else if (
      sortBy === "change-asc" ||
      (sortBy === "default" && radarFilter === "losers-alert")
    ) {
      base.sort((a, b) => a.changePct - b.changePct);
    } else if (sortBy === "mcap-desc") {
      base.sort(
        (a, b) => b.marketCapNumericBillions - a.marketCapNumericBillions
      );
    } else if (sortBy === "div-desc") {
      base.sort(
        (a, b) => (b.dividendYieldPct ?? 0) - (a.dividendYieldPct ?? 0)
      );
    }
    setPinnedOrder(base.map((i) => i.symbol));
  }, [sortBy, radarFilter, market]);

  const filteredItems = useMemo(() => {
    const orderIdx = new Map(pinnedOrder.map((sym, idx) => [sym, idx]));
    let list = data.items;

    if (radarFilter === "action-buy") {
      list = list.filter((i) => i.actionRecommendation === "BUY");
    } else if (radarFilter === "action-hold") {
      list = list.filter((i) => i.actionRecommendation === "HOLD");
    } else if (radarFilter === "action-sell") {
      list = list.filter((i) => i.actionRecommendation === "SELL");
    } else if (radarFilter === "gainers") {
      list = list.filter((i) => i.changePct > 0.05);
    } else if (radarFilter === "stable") {
      list = list.filter(
        (i) =>
          Math.abs(i.changePct) <= 0.75 &&
          i.relativeVolume >= 0.1 &&
          (i.epsTtm === null || i.epsTtm >= 0)
      );
    } else if (radarFilter === "vs-ihsg-aligned") {
      list = list.filter((i) => i.vsIhsg === "aligned");
    } else if (radarFilter === "vs-ihsg-contrarian") {
      list = list.filter((i) => i.vsIhsg === "contrarian");
    }

    if (sector !== "all") {
      list = list.filter((i) => i.sector === sector);
    }

    if (searchQuery.trim().length > 0) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (i) =>
          i.symbol.toLowerCase().includes(q) ||
          i.name.toLowerCase().includes(q) ||
          i.sector.toLowerCase().includes(q)
      );
    }

    return [...list].sort(
      (a, b) =>
        (orderIdx.get(a.symbol) ?? 9999) - (orderIdx.get(b.symbol) ?? 9999)
    );
  }, [data.items, radarFilter, sector, searchQuery, pinnedOrder]);

  const selectedStock = useMemo(() => {
    if (!selectedSymbol) return null;
    return data.items.find((i) => i.symbol === selectedSymbol) ?? null;
  }, [data.items, selectedSymbol]);

  useEffect(() => {
    if (!requestedSymbol) return;
    if (data.market !== market) return;
    const found = data.items.find((i) => i.symbol === requestedSymbol);
    if (found) {
      setIhsgDrawerOpen(false);
      setSelectedSymbol(found.symbol);
      onRequestedSymbolHandled?.();
    }
  }, [requestedSymbol, data.market, data.items, market, onRequestedSymbolHandled]);

  return (
    <div
      className={`transition-opacity duration-150 ${
        isLoadingMarket ? "pointer-events-none opacity-60" : "opacity-100"
      }`}
    >
      <StockRadarSummaryCards
        market={market}
        marketLabel={data.marketLabel}
        ihsg={data.ihsg}
        counts={data.counts}
      />

      <StockFilterBar
        market={market}
        radarFilter={radarFilter}
        onRadarFilterChange={setRadarFilter}
        counts={data.counts}
        sector={sector}
        onSectorChange={setSector}
        sectors={data.sectors}
        sortBy={sortBy}
        onSortByChange={setSortBy}
        resultCount={filteredItems.length}
      />

      <section
        aria-label="Daftar Saham"
        className="mx-auto max-w-[1360px] px-4 pt-4 sm:px-6 lg:px-8"
      >
        <StockScreenerTable
          items={filteredItems}
          tickSequence={data.macro.tickSequence}
          usdIdrRate={data.macro.usdIdrRate}
          showVsIhsg={market === "idx"}
          onSelectStock={(stock) => {
            setIhsgDrawerOpen(false);
            setSelectedSymbol(stock.symbol);
          }}
        />
      </section>

      <StockHealthDrawer
        stock={selectedStock}
        ihsgDrawerOpen={ihsgDrawerOpen}
        ihsg={data.ihsg}
        macro={data.macro}
        onClose={() => {
          setSelectedSymbol(null);
          setIhsgDrawerOpen(false);
        }}
      />
    </div>
  );
}
