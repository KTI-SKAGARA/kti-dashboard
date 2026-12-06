import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format a number as Indonesian Rupiah currency.
 * e.g. 5000 -> "Rp 5.000"
 */
export function formatRupiah(amount: number): string {
  return `Rp ${amount.toLocaleString("id-ID")}`;
}

/**
 * Get today's date formatted as DD/MM/YYYY.
 */
export function getTodayFormatted(): string {
  const now = new Date();
  const day = String(now.getDate()).padStart(2, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const year = now.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Get today's date as ISO string YYYY-MM-DD (for <input type="date">).
 */
export function getTodayISO(): string {
  const now = new Date();
  const day = String(now.getDate()).padStart(2, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const year = now.getFullYear();
  return `${year}-${month}-${day}`;
}

/**
 * Convert ISO date YYYY-MM-DD to DD/MM/YYYY.
 */
export function parseISOTanggal(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

/**
 * Derive bulanTahun (MM-YYYY) from a DD/MM/YYYY date string.
 */
export function getBulanTahunFromDate(tanggal: string): string {
  const parts = tanggal.split("/");
  if (parts.length === 3) {
    return `${parts[1]}-${parts[2]}`;
  }
  return getCurrentBulanTahun();
}

/**
 * Get current month-year formatted as MM-YYYY.
 */
export function getCurrentBulanTahun(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const year = now.getFullYear();
  return `${month}-${year}`;
}

/**
 * Normalize a student name: rapikan spasi ganda + trim + uppercase.
 * Penting: Google Sheets sering memuat spasi ganda di tengah nama
 * ("MUHAMMAD FATHAN  ATHAYA") yang membuat satu siswa terhitung dua orang
 * di rekap. Ratakan menjadi satu spasi.
 */
export function normalizeName(nama: string): string {
  return nama.trim().replace(/\s+/g, " ").toUpperCase();
}

/**
 * Normalize a class label: uppercase + collapse duplicate spaces,
 * tanpa validasi kaku terhadap daftar kelas (DATA_MODEL 3.2)
 * agar tidak memblokir kelas baru gen mendatang.
 */
export function normalizeKelas(kelas: string): string {
  return kelas.trim().replace(/\s+/g, " ").toUpperCase();
}

/**
 * Mask a full name for display on public-facing pages (privacy).
 * e.g. "MUHAMMAD RIZKY PRATAMA" -> "MUHAMMAD P." / "AHMAD" -> "A***"
 */
export function maskNama(nama: string): string {
  const parts = normalizeName(nama).split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "—";
  if (parts.length === 1) {
    return parts[0].length > 2 ? `${parts[0][0]}***` : parts[0];
  }
  const first = parts[0];
  const lastInitial = parts[parts.length - 1][0];
  return `${first} ${lastInitial}.`;
}

/**
 * Convert MM-YYYY to a human-readable month name in Indonesian.
 * e.g. "07-2026" -> "Juli 2026"
 */
export function formatBulanTahun(bulanTahun: string): string {
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
  ];
  const [month, year] = bulanTahun.split("-");
  const monthIndex = parseInt(month, 10) - 1;
  if (monthIndex >= 0 && monthIndex < 12) {
    return `${months[monthIndex]} ${year}`;
  }
  return bulanTahun;
}

/**
 * Format DD/MM/YYYY to Indonesian readable date.
 * e.g. "15/08/2026" -> "15 Agustus 2026"
 */
export function formatTanggalIndo(tanggal: string, short = false): string {
  const parts = tanggal.split("/");
  if (parts.length !== 3) return tanggal;
  const [d, m, y] = parts;
  const monthNames = short
    ? ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
    : [
        "Januari", "Februari", "Maret", "April", "Mei", "Juni",
        "Juli", "Agustus", "September", "Oktober", "November", "Desember",
      ];
  const mIdx = parseInt(m, 10) - 1;
  if (mIdx >= 0 && mIdx < 12) {
    return `${parseInt(d, 10)} ${monthNames[mIdx]} ${y}`;
  }
  return tanggal;
}

/**
 * Convert DD/MM/YYYY to ISO date YYYY-MM-DD (for <input type="date">).
 */
export function formatTanggalToISO(tanggal: string): string {
  const parts = tanggal.split("/");
  if (parts.length !== 3) return "";
  const [d, m, y] = parts;
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

/**
 * Convert a DD/MM/YYYY string into a sortable/comparable number (YYYYMMDD).
 * Returns NaN for invalid input so range comparisons fail safely.
 */
export function tanggalToNumber(tanggal: string): number {
  const [d, m, y] = tanggal.split("/").map(Number);
  if (!d || !m || !y) return NaN;
  return y * 10000 + m * 100 + d;
}

/**
 * Distinct badge color theme per Generation/Angkatan.
 */
const GEN_COLOR_PALETTES = [
  // Warna identitas angkatan: versi pudar dari tinta, bukan pelangi Tailwind.
  {
    gen: "10",
    badge: "border-[#16213B]/25 bg-[#16213B]/10 text-[#16213B]",
    cardSelected: "border-[#16213B] bg-[#16213B] text-[#F7F3E9]",
    dot: "bg-[#16213B]",
  },
  {
    gen: "11",
    badge: "border-[#55643B]/25 bg-[#55643B]/10 text-[#55643B]",
    cardSelected: "border-[#55643B] bg-[#55643B] text-[#F7F3E9]",
    dot: "bg-[#55643B]",
  },
  {
    gen: "12",
    badge: "border-[#9C5A38]/25 bg-[#9C5A38]/10 text-[#9C5A38]",
    cardSelected: "border-[#9C5A38] bg-[#9C5A38] text-[#F7F3E9]",
    dot: "bg-[#9C5A38]",
  },
  {
    gen: "13",
    badge: "border-[#8A6A2F]/25 bg-[#8A6A2F]/10 text-[#8A6A2F]",
    cardSelected: "border-[#8A6A2F] bg-[#8A6A2F] text-[#F7F3E9]",
    dot: "bg-[#8A6A2F]",
  },
  {
    gen: "14",
    badge: "border-[#6A4258]/25 bg-[#6A4258]/10 text-[#6A4258]",
    cardSelected: "border-[#6A4258] bg-[#6A4258] text-[#F7F3E9]",
    dot: "bg-[#6A4258]",
  },
  {
    gen: "15",
    badge: "border-[#35605B]/25 bg-[#35605B]/10 text-[#35605B]",
    cardSelected: "border-[#35605B] bg-[#35605B] text-[#F7F3E9]",
    dot: "bg-[#35605B]",
  },
  {
    gen: "16",
    badge: "border-[#7C4034]/25 bg-[#7C4034]/10 text-[#7C4034]",
    cardSelected: "border-[#7C4034] bg-[#7C4034] text-[#F7F3E9]",
    dot: "bg-[#7C4034]",
  },
];

export function getGenBadgeColor(gen: string): string {
  const match = GEN_COLOR_PALETTES.find((p) => p.gen === gen);
  if (match) return match.badge;
  const num = parseInt(gen, 10);
  if (!isNaN(num)) {
    const idx = Math.abs(num) % GEN_COLOR_PALETTES.length;
    return GEN_COLOR_PALETTES[idx].badge;
  }
  return "border-accent/40 bg-accent/15 text-accent";
}

export function getGenCardSelectedStyle(gen: string): string {
  const match = GEN_COLOR_PALETTES.find((p) => p.gen === gen);
  if (match) return match.cardSelected;
  const num = parseInt(gen, 10);
  if (!isNaN(num)) {
    const idx = Math.abs(num) % GEN_COLOR_PALETTES.length;
    return GEN_COLOR_PALETTES[idx].cardSelected;
  }
  return "border-accent bg-accent/10 text-accent";
}

// ---------------------------------------------------------------------------
// Status badge colors (shared across all components)
// ---------------------------------------------------------------------------

export const STATUS_BADGE_CLASSES: Record<string, string> = {
  Hadir: "bg-present/15 text-present",
  Sakit: "bg-warn/15 text-warn",
  Izin: "bg-accent/15 text-accent",
  Alfa: "bg-danger/15 text-danger",
};

export const STATUS_DOT_CLASSES: Record<string, string> = {
  Hadir: "bg-present",
  Sakit: "bg-warn",
  Izin: "bg-accent",
  Alfa: "bg-danger",
};

export const STATUS_PROGRESS_CLASSES: Record<string, string> = {
  Hadir: "bg-present",
  Sakit: "bg-warn",
  Izin: "bg-accent",
  Alfa: "bg-danger",
};

export function getStatusBadgeClass(status: string): string {
  return STATUS_BADGE_CLASSES[status] || "bg-border text-muted";
}

export function getStatusDotClass(status: string): string {
  return STATUS_DOT_CLASSES[status] || "bg-border";
}

export function getStatusProgressClass(status: string): string {
  return STATUS_PROGRESS_CLASSES[status] || "bg-border";
}
