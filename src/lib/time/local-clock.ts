const MONTHS_SHORT_ID = [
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

/**
 * Mengembalikan label zona waktu yang akurat untuk perangkat pengguna:
 * WIB (UTC+7 Indonesia), WITA (UTC+8 Indonesia), WIT (UTC+9 Indonesia),
 * atau singkatan/offset zona waktu lokal bila diakses dari luar negeri.
 */
export function getLocalTimezoneLabel(dateInput: Date = new Date()): string {
  const tzName =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : "";
  const offsetMin = -dateInput.getTimezoneOffset();

  if (
    offsetMin === 420 &&
    (!tzName ||
      tzName === "Asia/Jakarta" ||
      tzName === "Asia/Pontianak" ||
      tzName === "Asia/Bangkok")
  ) {
    if (tzName === "Asia/Bangkok") return "ICT (UTC+7)";
    return "WIB";
  }
  if (
    offsetMin === 480 &&
    (tzName === "Asia/Makassar" || tzName === "Asia/Ujung_Pandang")
  ) {
    return "WITA";
  }
  if (offsetMin === 540 && tzName === "Asia/Jayapura") {
    return "WIT";
  }

  // Fallback untuk zona waktu Indonesia berdasarkan offset standar
  if (tzName.startsWith("Asia/")) {
    if (tzName.includes("Jakarta") || tzName.includes("Pontianak")) return "WIB";
    if (tzName.includes("Makassar") || tzName.includes("Ujung_Pandang")) return "WITA";
    if (tzName.includes("Jayapura")) return "WIT";
  }

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZoneName: "short",
    }).formatToParts(dateInput);
    const tzPart = parts.find((p) => p.type === "timeZoneName")?.value;
    if (tzPart) return tzPart;
  } catch {
    // Abaikan jika Intl tidak mendukung formatToParts
  }

  const sign = offsetMin >= 0 ? "+" : "-";
  const absHrs = Math.floor(Math.abs(offsetMin) / 60);
  const absMins = Math.abs(offsetMin) % 60;
  return absMins === 0
    ? `UTC${sign}${absHrs}`
    : `UTC${sign}${absHrs}:${String(absMins).padStart(2, "0")}`;
}

export function formatLocalHHmm(timestampMs: number): string {
  const d = new Date(timestampMs);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function formatLocalHHmmss(timestampMs: number): string {
  const d = new Date(timestampMs);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

export function formatLocalShortDate(timestampMs: number): string {
  const d = new Date(timestampMs);
  const day = String(d.getDate()).padStart(2, "0");
  const mon = MONTHS_SHORT_ID[d.getMonth()] ?? "Des";
  return `${day} ${mon}`;
}

export function formatLocalDateTimeWithTz(timestampMs: number): string {
  const d = new Date(timestampMs);
  const day = String(d.getDate()).padStart(2, "0");
  const mon = MONTHS_SHORT_ID[d.getMonth()] ?? "Des";
  const yr = d.getFullYear();
  const hhmm = formatLocalHHmm(timestampMs);
  const tz = getLocalTimezoneLabel(d);
  return `${day} ${mon} ${yr} • ${hhmm} ${tz}`;
}

export function formatLocalTimeBadge(isoOrMs: string | number): string {
  const ms = typeof isoOrMs === "number" ? isoOrMs : Date.parse(isoOrMs);
  if (Number.isNaN(ms)) return String(isoOrMs);
  const d = new Date(ms);
  return `${formatLocalHHmmss(ms)} ${getLocalTimezoneLabel(d)}`;
}
