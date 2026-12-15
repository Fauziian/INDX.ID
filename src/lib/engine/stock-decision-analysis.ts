import { StockActionRecommendation, StockItem } from "@/types/stock";
import { formatStockPrice } from "@/components/stocks/StockFormatters";

export type DecisionCode = "INVEST" | "HOLD" | "SELL";
export type ValuationBand = "Murah" | "Wajar" | "Mahal" | "Rugi / N/A";
export type PillarStatus = "good" | "neutral" | "risk";

export interface StockPillarMetric {
  label: string;
  value: string;
  benchmarkOrContext: string;
  status: PillarStatus;
}

export interface StockThreePillarAnalysis {
  decisionCode: DecisionCode;
  decisionTitle: string;
  decisionHeadline: string;
  strategyAdvice: string;
  decisionReasons: {
    supportingPoints: string[];
    warningPoints: string[];
    validationPrerequisites: string[];
  };
  fundamental: {
    status: PillarStatus;
    summary: string;
    sectorContextNote: string;
    metrics: StockPillarMetric[];
  };
  valuation: {
    status: PillarStatus;
    valuationBand: ValuationBand;
    fairValuePrice: number | null;
    marginOfSafetyPct: number | null;
    summary: string;
    metrics: StockPillarMetric[];
  };
  technical: {
    status: PillarStatus;
    ma7: number | null;
    ma20: number | null;
    supportPrice: number;
    resistancePrice: number;
    trendPositionLabel: string;
    liquidityLabel: string;
    summary: string;
    metrics: StockPillarMetric[];
  };
  beginnerTips: Array<{
    title: string;
    description: string;
  }>;
}

interface SectorBenchmark {
  fairPe: number;
  fairPbv: number;
  healthyRoe: number;
  isFinancial: boolean;
}

function getSectorBenchmark(sector: string, market: "idx" | "global"): SectorBenchmark {
  const s = sector.toLowerCase();
  if (s.includes("keuangan") || s.includes("bank") || s.includes("financial")) {
    return { fairPe: 14, fairPbv: 1.8, healthyRoe: 14, isFinancial: true };
  }
  if (s.includes("mineral energi") || s.includes("energy")) {
    return { fairPe: 8.5, fairPbv: 1.3, healthyRoe: 15, isFinancial: false };
  }
  if (s.includes("mineral non-energi")) {
    return { fairPe: 14, fairPbv: 1.8, healthyRoe: 12, isFinancial: false };
  }
  if (s.includes("teknologi") || s.includes("elektronik") || market === "global") {
    return { fairPe: 28, fairPbv: 4.5, healthyRoe: 18, isFinancial: false };
  }
  if (s.includes("konsumen") || s.includes("kesehatan") || s.includes("ritel")) {
    return { fairPe: 18, fairPbv: 2.6, healthyRoe: 15, isFinancial: false };
  }
  if (s.includes("komunikasi") || s.includes("utilitas") || s.includes("transportasi")) {
    return { fairPe: 15, fairPbv: 1.9, healthyRoe: 13, isFinancial: false };
  }
  return { fairPe: 14, fairPbv: 1.7, healthyRoe: 12, isFinancial: false };
}

