"use client";

import { useMemo, memo, useState } from "react";
import { type FilterOptions, type FilterState, type Gen } from "@/types/attendance";
import {
  formatBulanTahun,
  formatTanggalIndo,
  parseISOTanggal,
} from "@/lib/utils";
import { SKAGARA_CLASSES } from "@/types/attendance";
import Sheet from "@/components/ui/Sheet";
import {
  Search,
  FilterX,
  RefreshCw,
  Download,
  Calendar,
  SlidersHorizontal,
  X,
} from "lucide-react";

interface FilterBarProps {
  filters: FilterState;
  onFiltersChange: (filters: FilterState) => void;
  filterOptions: FilterOptions;
  activeGens: Gen[];
  hasActiveFilter: boolean;
  recordsTotal: number;
  onReload: () => void;
  onExport: () => void;
}

const STATUS_OPTIONS = [
  { id: "" as const, label: "Semua" },
  { id: "Hadir" as const, label: "Hadir" },
  { id: "Sakit" as const, label: "Sakit" },
  { id: "Izin" as const, label: "Izin" },
  { id: "Alfa" as const, label: "Alfa" },
];

export default memo(function FilterBar({
  filters,
  onFiltersChange,
  filterOptions,
  activeGens,
  hasActiveFilter,
  recordsTotal,
  onReload,
  onExport,
}: FilterBarProps) {
  const [open, setOpen] = useState(false);

  const setFilters = (updater: (prev: FilterState) => FilterState) => {
    onFiltersChange(updater(filters));
  };

  const mergedClasses = useMemo(
    () =>
      Array.from(new Set([...SKAGARA_CLASSES, ...filterOptions.kelasList])).sort(
        (a, b) => a.localeCompare(b, "id")
      ),
    [filterOptions.kelasList]
  );

  const activeCount = [
    filters.gen !== "semua",
    filters.status !== "",
    filters.bulan !== "",
    filters.kelas !== "",
    filters.tanggalFrom !== "",
    filters.tanggalTo !== "",
    filters.search !== "",
  ].filter(Boolean).length;

  const resetFilters = () =>
    onFiltersChange({
      gen: filters.gen,
      kelas: "",
      bulan: "",
      tanggalFrom: "",
      tanggalTo: "",
      status: "",
      search: "",
    });

  const searchBox = (
    <div className="flex min-h-[44px] items-center gap-2 border border-border bg-surface px-2.5 transition-colors focus-within:border-accent">
      <Search className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
      <input
        type="text"
        placeholder="Cari nama..."
        aria-label="Cari nama siswa"
        className="min-w-0 flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted"
        value={filters.search}
        onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
      />
      {filters.search && (
        <button
          type="button"
          onClick={() => setFilters((f) => ({ ...f, search: "" }))}
          aria-label="Hapus pencarian"
          className="p-1 text-muted"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      )}
    </div>
  );

  /* ---------------- HP: pencarian + satu tombol filter ---------------- */
  const mobile = (
    <div className="mt-4 md:hidden">
      <div className="flex items-center gap-2">
        <div className="flex-1">{searchBox}</div>
        <button
          onClick={() => setOpen(true)}
          className="btn btn-secondary min-h-[44px] shrink-0 gap-1.5 px-3"
          aria-haspopup="dialog"
        >
          <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />
          Filter
          {activeCount > 0 && (
            <span className="num bg-foreground px-1.5 py-0.5 text-[10px] leading-none text-background">
              {activeCount}
            </span>
          )}
        </button>
      </div>

      {activeCount > 0 && (
        <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-1">
          {filters.gen !== "semua" && (
            <button
              onClick={() => setFilters((f) => ({ ...f, gen: "semua" }))}
              className="chip min-h-[32px] gap-1.5 py-1 text-[11px]"
            >
              Gen {filters.gen}
              <X className="h-3 w-3" strokeWidth={2} />
            </button>
          )}
          {filters.status !== "" && (
            <button
              onClick={() => setFilters((f) => ({ ...f, status: "" }))}
              className="chip min-h-[32px] gap-1.5 py-1 text-[11px]"
            >
              {filters.status}
              <X className="h-3 w-3" strokeWidth={2} />
            </button>
          )}
          {filters.bulan !== "" && (
            <button
              onClick={() => setFilters((f) => ({ ...f, bulan: "" }))}
              className="chip min-h-[32px] gap-1.5 py-1 text-[11px]"
            >
              {formatBulanTahun(filters.bulan)}
              <X className="h-3 w-3" strokeWidth={2} />
            </button>
          )}
          {filters.kelas !== "" && (
            <button
              onClick={() => setFilters((f) => ({ ...f, kelas: "" }))}
              className="chip min-h-[32px] gap-1.5 py-1 text-[11px]"
            >
              {filters.kelas}
              <X className="h-3 w-3" strokeWidth={2} />
            </button>
          )}
          {(filters.tanggalFrom || filters.tanggalTo) && (
            <button
              onClick={() =>
                setFilters((f) => ({ ...f, tanggalFrom: "", tanggalTo: "" }))
              }
              className="chip min-h-[32px] gap-1.5 py-1 text-[11px]"
            >
              Tanggal
              <X className="h-3 w-3" strokeWidth={2} />
            </button>
          )}
          <button
            onClick={resetFilters}
            className="ml-1 shrink-0 eyebrow text-accent"
          >
            Reset
          </button>
        </div>
      )}
    </div>
  );

  /* ---------------- Desktop: dua baris filter ---------------- */
  const desktop = (
    <div className="mt-5 hidden md:block">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="eyebrow mr-1.5">Angkatan</span>
          <button
            onClick={() => setFilters((f) => ({ ...f, gen: "semua" }))}
            className={`chip min-h-[40px] ${filters.gen === "semua" ? "chip-on" : ""}`}
          >
            Semua Gen
          </button>
          {activeGens.map((g) => (
            <button
              key={g}
              onClick={() => setFilters((f) => ({ ...f, gen: g }))}
              className={`chip min-h-[40px] ${filters.gen === g ? "chip-on" : ""}`}
            >
              Gen {g}
            </button>
          ))}
        </div>

        <div className="flex flex-1 items-center justify-end gap-1.5">
          <div className="w-full max-w-[240px]">{searchBox}</div>
          {hasActiveFilter && (
            <button
              onClick={resetFilters}
              className="btn btn-ghost min-h-[44px] min-w-[44px] px-2 py-2"
              title="Hapus semua filter"
            >
              <FilterX className="h-4 w-4" strokeWidth={1.75} />
            </button>
          )}
          <button
            onClick={onReload}
            className="btn btn-ghost min-h-[44px] min-w-[44px] px-2 py-2"
            title="Muat ulang data"
          >
            <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <button
            onClick={onExport}
            disabled={recordsTotal === 0}
            className="btn btn-primary min-h-[44px] px-3 py-2"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} />
            Ekspor
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="eyebrow mr-1.5">Status</span>
          {STATUS_OPTIONS.map((st) => (
            <button
              key={st.id}
              onClick={() => setFilters((prev) => ({ ...prev, status: st.id }))}
              className={`chip min-h-[40px] ${filters.status === st.id ? "chip-on" : ""}`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="eyebrow mr-0.5">Tanggal</span>
          <input
            type="date"
            aria-label="Dari tanggal"
            title="Dari tanggal"
            value={filters.tanggalFrom}
            onChange={(e) => setFilters((f) => ({ ...f, tanggalFrom: e.target.value }))}
            className="input min-h-[40px] w-auto"
          />
          <span className="font-mono text-[10px] tracking-[0.12em] text-muted">s/d</span>
          <input
            type="date"
            aria-label="Sampai tanggal"
            title="Sampai tanggal"
            value={filters.tanggalTo}
            onChange={(e) => setFilters((f) => ({ ...f, tanggalTo: e.target.value }))}
            className="input min-h-[40px] w-auto"
          />
        </div>

        <select
          aria-label="Filter bulan"
          className="select min-h-[40px] w-auto"
          value={filters.bulan}
          onChange={(e) => setFilters((f) => ({ ...f, bulan: e.target.value }))}
        >
          <option value="">Semua Bulan</option>
          {filterOptions.bulanList.map((b) => (
            <option key={b} value={b}>
              {formatBulanTahun(b)}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter kelas"
          className="select min-h-[40px] w-auto"
          value={filters.kelas}
          onChange={(e) => setFilters((f) => ({ ...f, kelas: e.target.value }))}
        >
          <option value="">Semua Kelas</option>
          {mergedClasses.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
      </div>

      {(filters.tanggalFrom || filters.tanggalTo) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-l-2 border-accent bg-accent/5 px-3 py-2 text-xs">
          <Calendar className="h-3.5 w-3.5 text-accent" strokeWidth={1.75} />
          <span className="text-foreground">
            Rentang tanggal:{" "}
            <strong className="num font-medium">
              {filters.tanggalFrom
                ? `${formatTanggalIndo(parseISOTanggal(filters.tanggalFrom))} (${parseISOTanggal(filters.tanggalFrom)})`
                : "Awal"}
            </strong>{" "}
            s/d{" "}
            <strong className="num font-medium">
              {filters.tanggalTo
                ? `${formatTanggalIndo(parseISOTanggal(filters.tanggalTo))} (${parseISOTanggal(filters.tanggalTo)})`
                : "Sekarang"}
            </strong>
          </span>
          <button
            onClick={() => setFilters((f) => ({ ...f, tanggalFrom: "", tanggalTo: "" }))}
            className="ml-auto eyebrow text-accent hover:underline"
          >
            Reset tanggal
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {mobile}
      {desktop}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Filter data"
        description="Berlaku langsung pada tabel."
        footer={
          <div className="flex items-center gap-2">
            <button
              onClick={resetFilters}
              disabled={activeCount === 0}
              className="btn btn-secondary min-h-[46px] flex-1"
            >
              Reset filter
            </button>
            <button onClick={() => setOpen(false)} className="btn btn-primary min-h-[46px] flex-1">
              Tutup
            </button>
          </div>
        }
      >
        <div className="space-y-5">
          <div>
            <p className="label">Angkatan</p>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setFilters((f) => ({ ...f, gen: "semua" }))}
                className={`chip min-h-[44px] ${filters.gen === "semua" ? "chip-on" : ""}`}
              >
                Semua
              </button>
              {activeGens.map((g) => (
                <button
                  key={g}
                  onClick={() => setFilters((f) => ({ ...f, gen: g }))}
                  className={`chip min-h-[44px] ${filters.gen === g ? "chip-on" : ""}`}
                >
                  Gen {g}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="label">Status</p>
            <div className="flex flex-wrap gap-1.5">
              {STATUS_OPTIONS.map((st) => (
                <button
                  key={st.id}
                  onClick={() => setFilters((prev) => ({ ...prev, status: st.id }))}
                  className={`chip min-h-[44px] ${filters.status === st.id ? "chip-on" : ""}`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="label">Rentang tanggal</p>
            <div className="flex items-center gap-2">
              <input
                type="date"
                aria-label="Dari tanggal"
                value={filters.tanggalFrom}
                onChange={(e) => setFilters((f) => ({ ...f, tanggalFrom: e.target.value }))}
                className="input min-h-[44px] flex-1"
              />
              <span className="font-mono text-[10px] text-muted">s/d</span>
              <input
                type="date"
                aria-label="Sampai tanggal"
                value={filters.tanggalTo}
                onChange={(e) => setFilters((f) => ({ ...f, tanggalTo: e.target.value }))}
                className="input min-h-[44px] flex-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="label">Bulan</p>
              <select
                aria-label="Filter bulan"
                className="select min-h-[44px]"
                value={filters.bulan}
                onChange={(e) => setFilters((f) => ({ ...f, bulan: e.target.value }))}
              >
                <option value="">Semua</option>
                {filterOptions.bulanList.map((b) => (
                  <option key={b} value={b}>
                    {formatBulanTahun(b)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <p className="label">Kelas</p>
              <select
                aria-label="Filter kelas"
                className="select min-h-[44px]"
                value={filters.kelas}
                onChange={(e) => setFilters((f) => ({ ...f, kelas: e.target.value }))}
              >
                <option value="">Semua</option>
                {mergedClasses.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </Sheet>
    </>
  );
});
