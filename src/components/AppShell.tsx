"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";

/**
 * Kerangka aplikasi. Halaman login tampil penuh tanpa navbar dan tanpa padding,
 * semua halaman lain memakai navbar + kolom konten 1280px.
 */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pathname === "/login") {
    return <>{children}</>;
  }

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6 md:pb-8 lg:px-8">
        {children}
      </main>
    </>
  );
}
