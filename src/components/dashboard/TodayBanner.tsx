"use client";

import { memo } from "react";
import { Calendar } from "lucide-react";
import { formatRupiah, getTodayISO } from "@/lib/utils";
import type { FilterState } from "@/types/attendance";

interface TodayBannerProps {
  dateLabel: string;
  total: number;
  hadir: number;
  sakit: number;
  izin: number;
  alfa: number;
  kas: number;
  filters: FilterState;
  onFilterToday: () => void;
  /** Tanggal data terakhir (DD/MM/YYYY) + aksi saring ke tanggal itu, bila hari ini kosong. */
  latestTanggal?: string;
  onFilterLatest?: () => void;
}

const stats = [
  { label: "Total", key: "total" as const, dot: "bg-border-strong" },
  { label: "Hadir", key: "hadir" as const, dot: "bg-present" },
  { label: "Sakit", key: "sakit" as const, dot: "bg-warn" },
  { label: "Izin", key: "izin" as const, dot: "bg-info" },
  { label: "Alfa", key: "alfa" as const, dot: "bg-red-600" },
];

export default memo(function TodayBanner({
  dateLabel,
  total,
  hadir,
  sakit,
  izin,
  alfa,
  kas,
  filters,
  onFilterToday,
  latestTanggal,
  onFilterLatest,
}: TodayBannerProps) {
  const alreadyFiltered =
    filters.tanggalFrom === getTodayISO() && filters.tanggalTo === getTodayISO();

  const value = (key: (typeof stats)[number]["key"]) =>
    key === "total" ? total : key === "hadir" ? hadir : key === "sakit" ? sakit : key === "izin" ? izin : alfa;

  return (
    <div className="mt-4 border-y border-border md:mt-6">
      {/* Baris tanggal */}
      <div className="flex items-center justify-between gap-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="eyebrow shrink-0">Hari ini</span>
          <span className="truncate text-[12.5px] font-medium text-foreground">
            {dateLabel}
          </span>
        </div>
        {total > 0 && !alreadyFiltered && (
          <button
            onClick={onFilterToday}
            className="-mr-1 flex min-h-[44px] shrink-0 items-center gap-1.5 px-1 eyebrow text-accent"
          >
            <Calendar className="h-3 w-3" strokeWidth={1.75} />
            Saring
          </button>
        )}
      </div>

      {total === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-3">
          <p className="text-[12px] text-muted">
            Belum ada catatan hari ini.
            {latestTanggal && (
              <span className="text-muted"> Data terakhir {latestTanggal}.</span>
            )}
          </p>
          {latestTanggal && onFilterLatest && (
            <button
              onClick={onFilterLatest}
              className="flex min-h-[40px] shrink-0 items-center gap-1.5 px-1 eyebrow text-accent"
            >
              <Calendar className="h-3 w-3" strokeWidth={1.75} />
              Lihat data terakhir
            </button>
          )}
        </div>
      ) : (
        <>
          {/* HP: lima kolom rapi selebar layar */}
          <div className="grid grid-cols-5 divide-x divide-border border-t border-border md:hidden">
            {stats.map((s) => (
              <div key={s.label} className="px-1 py-2 text-center">
                <p className="num text-[15px] font-semibold leading-none text-foreground">
                  {value(s.key)}
                </p>
                <p className="mt-1.5 eyebrow text-muted">
                  {s.label}
                </p>
              </div>
            ))}
          </div>
          {kas > 0 && (
            <div className="flex items-center justify-between border-t border-border py-2 md:hidden">
              <span className="eyebrow">Kas hari ini</span>
              <span className="num text-[13px] font-semibold text-foreground">
                {formatRupiah(kas)}
              </span>
            </div>
          )}

          {/* Desktop: satu baris rata kanan */}
          <div className="hidden flex-wrap items-baseline justify-end gap-x-5 gap-y-2 border-t border-border py-3 md:flex">
            {stats.map((s) => (
              <div key={s.label} className="flex items-baseline gap-1.5">
                <span className={`mr-0.5 inline-block h-1.5 w-1.5 rounded-full ${s.dot}`} />
                <span className="num text-[15px] font-semibold leading-none text-foreground">
                  {value(s.key)}
                </span>
                <span className="eyebrow !text-[8.5px]">{s.label}</span>
              </div>
            ))}
            {kas > 0 && (
              <div className="flex items-baseline gap-1.5 border-l border-border pl-5">
                <span className="num text-[15px] font-semibold leading-none text-foreground">
                  {formatRupiah(kas)}
                </span>
                <span className="eyebrow !text-[8.5px]">Kas</span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
});
