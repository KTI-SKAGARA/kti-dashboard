"use client";

import { memo } from "react";
import { type FilterState, type Gen, type DashboardStats, type TaggedRecord } from "@/types/attendance";
import {
  formatTanggalIndo,
  formatTanggalToISO,
  parseISOTanggal,
  getStatusBadgeClass,
} from "@/lib/utils";
import {
  Table as TableIcon,
  Eye,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import StatCard from "@/components/StatCard";
import ProgressBarRow from "@/components/ProgressBarRow";

interface DailySummary {
  tanggal: string;
  bulanTahun: string;
  total: number;
  hadir: number;
  sakit: number;
  izin: number;
  alfa: number;
  kas: number;
  gens: Set<Gen>;
}

interface GenSummary {
  gen: Gen;
  total: number;
  hadir: number;
  kas: number;
  isLulus: boolean;
}

interface StatsViewProps {
  stats: DashboardStats;
  records: TaggedRecord[]; // records ter-filter (untuk daftar per tanggal)
  filters: FilterState;
  onFiltersChange: (filters: FilterState) => void;
  dailySummaries: DailySummary[];
  genSummaries: GenSummary[];
  onOpenTableMode: () => void;
  onOpenKasMode?: () => void;
  onStudentDetail: (nama: string) => void;
  getGenBadgeColor: (gen: Gen) => string;
}

export default memo(function StatsView({
  stats,
  records,
  filters,
  onFiltersChange,
  dailySummaries,
  genSummaries,
  onOpenTableMode,
  onOpenKasMode,
  onStudentDetail,
  getGenBadgeColor,
}: StatsViewProps) {
  const setFilters = (updater: (prev: FilterState) => FilterState) => {
    onFiltersChange(updater(filters));
  };

  const isSingleDate =
    Boolean(filters.tanggalFrom) && filters.tanggalFrom === filters.tanggalTo;
  const hasDateFilter = Boolean(filters.tanggalFrom || filters.tanggalTo);

  const dateRangeLabel = hasDateFilter
    ? filters.tanggalFrom === filters.tanggalTo
      ? `${formatTanggalIndo(parseISOTanggal(filters.tanggalFrom))} (${parseISOTanggal(filters.tanggalFrom)})`
      : `${filters.tanggalFrom ? formatTanggalIndo(parseISOTanggal(filters.tanggalFrom)) : "Awal"} s/d ${filters.tanggalTo ? formatTanggalIndo(parseISOTanggal(filters.tanggalTo)) : "Sekarang"}`
    : "";

  const totalTidakHadir = stats.sakitCount + stats.izinCount + stats.alfaCount;
  const alfaRate =
    stats.totalRecords > 0
      ? Math.round((stats.alfaCount / stats.totalRecords) * 1000) / 10
      : 0;
  const izinSakitRate =
    stats.totalRecords > 0
      ? Math.round(((stats.sakitCount + stats.izinCount) / stats.totalRecords) * 1000) / 10
      : 0;

  return (
    <div className="mt-5 space-y-5">
      {/* Header detail if date filtered */}
      {hasDateFilter && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-accent bg-surface-2/60 py-3 pl-3.5 pr-3">
          <div>
            <p className="eyebrow">
              {isSingleDate ? "Presensi harian" : "Presensi rentang tanggal"}
            </p>
            <h2 className="mt-0.5 text-sm font-semibold text-foreground">
              {dateRangeLabel}
            </h2>
          </div>
          <button
            onClick={() =>
              setFilters((f) => ({ ...f, tanggalFrom: "", tanggalTo: "" }))
            }
            className="btn btn-secondary min-h-[44px] px-3 py-1.5 text-xs font-semibold"
          >
            Semua tanggal
          </button>
        </div>
      )}

      {/* Ringkasan: strip bergaris, bukan empat kotak terpisah */}
      <div className="grid grid-cols-2 divide-x divide-y divide-border border-y border-border sm:grid-cols-4 sm:divide-y-0">
        <StatCard
          label="Total catatan"
          value={stats.totalRecords}
          subtext="Catatan presensi"
        />
        <StatCard
          label="Siswa hadir"
          value={stats.hadirCount}
          subtext={`${stats.attendanceRate}% dari total`}
        />
        <StatCard
          label="Tingkat hadir"
          value={`${stats.attendanceRate}%`}
          subtext={
            stats.attendanceRate >= 85
              ? "Sangat baik"
              : stats.attendanceRate >= 70
              ? "Cukup baik"
              : "Perlu perhatian"
          }
        />
        <StatCard
          label="Tidak hadir"
          value={totalTidakHadir}
          subtext={`S ${stats.sakitCount} · I ${stats.izinCount} · A ${stats.alfaCount}`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Distribusi Kehadiran */}
        <div className="card p-5">
          <h2 className="text-[13px] font-semibold text-foreground">
            Distribusi Kehadiran {hasDateFilter ? `(${dateRangeLabel})` : ""}
          </h2>
          {stats.totalRecords === 0 ? (
            <p className="py-6 text-center text-xs text-muted">Belum ada data.</p>
          ) : (
            <div className="mt-4 space-y-3">
              <ProgressBarRow
                label="Hadir"
                count={stats.hadirCount}
                total={stats.totalRecords}
                fillClass="bg-present"
              />
              <ProgressBarRow
                label="Sakit"
                count={stats.sakitCount}
                total={stats.totalRecords}
                fillClass="bg-warn"
              />
              <ProgressBarRow
                label="Izin"
                count={stats.izinCount}
                total={stats.totalRecords}
                fillClass="bg-accent"
              />
              <ProgressBarRow
                label="Alfa"
                count={stats.alfaCount}
                total={stats.totalRecords}
                fillClass="bg-danger"
              />
            </div>
          )}
        </div>

        {/* Kedisiplinan: satu blok, dipisah garis — bukan kartu di dalam kartu */}
        <div className="card flex flex-col p-5">
          <h2 className="text-[13px] font-semibold text-foreground">
            Evaluasi Kedisiplinan Presensi
          </h2>

          <div className="mt-3 flex items-baseline justify-between border-b border-border pb-2.5">
            <span className="eyebrow flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-present" strokeWidth={1.75} />
              Kehadiran efektif
            </span>
            <span className="num text-base font-semibold text-foreground">
              {stats.attendanceRate}%
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full bg-border">
            <div
              className="h-full bg-present"
              style={{ width: `${stats.attendanceRate}%` }}
            />
          </div>

          <dl className="mt-3 divide-y divide-border">
            <div className="flex items-baseline justify-between gap-3 py-2">
              <dt className="eyebrow flex items-center gap-1 text-danger">
                <AlertTriangle className="h-3 w-3" strokeWidth={1.75} />
                Alfa, tanpa keterangan
              </dt>
              <dd className="num shrink-0 text-sm font-semibold text-foreground">
                {stats.alfaCount} <span className="text-muted">({alfaRate}%)</span>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 py-2">
              <dt className="eyebrow">Izin &amp; sakit</dt>
              <dd className="num shrink-0 text-sm font-semibold text-foreground">
                {stats.sakitCount + stats.izinCount}{" "}
                <span className="text-muted">({izinSakitRate}%)</span>
              </dd>
            </div>
          </dl>

          <div className="mt-auto flex flex-wrap items-end justify-between gap-3 border-t border-border pt-3">
            <p className="max-w-[26ch] text-[11.5px] leading-relaxed text-muted">
              Tunggakan dan saldo alihan ada di tab kas siswa.
            </p>
            {onOpenKasMode && (
              <button
                onClick={onOpenKasMode}
                className="btn btn-secondary min-h-[40px] px-3 py-1.5 text-xs"
              >
                Buka tab kas siswa
              </button>
            )}
          </div>
        </div>

      </div>

      {/* If single date is filtered, show direct list of students on that date */}
      {isSingleDate ? (
        <div className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h2 className="text-[13px] font-semibold text-foreground">
                Daftar Siswa pada {formatTanggalIndo(parseISOTanggal(filters.tanggalFrom))}
              </h2>
              <p className="text-xs text-muted">
                Total {records.length} siswa tercatat pada tanggal ini
              </p>
            </div>
            <button
              onClick={onOpenTableMode}
              className="btn btn-secondary min-h-[44px] px-3 py-1.5 text-xs font-semibold"
            >
              <TableIcon className="h-3.5 w-3.5" />
              Buka di Mode Tabel
            </button>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="w-10">No</th>
                  <th>Nama Siswa</th>
                  <th>Kelas</th>
                  <th>Status Absen</th>
                  <th>Gen</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r, i) => (
                  <tr key={`${r._gen}-${r.nama}-${r._rowId}`}>
                    <td className="text-muted tabular-nums">{i + 1}</td>
                    <td className="max-w-[200px] truncate font-medium uppercase text-foreground">
                      <button
                        onClick={() => onStudentDetail(r.nama)}
                        title={r.nama}
                        className="hover:text-accent hover:underline"
                      >
                        {r.nama}
                      </button>
                    </td>
                    <td className="text-muted">{r.kelas}</td>
                    <td>
                      <span className={`badge ${getStatusBadgeClass(r.statusAbsen)}`}>
                        {r.statusAbsen}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge font-semibold ${getGenBadgeColor(
                          r._gen
                        )}`}
                      >
                        GEN {r._gen}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Daily meeting dates breakdown table */
        <div className="card p-5">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-[13px] font-semibold text-foreground">
                Rekap Presensi Harian (Riwayat Pertemuan)
              </h2>
              <p className="text-xs text-muted">
                Klik tombol &quot;Lihat Data&quot; untuk memfilter data presensi siswa pada tanggal tertentu
              </p>
            </div>
          </div>

          {dailySummaries.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted">
              Belum ada riwayat pertemuan.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tanggal Pertemuan</th>
                    <th>Gen</th>
                    <th>Total Siswa</th>
                    <th>Hadir</th>
                    <th>Sakit</th>
                    <th>Izin</th>
                    <th>Alfa</th>
                    <th className="text-right">Tingkat Hadir</th>
                    <th className="w-24 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {dailySummaries.map((ds) => {
                    const rate = ds.total > 0 ? Math.round((ds.hadir / ds.total) * 1000) / 10 : 0;
                    return (
                      <tr key={ds.tanggal}>
                        <td className="font-semibold text-foreground">
                          {formatTanggalIndo(ds.tanggal)} ({ds.tanggal})
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1">
                            {Array.from(ds.gens).map((g) => (
                              <span
                                key={g}
                                className={`badge font-semibold ${getGenBadgeColor(
                                  g
                                )}`}
                              >
                                GEN {g}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="text-foreground font-semibold tabular-nums">
                          {ds.total}
                        </td>
                        <td className="text-present font-semibold tabular-nums">
                          {ds.hadir}
                        </td>
                        <td className="text-warn tabular-nums">
                          {ds.sakit}
                        </td>
                        <td className="text-accent tabular-nums">{ds.izin}</td>
                        <td className="text-danger tabular-nums">{ds.alfa}</td>
                        <td className="text-right font-semibold tabular-nums">
                          <span className={rate >= 80 ? "text-present" : rate >= 65 ? "text-warn" : "text-danger"}>
                            {rate}%
                          </span>
                        </td>
                        <td className="text-center">
                          <button
                            onClick={() => {
                              const iso = formatTanggalToISO(ds.tanggal);
                              setFilters((f) => ({
                                ...f,
                                tanggalFrom: iso || "",
                                tanggalTo: iso || "",
                              }));
                            }}
                            className="btn btn-secondary min-h-[44px] px-2.5 py-1 text-xs font-semibold"
                            title={`Filter data presensi tanggal ${ds.tanggal}`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Lihat Data
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Class summaries */}
      <div className="card p-5">
        <h2 className="text-[13px] font-semibold text-foreground">
          Rekap Kehadiran per Kelas
        </h2>
        {stats.classSummaries.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted">Belum ada rekap per kelas.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nama Kelas</th>
                  <th>Jumlah Catatan</th>
                  <th>Jumlah Hadir</th>
                  <th>Tingkat Hadir (%)</th>
                </tr>
              </thead>
              <tbody>
                {stats.classSummaries.map((cs) => {
                  const rate = cs.totalRecords > 0
                    ? Math.round((cs.hadirCount / cs.totalRecords) * 1000) / 10
                    : 0;
                  return (
                    <tr key={cs.kelas}>
                      <td className="font-medium text-foreground">{cs.kelas}</td>
                      <td className="text-muted tabular-nums">{cs.totalRecords}</td>
                      <td className="text-muted tabular-nums">{cs.hadirCount}</td>
                      <td className="font-semibold tabular-nums">
                        <span className={rate >= 80 ? "text-present" : rate >= 65 ? "text-warn" : "text-danger"}>
                          {rate}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {filters.gen === "semua" && genSummaries.length > 0 && (
        <div className="card p-5">
          <h2 className="text-[13px] font-semibold text-foreground">
            Rekap Kehadiran per Gen
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Gen</th>
                  <th>Status</th>
                  <th>Total Catatan</th>
                  <th>Jumlah Hadir</th>
                  <th>Tingkat Hadir (%)</th>
                </tr>
              </thead>
              <tbody>
                {genSummaries.map((gs) => {
                  const rate = gs.total > 0
                    ? Math.round((gs.hadir / gs.total) * 1000) / 10
                    : 0;
                  return (
                    <tr key={gs.gen} className={gs.isLulus ? "opacity-60" : ""}>
                      <td className="font-medium text-foreground">
                        <span className="font-semibold">Gen {gs.gen}</span>
                      </td>
                      <td>
                        {gs.isLulus ? (
                          <span className="badge border-warn/40 bg-warn/15 text-warn">
                            Lulus
                          </span>
                        ) : (
                          <span className="badge border-present/40 bg-present/15 text-present">
                            Aktif
                          </span>
                        )}
                      </td>
                      <td className="text-muted tabular-nums">{gs.total}</td>
                      <td className="text-muted tabular-nums">{gs.hadir}</td>
                      <td className="font-semibold tabular-nums">
                        <span className={rate >= 80 ? "text-present" : rate >= 65 ? "text-warn" : "text-danger"}>
                          {rate}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
});