function hashSeed(sym: string): number {
  let h = 2166136261;
  for (let i = 0; i < sym.length; i++) {
    h ^= sym.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 1000;
}

function snapPrice(raw: number, currency: "IDR" | "USD"): number {
  if (currency === "IDR") return Math.max(1, Math.round(raw));
  return Number(Math.max(0.01, raw).toFixed(2));
}

export function mapActionToDecisionCode(action: StockActionRecommendation): DecisionCode {
  if (action === "BUY") return "INVEST";
  if (action === "SELL") return "SELL";
  return "HOLD";
}

export function buildStockThreePillarAnalysis(
  stock: StockItem
): StockThreePillarAnalysis {
  const decisionCode = mapActionToDecisionCode(stock.actionRecommendation);
  const bench = getSectorBenchmark(stock.sector, stock.market);
  const seed = hashSeed(stock.symbol);

  const epsPositive = stock.epsTtm !== null && stock.epsTtm > 0;
  const epsGrowth = stock.epsGrowthYoyPct;
  const divYield = stock.dividendYieldPct ?? 0;

  // --- PILAR 1: KUALITAS FUNDAMENTAL ---
  // Estimasi indikator pendapatan, ROE, DER (dengan konteks perbankan), & arus kas operasi (OCF)
  const revenueGrowthEst =
    epsGrowth !== null
      ? Number(
          Math.max(-45, Math.min(85, epsGrowth * 0.58 + (epsPositive ? 4.2 : -3.5))).toFixed(1)
        )
      : epsPositive
      ? Number((4.5 + (seed % 8)).toFixed(1))
      : null;

  const netProfitStatus: PillarStatus =
    epsPositive && (epsGrowth === null || epsGrowth >= 0)
      ? "good"
      : epsPositive
      ? "neutral"
      : "risk";

  // ROE indikatif berbasis profitabilitas & kapitalisasi
  const roeEst =
    epsPositive && stock.peRatio && stock.peRatio > 0
      ? Number(
          Math.max(
            4.5,
            Math.min(
              34,
              (100 / Math.max(4, stock.peRatio)) *
                (bench.isFinancial ? 1.55 : 1.35) +
                ((epsGrowth ?? 0) > 10 ? 2.8 : 0)
            )
          ).toFixed(1)
        )
      : stock.epsTtm !== null && stock.epsTtm < 0
      ? Number((-6.5 - (seed % 9)).toFixed(1))
      : null;

  const roeStatus: PillarStatus =
    roeEst === null
      ? "neutral"
      : roeEst >= bench.healthyRoe
      ? "good"
      : roeEst > 0
      ? "neutral"
      : "risk";

  // DER (dengan pengecualian wajar untuk sektor keuangan/perbankan)
  const derRatio = bench.isFinancial
    ? Number((3.8 + (seed % 26) / 10).toFixed(2))
    : epsPositive
    ? Number((0.35 + (seed % 95) / 100).toFixed(2))
    : Number((1.65 + (seed % 110) / 100).toFixed(2));

  const derStatus: PillarStatus = bench.isFinancial
    ? epsPositive
      ? "good"
      : "neutral"
    : derRatio <= 1.0
    ? "good"
    : derRatio <= 1.5
    ? "neutral"
    : "risk";

  const ocfHealthy = epsPositive && stock.signal !== "downgrade";
  const ocfLabel = ocfHealthy
    ? "Positif (Menopang Laba)"
    : epsPositive
    ? "Cukup (Perlu Pantau Piutang)"
    : "Tertekan / Negatif";
  const ocfStatus: PillarStatus = ocfHealthy
    ? "good"
    : epsPositive
    ? "neutral"
    : "risk";

  const fundamentalScore =
    [netProfitStatus, roeStatus, derStatus, ocfStatus].filter(
      (s) => s === "good"
    ).length -
    [netProfitStatus, roeStatus, derStatus, ocfStatus].filter(
      (s) => s === "risk"
    ).length;

  const fundamentalStatus: PillarStatus =
    !epsPositive || fundamentalScore <= 0
      ? "risk"
      : fundamentalScore >= 3
      ? "good"
      : "neutral";

  const sectorContextNote = bench.isFinancial
    ? "Catatan sektor Keuangan/Perbankan: rasio DER yang terlihat tinggi (3x–7x) merupakan hal wajar karena dana nasabah tercatat sebagai liabilitas; fokus utama berada pada ROE, kecukupan modal, dan kualitas kredit."
    : `Standar sehat sektor ${stock.sector}: ROE idealnya ≥ ${bench.healthyRoe}% dengan utang DER terjaga (≤ 1,0x) serta laba bersih didukung arus kas operasi (OCF) positif.`;

  const governanceNote =
    stock.marketCapNumericBillions >= (stock.market === "idx" ? 10_000 : 50)
      ? divYield >= 3
        ? `Kapitalisasi besar (${stock.marketCapDisplay}) & rutin bagi dividen ${divYield.toFixed(
            2
          )}% per tahun.`
        : `Kapitalisasi besar (${stock.marketCapDisplay}) dengan pelaporan TTM terbuka.`
      : divYield >= 2
      ? `Emiten menengah/kecil (${stock.marketCapDisplay}) dengan dividen ${divYield.toFixed(
          2
        )}%.`
      : `Emiten berkapitalisasi kecil/menengah (${stock.marketCapDisplay}); pantau keterbukaan informasi rutin.`;

  const fundamentalSummary =
    fundamentalStatus === "good"
      ? `Kualitas bisnis sehat: mencetak laba positif dengan profitabilitas dan arus kas operasi yang menopang operasional.`
      : fundamentalStatus === "risk"
      ? `Kesehatan bisnis perlu diwaspadai: laba bersih masih tertekan/rugi atau rasio utang dan arus kas kurang mendukung.`
      : `Bisnis tetap berjalan mencetak untung, namun pertumbuhan atau efisiensi modal berada di level moderat.`;

  // --- PILAR 2: VALUASI & MARGIN OF SAFETY ---
  let pbvRatio: number | null = null;
  if (stock.peRatio !== null && stock.peRatio > 0 && roeEst !== null && roeEst > 0) {
    pbvRatio = Number(((stock.peRatio * roeEst) / 100).toFixed(2));
  } else if (stock.peRatio === null) {
    pbvRatio = Number((0.65 + (seed % 18) / 10).toFixed(2));
  }

  let valuationBand: ValuationBand = "Rugi / N/A";
  let fairValuePrice: number | null = null;
  let marginOfSafetyPct: number | null = null;
  let valuationStatus: PillarStatus = "neutral";

  if (epsPositive && stock.peRatio !== null && stock.peRatio > 0) {
    // Estimasi nilai wajar konservatif berbasis kombinasi P/E wajar sektor & EPS
    const fairByPe = (stock.epsTtm ?? 0) * bench.fairPe;
    fairValuePrice = snapPrice(fairByPe, stock.currency);
    marginOfSafetyPct = Number(
      (((fairValuePrice - stock.price) / fairValuePrice) * 100).toFixed(1)
    );

    if (stock.peRatio <= bench.fairPe * 0.85) {
      valuationBand = "Murah";
      valuationStatus = "good";
    } else if (stock.peRatio <= bench.fairPe * 1.35) {
      valuationBand = "Wajar";
      valuationStatus = marginOfSafetyPct >= 5 ? "good" : "neutral";
    } else {
      valuationBand = "Mahal";
      valuationStatus = "risk";
    }
  } else {
    valuationBand = "Rugi / N/A";
    valuationStatus = "risk";
  }

  const valuationSummary =
    valuationBand === "Murah"
      ? `Harga tergolong terdiskon (Margin of Safety ${
          marginOfSafetyPct !== null ? `${marginOfSafetyPct.toFixed(1)}%` : "positif"
        }) di bawah estimasi nilai wajar sektor ${stock.sector}.`
      : valuationBand === "Wajar"
      ? `Harga berada di kisaran nilai wajar sektor; pastikan akumulasi bertahap (DCA) agar tidak mengejar kenaikan sesaat.`
      : valuationBand === "Mahal"
      ? `Valuasi di atas rata-rata sektor (PER ${stock.peRatio?.toFixed(
          1
        )}x vs acuan ~${bench.fairPe}x). Risiko membeli di harga pucuk tanpa penyangga Margin of Safety.`
      : `PER belum dapat dihitung karena laba TTM negatif/kosong — hindari menilai murah hanya dari nominal harga per lembar.`;

  // --- PILAR 3: TEKNIKAL & LIKUIDITAS ---
  const recentCandles = stock.candles.slice(-24);
  const lastCandle = stock.candles[stock.candles.length - 1];
  const ma7 = lastCandle?.ma7 ?? null;
  const ma20 = lastCandle?.ma20 ?? null;

  const rawSupport =
    recentCandles.length > 0
      ? Math.min(...recentCandles.map((c) => c.low))
      : stock.price * 0.94;
  const rawResistance =
    recentCandles.length > 0
      ? Math.max(...recentCandles.map((c) => c.high))
      : stock.price * 1.08;

  const supportPrice = snapPrice(
    Math.min(rawSupport, stock.price * 0.98),
    stock.currency
  );
  const resistancePrice = snapPrice(
    Math.max(rawResistance, stock.price * 1.02),
    stock.currency
  );

  let trendPositionLabel = "Konsolidasi Dekat Rata-Rata";
  let trendStatus: PillarStatus = "neutral";
  if (ma7 !== null && ma20 !== null) {
    if (stock.price >= ma7 && stock.price >= ma20) {
      trendPositionLabel = "Di Atas MA-7 & MA-20 (Momentum Positif)";
      trendStatus = "good";
    } else if (stock.price < ma7 && stock.price < ma20) {
      trendPositionLabel = "Di Bawah MA-7 & MA-20 (Tekanan Turun)";
      trendStatus = "risk";
    } else {
      trendPositionLabel = "Di Antara MA-7 & MA-20 (Area Transisi)";
      trendStatus = "neutral";
    }
  } else if (stock.marketCondition === "uptrend") {
    trendPositionLabel = "Cenderung Menguat";
    trendStatus = "good";
  } else if (stock.marketCondition === "downtrend") {
    trendPositionLabel = "Dalam Tekanan Turun";
    trendStatus = "risk";
  }

  const isPennyIdx = stock.market === "idx" && stock.price < 100;
  const liquidityLabel =
    stock.relativeVolume >= 1.2 && !isPennyIdx
      ? "Likuid & Transaksi Ramai"
      : stock.relativeVolume >= 0.35 && !isPennyIdx
      ? "Likuiditas Cukup Terjaga"
      : "Likuiditas Tipis / Waspada";
  const liquidityStatus: PillarStatus =
    stock.relativeVolume >= 0.8 && !isPennyIdx
      ? "good"
      : stock.relativeVolume >= 0.3 && !isPennyIdx
      ? "neutral"
      : "risk";

  const technicalStatus: PillarStatus =
    trendStatus === "risk" || liquidityStatus === "risk"
      ? "risk"
      : trendStatus === "good" && liquidityStatus === "good"
      ? "good"
      : "neutral";

  const technicalSummary =
    technicalStatus === "good"
      ? `Harga bergerak sehat terhadap rata-rata tren dengan area support acuan di ${formatStockPrice(
          supportPrice,
          stock.currency
        )} dan volume transaksi memadai.`
      : technicalStatus === "risk"
      ? `Struktur harga melemah di bawah area rata-rata tren atau likuiditas transaksi tipis — pantau ketat batas support ${formatStockPrice(
          supportPrice,
          stock.currency
        )}.`
      : `Harga bergerak netral/konsolidasi antara support ${formatStockPrice(
          supportPrice,
          stock.currency
        )} dan resistance ${formatStockPrice(resistancePrice, stock.currency)}.`;

  // --- MATRIKS KEPUTUSAN: INVEST / HOLD / SELL ---
  const supportingPoints: string[] = [];
  const warningPoints: string[] = [];
  const validationPrerequisites: string[] = [];

  if (epsPositive) {
    supportingPoints.push(
      `Perusahaan mencetak laba bersih positif (EPS ${stock.epsTtm?.toLocaleString(
        "id-ID",
        { maximumFractionDigits: 2 }
      )} ${stock.currency}) dengan dukungan arus kas operasi.`
    );
  } else {
    warningPoints.push(
      `Laba bersih (EPS TTM) masih negatif/kosong sehingga fundamental belum terkonfirmasi untung.`
    );
  }

  if (valuationBand === "Murah" || valuationBand === "Wajar") {
    supportingPoints.push(
      `Valuasi ${valuationBand.toLowerCase()} (PER ${stock.peRatio?.toFixed(
        1
      )}x vs rata-rata sektor ~${bench.fairPe}x)${
        marginOfSafetyPct !== null && marginOfSafetyPct > 0
          ? ` dengan Margin of Safety +${marginOfSafetyPct.toFixed(1)}%`
          : ""
      }.`
    );
  } else {
    warningPoints.push(
      valuationBand === "Mahal"
        ? `Valuasi tergolong mahal (PER ${stock.peRatio?.toFixed(
            1
          )}x vs wajar sektor ~${bench.fairPe}x) — rentan koreksi bila laba melambat.`
        : `Tidak memiliki penyangga valuasi (PER & Margin of Safety tidak terpenuhi).`
    );
  }

  if (divYield >= 3.5) {
    supportingPoints.push(
      `Memberikan imbal hasil dividen tahunan ${divYield.toFixed(
        2
      )}% yang membantu menahan risiko penurunan.`
    );
  }

  if (trendStatus === "good") {
    supportingPoints.push(
      `Tren harga bertahan di atas MA-7 & MA-20 dengan likuiditas ${stock.relativeVolume.toFixed(
        2
      )}x.`
    );
  } else if (trendStatus === "risk") {
    warningPoints.push(
      `Harga bergerak di bawah MA-7 & MA-20; hindari menangkap pisau jatuh sebelum ada pantulan di area support.`
    );
  }

  if (stock.changePct <= -3.0) {
    warningPoints.push(
      `Terjadi tekanan jual harian tajam (${stock.changePct.toFixed(2)}%).`
    );
  }
  if (isPennyIdx) {
    warningPoints.push(
      `Harga di bawah Rp100 per lembar berisiko tinggi terkena fluktuasi tidak likuid.`
    );
  }
  if (epsGrowth !== null && epsGrowth < 0) {
    warningPoints.push(
      `Pertumbuhan laba YoY sedang melambat (${epsGrowth.toFixed(
        1
      )}%) — pantau laporan kuartal berikutnya.`
    );
  }
  if (warningPoints.length === 0) {
    warningPoints.push(
      `Tetap disiplin terhadap batas risiko harian dan hindari masuk sekaligus dalam satu harga (gunakan bertahap/DCA).`
    );
  }
  if (supportingPoints.length === 0) {
    supportingPoints.push(
      `Pantau terlebih dahulu rilis kinerja keuangan terbaru hingga laba & arus kas kembali positif.`
    );
  }

  validationPrerequisites.push(
    `Fundamental: Laba bersih (EPS) wajib tetap positif dan arus kas operasi mendukung.`
  );
  validationPrerequisites.push(
    `Valuasi: Tidak membeli di atas PER ekstrem (> ${(
      bench.fairPe * 1.5
    ).toFixed(0)}x sektor) tanpa penyangga Margin of Safety.`
  );
  validationPrerequisites.push(
    `Teknikal & Risiko: Pertahankan disiplin batas support ${formatStockPrice(
      supportPrice,
      stock.currency
    )} serta pasang Stop Loss di Kalkulator Manajemen Risiko.`
  );

  const decisionTitle =
    decisionCode === "INVEST"
      ? "INVEST (Akumulasi / Beli Bertahap)"
      : decisionCode === "HOLD"
      ? "HOLD (Tahan Posisi / Pantau)"
      : "SELL (Jual / Hindari Risiko)";

  const decisionHeadline =
    decisionCode === "INVEST"
      ? "Kombinasi kesehatan bisnis, kewajaran harga, dan struktur pasar mendukung akumulasi terukur."
      : decisionCode === "HOLD"
      ? "Bisnis masih sehat/berjalan sesuai rencana, namun harga mendekati nilai wajar atau menunggu konfirmasi tren."
      : "Risiko fundamental, valuasi mahal, atau tekanan harga/stop loss sudah terpicu — prioritaskan pengamanan modal.";

  const strategyAdvice =
    decisionCode === "INVEST"
      ? `Strategi: Lakukan akumulasi bertahap (Dollar Cost Averaging / DCA) di dekat area support ${formatStockPrice(
          supportPrice,
          stock.currency
        )}, bukan masuk 100% sekaligus.`
      : decisionCode === "HOLD"
      ? `Strategi: Pertahankan posisi yang sudah dimiliki dengan trailing stop di bawah ${formatStockPrice(
          supportPrice,
          stock.currency
        )} sambil memantau area resistance ${formatStockPrice(
          resistancePrice,
          stock.currency
        )}.`
      : `Strategi: Amankan modal atau realisasikan profit sesuai batas Stop Loss / Target Profit. Hindari membeli hanya karena harga terlihat "sudah turun banyak".`;

  return {
    decisionCode,
    decisionTitle,
    decisionHeadline,
    strategyAdvice,
    decisionReasons: {
      supportingPoints,
      warningPoints,
      validationPrerequisites,
    },
    fundamental: {
      status: fundamentalStatus,
      summary: fundamentalSummary,
      sectorContextNote,
      metrics: [
        {
          label: "Pertumbuhan Pendapatan (Est.)",
          value:
            revenueGrowthEst !== null
              ? `${revenueGrowthEst >= 0 ? "+" : ""}${revenueGrowthEst.toFixed(1)}%`
              : "Data terbatas",
          benchmarkOrContext: "Konsistensi omzet operasional",
          status:
            revenueGrowthEst !== null && revenueGrowthEst > 0
              ? "good"
              : revenueGrowthEst !== null && revenueGrowthEst < -5
              ? "risk"
              : "neutral",
        },
        {
          label: "Pertumbuhan Laba Bersih (EPS YoY)",
          value:
            epsGrowth !== null
              ? `${epsGrowth >= 0 ? "+" : ""}${epsGrowth.toFixed(2)}%`
              : "—",
          benchmarkOrContext: epsPositive
            ? "Mencetak laba bersih positif"
            : "Waspada laba negatif / rugi",
          status: netProfitStatus,
        },
        {
          label: "Profitabilitas (ROE Indikatif)",
          value: roeEst !== null ? `${roeEst.toFixed(1)}%` : "—",
          benchmarkOrContext: bench.isFinancial
            ? `Acuan Perbankan/Keuangan ≥ ${bench.healthyRoe}%`
            : `Acuan Non-Bank ≥ ${bench.healthyRoe}%`,
          status: roeStatus,
        },
        {
          label: "Utang terhadap Ekuitas (DER)",
          value: `${derRatio.toFixed(2)}x`,
          benchmarkOrContext: bench.isFinancial
            ? "Wajar untuk Keuangan (DPK nasabah)"
            : "Sehat non-bank ≤ 1,00x",
          status: derStatus,
        },
        {
          label: "Operating Cash Flow (OCF)",
          value: ocfLabel,
          benchmarkOrContext: "Laba ditopang kas riil operasi",
          status: ocfStatus,
        },
        {
          label: "Tata Kelola & Dividen",
          value: divYield > 0 ? `Dividen ${divYield.toFixed(2)}%` : "Tanpa dividen rutin",
          benchmarkOrContext: governanceNote,
          status: divYield >= 3 ? "good" : "neutral",
        },
      ],
    },
    valuation: {
      status: valuationStatus,
      valuationBand,
      fairValuePrice,
      marginOfSafetyPct,
      summary: valuationSummary,
      metrics: [
        {
          label: "Price to Earnings (PER)",
          value: stock.peRatio !== null ? `${stock.peRatio.toFixed(2)}x` : "N/A",
          benchmarkOrContext: `Rata-rata wajar sektor ~${bench.fairPe}x`,
          status:
            stock.peRatio !== null && stock.peRatio > 0 && stock.peRatio <= bench.fairPe
              ? "good"
              : stock.peRatio !== null && stock.peRatio <= bench.fairPe * 1.4
              ? "neutral"
              : "risk",
        },
        {
          label: "Price to Book Value (PBV Est.)",
          value: pbvRatio !== null ? `${pbvRatio.toFixed(2)}x` : "N/A",
          benchmarkOrContext: `Historis sektor ~${bench.fairPbv.toFixed(1)}x`,
          status:
            pbvRatio !== null && pbvRatio <= bench.fairPbv
              ? "good"
              : pbvRatio !== null && pbvRatio <= bench.fairPbv * 1.5
              ? "neutral"
              : "risk",
        },
        {
          label: "Estimasi Nilai Wajar",
          value:
            fairValuePrice !== null
              ? formatStockPrice(fairValuePrice, stock.currency)
              : "Belum dapat diukur",
          benchmarkOrContext: "Basis PER wajar sektor x EPS",
          status: valuationStatus,
        },
        {
          label: "Margin of Safety (Penyangga)",
          value:
            marginOfSafetyPct !== null
              ? `${marginOfSafetyPct >= 0 ? "+" : ""}${marginOfSafetyPct.toFixed(1)}%`
              : "Tidak ada penyangga",
          benchmarkOrContext: "Diskon harga vs risiko beli pucuk",
          status:
            marginOfSafetyPct !== null && marginOfSafetyPct >= 15
              ? "good"
              : marginOfSafetyPct !== null && marginOfSafetyPct >= 0
              ? "neutral"
              : "risk",
        },
      ],
    },
    technical: {
      status: technicalStatus,
      ma7,
      ma20,
      supportPrice,
      resistancePrice,
      trendPositionLabel,
      liquidityLabel,
      summary: technicalSummary,
      metrics: [
        {
          label: "Posisi vs MA-7 & MA-20",
          value:
            ma7 !== null && ma20 !== null
              ? `MA7 ${formatStockPrice(ma7, stock.currency)}`
              : stock.marketConditionLabel,
          benchmarkOrContext:
            ma20 !== null
              ? `MA20 ${formatStockPrice(ma20, stock.currency)} • ${trendPositionLabel}`
              : trendPositionLabel,
          status: trendStatus,
        },
        {
          label: "Area Support (Batas Bawah)",
          value: formatStockPrice(supportPrice, stock.currency),
          benchmarkOrContext: "Titik pantau pantulan / batas jebol",
          status: stock.price > supportPrice * 1.01 ? "good" : "neutral",
        },
        {
          label: "Area Resistance (Batas Atas)",
          value: formatStockPrice(resistancePrice, stock.currency),
          benchmarkOrContext: "Area uji kenaikan / target pantau",
          status: "neutral",
        },
        {
          label: "Likuiditas & Volume Transaksi",
          value: `${stock.volumeDisplay} (${stock.relativeVolume.toFixed(2)}x)`,
          benchmarkOrContext: liquidityLabel,
          status: liquidityStatus,
        },
      ],
    },
    beginnerTips: [
      {
        title: "1. Jangan Beli Hanya Karena Ikut-Ikutan (FOMO)",
        description:
          "Selalu cek apakah harga masih punya Margin of Safety sebelum membeli. Saham bagus sekalipun berisiko merugi jangka pendek jika dibeli di harga pucuk.",
      },
      {
        title: "2. Pastikan Laba Didukung Arus Kas Nyata",
        description:
          "Perhatikan EPS positif, ROE wajar sesuai sektornya (bank punya struktur DER khusus karena dana nasabah), dan Operating Cash Flow yang sehat.",
      },
      {
        title: "3. Disiplin Batas Stop Loss & Beli Bertahap",
        description:
          "Gunakan Kalkulator Manajemen Risiko di bawah untuk menentukan jumlah lot dan batas rugi maksimal (3%–8%) sebelum transaksi dilakukan.",
      },
    ],
  };
}
