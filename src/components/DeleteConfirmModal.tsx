"use client";

import { Loader2, AlertTriangle } from "lucide-react";
import type { TaggedRecord } from "@/types/attendance";

interface DeleteConfirmModalProps {
  record: TaggedRecord;
  deleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function DeleteConfirmModal({
  record,
  deleting,
  onConfirm,
  onCancel,
}: DeleteConfirmModalProps) {
  return (
    <div className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-foreground/50 p-0 sm:items-center sm:p-4">
      <div className="modal-panel card w-full max-w-sm border-t p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:border sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-danger/40 bg-danger/15">
            <AlertTriangle className="h-4 w-4 text-danger" strokeWidth={1.75} />
          </div>
          <div>
            <h3 className="text-[15px] font-semibold text-foreground">
              Hapus catatan ini?
            </h3>
            <p className="mt-0.5 text-xs font-medium text-muted">
              Tindakan ini tidak dapat dibatalkan.
            </p>
          </div>
        </div>
        <div className="mt-4 rounded-lg border border-border bg-surface-2 p-3 text-xs">
          <p className="font-semibold uppercase text-foreground">{record.nama}</p>
          <p className="mt-1 font-medium text-muted">
            Gen {record._gen} • {record.kelas} • {record.tanggal} • {record.statusAbsen}
          </p>
        </div>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            onClick={onCancel}
            disabled={deleting}
            className="btn btn-secondary min-h-[44px] px-4 py-2 text-sm"
          >
            Batal
          </button>
          <button
            onClick={onConfirm}
            disabled={deleting}
            className="btn btn-danger min-h-[44px] px-4 py-2 text-sm"
          >
            {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
            {deleting ? "Menghapus..." : "Hapus"}
          </button>
        </div>
      </div>
    </div>
  );
}