import {
  CategoryId,
  FoodIntervalMode,
  RegionId,
  TimeframeId,
  UpdateIntervalMode,
} from "@/types/price";

export const FOOD_CATEGORIES: {
  id: CategoryId;
  label: string;
  shortLabel: string;
}[] = [
  { id: "semua", label: "Semua Kebutuhan Pokok", shortLabel: "Semua" },
  { id: "beras-biji", label: "Beras & Biji-bijian", shortLabel: "Beras & Biji" },
  {
    id: "minyak-gula-gas",
    label: "Minyak, Gula, Tepung & Gas",
    shortLabel: "Minyak, Gula & Gas",
  },
  {
    id: "daging-telur-ikan-susu",
    label: "Daging, Telur, Ikan & Susu",
    shortLabel: "Daging, Ikan & Susu",
  },
  {
    id: "bumbu-sayur-buah-olahan",
    label: "Bumbu, Sayur, Buah & Olahan",
    shortLabel: "Bumbu, Sayur & Buah",
  },
];

export const CATEGORIES = FOOD_CATEGORIES;

export const REGIONS: {
  id: RegionId;
  name: string;
  foodMultiplier: number;
  marketNote: string;
}[] = [
  {
    id: "nasional",
    name: "Nasional (Rata-Rata)",
    foodMultiplier: 1.0,
    marketNote: "Rata-rata pasar tradisional dan ritel modern di Indonesia",
  },
  {
    id: "dki-jakarta",
    name: "DKI Jakarta",
    foodMultiplier: 1.048,
    marketNote: "Pasar Induk Kramat Jati & ritel Jabodetabek",
  },
  {
    id: "jawa-barat",
    name: "Jawa Barat",
    foodMultiplier: 0.985,
    marketNote: "Sentra distribusi Bandung, Bekasi, dan Karawang",
  },
  {
    id: "jawa-tengah",
    name: "Jawa Tengah",
    foodMultiplier: 0.945,
    marketNote: "Sentra produksi pangan Semarang, Solo, dan Brebes",
  },
  {
    id: "jawa-timur",
    name: "Jawa Timur",
    foodMultiplier: 0.938,
    marketNote: "Lumbung pangan Surabaya, Malang, dan Kediri",
  },
  {
    id: "sumatera-utara",
    name: "Sumatera Utara",
    foodMultiplier: 1.055,
    marketNote: "Medan & Deli Serdang; dipengaruhi ongkos logistik antar-pulau",
  },
  {
    id: "sulawesi-selatan",
    name: "Sulawesi Selatan",
    foodMultiplier: 0.992,
    marketNote: "Makassar & sentra beras Pinrang-Sidrap",
  },
];

export const TIMEFRAMES: { id: TimeframeId; label: string; description: string }[] = [
  { id: "7H", label: "7 Hari", description: "Tren 7 Hari Terakhir" },
  { id: "30H", label: "30 Hari", description: "Tren 30 Hari Terakhir" },
  { id: "6B", label: "6 Bulan", description: "Tren 6 Bulan Terakhir" },
  { id: "1T", label: "1 Tahun", description: "Tren 1 Tahun Terakhir" },
  { id: "3T", label: "3 Tahun", description: "Tren 2024–2026" },
];

export const UPDATE_INTERVAL_OPTIONS: {
  id: UpdateIntervalMode;
  label: string;
  shortLabel: string;
  badge: string;
  intervalMs: number | null;
  description: string;
}[] = [
  {
    id: "1s",
    label: "1 Detik (Live)",
    shortLabel: "1s",
    badge: "LIVE • 1s",
    intervalMs: 1000,
    description: "Pembaruan langsung tiap 1 detik",
  },
  {
    id: "5s",
    label: "5 Detik (Live)",
    shortLabel: "5s",
    badge: "LIVE • 5s",
    intervalMs: 5000,
    description: "Pembaruan langsung tiap 5 detik",
  },
  {
    id: "1m",
    label: "1 Menit",
    shortLabel: "1m",
    badge: "AUTO • 1m",
    intervalMs: 60000,
    description: "Pembaruan otomatis tiap 1 menit",
  },
  {
    id: "manual",
    label: "Manual",
    shortLabel: "Manual",
    badge: "MANUAL",
    intervalMs: null,
    description: "Pembaruan hanya saat tombol Segarkan ditekan",
  },
];

export const FOOD_INTERVAL_OPTIONS: {
  id: FoodIntervalMode;
  shortLabel: string;
  label: string;
  badge: string;
  intervalMs: number | null;
  description: string;
}[] = [
  {
    id: "off",
    shortLabel: "Off",
    label: "Off (Tetap)",
    badge: "OFF • Harian Tetap",
    intervalMs: null,
    description: "Harga kebutuhan pangan mengikuti acuan harian tetap",
  },
  {
    id: "1d",
    shortLabel: "1d",
    label: "Per Detik",
    badge: "LIVE • Per Detik",
    intervalMs: 1000,
    description: "Pembaruan harga pangan tiap 1 detik",
  },
  {
    id: "1m",
    shortLabel: "1m",
    label: "Per Menit",
    badge: "AUTO • Per Menit",
    intervalMs: 60000,
    description: "Pembaruan harga pangan tiap 1 menit",
  },
  {
    id: "1j",
    shortLabel: "1j",
    label: "Per Jam",
    badge: "AUTO • Per Jam",
    intervalMs: 3600000,
    description: "Pembaruan harga pangan tiap 1 jam",
  },
];

export const MONTH_LABELS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];
