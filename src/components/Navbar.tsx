"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { getAppConfig } from "@/app/actions/attendance";
import { useUserRole } from "@/hooks/useUserRole";
import { ORG_NAME, SCHOOL_NAME } from "@/lib/constants";
import { ROLE_HINT, ROLE_LABEL, canManageUsers, toRole } from "@/lib/roles";
import ChangePasswordModal from "@/components/ChangePasswordModal";
import Sheet from "@/components/ui/Sheet";
import {
  LogOut,
  PlusCircle,
  LayoutDashboard,
  Settings,
  Sun,
  Moon,
  Monitor,
  CalendarDays,
  KeyRound,
  Wallet,
  ChevronDown,
} from "lucide-react";

export default function Navbar() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const role = useUserRole();
  const [mounted, setMounted] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [mockMode, setMockMode] = useState(false);
  const [changePwOpen, setChangePwOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    setMounted(true); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  useEffect(() => {
    let cancelled = false;
    getAppConfig()
      .then((res) => {
        if (!cancelled && res.success && res.data) {
          setMockMode(res.data.mockMode);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogout = () => {
    setLoggingOut(true);
    window.location.href = "/api/auth/logout";
  };

  const cycleTheme = () => {
    if (theme === "light") setTheme("dark");
    else if (theme === "dark") setTheme("system");
    else setTheme("light");
  };

  const ThemeIcon = mounted
    ? theme === "light"
      ? Sun
      : theme === "dark"
        ? Moon
        : Monitor
    : Monitor;

  const isLoginPage = pathname === "/login";

  // Navigasi bawah: empat tujuan yang dipakai harian. Panel admin & keluar
  // pindah ke menu akun supaya jempol tidak perlu menjangkau 6 tab.
  const bottomLinks = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/input", label: "Input", icon: PlusCircle },
    { href: "/finance", label: "Keuangan", icon: Wallet },
    { href: "/kalender", label: "Kalender", icon: CalendarDays },
  ];

  const desktopLinks = canManageUsers(role)
    ? [...bottomLinks, { href: "/admin", label: "Admin", icon: Settings }]
    : bottomLinks;

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const roleLabel = role ? ROLE_LABEL[toRole(role)] : "";

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-glass-bg backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6 lg:px-8">
          {/* Cap buku */}
          <Link
            href={isLoginPage ? "/login" : "/"}
            className="flex min-w-0 shrink items-center gap-2.5 transition-opacity hover:opacity-80 sm:gap-3"
          >
            <img
              src="/logo-kti.jpg"
              alt={ORG_NAME}
              className="h-8 w-8 border border-border object-cover sm:h-9 sm:w-9"
            />
            <span className="min-w-0 leading-none">
              <span className="block truncate text-[11.5px] font-semibold tracking-[0.16em] text-foreground sm:text-[12px] sm:tracking-[0.18em]">
                {ORG_NAME}
              </span>
              <span className="mt-1.5 hidden eyebrow text-muted sm:block">
                {SCHOOL_NAME}
              </span>
            </span>
          </Link>

          {!isLoginPage && (
            <>
              {/* Desktop nav */}
              <nav className="hidden items-stretch self-stretch md:flex">
                {desktopLinks.map((link) => {
                  const active = isActive(link.href);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      className={`relative flex items-center px-4 text-[13px] transition-colors ${
                        active
                          ? "font-medium text-foreground"
                          : "text-muted hover:text-foreground"
                      }`}
                    >
                      {link.label}
                      {active && (
                        <span className="absolute inset-x-4 bottom-0 h-[2px] bg-accent" />
                      )}
                    </Link>
                  );
                })}
              </nav>

              <div className="flex items-center gap-1">
                {roleLabel && (
                  <span
                    className="mr-1 hidden border border-border px-1.5 py-1 eyebrow text-muted sm:inline-block"
                    title={ROLE_HINT[toRole(role)]}
                  >
                    {roleLabel}
                  </span>
                )}

                {mockMode && (
                  <span
                    className="mr-1 hidden border border-warn/30 bg-warn/10 px-1.5 py-1 eyebrow text-warn lg:inline-block"
                    title="Google Sheets belum dikonfigurasi — data hanya tersimpan sementara di memori server dan hilang saat restart."
                  >
                    Simulasi
                  </span>
                )}

                <button
                  onClick={cycleTheme}
                  className="btn btn-ghost hidden min-h-[40px] min-w-[40px] px-2 md:inline-flex"
                  title="Ganti tema (terang / gelap / sistem)"
                >
                  <ThemeIcon className="h-[15px] w-[15px]" />
                </button>

                <button
                  onClick={() => setChangePwOpen(true)}
                  className="btn btn-ghost hidden min-h-[40px] min-w-[40px] px-2 lg:inline-flex"
                  title="Ganti password"
                >
                  <KeyRound className="h-[15px] w-[15px]" />
                </button>

                <button
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="btn btn-ghost hidden min-h-[40px] px-2.5 text-[12.5px] hover:!text-danger md:inline-flex"
                  title="Keluar dari sesi"
                >
                  <LogOut className="h-[15px] w-[15px]" />
                  <span className="hidden lg:inline">
                    {loggingOut ? "Keluar..." : "Keluar"}
                  </span>
                </button>

                {/* Menu akun — HP */}
                <button
                  onClick={() => setAccountOpen(true)}
                  className="flex min-h-[44px] items-center gap-1.5 border border-border px-2.5 text-[11px] font-medium text-foreground md:hidden"
                  aria-haspopup="dialog"
                >
                  {roleLabel || "Akun"}
                  <ChevronDown className="h-3.5 w-3.5 text-muted" strokeWidth={1.75} />
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      {/* Navigasi bawah (HP) */}
      {!isLoginPage && (
        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-glass-bg pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
          <div className="grid grid-cols-4">
            {bottomLinks.map((link) => {
              const active = isActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 text-[10.5px] transition-colors ${
                    active ? "font-medium text-foreground" : "text-muted"
                  }`}
                >
                  {active && (
                    <span className="absolute inset-x-0 top-0 h-[2px] bg-accent" />
                  )}
                  <link.icon
                    className={`h-[19px] w-[19px] ${active ? "text-accent" : ""}`}
                    strokeWidth={1.75}
                  />
                  {link.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      {/* Menu akun (HP) */}
      <Sheet
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        title="Akun"
        description={
          role
            ? `${roleLabel} — ${ROLE_HINT[toRole(role)]}`
            : "Memuat peran akun..."
        }
      >
        <div className="divide-y divide-border border-y border-border">
          {canManageUsers(role) && (
            <Link
              href="/admin"
              onClick={() => setAccountOpen(false)}
              className="flex min-h-[52px] items-center gap-3 px-1 text-[13px] text-foreground"
            >
              <Settings className="h-4 w-4 text-muted" strokeWidth={1.75} />
              Panel admin
            </Link>
          )}
          <button
            type="button"
            onClick={() => {
              setAccountOpen(false);
              setChangePwOpen(true);
            }}
            className="flex min-h-[52px] w-full items-center gap-3 px-1 text-left text-[13px] text-foreground"
          >
            <KeyRound className="h-4 w-4 text-muted" strokeWidth={1.75} />
            Ganti password
          </button>
          <button
            type="button"
            onClick={cycleTheme}
            className="flex min-h-[52px] w-full items-center gap-3 px-1 text-left text-[13px] text-foreground"
          >
            <ThemeIcon className="h-4 w-4 text-muted" strokeWidth={1.75} />
            Tema: {theme === "dark" ? "Gelap" : theme === "light" ? "Terang" : "Sistem"}
          </button>
          {mockMode && (
            <div className="flex min-h-[52px] items-center gap-3 px-1 text-[12px] text-warn">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-warn" />
              Mode simulasi — data hanya di memori server
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="btn btn-secondary mt-4 min-h-[48px] w-full hover:!border-danger hover:!text-danger"
        >
          <LogOut className="h-4 w-4" strokeWidth={1.75} />
          {loggingOut ? "Keluar..." : "Keluar"}
        </button>
      </Sheet>

      {changePwOpen && <ChangePasswordModal onClose={() => setChangePwOpen(false)} />}
    </>
  );
}
