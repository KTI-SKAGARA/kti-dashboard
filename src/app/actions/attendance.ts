"use server";

import {
  type Gen,
  type GenConfig,
  type AttendanceRecord,
  type TaggedRecord,
  type StatusAbsen,
  type FilterOptions,
  type DashboardStats,
  type StudentOption,
  type ApiResponse,
  type DataHealthGroup,
  type DataHealthItem,
  type DataHealthReport,
  type DataHealthStale,
  STATUS_ABSEN_OPTIONS,
  SKAGARA_CLASSES,
  KAS_RUTIN_DEFAULT,
} from "@/types/attendance";
import {
  fetchRecords,
  queryRecords,
  appendRecord,
  appendRecords,
  deleteRecord,
  deleteRecordsBatch,
  updateRecord,
  moveRecordsBatch,
  getGenConfig,
  ensureGenTab,
  markGenLulus,
  isGoogleSheetsConfigured,
} from "@/lib/google-sheets";
import { formatRupiah, getBulanTahunFromDate, normalizeKelas, normalizeName, tanggalToNumber } from "@/lib/utils";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin as requireAdminBase, requireOwner as requireOwnerBase } from "@/lib/supabase/auth-helpers";

// ---------------------------------------------------------------------------
// Helper: cek apakah user adalah admin (untuk write actions)
// ---------------------------------------------------------------------------

async function requireAdmin(): Promise<{ ok: boolean; error?: string }> {
  const result = await requireAdminBase();
  return { ok: result.ok, error: result.error };
}

/**
 * Hapus data & ubah struktur (angkatan) hanya untuk owner.
 * Admin tetap bisa input dan edit catatan harian.
 */
async function requireOwner(): Promise<{ ok: boolean; error?: string }> {
  const result = await requireOwnerBase();
  return { ok: result.ok, error: result.error };
}

// ---------------------------------------------------------------------------
// Read: status konfigurasi aplikasi (mock mode indicator, PRD §4.7)
// ---------------------------------------------------------------------------

export async function getAppConfig(): Promise<
  ApiResponse<{ mockMode: boolean }>
> {
  try {
    return { success: true, data: { mockMode: !isGoogleSheetsConfigured() } };
  } catch {
    return { success: true, data: { mockMode: true } };
  }
}

// ---------------------------------------------------------------------------
// Read: get gen list
// ---------------------------------------------------------------------------

export async function getGenList(): Promise<ApiResponse<GenConfig[]>> {
  try {
    const config = await getGenConfig();
    return { success: true, data: config };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal mengambil daftar gen.",
    };
  }
}

// ---------------------------------------------------------------------------
// Read: get all records for a gen
// ---------------------------------------------------------------------------

export async function getAttendanceRecords(
  gen: Gen
): Promise<ApiResponse<AttendanceRecord[]>> {
  try {
    const records = await fetchRecords(gen);
    return { success: true, data: records };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal mengambil data.",
    };
  }
}

// ---------------------------------------------------------------------------
// Read: query + pagination lintas gen (PRD P2-6)
// Hanya satu halaman yang dikirim ke client; filter/sort di data layer.
// ---------------------------------------------------------------------------

export async function getAttendanceRecordsPage(
  gen: Gen | "semua",
  page: number,
  pageSize: number,
  query?: {
    kelas?: string;
    bulan?: string;
    tanggal?: string;
    tanggalFrom?: string; // DD/MM/YYYY
    tanggalTo?: string; // DD/MM/YYYY
    status?: StatusAbsen;
    search?: string;
  }
): Promise<ApiResponse<{ records: TaggedRecord[]; total: number }>> {
  try {
    let gens: Gen[];
    if (gen === "semua") {
      const config = await getGenConfig();
      gens = config.filter((g) => g.status === "aktif").map((g) => g.gen);
    } else {
      gens = [gen];
    }

    if (gens.length === 0) {
      return { success: true, data: { records: [], total: 0 } };
    }

    const safePage = Math.max(1, Math.floor(page) || 1);
    const safePageSize = Math.max(1, Math.min(500, Math.floor(pageSize) || 20));

    const { records, total } = await queryRecords(gens, query || {}, safePage, safePageSize);

    const tagged: TaggedRecord[] = records.map((r) => ({
      ...r,
      _gen: r._gen,
      _rowId: r.rowId || `tmp-${r._gen}-${r.tanggal}-${r.nama}`,
    }));

    return { success: true, data: { records: tagged, total } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal mengambil data.",
    };
  }
}

