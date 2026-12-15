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
  { id: "semua", label: "Semua Komoditas & Energi", shortLabel: "Semua" },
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
  {
    id: "bbm-oli-energi",
    label: "BBM, Oli & Energi Global",
    shortLabel: "BBM, Oli & Energi",
  },
  {
    id: "harian-lainnya",
    label: "Kebutuhan Harian & Material",
    shortLabel: "Harian & Lainnya",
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
    marketNote: "Rata-rata pasar tradisional dan ritel modern dari Sabang sampai Merauke",
  },
  // Sumatra (10 Provinsi)
  {
    id: "aceh",
    name: "Aceh",
    foodMultiplier: 1.038,
    marketNote: "Banda Aceh & Sabang; dipengaruhi pasokan lintas barat Sumatra",
  },
  {
    id: "sumatera-utara",
    name: "Sumatera Utara",
    foodMultiplier: 1.032,
    marketNote: "Medan, Deli Serdang & sentra hortikultura Karo",
  },
  {
    id: "sumatera-barat",
    name: "Sumatera Barat",
    foodMultiplier: 1.024,
    marketNote: "Padang, Bukittinggi & sentra cabai-beras Solok",
  },
  {
    id: "riau",
    name: "Riau",
    foodMultiplier: 1.045,
    marketNote: "Pekanbaru & Dumai; bergantung distribusi antar-provinsi",
  },
  {
    id: "kepulauan-riau",
    name: "Kepulauan Riau",
    foodMultiplier: 1.078,
    marketNote: "Batam, Tanjungpinang & kepulauan; dipengaruhi angkutan laut",
  },
  {
    id: "jambi",
    name: "Jambi",
    foodMultiplier: 1.018,
    marketNote: "Pasar Angso Duo Jambi & jalur distribusi Lintas Tengah",
  },
  {
    id: "sumatera-selatan",
    name: "Sumatera Selatan",
    foodMultiplier: 1.008,
    marketNote: "Palembang & sentra pangan Banyuasin-OKU",
  },
  {
    id: "kepulauan-bangka-belitung",
    name: "Kepulauan Bangka Belitung",
    foodMultiplier: 1.068,
    marketNote: "Pangkalpinang & Belitung; dipengaruhi penyeberangan logistik",
  },
  {
    id: "bengkulu",
    name: "Bengkulu",
    foodMultiplier: 1.022,
    marketNote: "Pasar Panorama Bengkulu & pasokan pegunungan Bukit Barisan",
  },
  {
    id: "lampung",
    name: "Lampung",
    foodMultiplier: 0.968,
    marketNote: "Bandar Lampung & sentra jagung-beras Lampung Tengah",
  },
  // Jawa (6 Provinsi)
  {
    id: "dki-jakarta",
    name: "DKI Jakarta",
    foodMultiplier: 1.048,
    marketNote: "Pasar Induk Kramat Jati & ritel modern Jabodetabek",
  },
  {
    id: "banten",
    name: "Banten",
    foodMultiplier: 1.012,
    marketNote: "Tangerang, Serang & jalur pasok Pelabuhan Merak",
  },
  {
    id: "jawa-barat",
    name: "Jawa Barat",
    foodMultiplier: 0.985,
    marketNote: "Sentra distribusi Bandung, Bekasi, dan lumbung Karawang",
  },
  {
    id: "jawa-tengah",
    name: "Jawa Tengah",
    foodMultiplier: 0.945,
    marketNote: "Sentra produksi pangan Semarang, Solo, dan Brebes",
  },
  {
    id: "di-yogyakarta",
    name: "DI Yogyakarta",
    foodMultiplier: 0.952,
    marketNote: "Pasar Beringharjo Yogyakarta, Sleman, dan Bantul",
  },
  {
    id: "jawa-timur",
    name: "Jawa Timur",
    foodMultiplier: 0.938,
    marketNote: "Lumbung pangan Surabaya, Malang, dan Kediri",
  },
  // Bali & Nusa Tenggara (3 Provinsi)
  {
    id: "bali",
    name: "Bali",
    foodMultiplier: 1.015,
    marketNote: "Denpasar & Badung; pasokan Jawa Timur via Gilimanuk",
  },
  {
    id: "nusa-tenggara-barat",
    name: "Nusa Tenggara Barat",
    foodMultiplier: 0.988,
    marketNote: "Mataram & sentra jagung-padi Pulau Sumbawa-Lombok",
  },
  {
    id: "nusa-tenggara-timur",
    name: "Nusa Tenggara Timur",
    foodMultiplier: 1.062,
    marketNote: "Kupang, Flores & Sumba; dipengaruhi distribusi kepulauan",
  },
  // Kalimantan (5 Provinsi)
  {
    id: "kalimantan-barat",
    name: "Kalimantan Barat",
    foodMultiplier: 1.056,
    marketNote: "Pontianak & Singkawang; logistik pelabuhan Dwikora",
  },
  {
    id: "kalimantan-tengah",
    name: "Kalimantan Tengah",
    foodMultiplier: 1.064,
    marketNote: "Palangka Raya & Sampit; distribusi jalur sungai-darat",
  },
  {
    id: "kalimantan-selatan",
    name: "Kalimantan Selatan",
    foodMultiplier: 1.042,
    marketNote: "Banjarmasin & sentra beras rawa Banjar",
  },
  {
    id: "kalimantan-timur",
    name: "Kalimantan Timur",
    foodMultiplier: 1.088,
    marketNote: "Samarinda, Balikpapan & penyangga kawasan IKN",
  },
  {
    id: "kalimantan-utara",
    name: "Kalimantan Utara",
    foodMultiplier: 1.115,
    marketNote: "Tarakan & Bulungan; dipengaruhi rantai pasok perbatasan",
  },
  // Sulawesi (6 Provinsi)
  {
    id: "sulawesi-utara",
    name: "Sulawesi Utara",
    foodMultiplier: 1.065,
    marketNote: "Manado & Bitung; permintaan bumbu & ikan laut tinggi",
  },
  {
    id: "gorontalo",
    name: "Gorontalo",
    foodMultiplier: 1.035,
    marketNote: "Kota Gorontalo & sentra jagung nasional",
  },
  {
    id: "sulawesi-tengah",
    name: "Sulawesi Tengah",
    foodMultiplier: 1.032,
    marketNote: "Palu & Donggala; koridor logistik Teluk Palu",
  },
  {
    id: "sulawesi-barat",
    name: "Sulawesi Barat",
    foodMultiplier: 1.012,
    marketNote: "Mamuju & Polewali Mandar; pasokan lintas Sulawesi",
  },
  {
    id: "sulawesi-selatan",
    name: "Sulawesi Selatan",
    foodMultiplier: 0.978,
    marketNote: "Makassar & lumbung beras Pinrang-Sidrap",
  },
  {
    id: "sulawesi-tenggara",
    name: "Sulawesi Tenggara",
    foodMultiplier: 1.044,
    marketNote: "Kendari & Baubau; distribusi laut Laut Banda",
  },
  // Maluku (2 Provinsi)
  {
    id: "maluku",
    name: "Maluku",
    foodMultiplier: 1.135,
    marketNote: "Ambon & Kepulauan; bergantung tol laut dari Makassar/Surabaya",
  },
  {
    id: "maluku-utara",
    name: "Maluku Utara",
    foodMultiplier: 1.148,
    marketNote: "Ternate & Sofifi; biaya angkutan laut antar-pulau",
  },
  // Papua (6 Provinsi)
  {
    id: "papua",
    name: "Papua",
    foodMultiplier: 1.195,
    marketNote: "Jayapura & Biak; rantai pasok pelabuhan utama Pasifik",
  },
  {
    id: "papua-barat",
    name: "Papua Barat",
    foodMultiplier: 1.185,
    marketNote: "Manokwari & Teluk Bintuni; distribusi laut-udara",
  },
  {
    id: "papua-barat-daya",
    name: "Papua Barat Daya",
    foodMultiplier: 1.19,
    marketNote: "Sorong & Raja Ampat; gerbang logistik kepala burung Papua",
  },
  {
    id: "papua-selatan",
    name: "Papua Selatan",
    foodMultiplier: 1.225,
    marketNote: "Merauke & pesisir selatan; sentra padi lokal & logistik timur",
  },
  {
    id: "papua-tengah",
    name: "Papua Tengah",
    foodMultiplier: 1.245,
    marketNote: "Nabire & Mimika; dipengaruhi logistik laut dan kargo udara",
  },
  {
    id: "papua-pegunungan",
    name: "Papua Pegunungan",
    foodMultiplier: 1.285,
    marketNote: "Wamena & Jayawijaya; distribusi kargo udara pegunungan tengah",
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
    badge: "REKAP • Harian & Berkala",
    intervalMs: null,
    description: "Mengikuti rekap harian pangan/BBM & revalidasi feed minyak dunia otomatis",
  },
  {
    id: "1d",
    shortLabel: "1d",
    label: "Per Detik",
    badge: "SYNC • 1 Detik",
    intervalMs: 1000,
    description: "Cek pembaruan sumber data tiap 1 detik secara faktual tanpa simulasi acak",
  },
  {
    id: "1m",
    shortLabel: "1m",
    label: "Per Menit",
    badge: "SYNC • 1 Menit",
    intervalMs: 60000,
    description: "Cek pembaruan sumber data tiap 1 menit secara faktual",
  },
  {
    id: "1j",
    shortLabel: "1j",
    label: "Per Jam",
    badge: "SYNC • 1 Jam",
    intervalMs: 3600000,
    description: "Cek pembaruan sumber data tiap 1 jam secara faktual",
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
