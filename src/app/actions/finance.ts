"use server";

import { createClient } from "@/lib/supabase/server";
import {
  requireAdmin,
  requireOwner,
} from "@/lib/supabase/auth-helpers";
import type { ApiResponse, Gen } from "@/types/attendance";
import type {
  ExpenseCategory,
  Expense,
  Income,
  IncomeCategory,
  Budget,
  FinanceSummary,
  MonthlyReport,
  KasPayment,
} from "@/types/finance";
import { getBulanTahunFromDate, getTodayFormatted } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Kas Payments (pembayaran kas siswa — pisah dari absensi)
// ---------------------------------------------------------------------------

export async function getKasPayments(gen?: string, bulanTahun?: string): Promise<ApiResponse<KasPayment[]>> {
  const supabase = await createClient();
  let query = supabase
    .from("kas_payments")
    .select("*")
    .order("tanggal", { ascending: false });

  if (gen) query = query.eq("gen", gen);
  if (bulanTahun) query = query.eq("bulan_tahun", bulanTahun);

  const { data, error } = await query;
  if (error) return { success: false, error: error.message };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const payments: KasPayment[] = (data || []).map((r: any) => ({
    id: String(r.id),
    nama: String(r.nama),
    gen: String(r.gen),
    kelas: String(r.kelas),
    bulan_tahun: String(r.bulan_tahun),
    tanggal: String(r.tanggal),
    nominal: Number(r.nominal),
    created_at: String(r.created_at),
  }));

  return { success: true, data: payments };
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export async function getExpenseCategories(): Promise<ApiResponse<ExpenseCategory[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expense_categories")
    .select("*")
    .eq("is_active", true)
    .order("nama");

  if (error) return { success: false, error: error.message };
  return { success: true, data: (data || []) as ExpenseCategory[] };
}

export async function upsertExpenseCategory(
  nama: string,
  deskripsi?: string
): Promise<ApiResponse<ExpenseCategory>> {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expense_categories")
    .upsert({ nama: nama.trim(), deskripsi: deskripsi || "" }, { onConflict: "nama" })
    .select()
    .single();

  if (error) return { success: false, error: error.message };
  return { success: true, data: data as ExpenseCategory };
}

export async function deleteExpenseCategory(id: string): Promise<ApiResponse<void>> {
  const auth = await requireOwner();
  if (!auth.ok) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("expense_categories")
    .update({ is_active: false })
    .eq("id", id);

  if (error) return { success: false, error: error.message };
  return { success: true };
}

// ---------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------

export async function getExpenses(bulanTahun?: string): Promise<ApiResponse<Expense[]>> {
  const supabase = await createClient();
  let query = supabase
    .from("expenses")
    .select("*, expense_categories(nama)")
    .order("tanggal", { ascending: false });

  if (bulanTahun) {
    query = query.eq("bulan_tahun", bulanTahun);
  }

  const { data, error } = await query;
  if (error) return { success: false, error: error.message };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const expenses: Expense[] = (data || []).map((r: any) => ({
    id: String(r.id),
    tanggal: String(r.tanggal),
    bulan_tahun: String(r.bulan_tahun),
    category_id: String(r.category_id),
    deskripsi: String(r.deskripsi),
    nominal: Number(r.nominal),
    status: r.status as Expense["status"],
    submitted_by: r.submitted_by ? String(r.submitted_by) : undefined,
    approved_by: r.approved_by ? String(r.approved_by) : undefined,
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
    category_nama: r.expense_categories?.nama as string | undefined,
  }));

  return { success: true, data: expenses };
}

export async function addExpense(
  deskripsi: string,
  nominal: number,
  categoryId: string,
  tanggal?: string,
  bulanTahun?: string
): Promise<ApiResponse<Expense>> {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const tgl = tanggal || getTodayFormatted();
  const bt = bulanTahun || getBulanTahunFromDate(tgl);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .insert({
      tanggal: tgl,
      bulan_tahun: bt,
      category_id: categoryId,
      deskripsi: deskripsi.trim(),
      nominal,
      status: "disetujui",
      submitted_by: auth.userId,
    })
    .select("*, expense_categories(nama)")
    .single();

  if (error) return { success: false, error: error.message };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d: any = data;
  const expense: Expense = {
    id: String(d.id),
    tanggal: String(d.tanggal),
    bulan_tahun: String(d.bulan_tahun),
    category_id: String(d.category_id),
    deskripsi: String(d.deskripsi),
    nominal: Number(d.nominal),
    status: d.status,
    submitted_by: d.submitted_by ? String(d.submitted_by) : undefined,
    approved_by: d.approved_by ? String(d.approved_by) : undefined,
    created_at: String(d.created_at),
    updated_at: String(d.updated_at),
    category_nama: d.expense_categories?.nama as string | undefined,
  };

  return { success: true, data: expense };
}

export async function updateExpense(
  id: string,
  updates: Partial<Pick<Expense, "deskripsi" | "nominal" | "category_id" | "status" | "tanggal" | "bulan_tahun">>
): Promise<ApiResponse<Expense>> {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*, expense_categories(nama)")
    .single();

  if (error) return { success: false, error: error.message };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d: any = data;
  const expense: Expense = {
    id: String(d.id),
    tanggal: String(d.tanggal),
    bulan_tahun: String(d.bulan_tahun),
    category_id: String(d.category_id),
    deskripsi: String(d.deskripsi),
    nominal: Number(d.nominal),
    status: d.status,
    submitted_by: d.submitted_by ? String(d.submitted_by) : undefined,
    approved_by: d.approved_by ? String(d.approved_by) : undefined,
    created_at: String(d.created_at),
    updated_at: String(d.updated_at),
    category_nama: d.expense_categories?.nama as string | undefined,
  };

  return { success: true, data: expense };
}

export async function deleteExpense(id: string): Promise<ApiResponse<void>> {
  const auth = await requireOwner();
  if (!auth.ok) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase.from("expenses").delete().eq("id", id);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

// ---------------------------------------------------------------------------
// Income Categories (Pemasukan Non-Kas)
// ---------------------------------------------------------------------------

export async function getIncomeCategories(): Promise<ApiResponse<IncomeCategory[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("income_categories")
    .select("*")
    .eq("is_active", true)
    .order("nama");

  if (error) return { success: false, error: error.message };
  return { success: true, data: (data || []) as IncomeCategory[] };
}

export async function upsertIncomeCategory(
  nama: string,
  deskripsi?: string
): Promise<ApiResponse<IncomeCategory>> {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("income_categories")
    .upsert({ nama: nama.trim(), deskripsi: deskripsi || "" }, { onConflict: "nama" })
    .select()
    .single();

  if (error) return { success: false, error: error.message };
  return { success: true, data: data as IncomeCategory };
}

export async function deleteIncomeCategory(id: string): Promise<ApiResponse<void>> {
  const auth = await requireOwner();
  if (!auth.ok) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("income_categories")
    .update({ is_active: false })
    .eq("id", id);

  if (error) return { success: false, error: error.message };
  return { success: true };
}

// ---------------------------------------------------------------------------
// Incomes (Pemasukan Non-Kas: penjualan, sponsor, sumbangan, dll.)
// ---------------------------------------------------------------------------

export async function getIncomes(bulanTahun?: string): Promise<ApiResponse<Income[]>> {
  const supabase = await createClient();
  let query = supabase
    .from("incomes")
    .select("*, income_categories(nama)")
    .order("tanggal", { ascending: false });

  if (bulanTahun) {
    query = query.eq("bulan_tahun", bulanTahun);
  }

  const { data, error } = await query;
  if (error) return { success: false, error: error.message };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const incomes: Income[] = (data || []).map((r: any) => ({
    id: String(r.id),
    tanggal: String(r.tanggal),
    bulan_tahun: String(r.bulan_tahun),
    category_id: String(r.category_id),
    deskripsi: String(r.deskripsi),
    nominal: Number(r.nominal),
    submitted_by: r.submitted_by ? String(r.submitted_by) : undefined,
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
    category_nama: r.income_categories?.nama as string | undefined,
  }));

  return { success: true, data: incomes };
}

export async function addIncome(
  deskripsi: string,
  nominal: number,
  categoryId: string,
  tanggal?: string,
  bulanTahun?: string
): Promise<ApiResponse<Income>> {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const tgl = tanggal || getTodayFormatted();
  const bt = bulanTahun || getBulanTahunFromDate(tgl);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("incomes")
    .insert({
      tanggal: tgl,
      bulan_tahun: bt,
      category_id: categoryId,
      deskripsi: deskripsi.trim(),
      nominal,
      submitted_by: auth.userId,
    })
    .select("*, income_categories(nama)")
    .single();

  if (error) return { success: false, error: error.message };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d: any = data;
  const income: Income = {
    id: String(d.id),
    tanggal: String(d.tanggal),
    bulan_tahun: String(d.bulan_tahun),
    category_id: String(d.category_id),
    deskripsi: String(d.deskripsi),
    nominal: Number(d.nominal),
    submitted_by: d.submitted_by ? String(d.submitted_by) : undefined,
    created_at: String(d.created_at),
    updated_at: String(d.updated_at),
    category_nama: d.income_categories?.nama as string | undefined,
  };

  return { success: true, data: income };
}

export async function updateIncome(
  id: string,
  updates: Partial<Pick<Income, "deskripsi" | "nominal" | "category_id" | "tanggal" | "bulan_tahun">>
): Promise<ApiResponse<Income>> {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("incomes")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*, income_categories(nama)")
    .single();

  if (error) return { success: false, error: error.message };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d: any = data;
  const income: Income = {
    id: String(d.id),
    tanggal: String(d.tanggal),
    bulan_tahun: String(d.bulan_tahun),
    category_id: String(d.category_id),
    deskripsi: String(d.deskripsi),
    nominal: Number(d.nominal),
    submitted_by: d.submitted_by ? String(d.submitted_by) : undefined,
    created_at: String(d.created_at),
    updated_at: String(d.updated_at),
    category_nama: d.income_categories?.nama as string | undefined,
  };

  return { success: true, data: income };
}

export async function deleteIncome(id: string): Promise<ApiResponse<void>> {
  const auth = await requireOwner();
  if (!auth.ok) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase.from("incomes").delete().eq("id", id);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

// ---------------------------------------------------------------------------
// Budgets
// ---------------------------------------------------------------------------

export async function getBudgets(bulanTahun?: string): Promise<ApiResponse<Budget[]>> {
  const supabase = await createClient();
  let query = supabase
    .from("budgets")
    .select("*, expense_categories(nama)")
    .order("created_at", { ascending: false });

  if (bulanTahun) {
    query = query.eq("bulan_tahun", bulanTahun);
  }

  const { data, error } = await query;
  if (error) return { success: false, error: error.message };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const budgets: Budget[] = (data || []).map((r: any) => ({
    id: String(r.id),
    bulan_tahun: String(r.bulan_tahun),
    category_id: String(r.category_id),
    target_nominal: Number(r.target_nominal),
    catatan: String(r.catatan || ""),
    created_at: String(r.created_at),
    category_nama: r.expense_categories?.nama as string | undefined,
  }));

  return { success: true, data: budgets };
}

export async function upsertBudget(
  bulanTahun: string,
  categoryId: string,
  targetNominal: number,
  catatan?: string
): Promise<ApiResponse<Budget>> {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("budgets")
    .upsert(
      {
        bulan_tahun: bulanTahun,
        category_id: categoryId,
        target_nominal: targetNominal,
        catatan: catatan || "",
      },
      { onConflict: "bulan_tahun,category_id" }
    )
    .select("*, expense_categories(nama)")
    .single();

  if (error) return { success: false, error: error.message };

  const budget: Budget = {
    id: data.id,
    bulan_tahun: data.bulan_tahun,
    category_id: data.category_id,
    target_nominal: Number(data.target_nominal),
    catatan: data.catatan || "",
    created_at: data.created_at,
    category_nama: (data.expense_categories as { nama: string } | null)?.nama,
  };

  return { success: true, data: budget };
}

export async function deleteBudget(id: string): Promise<ApiResponse<void>> {
  const auth = await requireOwner();
  if (!auth.ok) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase.from("budgets").delete().eq("id", id);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

// ---------------------------------------------------------------------------
// Finance Summary (Income from kas_payments + Expenses from Supabase)
// ---------------------------------------------------------------------------

export async function getFinanceSummary(
  gens: Gen[]
): Promise<ApiResponse<FinanceSummary>> {
  try {
    const supabase = await createClient();

    // Income: read from kas_payments (pisah dari absensi)
    const { data: kasRows } = await supabase
      .from("kas_payments")
      .select("gen, nominal, bulan_tahun");

    const incomeByGenMap = new Map<string, number>();
    const monthIncomeMap = new Map<string, number>();
    let totalKasIncome = 0;

    for (const r of kasRows || []) {
      const gen = String(r.gen);
      const nominal = Number(r.nominal) || 0;
      const bt = String(r.bulan_tahun);

      if (gens.includes(gen as Gen)) {
        incomeByGenMap.set(gen, (incomeByGenMap.get(gen) || 0) + nominal);
        monthIncomeMap.set(bt, (monthIncomeMap.get(bt) || 0) + nominal);
        totalKasIncome += nominal;
      }
    }

    const incomeByGen = Array.from(incomeByGenMap.entries()).map(([gen, total]) => ({ gen, total }));

    // Non-kas income (pemasukan lain: penjualan, sponsor, sumbangan, dll.)
    const { data: incomeRows } = await supabase
      .from("incomes")
      .select("nominal, bulan_tahun, income_categories(nama)");

    let totalNonKasIncome = 0;
    const nonKasCatMap = new Map<string, number>();

    for (const r of incomeRows || []) {
      const nominal = Number((r as Record<string, unknown>).nominal) || 0;
      const bt = String((r as Record<string, unknown>).bulan_tahun);
      const catNama = ((r as Record<string, unknown>).income_categories as { nama: string } | null)?.nama || "Lainnya";

      totalNonKasIncome += nominal;
      nonKasCatMap.set(catNama, (nonKasCatMap.get(catNama) || 0) + nominal);
      // Tambah ke monthly income juga
      monthIncomeMap.set(bt, (monthIncomeMap.get(bt) || 0) + nominal);
    }

    const nonKasIncomeByCategory = Array.from(nonKasCatMap.entries()).map(([category, total]) => ({
      category,
      total,
    }));

    const totalIncome = totalKasIncome + totalNonKasIncome;

    // Expenses from Supabase
    const { data: expenseRows } = await supabase
      .from("expenses")
      .select("nominal, bulan_tahun, expense_categories(nama)")
      .eq("status", "disetujui");

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const expenses: Expense[] = (expenseRows || []).map((r: any) => ({
      id: "",
      tanggal: "",
      bulan_tahun: String(r.bulan_tahun),
      category_id: "",
      deskripsi: "",
      nominal: Number(r.nominal),
      status: "disetujui" as const,
      created_at: "",
      updated_at: "",
      category_nama: r.expense_categories?.nama as string | undefined,
    }));

    const totalExpenses = expenses.reduce((sum, e) => sum + e.nominal, 0);

    // Expenses by category
    const catMap = new Map<string, number>();
    for (const e of expenses) {
      const cat = e.category_nama || "Lainnya";
      catMap.set(cat, (catMap.get(cat) || 0) + e.nominal);
    }
    const expensesByCategory = Array.from(catMap.entries()).map(([category, total]) => ({
      category,
      total,
    }));

    // Monthly trend
    const monthMap = new Map<string, { income: number; expenses: number }>();

    for (const [bt, income] of monthIncomeMap) {
      monthMap.set(bt, { income, expenses: 0 });
    }

    for (const e of expenses) {
      if (!e.bulan_tahun) continue;
      const cur = monthMap.get(e.bulan_tahun) || { income: 0, expenses: 0 };
      cur.expenses += e.nominal;
      monthMap.set(e.bulan_tahun, cur);
    }

    const monthlyTrend = Array.from(monthMap.entries())
      .map(([bulan_tahun, v]) => ({ bulan_tahun, ...v }))
      .sort((a, b) => a.bulan_tahun.localeCompare(b.bulan_tahun))
      .slice(-6);

    return {
      success: true,
      data: {
        totalIncome,
        totalExpenses,
        balance: totalIncome - totalExpenses,
        incomeByGen,
        nonKasIncomeByCategory,
        totalNonKasIncome,
        expensesByCategory,
        monthlyTrend,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal mengambil data keuangan.",
    };
  }
}

// ---------------------------------------------------------------------------
// Backfill: copy existing nominalKas from Google Sheets → kas_payments
// ---------------------------------------------------------------------------

export async function backfillKasPaymentsFromRecords(): Promise<
  ApiResponse<{ inserted: number; skipped: number }>
> {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return { success: false, error: auth.error };

    const { fetchRecords } = await import("@/lib/google-sheets");
    const { getGenConfig } = await import("@/lib/google-sheets");
    const supabase = await createClient();

    const config = await getGenConfig();
    const activeGens = config.filter((g) => g.status === "aktif");

    let inserted = 0;
    let skipped = 0;

    for (const gen of activeGens) {
      const records = await fetchRecords(gen.gen);
      const kasRecords = records.filter(
        (r) => r.statusAbsen === "Hadir" && r.nominalKas > 0
      );

      if (kasRecords.length === 0) continue;

      // Check existing payments for this gen to avoid duplicates
      const { data: existing } = await supabase
        .from("kas_payments")
        .select("nama, bulan_tahun, tanggal")
        .eq("gen", gen.gen);

      const existingSet = new Set(
        (existing || []).map(
          (r) => `${r.nama}|${r.bulan_tahun}|${r.tanggal}`
        )
      );

      const toInsert = kasRecords
        .filter((r) => {
          const key = `${r.nama}|${r.bulanTahun}|${r.tanggal}`;
          return !existingSet.has(key);
        })
        .map((r) => ({
          nama: r.nama,
          gen: gen.gen,
          kelas: r.kelas,
          bulan_tahun: r.bulanTahun,
          tanggal: r.tanggal,
          nominal: r.nominalKas,
        }));

      if (toInsert.length > 0) {
        const BATCH_SIZE = 500;
        for (let i = 0; i < toInsert.length; i += BATCH_SIZE) {
          const chunk = toInsert.slice(i, i + BATCH_SIZE);
          const { error } = await supabase.from("kas_payments").insert(chunk);
          if (error) {
            console.error(`Gagal insert kas gen ${gen.gen}:`, error.message);
            return { success: false, error: `Gagal insert kas gen ${gen.gen}: ${error.message}` };
          }
          inserted += chunk.length;
        }
      }

      skipped += kasRecords.length - toInsert.length;
    }

    return {
      success: true,
      data: { inserted, skipped },
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Gagal backfill kas payments.",
    };
  }
}

// ---------------------------------------------------------------------------
// Monthly Report
// ---------------------------------------------------------------------------

export async function getMonthlyReport(
  bulanTahun: string,
  gens: Gen[]
): Promise<ApiResponse<MonthlyReport>> {
  try {
    const supabase = await createClient();

    // Ambil active gens dulu, income & presensi pake filtered gens yang sama
    const { fetchRecords, getGenConfig } = await import("@/lib/google-sheets");
    const config = await getGenConfig();
    const activeGens = config.filter((g) => g.status === "aktif");
    const activeGenStrings = activeGens
      .map((g) => g.gen)
      .filter((g) => gens.includes(g as Gen))
      .map(String);

    // Income for this month from kas_payments (hanya active gens)
    const { data: kasRows } = await supabase
      .from("kas_payments")
      .select("gen, nominal")
      .eq("bulan_tahun", bulanTahun)
      .in("gen", activeGenStrings);

    let kasIncome = 0;
    const genIncomeMap = new Map<string, number>();
    for (const r of kasRows || []) {
      const g = String(r.gen);
      const nom = Number(r.nominal) || 0;
      kasIncome += nom;
      genIncomeMap.set(g, (genIncomeMap.get(g) || 0) + nom);
    }
    const incomeByGen = Array.from(genIncomeMap.entries()).map(([gen, total]) => ({ gen, total }));

    // Non-kas income for this month
    const { data: nonKasRows } = await supabase
      .from("incomes")
      .select("tanggal, deskripsi, nominal, income_categories(nama)")
      .eq("bulan_tahun", bulanTahun)
      .order("tanggal", { ascending: true });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const nonKasIncomeItems = (nonKasRows || []).map((r: any) => ({
      tanggal: String(r.tanggal || ""),
      deskripsi: String(r.deskripsi || ""),
      nominal: Number(r.nominal) || 0,
      category: (r.income_categories?.nama as string) || "Lainnya",
    }));

    const nonKasIncome = nonKasIncomeItems.reduce((sum, i) => sum + i.nominal, 0);
    const totalIncome = kasIncome + nonKasIncome;

    // Presensi: hitung unique orang dari attendance records (bukan dari kas_payments)
    const uniqueNames = new Set<string>();
    for (const gen of activeGens) {
      if (!gens.includes(gen.gen as Gen)) continue;
      const records = await fetchRecords(gen.gen);
      for (const r of records) {
        if (r.bulanTahun === bulanTahun) {
          uniqueNames.add(r.nama);
        }
      }
    }
    const attendanceCount = uniqueNames.size;

    // Expenses for this month with item details
    const { data: expenseRows } = await supabase
      .from("expenses")
      .select("tanggal, deskripsi, nominal, expense_categories(nama)")
      .eq("bulan_tahun", bulanTahun)
      .eq("status", "disetujui")
      .order("tanggal", { ascending: true });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const expenseItems = (expenseRows || []).map((r: any) => ({
      tanggal: String(r.tanggal || ""),
      deskripsi: String(r.deskripsi || ""),
      nominal: Number(r.nominal) || 0,
      category: (r.expense_categories?.nama as string) || "Lainnya",
    }));

    const totalExpenses = expenseItems.reduce((sum, e) => sum + e.nominal, 0);

    // Expense breakdown by category
    const catMap = new Map<string, number>();
    for (const e of expenseItems) {
      catMap.set(e.category, (catMap.get(e.category) || 0) + e.nominal);
    }
    const expenseBreakdown = Array.from(catMap.entries()).map(([category, nominal]) => ({
      category,
      nominal,
    }));

    return {
      success: true,
      data: {
        bulan_tahun: bulanTahun,
        income: totalIncome,
        expenses: totalExpenses,
        balance: totalIncome - totalExpenses,
        expenseBreakdown,
        attendanceCount,
        expenseItems,
        incomeByGen,
        nonKasIncome,
        nonKasIncomeItems,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal mengambil laporan.",
    };
  }
}