// ---------------------------------------------------------------------------
// Read: get unique student list (in UPPERCASE)
// ---------------------------------------------------------------------------

export async function getExistingStudents(
  gen: Gen
): Promise<ApiResponse<StudentOption[]>> {
  try {
    const records = await fetchRecords(gen);
    const studentMap = new Map<string, string>(); // nama -> kelas

    for (const r of records) {
      const upperName = normalizeName(r.nama || "");
      if (upperName && !studentMap.has(upperName)) {
        studentMap.set(upperName, r.kelas);
      }
    }

    // Merge with student_profiles (Supabase) — prefer profile's current class
    try {
      const supabase = await createClient();
      const { data: profiles } = await supabase
        .from("student_profiles")
        .select("nama, kelas")
        .eq("gen", gen);

      if (profiles) {
        for (const p of profiles) {
          const upperName = normalizeName(p.nama || "");
          if (upperName && p.kelas) {
            // Prefer profile class (current class) over record-derived class
            studentMap.set(upperName, p.kelas);
          }
        }
      }
    } catch {
      // student_profiles may not exist yet (migration not run) — fallback to records only
    }

    const students: StudentOption[] = Array.from(studentMap.entries())
      .map(([nama, kelas]) => ({ nama, kelas }))
      .sort((a, b) => a.nama.localeCompare(b.nama, "id"));

    return { success: true, data: students };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Gagal mengambil daftar siswa.",
    };
  }
}

// ---------------------------------------------------------------------------
// Read: get available filter options (classes & months)
// ---------------------------------------------------------------------------

export async function getFilterOptions(
  gen: Gen
): Promise<ApiResponse<FilterOptions>> {
  try {
    const records = await fetchRecords(gen);

    const kelasSet = new Set<string>();
    const bulanSet = new Set<string>();
    const tanggalSet = new Set<string>();

    for (const r of records) {
      if (r.kelas) kelasSet.add(r.kelas);
      if (r.bulanTahun) bulanSet.add(r.bulanTahun);
      if (r.tanggal) tanggalSet.add(r.tanggal);
    }

    const kelasList = Array.from(kelasSet).sort((a, b) =>
      a.localeCompare(b, "id")
    );

    const bulanList = Array.from(bulanSet).sort((a, b) => {
      const [am, ay] = a.split("-").map(Number);
      const [bm, by] = b.split("-").map(Number);
      return ay !== by ? ay - by : am - bm;
    });

    const tanggalList = Array.from(tanggalSet).sort((a, b) => {
      const [ad, am, ay] = a.split("/").map(Number);
      const [bd, bm, by] = b.split("/").map(Number);
      if (ay !== by) return ay - by;
      if (am !== bm) return am - bm;
      return ad - bd;
    });

    return { success: true, data: { kelasList, bulanList, tanggalList } };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Gagal mengambil opsi filter.",
    };
  }
}

// ---------------------------------------------------------------------------
// Read: merged filter options across gens (untuk tab Kehadiran tanpa full fetch)
// ---------------------------------------------------------------------------

export async function getMergedFilterOptions(
  gens: Gen[]
): Promise<ApiResponse<FilterOptions>> {
  try {
    const targetGens = gens.length > 0 ? gens : (await getGenList()).data?.map((g) => g.gen) ?? [];
    const kelasSet = new Set<string>();
    const bulanSet = new Set<string>();
    const tanggalSet = new Set<string>();

    for (const gen of targetGens) {
      const recs = await fetchRecords(gen);
      for (const r of recs) {
        if (r.kelas) kelasSet.add(r.kelas);
        if (r.bulanTahun) bulanSet.add(r.bulanTahun);
        if (r.tanggal) tanggalSet.add(r.tanggal);
      }
    }

    const kelasList = Array.from(kelasSet).sort((a, b) => a.localeCompare(b, "id"));
    const bulanList = Array.from(bulanSet).sort((a, b) => {
      const [am, ay] = a.split("-").map(Number);
      const [bm, by] = b.split("-").map(Number);
      return ay !== by ? ay - by : am - bm;
    });
    const tanggalList = Array.from(tanggalSet).sort((a, b) => {
      const [ad, am, ay] = a.split("/").map(Number);
      const [bd, bm, by] = b.split("/").map(Number);
      if (ay !== by) return ay - by;
      if (am !== bm) return am - bm;
      return ad - bd;
    });

    return { success: true, data: { kelasList, bulanList, tanggalList } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal mengambil opsi filter.",
    };
  }
}

