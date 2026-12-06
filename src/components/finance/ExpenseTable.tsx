"use client";

import { useState } from "react";
import { Pencil, Trash2, Loader2 } from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import { canDelete } from "@/lib/roles";
import type { Expense } from "@/types/finance";
import { formatRupiah } from "@/lib/utils";

interface Props {
  expenses: Expense[];
  loading: boolean;
  onEdit: (expense: Expense) => void;
  onDelete: (id: string) => void;
}

export default function ExpenseTable({ expenses, loading, onEdit, onDelete }: Props) {
  const bolehHapus = canDelete(useUserRole());
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    if (!confirm("Hapus pengeluaran ini?")) return;
    setDeletingId(id);
    await onDelete(id);
    setDeletingId(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="h-5 w-5 animate-spin text-accent" />
      </div>
    );
  }

  if (expenses.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-muted">Belum ada pengeluaran.</p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr>
            <th>Tanggal</th>
            <th>Kategori</th>
            <th>Deskripsi</th>
            <th className="text-right">Nominal</th>
            <th>Status</th>
            <th className="w-20">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {expenses.map((e) => (
            <tr key={e.id}>
              <td className="text-xs">{e.tanggal}</td>
              <td>
                <span className="badge bg-surface-2 text-foreground text-[10px]">
                  {e.category_nama || "-"}
                </span>
              </td>
              <td className="max-w-[200px] truncate text-xs">{e.deskripsi}</td>
              <td className="text-right font-mono text-xs font-semibold text-danger">
                {formatRupiah(e.nominal)}
              </td>
              <td>
                <span className={`badge text-[10px] ${
                  e.status === "disetujui"
                    ? "bg-present text-present"
                    : e.status === "ditolak"
                    ? "bg-danger/15 text-danger"
                    : "bg-warn text-warn"
                }`}>
                  {e.status}
                </span>
              </td>
              <td>
                <div className="flex gap-1">
                  <button
                    onClick={() => onEdit(e)}
                    className="rounded p-1 hover:bg-surface-2"
                    title="Edit"
                  >
                    <Pencil className="h-3.5 w-3.5 text-muted" />
                  </button>
                  {bolehHapus && (
                  <button
                    onClick={() => handleDelete(e.id)}
                    disabled={deletingId === e.id}
                    className="rounded p-1 text-danger hover:bg-danger/10"
                    title="Hapus"
                  >
                    {deletingId === e.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-danger" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5 text-danger" />
                    )}
                  </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
