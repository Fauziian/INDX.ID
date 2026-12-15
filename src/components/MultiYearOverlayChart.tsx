"use client";

import React, { useState } from "react";
import { MONTH_LABELS_ID } from "@/lib/data/constants";
import { formatRupiah, formatSignedPct } from "@/lib/format";
import { CommodityItem } from "@/types/price";

interface MultiYearOverlayChartProps {
  item: CommodityItem;
}

export function MultiYearOverlayChart({ item }: MultiYearOverlayChartProps) {
  const [show2024, setShow2024] = useState(true);
  const [show2025, setShow2025] = useState(true);
  const [show2026, setShow2026] = useState(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(11); // Default highlight Des (bulan berjalan)

  const { y2024, y2025, y2026 } = item.monthlySeries;

  const activeValues: number[] = [];
  if (show2024) {
    y2024.forEach((v) => {
      if (v !== null) activeValues.push(v);
    });
  }
  if (show2025) {
    y2025.forEach((v) => {
      if (v !== null) activeValues.push(v);
    });
  }
  if (show2026) {
    y2026.forEach((v) => {
      if (v !== null) activeValues.push(v);
    });
  }

  const rawMin = activeValues.length ? Math.min(...activeValues) : 0;
  const rawMax = activeValues.length ? Math.max(...activeValues) : 100;
  const padRange = Math.max((rawMax - rawMin) * 0.14, rawMax * 0.02 || 100);
  const minVal = Math.max(0, rawMin - padRange);
  const maxVal = rawMax + padRange;
  const valSpan = maxVal - minVal || 1;

  const svgW = 680;
  const svgH = 260;
  const padL = 74;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const xForIdx = (idx: number) => padL + (idx / 11) * plotW;
  const yForVal = (val: number) =>
    padT + plotH - ((val - minVal) / valSpan) * plotH;

  const buildPath = (series: (number | null)[]) => {
    const pts: string[] = [];
    series.forEach((val, idx) => {
      if (val === null) return;
      const x = xForIdx(idx).toFixed(1);
      const y = yForVal(val).toFixed(1);
      pts.push(`${pts.length === 0 ? "M" : "L"}${x},${y}`);
    });
    return pts.join(" ");
  };

  // 5 garis grid horizontal
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(
    (ratio) => minVal + ratio * valSpan
  );

  const activeIdx = hoverIdx ?? 11;
  const hover24 = y2024[activeIdx];
  const hover25 = y2025[activeIdx];
  const hover26 = y2026[activeIdx];
  const hoverYoy =
    hover25 && hover26 ? ((hover26 - hover25) / hover25) * 100 : null;

  return (
    <div className="rounded-[6px] border border-[#E5E5E0] bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="label-meta">
            KURVA PERBANDINGAN MUSIMAN LINTAS TAHUN (JAN–DES)
          </div>
          <h3 className="mt-0.5 text-[14px] font-semibold text-[#141413]">
            Overlay Harga Bulanan: 2024 vs 2025 vs 2026
          </h3>
        </div>

        {/* Kontrol Seri Garis */}
        <div className="flex flex-wrap items-center gap-3 text-[11.5px]">
          <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[#141413]">
            <input
              type="checkbox"
              checked={show2026}
              onChange={(e) => setShow2026(e.target.checked)}
              className="accent-[#141413]"
            />
            <span className="inline-block h-0.5 w-4 bg-[#141413]" />
            <span className="font-mono-num">2026 (Berjalan)</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[#1E3A5F]">
            <input
              type="checkbox"
              checked={show2025}
              onChange={(e) => setShow2025(e.target.checked)}
              className="accent-[#1E3A5F]"
            />
            <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[#1E3A5F]" />
            <span className="font-mono-num">2025 (Tahun Lalu)</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[#666660]">
            <input
              type="checkbox"
              checked={show2024}
              onChange={(e) => setShow2024(e.target.checked)}
              className="accent-[#666660]"
            />
            <span className="inline-block h-0.5 w-4 border-t-2 border-dotted border-[#8C8C84]" />
            <span className="font-mono-num">2024</span>
          </label>
        </div>
      </div>

      {/* Bar Readout Interaktif Bulan Terpilih */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[#E5E5E0] bg-[#F8F8F6] px-3 py-2 text-[11.5px]">
        <div className="font-semibold text-[#141413]">
          Bulan:{" "}
          <span className="font-mono-num text-[#1E3A5F]">
            {MONTH_LABELS_ID[activeIdx]}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-mono-num">
          <span>
            <span className="text-[#666660]">2024:</span>{" "}
            <strong className="text-[#141413]">
              {hover24 !== null ? formatRupiah(hover24) : "—"}
            </strong>
          </span>
          <span>
            <span className="text-[#1E3A5F]">2025:</span>{" "}
            <strong className="text-[#1E3A5F]">
              {hover25 !== null ? formatRupiah(hover25) : "—"}
            </strong>
          </span>
          <span>
            <span className="text-[#141413]">2026:</span>{" "}
            <strong className="text-[#141413]">
              {hover26 !== null ? formatRupiah(hover26) : "—"}
            </strong>
          </span>
          {hoverYoy !== null && (
            <span
              className={`font-semibold ${
                hoverYoy > 0.25
                  ? "text-[#B91C1C]"
                  : hoverYoy < -0.25
                  ? "text-[#15803D]"
                  : "text-[#15803D]"
              }`}
            >
              YoY: {formatSignedPct(hoverYoy)}
            </span>
          )}
        </div>
      </div>

      {/* Grafik SVG Presisi */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="h-auto w-full min-w-[480px] select-none"
          onMouseLeave={() => setHoverIdx(11)}
          role="img"
          aria-label={`Grafik multi-tahun ${item.name}`}
        >
          {/* Garis Grid Horizontal & Label Y */}
          {yTicks.map((tickVal, idx) => {
            const y = yForVal(tickVal);
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={y}
                  x2={svgW - padR}
                  y2={y}
                  stroke="#E5E5E0"
                  strokeWidth={1}
                />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="#666660"
                  fontSize="10"
                  className="font-mono-num"
                >
                  {formatRupiah(tickVal)}
                </text>
              </g>
            );
          })}

          {/* Crosshair vertikal untuk bulan aktif */}
          <line
            x1={xForIdx(activeIdx)}
            y1={padT}
            x2={xForIdx(activeIdx)}
            y2={svgH - padB}
            stroke="#C8C8C0"
            strokeDasharray="3 3"
            strokeWidth={1}
          />

          {/* Kurva 2024 (Garis Titik Muted) */}
          {show2024 && (
            <path
              d={buildPath(y2024)}
              fill="none"
              stroke="#8C8C84"
              strokeWidth={1.5}
              strokeDasharray="2 3"
            />
          )}

          {/* Kurva 2025 (Garis Putus-Putus Biru Slate) */}
          {show2025 && (
            <path
              d={buildPath(y2025)}
              fill="none"
              stroke="#1E3A5F"
              strokeWidth={1.75}
              strokeDasharray="5 3"
            />
          )}

          {/* Kurva 2026 (Garis Solid Tegas Ink) */}
          {show2026 && (
            <path
              d={buildPath(y2026)}
              fill="none"
              stroke="#141413"
              strokeWidth={2.4}
              strokeLinejoin="round"
            />
          )}

          {/* Titik Highlight Bulan Aktif */}
          {show2024 && hover24 !== null && (
            <circle
              cx={xForIdx(activeIdx)}
              cy={yForVal(hover24)}
              r={3}
              fill="#8C8C84"
              stroke="#FFFFFF"
              strokeWidth={1.5}
            />
          )}
          {show2025 && hover25 !== null && (
            <circle
              cx={xForIdx(activeIdx)}
              cy={yForVal(hover25)}
              r={3.5}
              fill="#1E3A5F"
              stroke="#FFFFFF"
              strokeWidth={1.5}
            />
          )}
          {show2026 && hover26 !== null && (
            <circle
              cx={xForIdx(activeIdx)}
              cy={yForVal(hover26)}
              r={4.2}
              fill="#141413"
              stroke="#FFFFFF"
              strokeWidth={1.5}
            />
          )}

          {/* Label X (Jan - Des) & Area Hover Tak Terlihat per Bulan */}
          {MONTH_LABELS_ID.map((label, idx) => {
            const x = xForIdx(idx);
            const sliceW = plotW / 11;
            const isSelected = activeIdx === idx;
            return (
              <g key={label}>
                <text
                  x={x}
                  y={svgH - 10}
                  textAnchor="middle"
                  fill={isSelected ? "#141413" : "#666660"}
                  fontWeight={isSelected ? "700" : "500"}
                  fontSize="10.5"
                  className="font-mono-num whitespace-nowrap"
                >
                  {label}
                </text>
                <rect
                  x={x - sliceW / 2}
                  y={padT}
                  width={sliceW}
                  height={plotH + padB}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoverIdx(idx)}
                  onClick={() => setHoverIdx(idx)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