// ---------------------------------------------------------------------------
// Read: get classes available for a specific gen from sheet data
// ---------------------------------------------------------------------------

export async function getGenClasses(
  gen: Gen
): Promise<ApiResponse<string[]>> {
  try {
    const records = await fetchRecords(gen);
    const classSet = new Set<string>();

    for (const r of records) {
      if (r.kelas) classSet.add(r.kelas);
    }

    return {
      success: true,
      data: Array.from(classSet).sort((a, b) => a.localeCompare(b, "id")),
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal mengambil data kelas.",
    };
  }
}

// ---------------------------------------------------------------------------
// Read: audit kualitas data (read-only, memakai cache fetchRecords)
// Tidak pernah menulis ke sheet — hanya melaporkan temuan.
// ---------------------------------------------------------------------------

const HEALTH_SAMPLE_LIMIT = 12;

export async function getDataHealth(
  gens?: Gen[]
): Promise<ApiResponse<DataHealthReport>> {
  try {
    let targetGens: Gen[] = gens && gens.length > 0 ? gens : [];
    if (targetGens.length === 0) {
      const res = await getGenList();
      targetGens = res.data?.map((g) => g.gen) ?? [];
    }

    const dupItems: DataHealthItem[] = [];
    const kasItems: DataHealthItem[] = [];
    const classItems: DataHealthItem[] = [];
    const stale: DataHealthStale[] = [];
    const studentSet = new Set<string>();

    let totalRecords = 0;
    let dupCount = 0;
    let kasCount = 0;
    let classCount = 0;
    let missingRowId = 0;

    for (const gen of targetGens) {
      const records = await fetchRecords(gen);
      totalRecords += records.length;

      const seen = new Map<string, number>();
      let lastNum = -Infinity;

      for (const r of records) {
        const nama = normalizeName(r.nama || "");
        if (!nama) continue;
        studentSet.add(`${gen}|${r.kelas}|${nama}`);

        if (!r.rowId) missingRowId++;

        const n = tanggalToNumber(r.tanggal);
        if (!Number.isNaN(n) && n > lastNum) lastNum = n;

        // duplikat: tanggal + nama + kelas sama dalam satu gen
        const key = `${r.tanggal}|${nama}|${r.kelas}`;
        const prev = seen.get(key) ?? 0;
        seen.set(key, prev + 1);
        if (prev >= 1) {
          dupCount++;
          if (dupItems.length < HEALTH_SAMPLE_LIMIT) {
            dupItems.push({
              gen,
              tanggal: r.tanggal,
              nama,
              kelas: r.kelas,
              detail: "Baris muncul lebih dari sekali pada tanggal & kelas yang sama.",
            });
          }
        }

        // anomali kas: bukan 0 dan bukan kelipatan nominal rutin
        if (r.nominalKas !== 0 && r.nominalKas % KAS_RUTIN_DEFAULT !== 0) {
          kasCount++;
          if (kasItems.length < HEALTH_SAMPLE_LIMIT) {
            kasItems.push({
              gen,
              tanggal: r.tanggal,
              nama,
              kelas: r.kelas,
              detail: `Nominal ${formatRupiah(r.nominalKas)} bukan kelipatan ${formatRupiah(KAS_RUTIN_DEFAULT)}.`,
            });
          }
        }

        // kelas di luar daftar resmi
        if (r.kelas && !(SKAGARA_CLASSES as readonly string[]).includes(r.kelas)) {
          classCount++;
          if (classItems.length < HEALTH_SAMPLE_LIMIT) {
            classItems.push({
              gen,
              tanggal: r.tanggal,
              nama,
              kelas: r.kelas,
              detail: `Kelas "${r.kelas}" tidak ada di daftar resmi SKAGARA.`,
            });
          }
        }
      }

      if (lastNum > -Infinity) {
        const d = String(lastNum).padStart(8, "0");
        const yyyy = Number(d.slice(0, 4));
        const mm = Number(d.slice(4, 6));
        const dd = Number(d.slice(6, 8));
        const lastDate = new Date(yyyy, mm - 1, dd);
        const now = new Date();
        const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const daysSince = Math.max(
          0,
          Math.round((todayMidnight.getTime() - lastDate.getTime()) / 86_400_000)
        );
        stale.push({
          gen,
          lastTanggal: `${d.slice(6, 8)}/${d.slice(4, 6)}/${d.slice(0, 4)}`,
          daysSince,
        });
      }

    }

    const groups: DataHealthGroup[] = [
      {
        key: "duplicates",
        label: "Baris duplikat",
        description: "Tanggal, nama, dan kelas sama muncul lebih dari sekali.",
        count: dupCount,
        items: dupItems,
      },
      {
        key: "kasAnomalies",
        label: "Nominal kas janggal",
        description: `Nilai kas yang bukan 0 dan bukan kelipatan ${formatRupiah(KAS_RUTIN_DEFAULT)}.`,
        count: kasCount,
        items: kasItems,
      },
      {
        key: "unknownClasses",
        label: "Kelas di luar daftar resmi",
        description: "Label kelas yang tidak ada di SKAGARA_CLASSES.",
        count: classCount,
        items: classItems,
      },
      {
        key: "missingRowId",
        label: "Baris tanpa Row_ID",
        description: "Baris lama tanpa ID stabil (diisi otomatis saat dibaca).",
        count: missingRowId,
        items: [],
      },
    ];

    return {
      success: true,
      data: {
        totalRecords,
        totalStudents: studentSet.size,
        hasIssues: groups.some((g) => g.count > 0),
        groups,
        stale: stale.sort((a, b) => Number(a.gen) - Number(b.gen)),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal menganalisis data.",
    };
  }
}

// ---------------------------------------------------------------------------
// Read: compute rich dashboard statistics & class summaries
// ---------------------------------------------------------------------------

export async function getDashboardStats(
  records: AttendanceRecord[]
): Promise<DashboardStats> {
  const stats: DashboardStats = {
    totalRecords: records.length,
    totalKas: 0,
    hadirCount: 0,
    sakitCount: 0,
    izinCount: 0,
    alfaCount: 0,
    attendanceRate: 0,
    avgKasPerStudent: 0,
    classSummaries: [],
  };

  const classMap = new Map<string, { totalKas: number; totalRecords: number; hadirCount: number }>();

  for (const r of records) {
    stats.totalKas += r.nominalKas;
    switch (r.statusAbsen) {
      case "Hadir":
        stats.hadirCount++;
        break;
      case "Sakit":
        stats.sakitCount++;
        break;
      case "Izin":
        stats.izinCount++;
        break;
      case "Alfa":
        stats.alfaCount++;
        break;
    }

    if (r.kelas) {
      const current = classMap.get(r.kelas) || { totalKas: 0, totalRecords: 0, hadirCount: 0 };
      current.totalKas += r.nominalKas;
      current.totalRecords += 1;
      if (r.statusAbsen === "Hadir") current.hadirCount += 1;
      classMap.set(r.kelas, current);
    }
  }

  if (stats.totalRecords > 0) {
    stats.attendanceRate = Math.round((stats.hadirCount / stats.totalRecords) * 1000) / 10;
    stats.avgKasPerStudent = Math.round(stats.totalKas / stats.totalRecords);
  }

  stats.classSummaries = Array.from(classMap.entries())
    .map(([kelas, summary]) => ({
      kelas,
      totalKas: summary.totalKas,
      totalRecords: summary.totalRecords,
      hadirCount: summary.hadirCount,
    }))
    .sort((a, b) => a.kelas.localeCompare(b.kelas, "id"));

  return stats;
}

// ---------------------------------------------------------------------------
// Write: submit a new attendance record
// ---------------------------------------------------------------------------

export async function submitAttendanceRecord(formData: {
  gen: Gen;
  kelas: string;
  nama: string;
  tanggal: string; // DD/MM/YYYY
  statusAbsen: StatusAbsen;
  nominalKas: number;
}): Promise<ApiResponse> {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return { success: false, error: auth.error };

    const formattedNama = formData.nama ? normalizeName(formData.nama) : "";

    if (!formattedNama) {
      return { success: false, error: "Nama siswa wajib diisi." };
    }
    if (!formData.kelas || formData.kelas.trim().length === 0) {
      return { success: false, error: "Kelas wajib diisi." };
    }
    if (!formData.tanggal || !/^\d{2}\/\d{2}\/\d{4}$/.test(formData.tanggal)) {
      return { success: false, error: "Format tanggal tidak valid (DD/MM/YYYY)." };
    }
    if (!STATUS_ABSEN_OPTIONS.includes(formData.statusAbsen)) {
      return { success: false, error: "Status absen tidak valid." };
    }
    if (
      formData.nominalKas < 0 ||
      isNaN(formData.nominalKas) ||
      !Number.isFinite(formData.nominalKas)
    ) {
      return {
        success: false,
        error: "Nominal kas harus berupa angka positif atau 0.",
      };
    }

    const record: AttendanceRecord = {
      tanggal: formData.tanggal,
      nama: formattedNama,
      kelas: normalizeKelas(formData.kelas),
      statusAbsen: formData.statusAbsen,
      nominalKas: formData.nominalKas,
      bulanTahun: getBulanTahunFromDate(formData.tanggal),
    };

    await appendRecord(formData.gen, record);

    // Insert ke kas_payments kalau ada nominal kas
    if (formData.nominalKas > 0) {
      try {
        const supabase = await createClient();
        await supabase.from("kas_payments").insert({
          nama: formattedNama,
          gen: formData.gen,
          kelas: normalizeKelas(formData.kelas),
          bulan_tahun: getBulanTahunFromDate(formData.tanggal),
          tanggal: formData.tanggal,
          nominal: formData.nominalKas,
        });
      } catch {
        // kas_payments insert gagal — attendance tetap tersimpan
      }
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Gagal menyimpan data.",
    };
  }
}

