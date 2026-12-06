"use client";

import { useState, useEffect, useCallback } from "react";
import type { GenConfig } from "@/types/attendance";
import { getGenList } from "@/app/actions/attendance";
import { APP_NAME, TOAST_DURATION } from "@/lib/constants";
import { useUserRole } from "@/hooks/useUserRole";
import { canManageUsers } from "@/lib/roles";
import {
  ArrowLeft,
  KeyRound,
  ShieldAlert,
} from "lucide-react";
import Link from "next/link";
import Toast from "@/components/Toast";
import ChangePasswordModal from "@/components/ChangePasswordModal";
import UserManagement from "@/components/admin/UserManagement";
import GenManagement from "@/components/admin/GenManagement";
import StudentManagement from "@/components/admin/StudentManagement";
import ClassPromotion from "@/components/admin/ClassPromotion";
import DataHealthPanel from "@/components/admin/DataHealthPanel";

export default function AdminPage() {
  const role = useUserRole();
  const owner = canManageUsers(role);
  const [activeSection, setActiveSection] = useState<"user" | "gen" | "siswa" | "promosi" | "data">("user");
  const [gens, setGens] = useState<GenConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [changePwOpen, setChangePwOpen] = useState(false);

  const loadGens = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getGenList();
      if (res.success && res.data) {
        setGens(res.data);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Muat sekali saat halaman dibuka; setState terjadi setelah fetch selesai.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadGens();
  }, [loadGens]);

  const showToast = useCallback((type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), TOAST_DURATION);
  }, []);

  // Peran sudah diketahui dan bukan owner — jangan tampilkan panelnya sama sekali.
  if (role && !owner) {
    return (
      <div className="mx-auto max-w-2xl animate-page lg:max-w-4xl">
        <div className="flex items-center gap-3 border-b border-border pb-5">
          <Link
            href="/"
            className="btn btn-secondary min-h-[44px] min-w-[44px] p-2"
            aria-label="Kembali ke dashboard"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          </Link>
          <div>
            <p className="eyebrow">{APP_NAME}</p>
            <h1 className="mt-2 font-serif text-[28px] leading-[1.15] tracking-[-0.01em] text-foreground sm:text-[32px]">
              Panel Admin
            </h1>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start gap-3 border-l-2 border-accent bg-accent/5 px-4 py-5">
          <ShieldAlert className="h-5 w-5 text-accent" strokeWidth={1.75} />
          <div>
            <p className="text-[14px] font-medium text-foreground">
              Halaman ini hanya untuk owner.
            </p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
              Akun kamu berperan Admin: bisa input dan mengedit presensi serta kas,
              tapi tidak bisa mengelola pengguna, menghapus data, atau mengubah
              angkatan. Hubungi owner kalau perlu akses itu.
            </p>
          </div>
          <Link href="/" className="btn btn-secondary mt-1">
            Kembali ke dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl animate-page lg:max-w-4xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border pb-5">
        <div className="flex items-center gap-3">
          <Link href="/" className="btn btn-secondary min-h-[44px] min-w-[44px] p-2" aria-label="Kembali ke dashboard">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          </Link>
          <div>
            <p className="eyebrow">{APP_NAME}</p>
            <h1 className="mt-2 font-serif text-[28px] leading-[1.15] tracking-[-0.01em] text-foreground sm:text-[32px]">
              Panel Admin
            </h1>
          </div>
        </div>
      </div>

      {/* Section tabs */}
      <div className="tabs mt-5">
        {[
          { key: "user" as const, label: "User" },
          { key: "gen" as const, label: "Gen" },
          { key: "siswa" as const, label: "Siswa" },
          { key: "promosi" as const, label: "Promosi" },
          { key: "data" as const, label: "Kesehatan Data" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveSection(tab.key)}
            className={`tab ${activeSection === tab.key ? "tab-on" : ""}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Section Content */}
      {activeSection === "user" && (
        <UserManagement showToast={showToast} />
      )}

      {activeSection === "gen" && (
        <GenManagement
          gens={gens}
          loading={loading}
          onGensChanged={loadGens}
          showToast={showToast}
        />
      )}

      {activeSection === "siswa" && (
        <StudentManagement gens={gens} showToast={showToast} />
      )}

      {activeSection === "promosi" && (
        <ClassPromotion
          gens={gens}
          showToast={showToast}
          onSwitchToSiswa={() => {
            setActiveSection("siswa");
          }}
        />
      )}

      {activeSection === "data" && <DataHealthPanel />}

      {/* Toast */}
      {toast && <Toast type={toast.type} message={toast.message} />}

      {/* Akun — aksi pribadi, ditaruh paling bawah */}
      <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4">
        <div className="min-w-0">
          <h2 className="text-[13px] font-medium text-foreground">Ganti password</h2>
          <p className="mt-0.5 text-[11.5px] text-muted">
            Ubah password akun yang sedang login.
          </p>
        </div>
        <button
          onClick={() => setChangePwOpen(true)}
          className="btn btn-secondary min-h-[44px] shrink-0 px-3"
        >
          <KeyRound className="h-4 w-4" strokeWidth={1.75} />
          Ganti
        </button>
      </div>

      {/* Ganti password modal */}
      {changePwOpen && <ChangePasswordModal onClose={() => setChangePwOpen(false)} />}
    </div>
  );
}
