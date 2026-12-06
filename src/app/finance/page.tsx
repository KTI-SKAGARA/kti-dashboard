"use client";

import { useState, useEffect, useCallback } from "react";
import {
  TrendingDown,
  TrendingUp,
  Plus,
  Loader2,
  ArrowLeft,
  Calendar,
  PieChart,
  BarChart3,
  FileSpreadsheet,
} from "lucide-react";
import Link from "next/link";
import type { Gen } from "@/types/attendance";
import type { Expense, ExpenseCategory, Income, IncomeCategory, Budget, MonthlyReport, KasPayment } from "@/types/finance";
import {
  getExpenseCategories,
  getExpenses,
  addExpense,
  updateExpense,
  deleteExpense,
  getIncomeCategories,
  getIncomes,
  addIncome,
  updateIncome,
  deleteIncome,
  getBudgets,
  upsertBudget,
  deleteBudget,
  getFinanceSummary,
  getMonthlyReport,
  getKasPayments,
} from "@/app/actions/finance";
import { getGenList } from "@/app/actions/attendance";
import { formatRupiah, getBulanTahunFromDate, getTodayFormatted } from "@/lib/utils";
import { ORG_NAME, TOAST_DURATION } from "@/lib/constants";
import { calculateAllStudentsKas } from "@/lib/kas-allocation";
import { exportFinanceWorkbook } from "@/lib/export-finance";
import Toast from "@/components/Toast";
import type { FinanceSummary } from "@/types/finance";
import FinanceSummaryCard from "@/components/finance/FinanceSummaryCard";
import ExpenseTable from "@/components/finance/ExpenseTable";
import ExpenseFormModal from "@/components/finance/ExpenseFormModal";
import IncomeTable from "@/components/finance/IncomeTable";
import IncomeFormModal from "@/components/finance/IncomeFormModal";
import BudgetView from "@/components/finance/BudgetView";
import MonthlyReportView from "@/components/finance/MonthlyReportView";
import KasDashboard from "@/components/finance/KasDashboard";
import { useTaggedRecords } from "@/hooks/useAttendanceData";

type MainView = "cashflow" | "siswa";
type CashflowTab = "ringkasan" | "pemasukan" | "pengeluaran" | "budget" | "laporan";

