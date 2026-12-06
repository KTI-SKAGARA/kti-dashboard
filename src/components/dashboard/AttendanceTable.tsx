"use client";

import { memo, useState } from "react";
import { type Gen, type TaggedRecord } from "@/types/attendance";
import { formatRupiah, getStatusBadgeClass } from "@/lib/utils";
import { PAGE_SIZE } from "@/lib/constants";
import Sheet from "@/components/ui/Sheet";
import {
  Loader2,
  Users,
  CheckSquare,
  Square,
  Pencil,
  Trash2,
  ArrowRightLeft,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  History,
} from "lucide-react";

interface AttendanceTableProps {
  records: TaggedRecord[]; // records halaman aktif (dari server)
  total: number; // total records setelah filter (dari server)
  loading: boolean;
  page: number;
  onPageChange: (page: number) => void;
  hasActiveFilter: boolean;
  selectedKeys: Set<string>;
  allSelected: boolean;
  onToggleSelectAll: () => void;
  onToggleSelect: (key: string) => void;
  onClearSelection: () => void;
  onBulkDelete: () => void;
  onBulkMove: () => void;
  onEdit: (record: TaggedRecord) => void;
  onDelete: (record: TaggedRecord) => void;
  onStudentDetail: (nama: string) => void;
  onFilterTanggal: (tanggal: string) => void;
  getGenBadgeColor: (gen: Gen) => string;
  canEdit: boolean;
  canDelete: boolean;
}

