"use client";

import React, { useEffect, useRef } from "react";
import { RefreshCw, Search, X } from "lucide-react";
import { MarketMacroContext, UpdateIntervalMode } from "@/types/price";
import { UPDATE_INTERVAL_OPTIONS } from "@/lib/data/constants";
import { formatTimeOnlyWIB } from "@/lib/format";

export type AppModuleId = "food" | "stocks-idx" | "stocks-global";

interface TopTickerBarProps {
  activeModule: AppModuleId;
  onModuleChange: (mod: AppModuleId) => void;
  searchQuery: string;
  onSearchQueryChange: (val: string) => void;
  macro: MarketMacroContext;
  intervalMode: UpdateIntervalMode;
  onIntervalModeChange: (mode: UpdateIntervalMode) => void;
  streamConnected: boolean;
  isRefreshing: boolean;
  onManualRefresh: () => void;
}

export function TopTickerBar({
  activeModule,
  onModuleChange,
  searchQuery,
  onSearchQueryChange,
  macro,
  intervalMode,
  onIntervalModeChange,
  streamConnected,
  isRefreshing,
  onManualRefresh,
}: TopTickerBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const isStreaming = intervalMode !== "manual";

  const modules: { id: AppModuleId; label: string }[] = [
    { id: "food", label: "Harga Kebutuhan & Pangan" },
    { id: "stocks-idx", label: "Saham Indonesia & IHSG" },
    { id: "stocks-global", label: "Saham Global" },
  ];

  const searchPlaceholder =
    activeModule === "food"
      ? "Cari beras, minyak kita, daging sapi, cabai, gas elpiji, susu..."
      : "Cari kode atau nama saham (mis. BBCA, BBRI, AADI, NVDA)...";

  return (
    <header className="sticky top-0 z-30 border-b border-black/[0.08] bg-white/95 shadow-[0_1px_4px_rgba(20,20,19,0.03)] backdrop-blur-sm">
      {/* Baris Utama: Logo & Nama Portal + Search Besar di Tengah + Status Update Ringkas */}
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src="/images/indx-logo.jpg"
            alt="Logo INDX.ID"
            className="h-12 w-auto shrink-0 object-contain mix-blend-multiply"
          />
          <div className="min-w-0">
            <div className="text-[14px] font-bold leading-snug tracking-tight text-[#141413]">
              INDX.ID
            </div>
            <div className="text-[11.5px] font-medium leading-snug text-[#666660]">
              Portal Pantauan Harga Pangan Pokok, IHSG, &amp; saham Global
            </div>
          </div>
        </div>

        {/* Kotak Pencarian Besar di Tengah */}
        <div className="order-3 w-full md:order-2 md:max-w-md md:flex-1 lg:max-w-lg">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#666660]" />
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label="Kotak pencarian utama"
              className="h-10 w-full rounded-full border border-black/10 bg-[#F7F6F3] pl-10 pr-12 text-[13px] text-[#141413] shadow-[inset_0_1px_2px_rgba(20,20,19,0.04)] placeholder:text-[#666660] transition-colors duration-150 focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchQueryChange("")}
                aria-label="Hapus pencarian"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#666660] hover:text-[#141413]"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 rounded border border-black/10 bg-white px-1.5 py-0.5 font-mono-num text-[10px] text-[#666660]">
                /
              </kbd>
            )}
          </div>
        </div>

        {/* Status Update & Pill Interval Ringkas */}
        <div className="order-2 flex items-center gap-2 md:order-3">
          <div className="hidden items-center gap-1.5 rounded-full border border-black/[0.08] bg-[#F7F6F3] px-2.5 py-1 text-[11px] sm:flex">
            <span className="relative flex h-1.5 w-1.5">
              {isStreaming && streamConnected && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#15803D] opacity-60" />
              )}
              <span
                className={`relative inline-flex h-1.5 w-1.5 rounded-full ${
                  isStreaming
                    ? streamConnected
                      ? "bg-[#15803D]"
                      : "bg-[#B91C1C]"
                    : "bg-[#1E3A5F]"
                }`}
              />
            </span>
            <span
              suppressHydrationWarning
              className="font-mono-num text-[#666660]"
            >
              {formatTimeOnlyWIB(macro.lastMacroTickAt)}
            </span>
          </div>

          <div
            role="group"
            aria-label="Interval pembaruan data"
            className="inline-flex items-center rounded-full border border-black/[0.08] bg-[#F7F6F3] p-0.5 shadow-[inset_0_1px_2px_rgba(20,20,19,0.03)]"
          >
            {UPDATE_INTERVAL_OPTIONS.map((opt) => {
              const active = intervalMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onIntervalModeChange(opt.id)}
                  title={opt.description}
                  className={`rounded-full px-2.5 py-1 font-mono-num text-[11px] font-medium transition-all duration-150 ${
                    active
                      ? "bg-[#141413] text-white shadow-sm"
                      : "text-[#666660] hover:text-[#141413]"
                  }`}
                >
                  {opt.shortLabel}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onManualRefresh}
            disabled={isRefreshing}
            title="Segarkan harga sekarang"
            aria-label="Segarkan harga sekarang"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/10 bg-white text-[#141413] shadow-xs transition-colors duration-150 hover:border-[#1E3A5F] hover:text-[#1E3A5F] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* Baris Navigasi Utama 3 Menu Tegas */}
      <div className="border-t border-black/[0.06] bg-[#FAF9F6]">
        <nav
          aria-label="Menu Utama"
          className="mx-auto flex max-w-[1360px] items-center gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8"
        >
          {modules.map((mod) => {
            const active = activeModule === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onModuleChange(mod.id)}
                className={`relative shrink-0 border-b-2 px-4 py-2.5 text-[13px] font-semibold transition-colors duration-150 ${
                  active
                    ? "border-[#1E3A5F] text-[#141413]"
                    : "border-transparent text-[#666660] hover:text-[#141413]"
                }`}
              >
                {mod.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