// ---------------------------------------------------------------------------
// Write: bulk submit attendance records (Mode Cepat)
// ---------------------------------------------------------------------------

export async function submitBulkAttendance(
  gen: Gen,
  kelas: string,
  tanggal: string, // DD/MM/YYYY
  entries: { nama: string; statusAbsen: StatusAbsen; nominalKas: number; kelas?: string }[]
): Promise<ApiResponse<{ saved: number }>> {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return { success: false, error: auth.error };

    if (!kelas || kelas.trim().length === 0) {
      return { success: false, error: "Kelas wajib diisi." };
    }
    if (!tanggal || !/^\d{2}\/\d{2}\/\d{4}$/.test(tanggal)) {
      return { success: false, error: "Format tanggal tidak valid (DD/MM/YYYY)." };
    }
    if (!entries || entries.length === 0) {
      return { success: false, error: "Tidak ada data yang dipilih." };
    }

    const bulanTahun = getBulanTahunFromDate(tanggal);
    const records: AttendanceRecord[] = entries.map((e) => ({
      tanggal,
      nama: normalizeName(e.nama),
      kelas: normalizeKelas(e.kelas || (kelas === "semua" ? "Umum" : kelas)),
      statusAbsen: e.statusAbsen,
      nominalKas: e.nominalKas,
      bulanTahun,
    }));

    await appendRecords(gen, records);

    // Insert ke kas_payments untuk yang bayar kas
    const kasEntries = records.filter((r) => r.nominalKas > 0);
    if (kasEntries.length > 0) {
      try {
        const supabase = await createClient();
        await supabase.from("kas_payments").insert(
          kasEntries.map((r) => ({
            nama: r.nama,
            gen,
            kelas: r.kelas,
            bulan_tahun: r.bulanTahun,
            tanggal: r.tanggal,
            nominal: r.nominalKas,
          }))
        );
      } catch {
        // kas_payments insert gagal — attendance tetap tersimpan
      }
    }

    return { success: true, data: { saved: records.length } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal menyimpan data.",
    };
  }
}

