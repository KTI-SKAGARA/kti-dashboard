"use client";

import { useEffect, useState } from "react";
import { getCurrentUser } from "@/app/actions/auth";
import type { UserRole } from "@/lib/roles";

/**
 * Peran user aktif. Satu permintaan per sesi browser — Navbar dan Dashboard
 * memakai cache yang sama supaya tidak bolak-balik ke server.
 */
let cached: Promise<UserRole> | null = null;

function loadRole(): Promise<UserRole> {
  if (!cached) {
    cached = getCurrentUser()
      .then((user) => (user?.role as UserRole) ?? "viewer")
      .catch(() => "viewer" as UserRole);
  }
  return cached;
}

export function useUserRole(): UserRole | "" {
  const [role, setRole] = useState<UserRole | "">("");

  useEffect(() => {
    let alive = true;
    loadRole().then((r) => {
      if (alive) setRole(r);
    });
    return () => {
      alive = false;
    };
  }, []);

  return role;
}

/** Dipakai setelah ganti role supaya UI ikut segar tanpa reload penuh. */
export function resetUserRoleCache() {
  cached = null;
}
