"use client";

import React from "react";
import { CommodityItem, TimeframeId } from "@/types/price";

interface SparklineChartProps {
  item: CommodityItem;
  timeframe: TimeframeId;
  width?: number;
  height?: number;
}

export function getSeriesForTimeframe(
  item: CommodityItem,
  timeframe: TimeframeId
): number[] {
  if (timeframe === "7H") {
    return item.dailyHistory90d.slice(-7).map((d) => d.price);
  }
  if (timeframe === "30H") {
    return item.dailyHistory90d.slice(-30).map((d) => d.price);
  }
  if (timeframe === "6B") {
    return item.monthlySeries.y2026
      .slice(6, 12)
      .filter((v): v is number => v !== null);
  }
  if (timeframe === "1T") {
    return item.monthlySeries.y2026.filter((v): v is number => v !== null);
  }
  // 3T: 2024 + 2025 + 2026
  return [
    ...item.monthlySeries.y2024,
    ...item.monthlySeries.y2025,
    ...item.monthlySeries.y2026,
  ].filter((v): v is number => v !== null);
}

export function SparklineChart({
  item,
  timeframe,
  width = 128,
  height = 38,
}: SparklineChartProps) {
  const values = getSeriesForTimeframe(item, timeframe);
  if (values.length < 2) {
    return <div style={{ width, height }} className="bg-[#F2F2EE] rounded" />;
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const padX = 3;
  const padY = 4;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const coords = values.map((v, idx) => {
    const x = padX + (idx / (values.length - 1)) * innerW;
    const y = padY + innerH - ((v - min) / range) * innerH;
    return { x, y };
  });

  const linePath = coords
    .map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(" ");

  const first = values[0];
  const last = values[values.length - 1];
  const periodChangePct = first > 0 ? ((last - first) / first) * 100 : 0;

  // Warna: Merah Terakota untuk kenaikan, Hijau Zamrud untuk turun/stabil
  const strokeColor =
    periodChangePct > 0.3
      ? "#B91C1C"
      : periodChangePct < -0.3
      ? "#15803D"
      : "#1E3A5F";

  const lastPt = coords[coords.length - 1];
  const firstPt = coords[0];

  const areaPath = `${linePath} L${lastPt.x.toFixed(1)},${(height - padY).toFixed(
    1
  )} L${firstPt.x.toFixed(1)},${(height - padY).toFixed(1)} Z`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible shrink-0"
      aria-label={`Grafik tren ${item.name} periode ${timeframe}`}
    >
      {/* Baseline referensi titik awal */}
      <line
        x1={padX}
        y1={firstPt.y}
        x2={width - padX}
        y2={firstPt.y}
        stroke="#E5E5E0"
        strokeDasharray="2 2"
        strokeWidth={1}
      />
      <path d={areaPath} fill={strokeColor} fillOpacity={0.07} />
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={lastPt.x} cy={lastPt.y} r={2.2} fill={strokeColor} />
    </svg>
  );
}