export default memo(function AttendanceTable({
  records,
  total,
  loading,
  page,
  onPageChange,
  hasActiveFilter,
  selectedKeys,
  allSelected,
  onToggleSelectAll,
  onToggleSelect,
  onClearSelection,
  onBulkDelete,
  onBulkMove,
  onEdit,
  onDelete,
  onStudentDetail,
  onFilterTanggal,
  getGenBadgeColor,
  canEdit,
  canDelete,
}: AttendanceTableProps) {
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const [selectMode, setSelectMode] = useState(false);
  const [menuRecord, setMenuRecord] = useState<TaggedRecord | null>(null);

  const keyOf = (r: TaggedRecord) => `${r._gen}|${r._rowId}`;

  const toggleSelectMode = () => {
    if (selectMode) onClearSelection();
    setSelectMode((v) => !v);
  };

  const empty = (
    <div className="py-16 text-center">
      <Users className="mx-auto h-8 w-8 text-muted" strokeWidth={1.5} />
      <p className="mt-2 px-6 text-sm text-muted">
        {hasActiveFilter
          ? "Tidak ada data yang cocok dengan filter yang dipilih."
          : "Belum ada data."}
      </p>
    </div>
  );

  const loader = (
    <div className="flex items-center justify-center gap-2 py-16">
      <Loader2 className="h-4 w-4 animate-spin text-accent" />
      <span className="text-[13px] text-muted">Memuat data...</span>
    </div>
  );

  const pager = totalPages > 1 && (
    <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-2.5">
      <p className="text-[11px] text-muted">
        <span className="num text-foreground">
          {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)}
        </span>{" "}
        dari <span className="num text-foreground">{total}</span>
      </p>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="btn btn-ghost min-h-[44px] min-w-[44px] p-2"
          aria-label="Halaman sebelumnya"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={1.75} />
        </button>
        <span className="num px-1 text-[12px] text-foreground">
          {page}/{totalPages}
        </span>
        <button
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          className="btn btn-ghost min-h-[44px] min-w-[44px] p-2"
          aria-label="Halaman berikutnya"
        >
          <ChevronRight className="h-5 w-5" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );

  return (
    <section className="mt-4 border-y border-border bg-surface">
      {loading ? (
        loader
      ) : records.length === 0 ? (
        empty
      ) : (
        <>
          {/* ---------- HP: daftar kartu ---------- */}
          <div className="md:hidden">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2">
              <p className="eyebrow">
                <span className="num text-foreground">{total}</span> catatan
              </p>
              {canDelete && (
                <button
                  onClick={toggleSelectMode}
                  className="min-h-[44px] px-1 text-[12px] font-medium text-accent"
                >
                  {selectMode ? "Batal" : "Pilih"}
                </button>
              )}
            </div>

            <ul>
              {records.map((r) => {
                const selected = selectedKeys.has(keyOf(r));
                return (
                  <li key={keyOf(r)} className="border-b border-border last:border-b-0">
                    <div className="flex items-stretch">
                      {selectMode && (
                        <button
                          onClick={() => onToggleSelect(keyOf(r))}
                          className="flex min-w-[48px] items-center justify-center"
                          aria-pressed={selected}
                          aria-label={selected ? "Batalkan pilihan" : "Pilih baris"}
                        >
                          {selected ? (
                            <CheckSquare className="h-5 w-5 text-accent" strokeWidth={1.75} />
                          ) : (
                            <Square className="h-5 w-5 text-muted" strokeWidth={1.75} />
                          )}
                        </button>
                      )}

                      <button
                        onClick={() =>
                          selectMode ? onToggleSelect(keyOf(r)) : onStudentDetail(r.nama)
                        }
                        className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 pr-2 text-left active:bg-surface-2/60"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium uppercase leading-tight text-foreground">
                            {r.nama}
                          </p>
                          <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 font-mono text-[10px] text-muted">
                            <span>{r.tanggal}</span>
                            <span className="text-border-strong">·</span>
                            <span>{r.kelas}</span>
                            <span className="text-border-strong">·</span>
                            <span>Gen {r._gen}</span>
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <span className={`badge ${getStatusBadgeClass(r.statusAbsen)}`}>
                            {r.statusAbsen}
                          </span>
                          <span className="num text-[11px] text-muted">
                            {r.nominalKas > 0 ? formatRupiah(r.nominalKas) : "—"}
                          </span>
                        </div>
                      </button>

                      {!selectMode && (canEdit || canDelete) && (
                        <button
                          onClick={() => setMenuRecord(r)}
                          className="flex min-w-[44px] items-center justify-center text-muted"
                          aria-label={`Aksi untuk ${r.nama}`}
                        >
                          <MoreVertical className="h-[18px] w-[18px]" strokeWidth={1.75} />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            {pager}
          </div>

          {/* ---------- Desktop: tabel buku besar ---------- */}
          <div className="hidden md:block">
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    {canDelete && (
                      <th className="w-10">
                        <button
                          onClick={onToggleSelectAll}
                          className="btn btn-ghost min-h-[44px] min-w-[44px] p-2"
                          title={allSelected ? "Batalkan semua" : "Pilih semua"}
                        >
                          {allSelected ? (
                            <CheckSquare className="h-4 w-4 text-accent" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </button>
                      </th>
                    )}
                    <th className="w-10">No</th>
                    <th>Tanggal</th>
                    <th>Nama</th>
                    <th>Kelas</th>
                    <th>Status</th>
                    <th className="text-right">Kas</th>
                    <th>Gen</th>
                    <th className="w-24"></th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r, i) => (
                    <tr key={keyOf(r)}>
                      {canDelete && (
                        <td>
                          <button
                            onClick={() => onToggleSelect(keyOf(r))}
                            className="btn btn-ghost min-h-[44px] min-w-[44px] p-2"
                            title="Pilih"
                          >
                            {selectedKeys.has(keyOf(r)) ? (
                              <CheckSquare className="h-4 w-4 text-accent" />
                            ) : (
                              <Square className="h-4 w-4" />
                            )}
                          </button>
                        </td>
                      )}
                      <td className="num text-muted">
                        {(page - 1) * PAGE_SIZE + i + 1}
                      </td>
                      <td className="whitespace-nowrap">
                        <button
                          onClick={() => onFilterTanggal(r.tanggal)}
                          className="num text-muted hover:text-accent hover:underline"
                          title={`Filter hanya tanggal ${r.tanggal}`}
                        >
                          {r.tanggal}
                        </button>
                      </td>
                      <td>
                        <button
                          onClick={() => onStudentDetail(r.nama)}
                          title={r.nama}
                          className="font-medium uppercase text-foreground underline decoration-accent/40 decoration-dashed underline-offset-2 hover:text-accent hover:decoration-accent"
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
                      <td className="num text-right">
                        {r.nominalKas > 0 ? formatRupiah(r.nominalKas) : "—"}
                      </td>
                      <td>
                        <span className={`badge ${getGenBadgeColor(r._gen)}`}>
                          {r._gen}
                        </span>
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            onClick={() => onEdit(r)}
                            className="btn btn-ghost min-h-[40px] min-w-[40px] p-2"
                            title="Edit data & ubah Gen"
                          >
                            <Pencil className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                          {canDelete && (
                            <button
                              onClick={() => onDelete(r)}
                              className="btn btn-ghost min-h-[40px] min-w-[40px] p-2 hover:!text-danger"
                              title="Hapus"
                            >
                              <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Bulk action bar (desktop) */}
            {canDelete && selectedKeys.size > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-2 px-4 py-2.5">
                <p className="text-[12px] text-foreground">
                  <span className="num">{selectedKeys.size}</span> catatan dipilih
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={onClearSelection}
                    className="btn btn-ghost min-h-[40px] px-3 py-2"
                  >
                    Batal
                  </button>
                  <button
                    onClick={onBulkMove}
                    className="btn btn-secondary min-h-[40px] px-3 py-2"
                    title="Pindahkan semua catatan yang dipilih ke Gen lain"
                  >
                    <ArrowRightLeft className="h-4 w-4 text-accent" strokeWidth={1.75} />
                    Pindah Gen ({selectedKeys.size})
                  </button>
                  <button
                    onClick={onBulkDelete}
                    className="btn btn-danger min-h-[40px] px-3 py-2"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                    Hapus
                  </button>
                </div>
              </div>
            )}

            {pager}
          </div>

          {/* Bilah aksi massal — menempel di atas navigasi bawah */}
          {canDelete && selectMode && selectedKeys.size > 0 && (
            <div className="fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-20 border-t border-border bg-surface px-3 py-2 md:hidden">
              <div className="flex items-center gap-2">
                <p className="flex-1 text-[12px] text-foreground">
                  <span className="num">{selectedKeys.size}</span> dipilih
                </p>
                <button
                  onClick={onBulkMove}
                  className="btn btn-secondary min-h-[44px] px-3"
                >
                  Pindah
                </button>
                <button
                  onClick={onBulkDelete}
                  className="btn btn-danger min-h-[44px] px-3"
                >
                  Hapus
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Menu aksi per baris (HP) */}
      <Sheet
        open={!!menuRecord}
        onClose={() => setMenuRecord(null)}
        title={menuRecord?.nama ?? ""}
        description={
          menuRecord
            ? `${menuRecord.tanggal} · ${menuRecord.kelas} · Gen ${menuRecord._gen}`
            : undefined
        }
      >
        <div className="divide-y divide-border border-y border-border">
          <button
            type="button"
            onClick={() => {
              const r = menuRecord;
              setMenuRecord(null);
              if (r) onStudentDetail(r.nama);
            }}
            className="flex min-h-[52px] w-full items-center gap-3 px-1 text-left text-[13px] text-foreground"
          >
            <History className="h-4 w-4 text-muted" strokeWidth={1.75} />
            Riwayat siswa
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                const r = menuRecord;
                setMenuRecord(null);
                if (r) onEdit(r);
              }}
              className="flex min-h-[52px] w-full items-center gap-3 px-1 text-left text-[13px] text-foreground"
            >
              <Pencil className="h-4 w-4 text-muted" strokeWidth={1.75} />
              Edit catatan
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => {
                const r = menuRecord;
                setMenuRecord(null);
                if (r) onDelete(r);
              }}
              className="flex min-h-[52px] w-full items-center gap-3 px-1 text-left text-[13px] text-danger"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.75} />
              Hapus catatan
            </button>
          )}
        </div>
      </Sheet>
    </section>
  );
});
