import {
  formatLocalDateTimeWithTz,
  formatLocalHHmmss,
  getLocalTimezoneLabel,
} from "@/lib/time/local-clock";

export function formatRupiah(value: number, compact = false): string {
  if (compact) {
    if (Math.abs(value) >= 1_000_000) {
      return `Rp ${(value / 1_000_000).toLocaleString("id-ID", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 2,
      })} jt`;
    }
    if (Math.abs(value) >= 1_000) {
      return `Rp ${(value / 1_000).toLocaleString("id-ID", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
      })} rb`;
    }
  }
  return `Rp ${Math.round(value).toLocaleString("id-ID")}`;
}

export function formatSignedRupiah(value: number): string {
  const rounded = Math.round(value);
  if (rounded === 0) return "Rp0";
  const sign = rounded > 0 ? "+" : "-";
  return `${sign}Rp${Math.abs(rounded).toLocaleString("id-ID")}`;
}

export function formatPlainDiffLabel(
  nominalDiff: number,
  periodLabel: "kemarin" | "bulan lalu" | "tahun lalu"
): string {
  const abs = Math.round(Math.abs(nominalDiff));
  if (abs < 25) {
    return `Stabil vs ${periodLabel}`;
  }
  const verb = nominalDiff > 0 ? "Naik" : "Turun";
  return `${verb} Rp${abs.toLocaleString("id-ID")} dari ${periodLabel}`;
}

export function formatSignedPct(value: number, decimals = 1): string {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(value * factor) / factor;
  if (Math.abs(rounded) < Math.pow(10, -(decimals + 1)) * 5) {
    return `${(0).toLocaleString("id-ID", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })}%`;
  }
  const sign = rounded > 0 ? "+" : "-";
  return `${sign}${Math.abs(rounded).toLocaleString("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

export function formatUsd(value: number, decimals = 2): string {
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatTimestampWIB(isoString: string): string {
  const ms = Date.parse(isoString);
  if (Number.isNaN(ms)) return isoString;
  return formatLocalDateTimeWithTz(ms);
}

export function formatTimeOnlyWIB(isoString: string): string {
  const ms = Date.parse(isoString);
  if (Number.isNaN(ms)) return isoString;
  const d = new Date(ms);
  return `${formatLocalHHmmss(ms)} ${getLocalTimezoneLabel(d)}`;
}

export function formatShortDateID(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const months = [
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
  return `${String(d).padStart(2, "0")} ${months[m - 1]} ${y}`;
}
