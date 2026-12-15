/**
 * Utilitas geometri grafik garis/area berbasis garis acuan horizontal (baseline).
 * Memungkinkan pemisahan warna persis di titik potong garis acuan via SVG clipPath.
 */
export interface BaselineAreaGeometry {
  linePath: string;
  areaPath: string;
  baselineY: number;
}

export function buildBaselineAreaGeometry(params: {
  values: number[];
  xCenter: (idx: number) => number;
  yPrice: (val: number) => number;
  baselineValue: number;
}): BaselineAreaGeometry {
  const { values, xCenter, yPrice, baselineValue } = params;
  const baselineY = yPrice(baselineValue);

  if (values.length === 0) {
    return { linePath: "", areaPath: "", baselineY };
  }

  const pts = values.map(
    (v, idx) => `${xCenter(idx).toFixed(1)},${yPrice(v).toFixed(1)}`
  );
  const firstX = xCenter(0).toFixed(1);
  const lastX = xCenter(values.length - 1).toFixed(1);
  const bY = baselineY.toFixed(1);

  return {
    linePath: `M ${pts.join(" L ")}`,
    areaPath: `M ${firstX},${bY} L ${pts.join(" L ")} L ${lastX},${bY} Z`,
    baselineY,
  };
}
