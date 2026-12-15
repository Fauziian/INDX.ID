import { CSSProperties } from "react";
import { CategoryId } from "@/types/price";

export interface CommodityImageSpec {
  src: string;
  objectPosition: string;
  filter?: string;
  scale?: number;
}

/**
 * Pemetaan gambar spesifik berdasarkan ID komoditas terlebih dahulu.
 * Setiap varian (termasuk potongan daging, jenis beras, tahu/tempe, dan elpiji)
 * dibedakan lewat file foto unik serta variasi crop/framing halus.
 */
const ID_IMAGE_MAP: Record<string, CommodityImageSpec> = {
  // 1. Beras & Biji-bijian
  "beras-premium": {
    src: "/images/products/beras-premium.jpg",
    objectPosition: "center center",
  },
  "beras-medium": {
    src: "/images/products/beras-medium.jpg",
    objectPosition: "center center",
  },
  "beras-termahal": {
    src: "/images/products/beras-premium.jpg",
    objectPosition: "50% 30%",
    scale: 1.12,
    filter: "brightness(1.04) contrast(1.05)",
  },
  "beras-termurah-non-bulog": {
    src: "/images/products/beras-medium.jpg",
    objectPosition: "35% 70%",
    scale: 1.1,
    filter: "saturate(0.88) brightness(0.97)",
  },
  "jagung-pipilan": {
    src: "/images/products/jagung.jpg",
    objectPosition: "center center",
  },
  "jagung-manis": {
    src: "/images/products/jagung-manis.jpg",
    objectPosition: "center center",
  },
  "kacang-kedelai-impor": {
    src: "/images/products/kedelai.jpg",
    objectPosition: "60% 35%",
    scale: 1.14,
    filter: "saturate(1.08) contrast(1.04)",
  },
  "kedelai-biji-kering": {
    src: "/images/products/kedelai.jpg",
    objectPosition: "center center",
  },
  "kacang-hijau": {
    src: "/images/products/kacang-hijau.jpg",
    objectPosition: "center center",
  },
  "kacang-tanah": {
    src: "/images/products/kacang-tanah.jpg",
    objectPosition: "center center",
  },

  // 2. Minyak, Gula, Tepung & Gas
  "minyak-goreng-kemasan": {
    src: "/images/products/minyak-botol.jpg",
    objectPosition: "center center",
  },
  "minyak-goreng-bimoli": {
    src: "/images/products/minyak-goreng.jpg",
    objectPosition: "center center",
  },
  "minyak-goreng-curah": {
    src: "/images/products/minyak-sawit.jpg",
    objectPosition: "center center",
  },
  "minyak-goreng-sederhana": {
    src: "/images/products/minyak-goreng.jpg",
    objectPosition: "50% 72%",
    scale: 1.12,
    filter: "brightness(0.96) saturate(1.08)",
  },
  "minyak-kita": {
    src: "/images/products/minyak-botol.jpg",
    objectPosition: "45% 25%",
    scale: 1.14,
    filter: "contrast(1.06) saturate(1.1)",
  },
  "gula-pasir-konsumsi": {
    src: "/images/products/gula-pasir.jpg",
    objectPosition: "center center",
  },
  "gula-pasir-dalam-negeri": {
    src: "/images/products/gula-pasir.jpg",
    objectPosition: "30% 68%",
    scale: 1.14,
    filter: "sepia(0.12) brightness(0.98)",
  },
  "gula-merah": {
    src: "/images/products/gula-merah.jpg",
    objectPosition: "center center",
  },
  "tepung-terigu-segitiga-biru": {
    src: "/images/products/tepung-terigu.jpg",
    objectPosition: "center center",
  },
  "tepung-terigu-cakra-kembar": {
    src: "/images/products/tepung-terigu.jpg",
    objectPosition: "65% 30%",
    scale: 1.12,
    filter: "contrast(1.06) brightness(1.02)",
  },
  "tepung-terigu-kunci-biru": {
    src: "/images/products/tepung-terigu.jpg",
    objectPosition: "25% 65%",
    scale: 1.15,
    filter: "brightness(1.05) saturate(0.9)",
  },
  "tepung-terigu-curah": {
    src: "/images/products/tepung-terigu.jpg",
    objectPosition: "50% 80%",
    scale: 1.08,
    filter: "sepia(0.08) contrast(1.02)",
  },
  "gas-elpiji-3kg": {
    src: "/images/products/gas-elpiji.jpg",
    objectPosition: "center 35%",
    scale: 1.08,
    filter: "hue-rotate(90deg) saturate(1.15)",
  },
  "gas-elpiji-12kg": {
    src: "/images/products/gas-elpiji.jpg",
    objectPosition: "center 65%",
  },

  // 3. Daging, Telur, Ikan & Susu (foto unik tiap potongan & jenis)
  "daging-sapi": {
    src: "/images/products/daging-sapi.jpg",
    objectPosition: "center center",
  },
  "daging-sapi-tetelan": {
    src: "/images/products/daging-tetelan.jpg",
    objectPosition: "center center",
  },
  "daging-sapi-paha-depan": {
    src: "/images/products/daging-paha.jpg",
    objectPosition: "center center",
  },
  "daging-sapi-paha-belakang": {
    src: "/images/products/daging-has-dalam.jpg",
    objectPosition: "75% 55%",
    scale: 1.18,
  },
  "daging-sapi-has-dalam": {
    src: "/images/products/daging-has-luar.jpg",
    objectPosition: "78% 42%",
    scale: 1.25,
  },
  "daging-sapi-has-luar": {
    src: "/images/products/daging-has-luar.jpg",
    objectPosition: "28% 72%",
    scale: 1.15,
  },
  "daging-ayam-broiler": {
    src: "/images/products/daging-ayam.jpg",
    objectPosition: "center center",
  },
  "daging-ayam-kampung": {
    src: "/images/products/ayam-kampung.jpg",
    objectPosition: "center center",
  },
  "telur-ayam-ras": {
    src: "/images/products/telur-ayam.jpg",
    objectPosition: "center center",
  },
  "telur-ayam-broiler": {
    src: "/images/products/telur-ayam.jpg",
    objectPosition: "35% 65%",
    scale: 1.15,
    filter: "contrast(1.05)",
  },
  "telur-ayam-kampung": {
    src: "/images/products/telur-kampung.jpg",
    objectPosition: "center center",
  },
  "ikan-asin-teri": {
    src: "/images/products/ikan-asin.jpg",
    objectPosition: "center center",
  },
  "ikan-kembung": {
    src: "/images/products/ikan-kembung.jpg",
    objectPosition: "center center",
  },
  "ikan-bandeng": {
    src: "/images/products/ikan-bandeng.jpg",
    objectPosition: "center center",
  },
  "ikan-tongkol-tuna-cakalang": {
    src: "/images/products/ikan-tuna.jpg",
    objectPosition: "center center",
  },
  "udang-segar": {
    src: "/images/products/udang.jpg",
    objectPosition: "center center",
  },
  "ikan-mas": {
    src: "/images/products/ikan-mas.jpg",
    objectPosition: "center center",
  },
  "ikan-dori": {
    src: "/images/products/ikan-dori.jpg",
    objectPosition: "center center",
  },
  "susu-kental-manis-bendera": {
    src: "/images/products/susu-kaleng.jpg",
    objectPosition: "center center",
  },
  "susu-kental-manis-indomilk": {
    src: "/images/products/susu-kaleng.jpg",
    objectPosition: "60% 35%",
    scale: 1.12,
    filter: "brightness(1.03) saturate(1.08)",
  },
  "susu-bubuk-dancow": {
    src: "/images/products/susu-bubuk.jpg",
    objectPosition: "center center",
  },
  "susu-bubuk-indomilk": {
    src: "/images/products/susu-bubuk.jpg",
    objectPosition: "30% 65%",
    scale: 1.12,
    filter: "contrast(1.05)",
  },
  "susu-balita-sgm-400gr": {
    src: "/images/products/susu-bubuk.jpg",
    objectPosition: "68% 35%",
    scale: 1.1,
    filter: "saturate(1.1) brightness(1.02)",
  },
  "susu-kotak": {
    src: "/images/products/susu.jpg",
    objectPosition: "center center",
  },

  // 4. Bumbu, Sayur, Buah & Olahan
  "cabai-merah-keriting": {
    src: "/images/products/cabai-keriting.jpg",
    objectPosition: "center center",
  },
  "cabai-merah-biasa": {
    src: "/images/products/cabai-merah.jpg",
    objectPosition: "center center",
  },
  "cabai-rawit-merah": {
    src: "/images/products/cabai-rawit.jpg",
    objectPosition: "center center",
  },
  "cabai-rawit-hijau": {
    src: "/images/products/cabai-hijau.jpg",
    objectPosition: "center center",
  },
  "cabai-hijau-biasa": {
    src: "/images/products/cabai-hijau.jpg",
    objectPosition: "65% 30%",
    scale: 1.12,
    filter: "brightness(0.96) contrast(1.06)",
  },
  "bawang-merah": {
    src: "/images/products/bawang-merah.jpg",
    objectPosition: "center center",
  },
  "bawang-putih": {
    src: "/images/products/bawang-putih.jpg",
    objectPosition: "center center",
  },
  "bawang-bombay": {
    src: "/images/products/bawang-bombay.jpg",
    objectPosition: "center center",
  },
  "tomat-merah": {
    src: "/images/products/tomat.jpg",
    objectPosition: "center center",
  },
  "tomat-hijau": {
    src: "/images/products/tomat.jpg",
    objectPosition: "35% 65%",
    scale: 1.14,
    filter: "hue-rotate(78deg) saturate(0.95)",
  },
  kentang: {
    src: "/images/products/kentang-umbi.jpg",
    objectPosition: "center center",
  },
  "ketela-pohon": {
    src: "/images/products/singkong-ubi.jpg",
    objectPosition: "center center",
  },
  "ubi-jalar-putih": {
    src: "/images/products/ubi-jalar.jpg",
    objectPosition: "center center",
  },
  "kol-kubis": {
    src: "/images/products/kol-kubis.jpg",
    objectPosition: "center center",
  },
  wortel: {
    src: "/images/products/wortel.jpg",
    objectPosition: "center center",
  },
  buncis: {
    src: "/images/products/buncis.jpg",
    objectPosition: "center center",
  },
  "sawi-putih": {
    src: "/images/products/sawi-putih.jpg",
    objectPosition: "center center",
  },
  "pak-choi": {
    src: "/images/products/pak-choi.jpg",
    objectPosition: "center center",
  },
  timun: {
    src: "/images/products/timun.jpg",
    objectPosition: "center center",
  },
  kangkung: {
    src: "/images/products/kangkung.jpg",
    objectPosition: "center center",
  },
  bayam: {
    src: "/images/products/bayam.jpg",
    objectPosition: "center center",
  },
  jeruk: {
    src: "/images/products/jeruk.jpg",
    objectPosition: "center center",
  },
  pisang: {
    src: "/images/products/pisang.jpg",
    objectPosition: "center center",
  },
  anggur: {
    src: "/images/products/anggur.jpg",
    objectPosition: "center center",
  },
  melon: {
    src: "/images/products/melon.jpg",
    objectPosition: "center center",
  },
  leci: {
    src: "/images/products/leci.jpg",
    objectPosition: "center center",
  },
  lengkeng: {
    src: "/images/products/lengkeng-leci.jpg",
    objectPosition: "center center",
  },
  "tempe-kedelai-kg": {
    src: "/images/products/tempe.jpg",
    objectPosition: "center center",
  },
  "tempe-kedelai-pcs": {
    src: "/images/products/tempe.jpg",
    objectPosition: "45% 25%",
    scale: 1.15,
    filter: "contrast(1.06) brightness(1.02)",
  },
  "tahu-putih-kg": {
    src: "/images/products/tahu.jpg",
    objectPosition: "center center",
  },
  "tahu-putih-pcs": {
    src: "/images/products/tahu.jpg",
    objectPosition: "35% 70%",
    scale: 1.14,
    filter: "brightness(1.04)",
  },
  "tahu-mentah-kg": {
    src: "/images/products/tahu.jpg",
    objectPosition: "65% 30%",
    scale: 1.1,
    filter: "saturate(0.88) brightness(0.97)",
  },
  "tahu-mentah-bata": {
    src: "/images/products/tahu.jpg",
    objectPosition: "50% 60%",
    scale: 1.2,
    filter: "contrast(1.04) brightness(0.98)",
  },
  "tahu-mentah-pcs": {
    src: "/images/products/tahu.jpg",
    objectPosition: "25% 40%",
    scale: 1.16,
    filter: "brightness(1.02)",
  },
  "mie-instan": {
    src: "/images/products/mie-instan.jpg",
    objectPosition: "center center",
  },
  "roti-tawar": {
    src: "/images/products/mie-roti.jpg",
    objectPosition: "center center",
  },

  // 5. BBM, Oli & Energi Global (setelah Roti)
  "bbm-pertalite": {
    src: "/images/products/bbm-pertalite.jpg",
    objectPosition: "center center",
  },
  "bbm-pertamax": {
    src: "/images/products/bbm-pertamax.jpg",
    objectPosition: "center center",
  },
  "bbm-pertamax-green-95": {
    src: "/images/products/bbm-pertalite.jpg",
    objectPosition: "45% 40%",
    scale: 1.12,
    filter: "hue-rotate(15deg) saturate(1.18) contrast(1.06)",
  },
  "bbm-pertamax-turbo": {
    src: "/images/products/bbm-pertamax.jpg",
    objectPosition: "60% 35%",
    scale: 1.14,
    filter: "hue-rotate(-25deg) contrast(1.08) saturate(1.12)",
  },
  "bbm-solar-biosolar": {
    src: "/images/products/bbm-solar.jpg",
    objectPosition: "center center",
  },
  "bbm-dexlite": {
    src: "/images/products/bbm-dex.jpg",
    objectPosition: "center center",
  },
  "bbm-pertamina-dex": {
    src: "/images/products/bbm-dex.jpg",
    objectPosition: "35% 45%",
    scale: 1.14,
    filter: "brightness(0.95) contrast(1.1) saturate(1.15)",
  },
  "oli-motor": {
    src: "/images/products/oli-motor.jpg",
    objectPosition: "center center",
  },
  "oli-mobil": {
    src: "/images/products/oli-mobil.jpg",
    objectPosition: "center center",
  },
  "minyak-mentah-brent": {
    src: "/images/products/minyak-brent.jpg",
    objectPosition: "center center",
  },
  "minyak-mentah-wti": {
    src: "/images/products/minyak-wti.jpg",
    objectPosition: "center center",
  },
  "icp-minyak-indonesia": {
    src: "/images/products/minyak-brent.jpg",
    objectPosition: "65% 40%",
    scale: 1.14,
    filter: "sepia(0.18) saturate(1.15) contrast(1.06)",
  },

  // 6. Komoditas & Kebutuhan Harian Lainnya
  "lpg-3kg-energi": {
    src: "/images/products/gas-elpiji.jpg",
    objectPosition: "center 35%",
    scale: 1.08,
    filter: "hue-rotate(90deg) saturate(1.15)",
  },
  "bright-gas-non-subsidi": {
    src: "/images/products/bright-gas.jpg",
    objectPosition: "center center",
  },
  "token-listrik-pln": {
    src: "/images/products/token-pln.jpg",
    objectPosition: "center center",
  },
  "semen-sak": {
    src: "/images/products/semen-sak.jpg",
    objectPosition: "center center",
  },
  "air-galon-isi-ulang": {
    src: "/images/products/galon-air.jpg",
    objectPosition: "center center",
  },
  "sabun-cuci-deterjen": {
    src: "/images/products/deterjen-cuci.jpg",
    objectPosition: "center center",
  },
  "garam-dapur": {
    src: "/images/products/garam-dapur.jpg",
    objectPosition: "center center",
  },
};