// ---------------------------------------------------------------------------
// Delete: delete an attendance record by stable row ID
// ---------------------------------------------------------------------------

export async function deleteAttendanceRecord(
  gen: Gen,
  rowId: string
): Promise<ApiResponse> {
  try {
    const auth = await requireOwner();
    if (!auth.ok) return { success: false, error: auth.error };

    if (!rowId) {
      return { success: false, error: "ID data tidak valid." };
    }
    await deleteRecord(gen, rowId);
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal menghapus data.",
    };
  }
}

// ---------------------------------------------------------------------------
// Delete: batch delete attendance records by stable row IDs
// ---------------------------------------------------------------------------

export async function deleteBatchAttendanceRecords(
  gen: Gen,
  rowIds: string[]
): Promise<ApiResponse> {
  try {
    const auth = await requireOwner();
    if (!auth.ok) return { success: false, error: auth.error };

    if (!rowIds || rowIds.length === 0) {
      return { success: false, error: "Tidak ada data yang dipilih." };
    }
    await deleteRecordsBatch(gen, rowIds);
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal menghapus data.",
    };
  }
}

// ---------------------------------------------------------------------------
// Update: update an attendance record by stable row ID (supports moving Gen & changing date)
// ---------------------------------------------------------------------------

export async function updateAttendanceRecord(
  gen: Gen,
  rowId: string,
  data: {
    nama?: string;
    kelas?: string;
    statusAbsen?: StatusAbsen;
    nominalKas?: number;
    tanggal?: string;
    targetGen?: Gen;
  }
): Promise<ApiResponse> {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return { success: false, error: auth.error };

    if (!rowId) {
      return { success: false, error: "ID data tidak valid." };
    }
    if (data.nama !== undefined && !data.nama.trim()) {
      return { success: false, error: "Nama siswa tidak boleh kosong." };
    }
    if (data.kelas !== undefined && !data.kelas.trim()) {
      return { success: false, error: "Kelas tidak boleh kosong." };
    }
    if (data.tanggal !== undefined && !/^\d{2}\/\d{2}\/\d{4}$/.test(data.tanggal)) {
      return { success: false, error: "Format tanggal tidak valid (DD/MM/YYYY)." };
    }
    if (data.statusAbsen !== undefined && !STATUS_ABSEN_OPTIONS.includes(data.statusAbsen)) {
      return { success: false, error: "Status absen tidak valid." };
    }
    if (
      data.nominalKas !== undefined &&
      (data.nominalKas < 0 || isNaN(data.nominalKas) || !Number.isFinite(data.nominalKas))
    ) {
      return { success: false, error: "Nominal kas harus berupa angka ≥ 0." };
    }

    const cleanData = { ...data };
    if (cleanData.kelas !== undefined) cleanData.kelas = normalizeKelas(cleanData.kelas);
    if (cleanData.nama !== undefined) cleanData.nama = normalizeName(cleanData.nama);

    await updateRecord(gen, rowId, cleanData);
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal mengupdate data.",
    };
  }
}