export default function FinancePage() {
  const [mainView, setMainView] = useState<MainView>(() => {
    if (typeof window === "undefined") return "cashflow";
    const params = new URLSearchParams(window.location.search);
    const view = params.get("view");
    if (view === "siswa" || view === "kas") return "siswa";
    const tabParam = params.get("tab");
    if (tabParam === "kas") return "siswa";
    return "cashflow";
  });

  const [cashflowTab, setCashflowTab] = useState<CashflowTab>(() => {
    if (typeof window === "undefined") return "ringkasan";
    const t = new URLSearchParams(window.location.search).get("tab") as CashflowTab | null;
    if (t && ["ringkasan", "pemasukan", "pengeluaran", "budget", "laporan"].includes(t)) {
      return t;
    }
    return "ringkasan";
  });

  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Gen list
  const [gens, setGens] = useState<Gen[]>([]);

  // Finance summary
  const [summary, setSummary] = useState<FinanceSummary | null>(null);

  // Expenses
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [expenseLoading, setExpenseLoading] = useState(true);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  // Incomes (pemasukan non-kas)
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [incomeCategories, setIncomeCategories] = useState<IncomeCategory[]>([]);
  const [incomeLoading, setIncomeLoading] = useState(true);
  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [editingIncome, setEditingIncome] = useState<Income | null>(null);

  // Budget
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [budgetLoading, setBudgetLoading] = useState(true);

  // Monthly report
  const [reportMonth, setReportMonth] = useState(getBulanTahunFromDate(getTodayFormatted()));
  const [report, setReport] = useState<MonthlyReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);

  // Kas payments
  const [kasPayments, setKasPayments] = useState<KasPayment[]>([]);
  const [kasLoading, setKasLoading] = useState(true);
  const [kasFilterGen, setKasFilterGen] = useState<string>("");
  const [kasFilterBulan, setKasFilterBulan] = useState<string>("");
  const [backfillLoading, setBackfillLoading] = useState(false);

  // Full financial Excel export state
  const [exportingAllExcel, setExportingAllExcel] = useState(false);

  // Tagged records for Kas Dashboard
  const {
    records: taggedRecords,
    loading: recordsLoading,
    refresh: refreshRecords,
  } = useTaggedRecords(gens);

  // --- Loaders ---

  const loadGens = useCallback(async () => {
    const res = await getGenList();
    if (res.success && res.data) {
      setGens(res.data.map((g) => g.gen as Gen));
    }
  }, []);

  const loadSummary = useCallback(async (genList: Gen[]) => {
    if (genList.length === 0) return;
    const res = await getFinanceSummary(genList);
    if (res.success && res.data) {
      setSummary(res.data);
    }
  }, []);

  const loadExpenses = useCallback(async () => {
    setExpenseLoading(true);
    const res = await getExpenses();
    if (res.success && res.data) setExpenses(res.data);
    setExpenseLoading(false);
  }, []);

  const loadCategories = useCallback(async () => {
    const res = await getExpenseCategories();
    if (res.success && res.data) setCategories(res.data);
  }, []);

  const loadIncomes = useCallback(async () => {
    setIncomeLoading(true);
    const res = await getIncomes();
    if (res.success && res.data) setIncomes(res.data);
    setIncomeLoading(false);
  }, []);

  const loadIncomeCategories = useCallback(async () => {
    const res = await getIncomeCategories();
    if (res.success && res.data) setIncomeCategories(res.data);
  }, []);

  const loadBudgets = useCallback(async (bulanTahun: string) => {
    setBudgetLoading(true);
    const res = await getBudgets(bulanTahun);
    if (res.success && res.data) setBudgets(res.data);
    setBudgetLoading(false);
  }, []);

  const loadReport = useCallback(async (bulanTahun: string, genList: Gen[]) => {
    if (genList.length === 0) return;
    setReportLoading(true);
    const res = await getMonthlyReport(bulanTahun, genList);
    if (res.success && res.data) setReport(res.data);
    setReportLoading(false);
  }, []);

  const loadKasPayments = useCallback(async (gen?: string, bulan?: string) => {
    setKasLoading(true);
    const res = await getKasPayments(gen || undefined, bulan || undefined);
    if (res.success && res.data) setKasPayments(res.data);
    setKasLoading(false);
  }, []);

  const handleBackfill = useCallback(async () => {
    setBackfillLoading(true);
    const { backfillKasPaymentsFromRecords } = await import("@/app/actions/finance");
    const res = await backfillKasPaymentsFromRecords();
    if (res.success && res.data) {
      setToast({
        type: "success",
        message: `Berhasil import ${res.data.inserted} data kas (${res.data.skipped} sudah ada)`,
      });
      loadKasPayments(kasFilterGen || undefined, kasFilterBulan || undefined);
      if (gens.length > 0) loadSummary(gens);
    } else {
      setToast({ type: "error", message: res.error || "Gagal import data" });
    }
    setBackfillLoading(false);
  }, [gens, kasFilterGen, kasFilterBulan, loadKasPayments, loadSummary]);

  useEffect(() => {
    loadGens(); // eslint-disable-line react-hooks/set-state-in-effect
    loadExpenses();
    loadCategories();
    loadIncomes();
    loadIncomeCategories();
  }, [loadGens, loadExpenses, loadCategories, loadIncomes, loadIncomeCategories]);

  useEffect(() => {
    if (gens.length > 0) loadSummary(gens); // eslint-disable-line react-hooks/set-state-in-effect
  }, [gens, loadSummary]);

  useEffect(() => {
    const bt = getBulanTahunFromDate(getTodayFormatted());
    loadBudgets(bt); // eslint-disable-line react-hooks/set-state-in-effect
  }, [loadBudgets]);

  useEffect(() => {
    if (gens.length > 0) loadReport(reportMonth, gens); // eslint-disable-line react-hooks/set-state-in-effect
  }, [reportMonth, gens, loadReport]);

  useEffect(() => {
    loadKasPayments(kasFilterGen || undefined, kasFilterBulan || undefined); // eslint-disable-line react-hooks/set-state-in-effect
  }, [kasFilterGen, kasFilterBulan, loadKasPayments]);

  // --- Expense CRUD ---

  const handleAddExpense = async (data: {
    deskripsi: string;
    nominal: number;
    category_id: string;
    tanggal: string;
    bulan_tahun: string;
  }) => {
    const res = await addExpense(data.deskripsi, data.nominal, data.category_id, data.tanggal, data.bulan_tahun);
    if (res.success) {
      setToast({ type: "success", message: "Pengeluaran ditambahkan." });
      setShowExpenseModal(false);
      loadExpenses();
      if (gens.length > 0) loadSummary(gens);
    } else {
      setToast({ type: "error", message: res.error ?? "Gagal menambah pengeluaran." });
    }
    setTimeout(() => setToast(null), TOAST_DURATION);
  };

  const handleEditExpense = async (data: {
    deskripsi: string;
    nominal: number;
    category_id: string;
    tanggal: string;
    bulan_tahun: string;
  }) => {
    if (!editingExpense) return;
    const res = await updateExpense(editingExpense.id, {
      deskripsi: data.deskripsi,
      nominal: data.nominal,
      category_id: data.category_id,
      tanggal: data.tanggal,
      bulan_tahun: data.bulan_tahun,
    });
    if (res.success) {
      setToast({ type: "success", message: "Pengeluaran diupdate." });
      setShowExpenseModal(false);
      setEditingExpense(null);
      loadExpenses();
      if (gens.length > 0) loadSummary(gens);
    } else {
      setToast({ type: "error", message: res.error ?? "Gagal update." });
    }
    setTimeout(() => setToast(null), TOAST_DURATION);
  };

  const handleDeleteExpense = async (id: string) => {
    const res = await deleteExpense(id);
    if (res.success) {
      setToast({ type: "success", message: "Pengeluaran dihapus." });
      loadExpenses();
      if (gens.length > 0) loadSummary(gens);
    } else {
      setToast({ type: "error", message: res.error ?? "Gagal menghapus." });
    }
    setTimeout(() => setToast(null), TOAST_DURATION);
  };

  // --- Income CRUD ---

  const handleAddIncome = async (data: {
    deskripsi: string;
    nominal: number;
    category_id: string;
    tanggal: string;
    bulan_tahun: string;
  }) => {
    const res = await addIncome(data.deskripsi, data.nominal, data.category_id, data.tanggal, data.bulan_tahun);
    if (res.success) {
      setToast({ type: "success", message: "Pemasukan ditambahkan." });
      setShowIncomeModal(false);
      loadIncomes();
      if (gens.length > 0) loadSummary(gens);
    } else {
      setToast({ type: "error", message: res.error ?? "Gagal menambah pemasukan." });
    }
    setTimeout(() => setToast(null), TOAST_DURATION);
  };

  const handleEditIncome = async (data: {
    deskripsi: string;
    nominal: number;
    category_id: string;
    tanggal: string;
    bulan_tahun: string;
  }) => {
    if (!editingIncome) return;
    const res = await updateIncome(editingIncome.id, {
      deskripsi: data.deskripsi,
      nominal: data.nominal,
      category_id: data.category_id,
      tanggal: data.tanggal,
      bulan_tahun: data.bulan_tahun,
    });
    if (res.success) {
      setToast({ type: "success", message: "Pemasukan diupdate." });
      setShowIncomeModal(false);
      setEditingIncome(null);
      loadIncomes();
      if (gens.length > 0) loadSummary(gens);
    } else {
      setToast({ type: "error", message: res.error ?? "Gagal update." });
    }
    setTimeout(() => setToast(null), TOAST_DURATION);
  };

  const handleDeleteIncome = async (id: string) => {
    const res = await deleteIncome(id);
    if (res.success) {
      setToast({ type: "success", message: "Pemasukan dihapus." });
      loadIncomes();
      if (gens.length > 0) loadSummary(gens);
    } else {
      setToast({ type: "error", message: res.error ?? "Gagal menghapus." });
    }
    setTimeout(() => setToast(null), TOAST_DURATION);
  };

  // --- Budget CRUD ---

  const handleAddBudget = async (categoryId: string, target: number) => {
    const bt = getBulanTahunFromDate(getTodayFormatted());
    const res = await upsertBudget(bt, categoryId, target);
    if (res.success) {
      setToast({ type: "success", message: "Budget disimpan." });
      loadBudgets(bt);
    } else {
      setToast({ type: "error", message: res.error ?? "Gagal menyimpan budget." });
    }
    setTimeout(() => setToast(null), TOAST_DURATION);
  };

  const handleDeleteBudget = async (id: string) => {
    const res = await deleteBudget(id);
    if (res.success) {
      setToast({ type: "success", message: "Budget dihapus." });
      loadBudgets(getBulanTahunFromDate(getTodayFormatted()));
    } else {
      setToast({ type: "error", message: res.error ?? "Gagal menghapus budget." });
    }
    setTimeout(() => setToast(null), TOAST_DURATION);
  };

  // --- View Switchers ---
  const handleSwitchView = (v: MainView) => {
    setMainView(v);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (v === "siswa") {
        url.searchParams.set("view", "siswa");
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("view", "cashflow");
        url.searchParams.set("tab", cashflowTab);
      }
      window.history.replaceState(null, "", url.toString());
    }
  };

  const handleSwitchTab = (t: CashflowTab) => {
    setCashflowTab(t);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("view", "cashflow");
      url.searchParams.set("tab", t);
      window.history.replaceState(null, "", url.toString());
    }
  };

  const cashflowTabs: { key: CashflowTab; label: string; icon: React.ReactNode }[] = [
    { key: "ringkasan", label: "Ringkasan Arus Kas", icon: <PieChart className="h-3.5 w-3.5" /> },
    { key: "pemasukan", label: "Pemasukan (Non-Kas)", icon: <TrendingUp className="h-3.5 w-3.5" /> },
    { key: "pengeluaran", label: "Pengeluaran", icon: <TrendingDown className="h-3.5 w-3.5" /> },
    { key: "budget", label: "Target Anggaran", icon: <BarChart3 className="h-3.5 w-3.5" /> },
    { key: "laporan", label: "Laporan Bulanan (LPJ)", icon: <Calendar className="h-3.5 w-3.5" /> },
  ];

  const expenseCatTotals = expenses.reduce<Record<string, number>>((acc, e) => {
    const cat = e.category_nama || "Lainnya";
    acc[cat] = (acc[cat] || 0) + e.nominal;
    return acc;
  }, {});

  // Export entire organizational financial workbook (.xlsx)
  const handleExportFullFinance = async () => {
    setExportingAllExcel(true);
    try {
      const { students, meetingDates } = calculateAllStudentsKas(taggedRecords);
      await exportFinanceWorkbook({
        summary,
        expenses,
        students,
        meetingDates,
        budgets,
        expenseCatTotals,
        selectedGen: "semua",
      });
      setToast({ type: "success", message: "Buku Keuangan Excel berhasil diunduh!" });
    } catch {
      setToast({ type: "error", message: "Gagal mengunduh file Excel." });
    } finally {
      setExportingAllExcel(false);
      setTimeout(() => setToast(null), TOAST_DURATION);
    }
  };

  return (
    <div className="animate-page">
      {toast && <Toast type={toast.type} message={toast.message} />}

      <div className="mx-auto max-w-5xl space-y-5">
        {/* Header */}
        <div className="border-b border-border pb-4">
          <div className="flex items-start gap-3">
            <Link
              href="/"
              className="btn btn-secondary min-h-[44px] min-w-[44px] shrink-0 p-2"
              aria-label="Kembali ke Dashboard"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="eyebrow">
                {ORG_NAME}
                <span className="mx-1.5 text-border-strong">/</span>
                {mainView === "cashflow" ? "Buku Kas" : "Iuran Anggota"}
              </p>
              <h1 className="mt-2.5 font-serif text-[25px] leading-[1.2] tracking-[-0.01em] text-foreground sm:text-[30px]">
                Keuangan &amp; {mainView === "cashflow" ? "Arus Kas" : "Kas Siswa"}
              </h1>
            </div>
          </div>

          <p className="mt-2 text-[11.5px] leading-relaxed text-muted sm:mt-3 sm:text-[12px]">
            {mainView === "cashflow"
              ? "Kas masuk (iuran + pemasukan lain), pengeluaran, dan saldo bersih KTI."
              : "Rekap iuran kas siswa, saldo lebih (alihan), tunggakan, dan penagihan WhatsApp."}
          </p>

          <div className="mt-3 flex items-center gap-2">
            <Link href="/input" className="btn btn-secondary min-h-[40px] px-3 text-xs">
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              Input data
            </Link>
            <button
              type="button"
              onClick={handleExportFullFinance}
              disabled={exportingAllExcel}
              className="btn btn-secondary min-h-[40px] shrink-0 gap-1.5 px-3 text-xs"
              title="Unduh seluruh data keuangan dalam format Excel (.xlsx)"
            >
              {exportingAllExcel ? (
                <Loader2 className="h-4 w-4 animate-spin text-accent" />
              ) : (
                <FileSpreadsheet className="h-4 w-4" strokeWidth={1.75} />
              )}
              <span>Excel</span>
            </button>
          </div>
        </div>

        {/* Mode tampilan */}
        <div className="tabs">
          <button
            type="button"
            onClick={() => handleSwitchView("cashflow")}
            aria-pressed={mainView === "cashflow"}
            className={`tab ${mainView === "cashflow" ? "tab-on" : ""}`}
          >
            Arus kas
          </button>
          <button
            type="button"
            onClick={() => handleSwitchView("siswa")}
            aria-pressed={mainView === "siswa"}
            className={`tab ${mainView === "siswa" ? "tab-on" : ""}`}
          >
            Iuran kas siswa
          </button>
        </div>

        {/* ================= VIEW 1: ARUS KAS ORGANISASI (CASH IN / OUT) ================= */}
        {mainView === "cashflow" && (
          <div className="space-y-6">
            {/* KPI Summary Cards (Cash In, Cash Out, Saldo Bersih) */}
            {summary && (
              <FinanceSummaryCard
                totalIncome={summary.totalIncome}
                totalExpenses={summary.totalExpenses}
                balance={summary.balance}
              />
            )}

            {/* Sub-tab arus kas — pola garis, sama dengan tab utama */}
            <div className="tabs">
              {cashflowTabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => handleSwitchTab(t.key)}
                  aria-pressed={cashflowTab === t.key}
                  className={`tab gap-1.5 ${cashflowTab === t.key ? "tab-on" : ""}`}
                >
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            {/* Sub-tab 1: Ringkasan Arus Kas */}
            {cashflowTab === "ringkasan" && (
              <div className="space-y-4">
                {/* Per-gen Cash In */}
                {summary && (
                  <div className="card p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-[12px] font-semibold text-foreground">
                          Kas masuk per angkatan
                        </h3>
                        <p className="text-[11px] text-muted">
                          Total setoran kas yang berhasil dikumpulkan per angkatan
                        </p>
                      </div>
                      <span className="badge border-border bg-surface-2 font-mono text-[10px] tracking-[0.06em] text-foreground">
                        Total {formatRupiah(summary.totalIncome)}
                      </span>
                    </div>

                    <div className="mt-4 space-y-3">
                      {gens.map((g) => {
                        const genIncome = summary.incomeByGen?.find((item) => item.gen === g);
                        const total = genIncome?.total ?? 0;
                        const pct = summary.totalIncome > 0 ? (total / summary.totalIncome) * 100 : 0;

                        return (
                          <div key={g} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-foreground">GEN {g}</span>
                              <span className="num font-semibold text-foreground">
                                {total > 0 ? formatRupiah(total) : "Rp 0"}
                                <span className="ml-1.5 text-[10px] text-muted font-normal">
                                  ({pct.toFixed(0)}%)
                                </span>
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden bg-surface-2">
                              <div
                                className="h-full bg-[#16213B] transition-colors"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Cash Out: Expense Breakdown */}
                <div className="card p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-[12px] font-semibold text-foreground">
                        Kas keluar per kategori
                      </h3>
                      <p className="text-[11px] text-muted">
                        Alokasi dana kas keluar untuk keperluan organisasi
                      </p>
                    </div>
                    {summary && (
                      <span className="badge border-border bg-surface-2 font-mono text-[10px] tracking-[0.06em] text-foreground">
                        TOTAL {formatRupiah(summary.totalExpenses)}
                      </span>
                    )}
                  </div>

                  {(summary?.expensesByCategory?.length ?? 0) > 0 ||
                  Object.keys(expenseCatTotals).length > 0 ? (
                    <div className="mt-4 space-y-3">
                      {(summary?.expensesByCategory?.length
                        ? summary.expensesByCategory
                        : Object.entries(expenseCatTotals).map(([category, total]) => ({ category, total }))
                      )
                        .sort((a, b) => b.total - a.total)
                        .map(({ category: cat, total }) => {
                          const pct =
                            summary && summary.totalExpenses > 0
                              ? (total / summary.totalExpenses) * 100
                              : 0;
                          return (
                            <div key={cat} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-foreground">{cat}</span>
                                <span className="num font-semibold text-foreground">
                                  {formatRupiah(total)}
                                  <span className="ml-1.5 text-[10px] text-muted font-normal">
                                    ({pct.toFixed(0)}%)
                                  </span>
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden bg-surface-2">
                                <div
                                  className="h-full bg-danger transition-colors"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  ) : (
                    <p className="mt-4 text-center py-6 text-xs text-muted">
                      Belum ada catatan pengeluaran (Cash Out). Klik tab &ldquo;Pengeluaran&rdquo; untuk mencatat belanja organisasi.
                    </p>
                  )}
                </div>

                {/* Non-Kas Income Breakdown */}
                {summary && summary.nonKasIncomeByCategory && summary.nonKasIncomeByCategory.length > 0 && (
                  <div className="card p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-[12px] font-semibold text-foreground">
                          Pemasukan non-kas
                        </h3>
                        <p className="text-[11px] text-muted">
                          Pendapatan dari penjualan, sponsor, sumbangan, dan sumber lain
                        </p>
                      </div>
                      <span className="badge border-border bg-surface-2 font-mono text-[10px] tracking-[0.06em] text-foreground">
                        TOTAL {formatRupiah(summary.totalNonKasIncome)}
                      </span>
                    </div>

                    <div className="mt-4 space-y-3">
                      {summary.nonKasIncomeByCategory
                        .sort((a, b) => b.total - a.total)
                        .map((item) => {
                          const pct = summary.totalNonKasIncome > 0 ? (item.total / summary.totalNonKasIncome) * 100 : 0;
                          return (
                            <div key={item.category} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-foreground">{item.category}</span>
                                <span className="num font-semibold text-foreground">
                                  {formatRupiah(item.total)}
                                  <span className="ml-1.5 text-[10px] text-muted font-normal">
                                    ({pct.toFixed(0)}%)
                                  </span>
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden bg-surface-2">
                                <div
                                  className="h-full bg-[#16213B] transition-colors"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Sub-tab: Pemasukan (Non-Kas) */}
            {cashflowTab === "pemasukan" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      Daftar Pemasukan Non-Kas
                    </p>
                    <p className="text-[11px] text-muted">
                      {incomes.length} transaksi pemasukan tercatat (penjualan, sponsor, sumbangan, dll.)
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setEditingIncome(null);
                      setShowIncomeModal(true);
                    }}
                    className="btn btn-primary min-h-[44px]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Catat Pemasukan</span>
                  </button>
                </div>
                <IncomeTable
                  incomes={incomes}
                  loading={incomeLoading}
                  onEdit={(inc) => {
                    setEditingIncome(inc);
                    setShowIncomeModal(true);
                  }}
                  onDelete={handleDeleteIncome}
                />
              </div>
            )}

            {/* Sub-tab 2: Pengeluaran (Cash Out) */}
            {cashflowTab === "pengeluaran" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      Daftar Pengeluaran Organisasi (Cash Out)
                    </p>
                    <p className="text-[11px] text-muted">
                      {expenses.length} transaksi pengeluaran tercatat
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setEditingExpense(null);
                      setShowExpenseModal(true);
                    }}
                    className="btn btn-primary min-h-[44px]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Catat Pengeluaran</span>
                  </button>
                </div>
                <ExpenseTable
                  expenses={expenses}
                  loading={expenseLoading}
                  onEdit={(e) => {
                    setEditingExpense(e);
                    setShowExpenseModal(true);
                  }}
                  onDelete={handleDeleteExpense}
                />
              </div>
            )}

            {/* Sub-tab 3: Target Anggaran (Budget) */}
            {cashflowTab === "budget" && (
              <BudgetView
                budgets={budgets}
                categories={categories}
                bulanTahun={getBulanTahunFromDate(getTodayFormatted())}
                expensesByCategory={Object.entries(expenseCatTotals).map(([category, total]) => ({
                  category,
                  total,
                }))}
                loading={budgetLoading}
                onAdd={handleAddBudget}
                onDelete={handleDeleteBudget}
              />
            )}

            {/* Sub-tab 4: Laporan Bulanan (LPJ) */}
            {cashflowTab === "laporan" && (
              <div className="space-y-4">
                <div className="flex items-end gap-3">
                  <div>
                    <label className="label">Pilih Periode Bulan</label>
                    <input
                      type="month"
                      className="input"
                      value={reportMonth.split("-").reverse().join("-")}
                      onChange={(e) => {
                        const [y, m] = e.target.value.split("-");
                        setReportMonth(`${m}-${y}`);
                      }}
                    />
                  </div>
                </div>
                <MonthlyReportView report={report} loading={reportLoading} />
              </div>
            )}
          </div>
        )}

        {/* ================= VIEW 2: IURAN KAS SISWA ================= */}
        {mainView === "siswa" && (
          <KasDashboard
            gens={gens}
            records={taggedRecords}
            loading={recordsLoading}
            expenses={expenses}
            summary={summary}
            budgets={budgets}
            expenseCatTotals={expenseCatTotals}
            onRefresh={async () => {
              await refreshRecords({ force: true });
              if (gens.length > 0) loadSummary(gens);
            }}
          />
        )}
      </div>

      {/* Expense form modal */}
      <ExpenseFormModal
        open={showExpenseModal}
        expense={editingExpense}
        categories={categories}
        loading={expenseLoading}
        onSubmit={editingExpense ? handleEditExpense : handleAddExpense}
        onClose={() => {
          setShowExpenseModal(false);
          setEditingExpense(null);
        }}
      />

      {/* Income form modal */}
      <IncomeFormModal
        open={showIncomeModal}
        income={editingIncome}
        categories={incomeCategories}
        loading={incomeLoading}
        onSubmit={editingIncome ? handleEditIncome : handleAddIncome}
        onClose={() => {
          setShowIncomeModal(false);
          setEditingIncome(null);
        }}
      />
    </div>
  );
}
