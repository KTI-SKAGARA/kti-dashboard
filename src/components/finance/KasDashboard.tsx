"use client";

import { useState, useMemo, useCallback } from "react";
import {
  Search,
  Plus,
  Loader2,
  RefreshCw,
  MessageSquare,
} from "lucide-react";
import type { Gen, TaggedRecord } from "@/types/attendance";
import { KAS_RUTIN_DEFAULT } from "@/types/attendance";
import type { Expense, Budget } from "@/types/finance";
import {
  calculateAllStudentsKas,
  type StudentKasSummary,
  type MeetingKasDetail,
} from "@/lib/kas-allocation";
import { formatRupiah, getGenBadgeColor, getTodayFormatted } from "@/lib/utils";
import { recordDirectKasPayment } from "@/app/actions/attendance";
import { exportFinanceWorkbook } from "@/lib/export-finance";
import StudentKasModal from "./StudentKasModal";
import KasPaymentModal from "./KasPaymentModal";
import WhatsAppRekapModal from "./WhatsAppRekapModal";
import Toast from "@/components/Toast";

interface Props {
  gens: Gen[];
  records: TaggedRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  expenses?: Expense[];
  summary?: {
    totalIncome: number;
    totalExpenses: number;
    balance: number;
    incomeByGen: { gen: string; total: number }[];
  } | null;
  budgets?: Budget[];
  expenseCatTotals?: Record<string, number>;
}

type StatusFilter = "semua" | "menunggak" | "kurang" | "lunas" | "lebih";

