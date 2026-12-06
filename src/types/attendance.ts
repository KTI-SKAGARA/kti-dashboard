// TypeScript types for KTI SKAGARA Attendance & Cash Management

// ---- Auth Roles ----

export type Role = "owner" | "admin" | "viewer";

// ---- Student Profile ----

export interface StudentProfile {
  id: string;
  nama: string;
  gen: string;
  kelas: string;
  created_at: string;
  updated_at: string;
}

// ---- Gen (generation = intake batch) ----

export type Gen = string; // e.g. "10", "11", "12", "13", ...
export type FilterGen = Gen | "semua";

export interface GenConfig {
  gen: Gen;
  status: "aktif" | "lulus";
}

// ---- Attendance ----

export type StatusAbsen = "Hadir" | "Sakit" | "Izin" | "Alfa";

export const STATUS_ABSEN_OPTIONS: StatusAbsen[] = [
  "Hadir",
  "Sakit",
  "Izin",
  "Alfa",
];

// ---- Classes (with Roman numeral prefixes, 39 official SKAGARA classes) ----

export const SKAGARA_CLASSES = [
  // Kelas X (Angkatan 10)
  "X AKL 1",
  "X AKL 2",
  "X AKL 3",
  "X AKL 4",
  "X MPLB 1",
  "X MPLB 2",
  "X PM 1",
  "X PM 2",
  "X DKV 1",
  "X DKV 2",
  "X TJKT 1",
  "X TJKT 2",
  "X BROADFIL",
  // Kelas XI (Angkatan 11)
  "XI AK 1",
  "XI AK 2",
  "XI AK 3",
  "XI AK 4",
  "XI MP 1",
  "XI MP 2",
  "XI PM 1",
  "XI PM 2",
  "XI DKV 1",
  "XI DKV 2",
  "XI TKJ 1",
  "XI TKJ 2",
  "XI PSPT",
  // Kelas XII (Angkatan 12)
  "XII AK 1",
  "XII AK 2",
  "XII AK 3",
  "XII AK 4",
  "XII MP 1",
  "XII MP 2",
  "XII PM 1",
  "XII PM 2",
  "XII DKV 1",
  "XII DKV 2",
  "XII TKJ 1",
  "XII TKJ 2",
  "XII PSPT",
] as const;

// ---- Constants ----

export const KAS_RUTIN_DEFAULT = 2000;

export const MOCK_GENS: Gen[] = ["10", "11", "12"];

// ---- Sheet helpers ----

export const CONFIG_TAB = "CONFIG";

export function getGenTabName(gen: Gen): string {
  return `GEN ${gen}`;
}

// ---- Interfaces ----

export interface AttendanceRecord {
  tanggal: string; // DD/MM/YYYY
  nama: string;
  kelas: string; // e.g. "X AKL 1", "XI TKJ 2"
  statusAbsen: StatusAbsen;
  nominalKas: number;
  bulanTahun: string; // MM-YYYY
  rowId?: string; // stable ID (kolom Row_ID di sheet), dipakai untuk semua operasi edit/delete
}

/** Record + konteks gen asal + ID stabil. Dipakai semua halaman & komponen (pengganti pola `_rawIdx` lokal). */
export interface TaggedRecord extends AttendanceRecord {
  _gen: Gen;
  _rowId: string;
}

export interface StudentOption {
  nama: string;
  kelas: string;
}

export interface FilterState {
  gen: FilterGen;
  kelas: string; // "" means all
  bulan: string; // "" means all (format: MM-YYYY)
  tanggalFrom: string; // "" means all (format ISO YYYY-MM-DD)
  tanggalTo: string; // "" means all (format ISO YYYY-MM-DD)
  status: StatusAbsen | ""; // "" means all
  search: string;
}

export interface FilterOptions {
  kelasList: string[];
  bulanList: string[];
  tanggalList: string[];
}

export interface ClassSummary {
  kelas: string;
  totalKas: number;
  totalRecords: number;
  hadirCount: number;
}

export interface DashboardStats {
  totalRecords: number;
  totalKas: number;
  hadirCount: number;
  sakitCount: number;
  izinCount: number;
  alfaCount: number;
  attendanceRate: number; // 0 - 100%
  avgKasPerStudent: number;
  classSummaries: ClassSummary[];
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

// ---- Data health (read-only audit of the sheet) ----

/** Satu temuan kualitas data. Semua read-only — tidak ada aksi tulis. */
export interface DataHealthItem {
  gen: Gen;
  tanggal: string;
  nama: string;
  kelas: string;
  detail: string;
}

export interface DataHealthGroup {
  key: "duplicates" | "kasAnomalies" | "unknownClasses" | "missingRowId";
  label: string;
  description: string;
  count: number;
  items: DataHealthItem[]; // sampel, maksimal 12
}

export interface DataHealthStale {
  gen: Gen;
  lastTanggal: string; // DD/MM/YYYY
  daysSince: number;
}

export interface DataHealthReport {
  totalRecords: number;
  totalStudents: number;
  hasIssues: boolean;
  groups: DataHealthGroup[];
  stale: DataHealthStale[];
}
