"use client";

import { useState, useMemo } from "react";
import {
  type Gen,
  type TaggedRecord,
} from "@/types/attendance";
import {
  formatRupiah,
  formatTanggalIndo,
  formatBulanTahun,
  getTodayFormatted,
  getGenBadgeColor,
} from "@/lib/utils";
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  ArrowRight,
} from "lucide-react";

interface AttendanceCalendarProps {
  records: TaggedRecord[];
  selectedDate: string; // DD/MM/YYYY
  onSelectDate: (tanggal: string) => void;
  onOpenTableMode?: () => void;
}

const DAYS_OF_WEEK = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export default function AttendanceCalendar({
  records,
  selectedDate,
  onSelectDate,
  onOpenTableMode,
}: AttendanceCalendarProps) {
  // Calendar month state (default to current date or selected date's month)
  const [currentYear, setCurrentYear] = useState(() => {
    if (selectedDate) {
      const parts = selectedDate.split("/");
      if (parts.length === 3) return parseInt(parts[2], 10);
    }
    return new Date().getFullYear();
  });

  const [currentMonth, setCurrentMonth] = useState(() => {
    if (selectedDate) {
      const parts = selectedDate.split("/");
      if (parts.length === 3) return parseInt(parts[1], 10) - 1; // 0-indexed
    }
    return new Date().getMonth();
  });

  // Map of date string "DD/MM/YYYY" -> list of records on that date
  const dateMap = useMemo(() => {
    const map = new Map<string, TaggedRecord[]>();
    for (const r of records) {
      if (!r.tanggal) continue;
      const list = map.get(r.tanggal) || [];
      list.push(r);
      map.set(r.tanggal, list);
    }
    return map;
  }, [records]);

  // Meeting stats per date in the current month
  const monthMeetings = useMemo(() => {
    const mm = String(currentMonth + 1).padStart(2, "0");
    const yyyy = String(currentYear);
    const prefix = `-${mm}-${yyyy}`;

    const list: {
      tanggal: string;
      total: number;
      hadir: number;
      sakit: number;
      izin: number;
      alfa: number;
      kas: number;
      gens: Set<Gen>;
    }[] = [];

    for (const [tanggal, dayRecs] of dateMap.entries()) {
      if (tanggal.endsWith(prefix) || tanggal.includes(`/${mm}/${yyyy}`)) {
        const hadir = dayRecs.filter((r) => r.statusAbsen === "Hadir").length;
        const sakit = dayRecs.filter((r) => r.statusAbsen === "Sakit").length;
        const izin = dayRecs.filter((r) => r.statusAbsen === "Izin").length;
        const alfa = dayRecs.filter((r) => r.statusAbsen === "Alfa").length;
        const kas = dayRecs.reduce((sum, r) => sum + r.nominalKas, 0);
        const gens = new Set<Gen>(dayRecs.map((r) => r._gen));

        list.push({
          tanggal,
          total: dayRecs.length,
          hadir,
          sakit,
          izin,
          alfa,
          kas,
          gens,
        });
      }
    }

    return list.sort((a, b) => {
      const [ad] = a.tanggal.split("/").map(Number);
      const [bd] = b.tanggal.split("/").map(Number);
      return ad - bd;
    });
  }, [dateMap, currentMonth, currentYear]);

  // Days matrix for the calendar grid
  const calendarGrid = useMemo(() => {
    const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

    const cells: {
      dayNumber: number;
      isCurrentMonth: boolean;
      dateKey: string;
    }[] = [];

    // Leading days from previous month
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const day = daysInPrevMonth - i;
      const prevMonthNum = currentMonth === 0 ? 12 : currentMonth;
      const prevYearNum = currentMonth === 0 ? currentYear - 1 : currentYear;
      const dateKey = `${String(day).padStart(2, "0")}/${String(prevMonthNum).padStart(2, "0")}/${prevYearNum}`;
      cells.push({ dayNumber: day, isCurrentMonth: false, dateKey });
    }

    // Days in current month
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = `${String(day).padStart(2, "0")}/${String(currentMonth + 1).padStart(2, "0")}/${currentYear}`;
      cells.push({ dayNumber: day, isCurrentMonth: true, dateKey });
    }

    // Trailing days from next month to fill grid (42 cells total for 6 rows)
    const remaining = 42 - cells.length;
    for (let day = 1; day <= remaining; day++) {
      const nextMonthNum = currentMonth === 11 ? 1 : currentMonth + 2;
      const nextYearNum = currentMonth === 11 ? currentYear + 1 : currentYear;
      const dateKey = `${String(day).padStart(2, "0")}/${String(nextMonthNum).padStart(2, "0")}/${nextYearNum}`;
      cells.push({ dayNumber: day, isCurrentMonth: false, dateKey });
    }

    return cells;
  }, [currentYear, currentMonth]);

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const jumpToToday = () => {
    const now = new Date();
    setCurrentYear(now.getFullYear());
    setCurrentMonth(now.getMonth());
    onSelectDate(getTodayFormatted());
  };

  // Selected date's records and summary
  const selectedRecords = useMemo(() => {
    if (!selectedDate) return [];
    return dateMap.get(selectedDate) || [];
  }, [dateMap, selectedDate]);

  const selectedSummary = useMemo(() => {
    if (!selectedRecords.length) return null;
    const total = selectedRecords.length;
    const hadir = selectedRecords.filter((r) => r.statusAbsen === "Hadir").length;
    const sakit = selectedRecords.filter((r) => r.statusAbsen === "Sakit").length;
    const izin = selectedRecords.filter((r) => r.statusAbsen === "Izin").length;
    const alfa = selectedRecords.filter((r) => r.statusAbsen === "Alfa").length;
    const kas = selectedRecords.reduce((sum, r) => sum + r.nominalKas, 0);
    const gens = Array.from(new Set(selectedRecords.map((r) => r._gen)));
    const classes = Array.from(new Set(selectedRecords.map((r) => r.kelas))).sort();

    return { total, hadir, sakit, izin, alfa, kas, gens, classes };
  }, [selectedRecords]);

  const monthLabel = formatBulanTahun(
    `${String(currentMonth + 1).padStart(2, "0")}-${currentYear}`
  );

  const todayFormatted = getTodayFormatted();

  return (
    <div className="space-y-4">
      {/* Calendar Header & Controls */}
      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center border border-accent/40 bg-accent/10 text-accent">
              <CalendarIcon className="h-5 w-5" />
            </div>
            <div>
              <p className="eyebrow text-accent">
                Kalender Pertemuan &amp; Presensi
              </p>
              <h2 className="text-xl font-semibold text-foreground">
                {monthLabel}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={jumpToToday}
              className="btn btn-ghost min-h-[44px] px-3 py-1.5 text-xs font-semibold text-accent"
              title="Lompat ke hari ini"
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={handlePrevMonth}
              className="btn btn-secondary min-h-[44px] min-w-[44px] p-2"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              className="btn btn-secondary min-h-[44px] min-w-[44px] p-2"
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Days of week header */}
        <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11.5px] font-medium text-muted">
          {DAYS_OF_WEEK.map((d, i) => (
            <div
              key={d}
              className={`py-1.5 ${i === 0 ? "text-danger" : i === 6 ? "text-accent" : ""}`}
            >
              {d}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="mt-1 grid grid-cols-7 gap-1.5">
          {calendarGrid.map((cell, idx) => {
            const dayRecords = dateMap.get(cell.dateKey) || [];
            const hasMeeting = dayRecords.length > 0;
            const isSelected = selectedDate === cell.dateKey;
            const isToday = cell.dateKey === todayFormatted;
            const hadirCount = dayRecords.filter((r) => r.statusAbsen === "Hadir").length;

            return (
              <button
                key={`${cell.dateKey}-${idx}`}
                type="button"
                onClick={() => onSelectDate(cell.dateKey)}
                className={`relative flex min-h-[68px] flex-col justify-between rounded-xl border p-1.5 text-left transition-colors sm:min-h-[76px] sm:p-2 ${
                  isSelected
                    ? "border-accent bg-accent/20 ring-1 ring-accent text-foreground font-semibold"
                    : hasMeeting
                    ? "border-accent/40 bg-surface hover:border-accent hover:bg-accent/5"
                    : cell.isCurrentMonth
                    ? "border-border/60 bg-surface/60 text-foreground hover:border-border hover:bg-surface"
                    : "border-transparent bg-transparent text-muted/40 opacity-40 hover:opacity-70"
                }`}
              >
                {/* Day header */}
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs tabular-nums ${
                      isToday
                        ? "flex h-5 w-5 items-center justify-center rounded-full bg-accent font-semibold text-on-accent"
                        : isSelected
                        ? "font-semibold text-accent"
                        : hasMeeting
                        ? "font-semibold text-foreground"
                        : "text-muted"
                    }`}
                  >
                    {cell.dayNumber}
                  </span>

                  {hasMeeting && (
                    <span className="flex h-2 w-2 rounded-full bg-present ring-1 ring-surface" />
                  )}
                </div>

                {/* Meeting content badge */}
                {hasMeeting ? (
                  <div className="mt-1">
                    <span className="inline-block truncate rounded-md bg-present/15 px-1 py-0.5 text-[9px] font-semibold text-present sm:text-[10px]">
                      {hadirCount} Hadir
                    </span>
                  </div>
                ) : (
                  <div className="h-4" />
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs text-muted">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="h-2.5 w-2.5 rounded-full bg-present" />
              Ada Pertemuan / Presensi
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <span className="h-2.5 w-2.5 rounded-full border border-accent bg-accent/20" />
              Tanggal Terpilih
            </span>
          </div>

          <p className="text-[11px] font-semibold text-muted">
            Total {monthMeetings.length} pertemuan pada {monthLabel}
          </p>
        </div>
      </div>

      {/* Selected Date Inspector Card */}
      {selectedDate && (
        <div className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <div>
              <p className="eyebrow text-accent">
                Detail Presensi Tanggal Terpilih
              </p>
              <h3 className="text-lg font-semibold text-foreground">
                {formatTanggalIndo(selectedDate)} ({selectedDate})
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectDate("")}
                className="btn btn-ghost min-h-[44px] px-3 py-1.5 text-xs font-semibold"
              >
                Tutup Pilihan
              </button>
              {onOpenTableMode && (
                <button
                  type="button"
                  onClick={onOpenTableMode}
                  className="btn btn-primary min-h-[44px] px-3 py-1.5 text-xs font-semibold"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                  Buka di Mode Tabel
                </button>
              )}
            </div>
          </div>

          {selectedSummary ? (
            <div className="mt-4 space-y-4">
              {/* Ringkasan status: satu strip bergaris, bukan lima kotak */}
              <dl className="grid grid-cols-5 divide-x divide-border border-y border-border">
                {[
                  { label: "Siswa", value: selectedSummary.total, tone: "text-foreground" },
                  { label: "Hadir", value: selectedSummary.hadir, tone: "text-present" },
                  { label: "Sakit", value: selectedSummary.sakit, tone: "text-warn" },
                  { label: "Izin", value: selectedSummary.izin, tone: "text-accent" },
                  { label: "Alfa", value: selectedSummary.alfa, tone: "text-danger" },
                ].map((cell) => (
                  <div key={cell.label} className="px-1 py-2.5 text-center">
                    <dt className="eyebrow">{cell.label}</dt>
                    <dd className={`num mt-0.5 text-base font-semibold ${cell.tone}`}>
                      {cell.value}
                    </dd>
                  </div>
                ))}
              </dl>

              {/* Cash & Gen banner */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">Total Kas Masuk:</span>
                  <span className="text-base font-semibold text-accent">
                    {formatRupiah(selectedSummary.kas)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-muted">Generasi:</span>
                  {selectedSummary.gens.map((g) => (
                    <span
                      key={g}
                      className={`badge font-semibold ${getGenBadgeColor(g)} px-2 py-0.5`}
                    >
                      GEN {g}
                    </span>
                  ))}
                </div>
              </div>

              {/* Student list preview */}
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th className="w-10">No</th>
                      <th>Nama Siswa</th>
                      <th>Kelas</th>
                      <th>Status</th>
                      <th className="text-right">Kas (Rp)</th>
                      <th>Gen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedRecords.map((r, i) => (
                      <tr key={`${r._gen}-${r.nama}-${r._rowId}`}>
                        <td className="text-muted tabular-nums">{i + 1}</td>
                        <td title={r.nama} className="max-w-[200px] truncate font-medium uppercase text-foreground">
                          {r.nama}
                        </td>
                        <td className="text-muted">{r.kelas}</td>
                        <td>
                          <span
                            className={`badge ${
                              r.statusAbsen === "Hadir"
                                ? "bg-present/15 text-present"
                                : r.statusAbsen === "Sakit"
                                ? "bg-warn/15 text-warn"
                                : r.statusAbsen === "Izin"
                                ? "bg-accent/15 text-accent"
                                : "bg-danger/15 text-danger"
                            }`}
                          >
                            {r.statusAbsen}
                          </span>
                        </td>
                        <td className="text-right tabular-nums font-medium text-foreground">
                          {r.nominalKas > 0 ? formatRupiah(r.nominalKas) : "—"}
                        </td>
                        <td>
                          <span className={`badge font-semibold ${getGenBadgeColor(r._gen)}`}>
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
            <div className="py-8 text-center text-xs text-muted">
              <CalendarIcon className="mx-auto h-7 w-7 text-muted" />
              <p className="mt-2 font-medium">
                Tidak ada data pertemuan / presensi pada tanggal{" "}
                <strong className="text-foreground">{selectedDate}</strong>.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
