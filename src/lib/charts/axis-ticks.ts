export interface AxisTickPlacement {
  index: number;
  x: number;
  anchor: "start" | "middle" | "end";
}

/**
 * Memilih indeks label sumbu X secara adaptif dengan jarak piksel minimum terjamin
 * sehingga label tanggal, bulan, atau jam tidak pernah saling menumpuk maupun
 * bertabrakan dengan panel sumbu harga di sisi kanan.
 */
export function selectNonOverlappingTicks(params: {
  totalCount: number;
  xCenter: (idx: number) => number;
  plotLeft: number;
  plotWidth: number;
  minSpacingPx?: number;
  preferredPredicate?: (idx: number) => boolean;
}): AxisTickPlacement[] {
  const {
    totalCount,
    xCenter,
    plotLeft,
    plotWidth,
    minSpacingPx = 86,
    preferredPredicate,
  } = params;

  if (totalCount <= 0) return [];
  if (totalCount === 1) {
    return [{ index: 0, x: xCenter(0), anchor: "start" }];
  }

  const plotRight = plotLeft + plotWidth;

  let candidates: number[] = [];
  if (preferredPredicate) {
    for (let i = 0; i < totalCount; i++) {
      if (preferredPredicate(i)) candidates.push(i);
    }
  }

  if (candidates.length < 3) {
    const maxLabels = Math.max(3, Math.floor(plotWidth / minSpacingPx) + 1);
    const count = Math.min(totalCount, maxLabels);
    candidates = [];
    for (let k = 0; k < count; k++) {
      const idx = Math.round((k / (count - 1)) * (totalCount - 1));
      if (!candidates.includes(idx)) candidates.push(idx);
    }
  }

  const selected: number[] = [];
  for (const idx of candidates) {
    const cx = xCenter(idx);
    if (selected.length === 0) {
      selected.push(idx);
      continue;
    }
    const prevIdx = selected[selected.length - 1];
    const prevX = xCenter(prevIdx);
    if (cx - prevX >= minSpacingPx) {
      selected.push(idx);
    }
  }

  return selected.map((idx) => {
    const x = xCenter(idx);
    let anchor: "start" | "middle" | "end" = "middle";
    if (x - plotLeft < 28) {
      anchor = "start";
    } else if (plotRight - x < 30) {
      anchor = "end";
    }
    return { index: idx, x, anchor };
  });
}
