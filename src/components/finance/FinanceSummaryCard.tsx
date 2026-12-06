"use client";

import { TrendingUp, TrendingDown, Wallet, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { formatRupiah } from "@/lib/utils";

interface Props {
  totalIncome: number;
  totalExpenses: number;
  balance: number;
}

/**
 * Tiga angka pokok buku kas. Di HP dibaca sebagai baris (label kiri, nominal
 * kanan), di desktop sebagai tiga kolom bergaris rambut.
 */
export default function FinanceSummaryCard({ totalIncome, totalExpenses, balance }: Props) {
  const rows = [
    {
      key: "in",
      label: "Kas masuk",
      hint: "Iuran siswa + pemasukan non-kas",
      icon: ArrowUpRight,
      value: totalIncome,
      tone: "text-present",
      hintIcon: TrendingUp,
    },
    {
      key: "out",
      label: "Kas keluar",
      hint: "Belanja kebutuhan & operasional",
      icon: ArrowDownRight,
      value: totalExpenses,
      tone: "text-danger",
      hintIcon: TrendingDown,
    },
    {
      key: "balance",
      label: "Saldo bersih",
      hint: balance >= 0 ? "Dana riil yang dipegang bendahara" : "Kas defisit",
      icon: Wallet,
      value: balance,
      tone: balance >= 0 ? "text-foreground" : "text-danger",
      hintIcon: Wallet,
    },
  ];

  return (
    <div className="border-y border-border">
      <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
        {rows.map((r) => (
          <div
            key={r.key}
            className="flex items-baseline justify-between gap-3 py-3 md:block md:px-4 md:py-4"
          >
            <p className="eyebrow flex items-center gap-1.5 !text-muted">
              <r.icon className="h-3 w-3" strokeWidth={1.6} />
              {r.label}
            </p>
            <p className={`num mt-0 text-[19px] font-semibold leading-none md:mt-2 md:text-[22px] ${r.tone}`}>
              {formatRupiah(r.value)}
            </p>
            <p className="hidden items-center gap-1 text-[11px] text-muted md:flex md:pt-1.5">
              <r.hintIcon className="h-3 w-3 shrink-0" strokeWidth={1.75} />
              {r.hint}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
