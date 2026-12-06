"use client";

import { useState } from "react";
import { loginAdmin } from "@/app/actions/auth";
import {
  Mail,
  KeyRound,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  ArrowRight,
} from "lucide-react";

const facts = [
  { value: "123", label: "Siswa aktif" },
  { value: "3", label: "Angkatan" },
  { value: "5", label: "Bulan periode" },
];

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    if (params.get("err") === "config") {
      return "Konfigurasi server belum lengkap (Supabase belum di-set). Hubungi admin.";
    }
    if (params.get("err") === "inactive") {
      return "Akun tidak aktif. Hubungi admin untuk mengaktifkan akun Anda.";
    }
    return "";
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError("Masukkan email terlebih dahulu.");
      return;
    }
    if (!password) {
      setError("Masukkan password terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    setError("");

    const res = await loginAdmin(email, password);

    setSubmitting(false);

    if (res.success) {
      window.location.href = "/";
    } else {
      setError(res.error || "Login gagal!");
    }
  };

  const fieldClass = (hasError: boolean) =>
    `flex items-center gap-2.5 border bg-surface px-3 py-2.5 transition-colors ${
      hasError
        ? "border-danger focus-within:border-danger"
        : "border-border focus-within:border-accent focus-within:shadow-[0_0_0_2px_color-mix(in_srgb,var(--color-accent)_18%,transparent)]"
    }`;

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.08fr_1fr]">
      {/* Panel kiri — sampul buku */}
      <aside className="hidden flex-col justify-between bg-foreground px-12 py-12 text-background lg:flex xl:px-16">
        <div className="flex items-center gap-3">
          <img
            src="/logo-kti.jpg"
            alt="Logo KTI SKAGARA"
            className="h-10 w-10 border border-background/25 object-cover"
          />
          <span className="leading-none">
            <span className="block text-[12px] font-semibold tracking-[0.18em]">
              KTI SKAGARA
            </span>
            <span className="mt-1.5 block eyebrow text-background/50">
              SMK Negeri 3 Jepara
            </span>
          </span>
        </div>

        <div>
          <p className="eyebrow text-accent">
            Sistem presensi &amp; kas
          </p>
          <h1 className="mt-6 max-w-lg font-serif text-[54px] leading-[0.98] tracking-[-0.01em] xl:text-[62px]">
            Setiap pertemuan tercatat.
          </h1>
          <p className="mt-7 max-w-md text-[13px] leading-relaxed text-background/60">
            Presensi per angkatan, iuran kas, pemasukan non-kas, dan kalender
            kegiatan KTI SKAGARA dalam satu buku yang selalu bisa dibuka.
          </p>

          <div className="mt-12 flex flex-wrap gap-x-12 gap-y-5 border-t border-background/15 pt-6">
            {facts.map((f) => (
              <div key={f.label}>
                <p className="num text-[26px] font-semibold leading-none">{f.value}</p>
                <p className="mt-2 eyebrow text-background/45">
                  {f.label}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 eyebrow text-background/40">
          <span>© 2026 KTI SKAGARA</span>
          <span>Akses terbatas anggota</span>
        </div>
      </aside>

      {/* Panel kanan — formulir */}
      <main className="flex flex-col justify-center bg-background px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-[374px] animate-page">
          {/* Cap mobile */}
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <img
              src="/logo-kti.jpg"
              alt="Logo KTI SKAGARA"
              className="h-9 w-9 border border-border object-cover"
            />
            <span className="leading-none">
              <span className="block text-[12px] font-semibold tracking-[0.18em] text-foreground">
                KTI SKAGARA
              </span>
              <span className="mt-1.5 block eyebrow text-muted">
                SMK Negeri 3 Jepara
              </span>
            </span>
          </div>

          <p className="eyebrow">Area terbatas</p>
          <h1 className="mt-3 font-serif text-[40px] leading-none tracking-[-0.01em] text-foreground">
            Masuk
          </h1>
          <p className="mt-4 text-[12.5px] leading-relaxed text-muted">
            Gunakan email dan password yang diberikan admin KTI SKAGARA.
          </p>

          <form onSubmit={handleLogin} className="mt-9 space-y-5">
            <div>
              <label htmlFor="email" className="label">
                Email
              </label>
              <div className={fieldClass(!!error)}>
                <Mail className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  className="min-w-0 flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted"
                  placeholder="admin@skagara.sch.id"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError("");
                  }}
                  autoFocus
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="label">
                Password
              </label>
              <div className={fieldClass(!!error)}>
                <KeyRound className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  className="min-w-0 flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted"
                  placeholder="Masukkan password..."
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError("");
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="shrink-0 p-0.5 text-muted transition-colors hover:text-foreground"
                  aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="flex items-start gap-2 border-l-2 border-danger bg-danger/5 px-3 py-2 text-[12px] text-danger"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary min-h-[46px] w-full"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Memverifikasi...
                </>
              ) : (
                <>
                  Masuk
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </>
              )}
            </button>
          </form>

          <p className="mt-8 border-t border-border pt-5 text-[11.5px] leading-relaxed text-muted">
            Belum punya akun? Akun dibuat oleh admin — hubungi pengurus KTI
            SKAGARA untuk mendapatkan akses.
          </p>
        </div>
      </main>
    </div>
  );
}