export default function KasDashboard({
  gens,
  records,
  loading,
  onRefresh,
  expenses = [],
  summary = null,
  budgets = [],
  expenseCatTotals = {},
}: Props) {
  const [selectedGen, setSelectedGen] = useState<string>("semua");
  const [selectedKelas, setSelectedKelas] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("semua");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [onlyWhenHadir, setOnlyWhenHadir] = useState<boolean>(true);
  const [nominalRutin] = useState<number>(KAS_RUTIN_DEFAULT);
  const [viewLayout, setViewLayout] = useState<"matriks" | "kartu">("kartu");

  // Selected student for detail modal
  const [selectedStudent, setSelectedStudent] = useState<StudentKasSummary | null>(null);

  // WhatsApp broadcast modal state
  const [rekapWaOpen, setRekapWaOpen] = useState<boolean>(false);

  // Excel exporting state
  const [exportingExcel, setExportingExcel] = useState<boolean>(false);

  // Payment modal state
  const [paymentModalOpen, setPaymentModalOpen] = useState<boolean>(false);
  const [paymentInitialData, setPaymentInitialData] = useState<{
    gen?: Gen;
    nama?: string;
    kelas?: string;
    tanggal?: string;
    nominalKas?: number;
    rowId?: string;
  } | null>(null);

  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(
    null
  );
  const [refreshing, setRefreshing] = useState(false);

  // Filter records by selected Gen first
  const genRecords = useMemo(() => {
    if (selectedGen === "semua") return records;
    return records.filter((r) => r._gen === selectedGen);
  }, [records, selectedGen]);

  // Run allocation engine
  const { students, meetingDates, orgSummary } = useMemo(() => {
    return calculateAllStudentsKas(genRecords, nominalRutin, onlyWhenHadir);
  }, [genRecords, nominalRutin, onlyWhenHadir]);

  // Extract unique classes for filter
  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    for (const s of students) {
      if (s.kelas) set.add(s.kelas);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [students]);

  // Apply search & filters
  const filteredStudents = useMemo(() => {
    const q = searchQuery.toUpperCase().trim();
    return students.filter((s) => {
      if (q && !s.nama.toUpperCase().includes(q)) return false;
      if (selectedKelas && s.kelas !== selectedKelas) return false;
      if (statusFilter === "menunggak" && s.status !== "MENUNGGAK" && s.status !== "KURANG") return false;
      if (statusFilter === "kurang" && s.status !== "KURANG") return false;
      if (statusFilter === "lunas" && s.status !== "LUNAS") return false;
      if (statusFilter === "lebih" && s.status !== "LEBIH") return false;
      return true;
    });
  }, [students, searchQuery, selectedKelas, statusFilter]);

  // Handle manual refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
      setToast({ type: "success", message: "Data kas berhasil diperbarui." });
    } catch {
      setToast({ type: "error", message: "Gagal memperbarui data kas." });
    } finally {
      setRefreshing(false);
      setTimeout(() => setToast(null), 3000);
    }
  };

  // Quick 1-tap payment handler for phone ergonomics
  const handleQuickPay = async (s: StudentKasSummary, nominal: number) => {
    try {
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        navigator.vibrate([15, 30, 15]);
      }
      const lastDate = meetingDates[meetingDates.length - 1] || getTodayFormatted();
      const res = await recordDirectKasPayment({
        gen: s.gen,
        nama: s.nama,
        kelas: s.kelas,
        tanggal: lastDate,
        nominalKas: nominal,
      });
      if (res.success) {
        setToast({
          type: "success",
          message: `Kas ${s.nama} (${formatRupiah(nominal)}) berhasil dicatat!`,
        });
        await onRefresh();
        setSelectedStudent(null);
      } else {
        setToast({ type: "error", message: res.error || "Gagal mencatat kas." });
      }
    } catch {
      setToast({ type: "error", message: "Gagal mencatat kas." });
    } finally {
      setTimeout(() => setToast(null), 3000);
    }
  };

  // Export CSV
  const handleExportCSV = useCallback(() => {
    if (filteredStudents.length === 0) return;

    const headers = [
      "Nama",
      "Gen",
      "Kelas",
      "Total Hadir",
      "Total Pertemuan",
      "Total Kas Dibayar",
      "Total Kewajiban",
      "Status Saldo",
      "Tunggakan (Rp)",
      "Saldo Lebih (Rp)",
      ...meetingDates.map((d) => `Pertemuan ${d}`),
    ];

    const rows = filteredStudents.map((s) => {
      const dateMap = new Map(s.meetings.map((m) => [m.tanggal, m.statusLabel]));
      return [
        `"${s.nama}"`,
        `"Gen ${s.gen}"`,
        `"${s.kelas}"`,
        s.totalHadir,
        s.totalMeetings,
        s.totalPaid,
        s.totalRequired,
        `"${s.statusText}"`,
        s.currentDebt,
        s.currentSurplus,
        ...meetingDates.map((d) => `"${dateMap.get(d) || "-"}"`),
      ].join(",");
    });

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `rekap_kas_skagara_${selectedGen}_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [filteredStudents, meetingDates, selectedGen]);

  // Export Excel (.xlsx) multi-sheet
  const handleExportExcel = useCallback(async () => {
    if (filteredStudents.length === 0) return;
    setExportingExcel(true);
    try {
      await exportFinanceWorkbook({
        summary: summary || {
          totalIncome: orgSummary.totalPaid,
          totalExpenses: 0,
          balance: orgSummary.totalPaid,
        },
        expenses,
        students: filteredStudents,
        meetingDates,
        budgets,
        expenseCatTotals,
        selectedGen,
      });
      setToast({ type: "success", message: "File Excel keuangan berhasil diunduh!" });
    } catch {
      setToast({ type: "error", message: "Gagal mengunduh file Excel." });
    } finally {
      setExportingExcel(false);
      setTimeout(() => setToast(null), 3000);
    }
  }, [
    filteredStudents,
    meetingDates,
    selectedGen,
    summary,
    orgSummary,
    expenses,
    budgets,
    expenseCatTotals,
  ]);

  // Open edit modal for specific meeting
  const handleEditMeeting = (m: MeetingKasDetail) => {
    if (!selectedStudent) return;
    setPaymentInitialData({
      gen: m.gen,
      nama: selectedStudent.nama,
      kelas: m.kelas,
      tanggal: m.tanggal,
      nominalKas: m.paid,
      rowId: m.rowId,
    });
    setPaymentModalOpen(true);
  };

  // Open modal for recording new payment for student
  const handleAddPaymentForStudent = (s: StudentKasSummary) => {
    setPaymentInitialData({
      gen: s.gen,
      nama: s.nama,
      kelas: s.kelas,
      tanggal: meetingDates[meetingDates.length - 1] || "",
      nominalKas: nominalRutin,
    });
    setPaymentModalOpen(true);
  };

  return (
    <div className="space-y-5">
      {toast && <Toast type={toast.type} message={toast.message} />}

      {/* Ringkasan kas — strip bergaris rambut, bukan kartu bertumpuk */}
      <div className="border-y border-border">
        <div className="grid grid-cols-2 divide-x divide-y divide-border md:grid-cols-4 md:divide-y-0">
          <div className="px-3 py-3">
            <p className="eyebrow !text-muted">Terkumpul</p>
            <p className="num mt-1.5 text-[17px] font-semibold leading-none text-foreground sm:text-[19px]">
              {formatRupiah(orgSummary.totalPaid)}
            </p>
            <p className="mt-1.5 text-[10.5px] leading-snug text-muted">
              dari {orgSummary.studentCounts.total} siswa tercatat
            </p>
          </div>
          <div className="px-3 py-3">
            <p className="eyebrow !text-muted">Tunggakan</p>
            <p className={`num mt-1.5 text-[17px] font-semibold leading-none sm:text-[19px] ${orgSummary.totalDebt > 0 ? "text-danger" : "text-muted"}`}>
              {formatRupiah(orgSummary.totalDebt)}
            </p>
            <p className="mt-1.5 text-[10.5px] leading-snug text-muted">
              {orgSummary.studentCounts.menunggak} siswa menunggak
            </p>
          </div>
          <div className="px-3 py-3">
            <p className="eyebrow !text-muted">Titipan alihan</p>
            <p className={`num mt-1.5 text-[17px] font-semibold leading-none sm:text-[19px] ${orgSummary.totalSurplus > 0 ? "text-warn" : "text-muted"}`}>
              {formatRupiah(orgSummary.totalSurplus)}
            </p>
            <p className="mt-1.5 text-[10.5px] leading-snug text-muted">
              {orgSummary.studentCounts.lebih} siswa bayar di muka
            </p>
          </div>
          <div className="px-3 py-3">
            <p className="eyebrow !text-muted">Kepatuhan</p>
            <p className="num mt-1.5 text-[17px] font-semibold leading-none text-present sm:text-[19px]">
              {orgSummary.complianceRate}%
            </p>
            <p className="mt-1.5 text-[10.5px] leading-snug text-muted">
              {orgSummary.studentCounts.lunas + orgSummary.studentCounts.lebih} dari{" "}
              {orgSummary.studentCounts.total} siswa lunas
            </p>
          </div>
        </div>
      </div>


      {/* Kontrol & filter */}
      <div className="border-y border-border py-3">
        <div className="space-y-3">
          {/* Gen Tabs & Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 max-w-full">
              <span className="mr-1 eyebrow shrink-0">
                Angkatan:
              </span>
              <button
                onClick={() => setSelectedGen("semua")}
                className={`chip shrink-0 ${selectedGen === "semua" ? "chip-on" : ""}`}
              >
                Semua
              </button>
              {gens.map((g) => (
                <button
                  key={g}
                  onClick={() => setSelectedGen(g)}
                  className={`chip shrink-0 ${selectedGen === g ? "chip-on" : ""}`}
                >
                  Gen {g}
                </button>
              ))}
            </div>

            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setPaymentInitialData(null);
                    setPaymentModalOpen(true);
                  }}
                  className="btn btn-primary min-h-[42px] flex-1 px-3.5 text-xs sm:flex-none"
                >
                  <Plus className="h-4 w-4" strokeWidth={2} />
                  <span>Catat kas</span>
                </button>
                <button
                  onClick={() => setRekapWaOpen(true)}
                  className="btn btn-secondary min-h-[42px] px-3 text-xs"
                  title="Salin rekap kas untuk grup WhatsApp"
                >
                  <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Rekap WA</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleExportExcel}
                  disabled={exportingExcel || filteredStudents.length === 0}
                  className="min-h-[36px] flex-1 border-b border-border px-2 text-[11.5px] font-medium text-muted transition-colors hover:text-foreground sm:flex-none"
                  title="Unduh buku kas (.xlsx)"
                >
                  {exportingExcel ? (
                    <Loader2 className="mx-auto h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <span className="mx-auto">Excel</span>
                  )}
                </button>
                <button
                  onClick={handleExportCSV}
                  disabled={filteredStudents.length === 0}
                  className="min-h-[36px] flex-1 border-b border-border px-2 text-[11.5px] font-medium text-muted transition-colors hover:text-foreground sm:flex-none"
                  title="Unduh rekap CSV"
                >
                  <span className="mx-auto">CSV</span>
                </button>
                <button
                  onClick={handleRefresh}
                  disabled={refreshing || loading}
                  className="min-h-[36px] flex-1 border-b border-border px-2 text-[11.5px] font-medium text-muted transition-colors hover:text-foreground sm:flex-none"
                  title="Muat ulang data"
                >
                  <span className="mx-auto flex items-center justify-center gap-1.5">
                    <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
                    Muat ulang
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Secondary filters: Search, Kelas, Status, Toggle */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Search Box with icon */}
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                type="text"
                placeholder="Cari nama siswa..."
                className="input pl-8 text-xs"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {/* Kelas Dropdown */}
            <div className="w-36 sm:w-40">
              <select
                className="select text-xs"
                value={selectedKelas}
                onChange={(e) => setSelectedKelas(e.target.value)}
              >
                <option value="">Semua Kelas</option>
                {availableClasses.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Filter Dropdown */}
            <div className="w-40 sm:w-48">
              <select
                className="select !h-9 text-xs font-medium rounded-xl border-border/80 bg-surface"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              >
                <option value="semua">Semua Status</option>
                <option value="menunggak">🔴 Menunggak (Belum Bayar)</option>
                <option value="kurang">Kurang (Bayar Sebagian)</option>
                <option value="lebih">🟡 Bayar di Muka (Lebih)</option>
                <option value="lunas">🟢 Lunas</option>
              </select>
            </div>

            {/* Setting Toggle: Hanya Saat Hadir */}
            <div className="flex items-center gap-2 border border-border bg-surface px-3 py-1.5 text-xs">
              <label className="cursor-pointer select-none font-medium text-muted flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={onlyWhenHadir}
                  onChange={(e) => setOnlyWhenHadir(e.target.checked)}
                  className="h-4 w-4 accent-accent"
                />
                <span className="hidden sm:inline">Wajib Kas Hanya Saat Hadir</span>
                <span className="sm:hidden">Wajib Saat Hadir</span>
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Rekap kas */}
      <div className="overflow-hidden border-y border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-2.5">
          <div className="flex items-baseline gap-2">
            <span className="text-[13px] font-semibold text-foreground">
              Rekap kas siswa
            </span>
            <span className="num text-[11px] text-muted">
              {filteredStudents.length} siswa
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="hidden items-center gap-2 text-[10.5px] text-muted md:flex">
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 bg-present" /> Lunas
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 bg-info" /> Alihan
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 bg-warn" /> Kurang
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 bg-danger" /> Nunggak
              </span>
            </div>

            {/* Sakelar tampilan: terpilih = tinta penuh */}
            <div className="inline-flex border border-border">
              <button
                type="button"
                onClick={() => setViewLayout("matriks")}
                className={`min-h-[40px] px-2.5 text-[11.5px] font-medium transition-colors ${
                  viewLayout === "matriks"
                    ? "bg-foreground text-background"
                    : "text-muted hover:text-foreground"
                }`}
                title="Tabel matriks per tanggal"
              >
                Tabel tanggal
              </button>
              <button
                type="button"
                onClick={() => setViewLayout("kartu")}
                className={`min-h-[40px] border-l border-border px-2.5 text-[11.5px] font-medium transition-colors ${
                  viewLayout === "kartu"
                    ? "bg-foreground text-background"
                    : "text-muted hover:text-foreground"
                }`}
                title="Kartu ringkas, enak di HP"
              >
                Kartu
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="py-12 text-center text-xs text-muted">
            <p className="font-semibold text-foreground">Tidak ada data siswa yang cocok.</p>
            <p className="mt-1">Coba sesuaikan filter atau kata kunci pencarian.</p>
          </div>
        ) : viewLayout === "kartu" ? (
          /* Baris buku besar: enak di HP, tanpa kotak bertumpuk */
          <ul className="divide-y divide-border">
            {filteredStudents.map((s) => (
              <li key={`${s.gen}-${s.nama}`} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <button
                      onClick={() => setSelectedStudent(s)}
                      title={s.nama}
                      className="block max-w-full truncate text-left text-[13px] font-medium text-foreground hover:text-accent"
                    >
                      {s.nama}
                    </button>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-muted">
                      <span className={`badge ${getGenBadgeColor(s.gen)}`}>Gen {s.gen}</span>
                      <span>{s.kelas}</span>
                    </p>
                  </div>
                  <span className={`badge shrink-0 ${s.statusBadge}`}>{s.statusText}</span>
                </div>

                <div className="mt-2 flex items-baseline gap-4 text-[11.5px]">
                  <span className="text-muted">
                    Hadir{" "}
                    <strong className="num font-medium text-foreground">
                      {s.totalHadir}/{s.totalMeetings}
                    </strong>
                  </span>
                  <span className="text-muted">
                    Dibayar{" "}
                    <strong className="num font-medium text-foreground">
                      {formatRupiah(s.totalPaid)}
                    </strong>
                  </span>
                  {s.currentDebt > 0 && (
                    <span className="num font-medium text-danger">
                      Kurang {formatRupiah(s.currentDebt)}
                    </span>
                  )}
                  {s.currentSurplus > 0 && (
                    <span className="num font-medium text-warn">
                      Alihan {formatRupiah(s.currentSurplus)}
                    </span>
                  )}
                </div>

                <div className="mt-2 flex items-center gap-1.5">
                  <button
                    onClick={() => handleQuickPay(s, 2000)}
                    className="btn btn-secondary min-h-[36px] flex-1 px-2 text-[11.5px]"
                    title="Catat bayar Rp 2.000"
                  >
                    Bayar 2rb
                  </button>
                  <button
                    onClick={() => handleQuickPay(s, 4000)}
                    className="btn btn-secondary min-h-[36px] flex-1 px-2 text-[11.5px]"
                    title="Catat bayar Rp 4.000, sisanya jadi alihan"
                  >
                    Bayar 4rb
                  </button>
                  <button
                    onClick={() => setSelectedStudent(s)}
                    className="btn btn-secondary min-h-[36px] px-2.5 text-[11.5px]"
                    title="Rincian kronologis dan kirim WA"
                  >
                    Rincian
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          /* Matriks Table view */
          <div>
            <div className="bg-surface-2/60 border-b border-border/60 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span className="flex items-center gap-1.5 font-medium">
                <strong className="font-medium text-foreground">Tabel buku kas.</strong>{" "}
                Tiap kolom satu tanggal pertemuan; geser ke kanan untuk riwayat lengkap.
              </span>
              <span className="num text-[11px] text-muted">
                {meetingDates.length} tanggal
              </span>
            </div>

            <div className="overflow-x-auto max-h-[65vh] overflow-y-auto relative border-b border-border/60">
              <table className="data-table !text-xs whitespace-nowrap w-full">
                <thead className="sticky top-0 z-20 bg-surface-2 ">
                  <tr>
                    <th className="min-w-[200px] sticky left-0 bg-surface-2 z-30 border-r border-border text-left px-3">
                      Siswa
                    </th>
                    <th>Gen</th>
                    <th>Kelas</th>
                    <th className="text-center">Hadir</th>
                    <th className="text-right">Total Bayar</th>
                    <th className="text-center min-w-[130px]">Status Saldo</th>
                    {meetingDates.map((d, i) => (
                      <th
                        key={d}
                        className="text-center px-3 py-2.5 min-w-[125px] bg-surface-2 border-b border-border"
                      >
                        <div className="flex flex-col items-center">
                          <span className="eyebrow text-muted">
                            P{i + 1}
                          </span>
                          <span className="num text-xs font-semibold text-foreground">
                            {d}
                          </span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((s, idx) => {
                    const meetingMap = new Map(s.meetings.map((m) => [m.tanggal, m]));

                    return (
                      <tr
                        key={`${s.gen}-${s.nama}`}
                        className="group cursor-pointer hover:bg-surface-2/60 transition-colors duration-150"
                        onClick={() => setSelectedStudent(s)}
                      >
                        <td className="sticky left-0 bg-surface group-hover:bg-surface-2/80 z-10 font-medium text-foreground border-r border-border transition-colors px-3 py-2">
                          <div className="flex items-center gap-2">
                            <span className="num text-[10px] text-muted w-5 text-right shrink-0">
                              {idx + 1}.
                            </span>
                            <span title={s.nama} className="truncate group-hover:text-accent transition-colors font-semibold text-xs">
                              {s.nama}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className={`badge text-[9px] font-semibold ${getGenBadgeColor(s.gen)}`}>
                            Gen {s.gen}
                          </span>
                        </td>
                        <td className="text-muted font-medium">{s.kelas}</td>
                        <td className="text-center num text-muted">
                          {s.totalHadir} <span className="text-[10px]">/ {s.totalMeetings}</span>
                        </td>
                        <td className="text-right num font-semibold text-accent">
                          {formatRupiah(s.totalPaid)}
                        </td>
                        <td className="text-center">
                          <span
                            className={`badge border text-[10px] font-semibold px-2 py-0.5 ${s.statusBadge}`}
                          >
                            {s.statusText}
                          </span>
                        </td>

                        {/* Meeting Dates Cells */}
                        {meetingDates.map((d) => {
                          const m = meetingMap.get(d);
                          if (!m) {
                            return (
                              <td key={d} className="text-center text-muted/40 num text-[11px]">
                                —
                              </td>
                            );
                          }

                          let cellClass = "bg-surface-2/60 text-muted border-border/60";
                          let cellText = formatRupiah(m.paid);
                          let subText: string | null = null;

                          if (m.status === "LUNAS") {
                            cellClass =
                              "bg-present/10 text-present border-present/25";
                            cellText = formatRupiah(m.paid);
                          } else if (m.status === "LUNAS_ALIHAN") {
                            cellClass =
                              "bg-info/10 text-info border-info/25";
                            cellText = "Alihan";
                            subText = formatRupiah(m.usedThisMeeting);
                          } else if (m.status === "BAYAR_LEBIH") {
                            cellClass =
                              "bg-warn/10 text-warn border-warn/25";
                            cellText = formatRupiah(m.paid);
                            subText = `+${formatRupiah(m.carriedToNext)} alih`;
                          } else if (m.status === "MENUNGGAK") {
                            cellClass =
                              "bg-danger/10 text-danger border-danger/25 font-semibold";
                            cellText = "Nunggak";
                            subText = formatRupiah(m.shortage);
                          } else if (m.status === "KURANG") {
                            cellClass =
                              "bg-warn/10 text-warn border-warn/25";
                            cellText = "Kurang";
                            subText = formatRupiah(m.shortage);
                          } else if (m.status === "BEBAS_BAYAR") {
                            cellClass =
                              "bg-muted/10 text-muted border-muted/25";
                            cellText = `Titip ${formatRupiah(m.paid)}`;
                          } else {
                            cellText = "—";
                          }

                          return (
                            <td key={d} className="text-center p-1">
                              <div
                                className={`rounded-lg border px-2 py-1 flex flex-col items-center justify-center ${cellClass}`}
                              >
                                <span className="num text-[10px] font-semibold leading-tight">
                                  {cellText}
                                </span>
                                {subText && (
                                  <span className="num text-[9px] font-semibold opacity-90 leading-tight">
                                    {subText}
                                  </span>
                                )}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>

                {/* Footer Row: Total Kas per Tanggal Pertemuan */}
                {filteredStudents.length > 0 && (
                  <tfoot>
                    <tr className="sticky bottom-0 z-10 border-t border-border bg-surface-2 font-medium">
                      <td colSpan={3} className="text-right py-3 px-3 text-xs font-medium text-foreground">
                        Total Kas Terkumpul:
                      </td>
                      <td className="text-center num text-xs text-muted">
                        {filteredStudents.reduce((acc, s) => acc + s.totalHadir, 0)} mgg
                      </td>
                      <td className="text-right num text-xs font-semibold text-accent">
                        {formatRupiah(filteredStudents.reduce((acc, s) => acc + s.totalPaid, 0))}
                      </td>
                      <td className="text-center text-[10px] text-muted">
                        {filteredStudents.filter((s) => s.status === "LUNAS" || s.status === "LEBIH").length} Lunas
                      </td>

                      {/* Total Kas Masuk Tiap Tanggal */}
                      {meetingDates.map((d) => {
                        const totalOnDate = filteredStudents.reduce((acc, s) => {
                          const m = s.meetings.find((x) => x.tanggal === d);
                          return acc + (m ? m.paid : 0);
                        }, 0);
                        const payingCount = filteredStudents.filter((s) => {
                          const m = s.meetings.find((x) => x.tanggal === d);
                          return m && m.paid > 0;
                        }).length;

                        return (
                          <td key={d} className="text-center py-2.5 px-2 bg-present/5 border-l border-border/40">
                            <div className="flex flex-col items-center justify-center">
                              <span className="num text-xs font-semibold text-present">
                                {formatRupiah(totalOnDate)}
                              </span>
                              <span className="text-[9px] text-muted font-normal">
                                {payingCount} siswa
                              </span>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Student Detail Modal */}
      {selectedStudent && (
        <StudentKasModal
          student={selectedStudent}
          onClose={() => setSelectedStudent(null)}
          onEditMeeting={handleEditMeeting}
          onAddPayment={handleAddPaymentForStudent}
          onQuickPay={handleQuickPay}
        />
      )}

      {/* Record Kas Payment Modal */}
      <KasPaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        onSuccess={async () => {
          setToast({ type: "success", message: "Pembayaran kas berhasil disimpan!" });
          await onRefresh();
          // Update selected student if modal was open
          if (selectedStudent) {
            setSelectedStudent(null);
          }
          setTimeout(() => setToast(null), 3000);
        }}
        gens={gens}
        availableDates={meetingDates}
        initialData={paymentInitialData}
      />

      {/* WhatsApp Broadcast Rekap Modal */}
      <WhatsAppRekapModal
        open={rekapWaOpen}
        onClose={() => setRekapWaOpen(false)}
        students={students}
        meetingDates={meetingDates}
        gens={gens}
        initialGen={selectedGen}
        initialKelas={selectedKelas}
        nominalRutin={nominalRutin}
      />
    </div>
  );
}