// ---------------------------------------------------------------------------
// Move: batch move attendance records to another Gen (by stable row IDs)
// ---------------------------------------------------------------------------

export async function moveBatchAttendanceRecords(
  fromGen: Gen,
  rowIds: string[],
  targetGen: Gen
): Promise<ApiResponse<{ moved: number }>> {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return { success: false, error: auth.error };

    if (!targetGen) {
      return { success: false, error: "Target Gen harus dipilih." };
    }
    if (fromGen === targetGen) {
      return { success: false, error: "Target Gen harus berbeda dari Gen asal." };
    }
    if (!rowIds || rowIds.length === 0) {
      return { success: false, error: "Tidak ada catatan yang dipilih untuk dipindahkan." };
    }

    await moveRecordsBatch(fromGen, rowIds, targetGen);
    return { success: true, data: { moved: rowIds.length } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal memindahkan data ke Gen baru.",
    };
  }
}

// ---------------------------------------------------------------------------
// Admin: create new gen
// ---------------------------------------------------------------------------

export async function createGen(gen: string): Promise<ApiResponse> {
  try {
    const auth = await requireOwner();
    if (!auth.ok) return { success: false, error: auth.error };

    if (!/^\d{1,2}$/.test(gen)) {
      return { success: false, error: "Format gen tidak valid. Masukkan angka 1-99." };
    }

    const config = await getGenConfig();
    if (config.find((c) => c.gen === gen)) {
      return { success: false, error: `Gen ${gen} sudah ada.` };
    }

    await ensureGenTab(gen);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal membuat gen baru.",
    };
  }
}

