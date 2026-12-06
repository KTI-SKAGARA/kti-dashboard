"use client";

import { useEffect, useState, useCallback } from "react";
import type { DataHealthGroup, DataHealthReport } from "@/types/attendance";
import { getDataHealth } from "@/app/actions/attendance";
import { AlertTriangle, CheckCircle2, Clock, Loader2, RefreshCw } from "lucide-react";

/**
 * Panel Kesehatan Data — audit read-only pada isi sheet.
 * Tidak ada aksi menulis/mengubah data; hanya melaporkan temuan.
 */
export default function DataHealthPanel() {
  const [report, setReport] = useState<DataHealthReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const res = await getDataHealth();
    if (res.success && res.data) {
      setReport(res.data);
    } else {
      setError(res.error || "Gagal memuat kesehatan data.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span className="ml-2 text-[13px]">Menganalisis data…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-5 border border-danger/40 bg-danger/5 p-4 text-[13px] text-danger">
        {error}
      </div>
    );
  }

  if (!report) return null;

  return (
    <div className="mt-5 space-y-5">
      {/* Ringkasan */}
      <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
        <div>
          <p className="eyebrow">Audit baca-saja · tidak mengubah sheet</p>
          <h2 className="mt-1.5 font-serif text-[22px] leading-tight text-foreground">
            Kesehatan Data
          </h2>
          <p className="mt-1 text-[12.5px] text-muted">
            {report.totalRecords.toLocaleString("id-ID")} baris ·{" "}
            {report.totalStudents.toLocaleString("id-ID")} siswa terdaftar
          </p>
        </div>
        <button onClick={load} className="btn btn-secondary min-h-[44px] shrink-0 px-3">
          <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
          Periksa ulang
        </button>
      </div>

      {/* Status keseluruhan */}
      <div
        className={`flex items-center gap-2.5 border p-3 text-[13px] ${
          report.hasIssues
            ? "border-warn/40 bg-warn/5 text-warn"
            : "border-present/40 bg-present/5 text-present"
        }`}
      >
        {report.hasIssues ? (
          <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} />
        )}
        {report.hasIssues
          ? "Ada temuan yang perlu ditinjau."
          : "Tidak ada temuan — data tampak bersih."}
      </div>

      {/* Kebasian data (stale) */}
      {report.stale.length > 0 && (
        <div className="card p-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted" strokeWidth={1.75} />
            <h3 className="text-[13px] font-medium text-foreground">Kebasian data</h3>
          </div>
          <div className="mt-3 divide-y divide-border/60">
            {report.stale.map((s) => (
              <div key={s.gen} className="flex items-center justify-between py-2 text-[13px]">
                <span className="text-foreground">Gen {s.gen}</span>
                <span className="text-muted tabular-nums">
                  terakhir {s.lastTanggal} ·{" "}
                  <span className={s.daysSince > 14 ? "text-warn" : ""}>
                    {s.daysSince} hari lalu
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Kelompok temuan */}
      {report.groups.map((group) => (
        <HealthGroupCard key={group.key} group={group} />
      ))}
    </div>
  );
}

function HealthGroupCard({ group }: { group: DataHealthGroup }) {
  const clean = group.count === 0;

  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[13px] font-medium text-foreground">{group.label}</h3>
          <p className="mt-0.5 text-[11.5px] text-muted">{group.description}</p>
        </div>
        <span
          className={`badge shrink-0 ${
            clean ? "bg-present/15 text-present" : "bg-warn/15 text-warn"
          } tabular-nums`}
        >
          {group.count.toLocaleString("id-ID")}
        </span>
      </div>

      {!clean && group.items.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Nama</th>
                <th>Kelas</th>
                <th>Gen</th>
              </tr>
            </thead>
            <tbody>
              {group.items.map((it, i) => (
                <tr key={`${it.gen}-${it.tanggal}-${it.nama}-${i}`}>
                  <td className="whitespace-nowrap text-muted tabular-nums">{it.tanggal}</td>
                  <td className="text-foreground">{it.nama}</td>
                  <td className="whitespace-nowrap text-muted">{it.kelas}</td>
                  <td className="whitespace-nowrap text-muted">Gen {it.gen}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {group.count > group.items.length && (
            <p className="mt-2 text-[11px] text-muted">
              Menampilkan {group.items.length} dari {group.count} temuan.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
