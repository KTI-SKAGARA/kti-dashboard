export type JenisKegiatan =
  | "perkenalan"
  | "materi"
  | "praktek"
  | "ujian"
  | "libur"
  | "lainnya";

export const JENIS_KEGIATAN_OPTIONS: {
  value: JenisKegiatan;
  label: string;
  idle: string;
  active: string;
  dot: string;
}[] = [
  {
    value: "perkenalan",
    label: "Perkenalan",
    idle: "border-info/30 bg-info/5 text-info",
    active: "border-info bg-info/15 text-info",
    dot: "bg-info",
  },
  {
    value: "materi",
    label: "Materi",
    idle: "border-border bg-surface-2/60 text-foreground",
    active: "border-foreground bg-foreground/10 text-foreground",
    dot: "bg-foreground",
  },
  {
    value: "praktek",
    label: "Praktek",
    idle: "border-present/30 bg-present/5 text-present",
    active: "border-present bg-present/15 text-present",
    dot: "bg-present",
  },
  {
    value: "ujian",
    label: "Ujian",
    idle: "border-warn/30 bg-warn/5 text-warn",
    active: "border-warn bg-warn/15 text-warn",
    dot: "bg-warn",
  },
  {
    value: "libur",
    label: "Libur",
    idle: "border-border bg-transparent text-muted",
    active: "border-muted bg-muted/10 text-muted",
    dot: "bg-muted",
  },
  {
    value: "lainnya",
    label: "Lainnya",
    idle: "border-accent/40 bg-accent/5 text-accent",
    active: "border-accent bg-accent/15 text-accent",
    dot: "bg-accent",
  },
];

export interface Kegiatan {
  id: string;
  tanggal: string; // DD/MM/YYYY
  judul: string;
  deskripsi: string;
  jenis: JenisKegiatan;
}

/**
 * Get REQUIRED meeting dates from kegiatan data.
 * Only Saturday non-libur dates count as required meetings.
 * Non-Saturday kegiatan are optional (attendance recorded but absence not penalized).
 * Returns a Set of DD/MM/YYYY strings.
 */
export function getMeetingDates(kegiatanList: Kegiatan[]): Set<string> {
  const dates = new Set<string>();
  for (const k of kegiatanList) {
    if (k.jenis === "libur") continue;
    // Parse DD/MM/YYYY to check day of week
    const [d, m, y] = k.tanggal.split("/").map(Number);
    const dayOfWeek = new Date(y, m - 1, d).getDay(); // 0=Min, 6=Sab
    if (dayOfWeek === 6) {
      dates.add(k.tanggal);
    }
  }
  return dates;
}

/**
 * Get ALL non-libur kegiatan dates (for display, not for absence calculation).
 * Includes both Saturday (required) and non-Saturday (optional) kegiatan.
 */
export function getAllKegiatanDates(kegiatanList: Kegiatan[]): Set<string> {
  const dates = new Set<string>();
  for (const k of kegiatanList) {
    if (k.jenis !== "libur") {
      dates.add(k.tanggal);
    }
  }
  return dates;
}

/**
 * Get libur (holiday) dates from kegiatan data.
 * Returns a Set of DD/MM/YYYY strings.
 */
export function getLiburDates(kegiatanList: Kegiatan[]): Set<string> {
  const dates = new Set<string>();
  for (const k of kegiatanList) {
    if (k.jenis === "libur") {
      dates.add(k.tanggal);
    }
  }
  return dates;
}