// ---------------------------------------------------------------------------
// Admin: toggle gen status (lulus/aktif)
// ---------------------------------------------------------------------------

export async function toggleGenStatus(
  gen: Gen,
  lulus: boolean
): Promise<ApiResponse> {
  try {
    const auth = await requireOwner();
    if (!auth.ok) return { success: false, error: auth.error };

    await markGenLulus(gen, lulus);
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal mengubah status gen.",
    };
  }
}

// ---------------------------------------------------------------------------
// Admin: delete gen (hapus tab + config)
// ---------------------------------------------------------------------------

export async function deleteGenAction(gen: Gen): Promise<ApiResponse> {
  try {
    const auth = await requireOwner();
    if (!auth.ok) return { success: false, error: auth.error };

    const { deleteGen } = await import("@/lib/google-sheets");
    await deleteGen(gen);
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal menghapus gen.",
    };
  }
}

// ---------------------------------------------------------------------------
// Kas: catat / sesuaikan pembayaran kas langsung
// ---------------------------------------------------------------------------

export async function recordDirectKasPayment(params: {
  gen: Gen;
  nama: string;
  kelas: string;
  tanggal: string; // DD/MM/YYYY
  nominalKas: number;
  rowId?: string;
}): Promise<ApiResponse> {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return { success: false, error: auth.error };

    const { gen, nama, kelas, tanggal, nominalKas, rowId } = params;
    if (!gen) return { success: false, error: "Gen wajib dipilih." };
    if (!nama) return { success: false, error: "Nama siswa wajib diisi." };
    if (!tanggal || !/^\d{2}\/\d{2}\/\d{4}$/.test(tanggal)) {
      return { success: false, error: "Format tanggal tidak valid (DD/MM/YYYY)." };
    }
    if (nominalKas < 0 || isNaN(nominalKas) || !Number.isFinite(nominalKas)) {
      return { success: false, error: "Nominal kas harus berupa angka >= 0." };
    }

    const formattedNama = normalizeName(nama);
    const formattedKelas = normalizeKelas(kelas || "");
    const bulanTahun = getBulanTahunFromDate(tanggal);

    if (rowId) {
      // Update record yang sudah ada
      await updateRecord(gen, rowId, {
        nominalKas,
      });
    } else {
      // Cek apakah ada record di tanggal & nama tersebut
      const existing = await fetchRecords(gen);
      const matched = existing.find(
        (r) => r.nama === formattedNama && r.tanggal === tanggal
      );

      if (matched && matched.rowId) {
        await updateRecord(gen, matched.rowId, {
          nominalKas,
        });
      } else {
        // Tidak buat record baru otomatis — bendahara harus input absensi dulu
        // agar status kehadiran (Hadir/Sakit/Izin/Alfa) dicatat dengan benar
        return {
          success: false,
          error: `Belum ada data absensi untuk ${formattedNama} tanggal ${tanggal}. Silakan input absensi terlebih dahulu.`,
        };
      }
    }

    // Sync ke Supabase kas_payments jika tersedia
    try {
      const supabase = await createClient();
      await supabase.from("kas_payments").insert({
        nama: formattedNama,
        gen,
        kelas: formattedKelas,
        bulan_tahun: bulanTahun,
        tanggal,
        nominal: nominalKas,
      });
    } catch {
      // Fail-silent if Supabase is unavailable (Google Sheets is source of truth)
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Gagal mencatat pembayaran kas.",
    };
  }
}