const CATEGORY_FALLBACK: Record<Exclude<CategoryId, "semua">, string> = {
  "beras-biji": "/images/products/beras-premium.jpg",
  "minyak-gula-gas": "/images/products/minyak-botol.jpg",
  "daging-telur-ikan-susu": "/images/products/daging-sapi.jpg",
  "bumbu-sayur-buah-olahan": "/images/products/sayuran-hijau.jpg",
  "bbm-oli-energi": "/images/products/bbm-pertamax.jpg",
  "harian-lainnya": "/images/products/bright-gas.jpg",
};

/**
 * Mengembalikan spesifikasi foto spesifik berdasarkan ID/slug/nama komoditas
 * sebelum fallback ke kategori, dilengkapi variasi framing & tone per varian.
 */
export function getCommodityImage(input: {
  id: string;
  name?: string;
  category?: Exclude<CategoryId, "semua">;
  thumbnailUrl?: string;
}): CommodityImageSpec {
  const byId = ID_IMAGE_MAP[input.id];
  if (byId) return byId;

  const lower = `${input.id} ${input.name ?? ""}`.toLowerCase();
  if (lower.includes("has dalam")) {
    return { src: "/images/products/daging-has-dalam.jpg", objectPosition: "center" };
  }
  if (lower.includes("has luar")) {
    return { src: "/images/products/daging-has-luar.jpg", objectPosition: "center" };
  }
  if (lower.includes("tetelan")) {
    return { src: "/images/products/daging-tetelan.jpg", objectPosition: "center" };
  }
  if (lower.includes("paha")) {
    return { src: "/images/products/daging-paha.jpg", objectPosition: "center" };
  }
  if (lower.includes("sapi")) {
    return { src: "/images/products/daging-sapi.jpg", objectPosition: "center" };
  }
  if (lower.includes("ayam")) {
    return { src: "/images/products/daging-ayam.jpg", objectPosition: "center" };
  }
  if (lower.includes("telur")) {
    return { src: "/images/products/telur-ayam.jpg", objectPosition: "center" };
  }
  if (lower.includes("beras")) {
    return { src: "/images/products/beras-premium.jpg", objectPosition: "center" };
  }
  if (lower.includes("minyak")) {
    return { src: "/images/products/minyak-botol.jpg", objectPosition: "center" };
  }
  if (lower.includes("cabai")) {
    return { src: "/images/products/cabai-rawit.jpg", objectPosition: "center" };
  }
  if (lower.includes("pertalite")) {
    return { src: "/images/products/bbm-pertalite.jpg", objectPosition: "center" };
  }
  if (lower.includes("pertamax")) {
    return { src: "/images/products/bbm-pertamax.jpg", objectPosition: "center" };
  }
  if (lower.includes("solar") || lower.includes("dex")) {
    return { src: "/images/products/bbm-solar.jpg", objectPosition: "center" };
  }
  if (lower.includes("oli")) {
    return { src: "/images/products/oli-motor.jpg", objectPosition: "center" };
  }
  if (lower.includes("brent") || lower.includes("wti")) {
    return { src: "/images/products/minyak-brent.jpg", objectPosition: "center" };
  }

  return {
    src:
      input.thumbnailUrl ||
      (input.category ? CATEGORY_FALLBACK[input.category] : "/images/products/beras-premium.jpg"),
    objectPosition: "center center",
  };
}

export function getCommodityImageStyle(spec: CommodityImageSpec): CSSProperties {
  return {
    objectPosition: spec.objectPosition,
    transform: spec.scale ? `scale(${spec.scale})` : undefined,
    filter: spec.filter,
  };
}
