/**
 * Peran pengguna & matriks akses.
 *
 * owner — pengurus inti: semua yang bisa admin, plus kelola user, hapus data,
 *         dan ubah struktur (angkatan, kategori, profil siswa).
 * admin — pengurus harian: input & edit presensi, kas, transaksi, ekspor.
 * viewer — hanya membaca.
 *
 * Server tetap sumber kebenaran (`requireOwner` di actions); helper di sini
 * dipakai UI untuk menyembunyikan aksi yang pasti ditolak.
 */

export type UserRole = "owner" | "admin" | "viewer";

export const ROLE_LABEL: Record<UserRole, string> = {
  owner: "Owner",
  admin: "Admin",
  viewer: "Viewer",
};

export const ROLE_HINT: Record<UserRole, string> = {
  owner: "Akses penuh, termasuk hapus data & kelola pengguna",
  admin: "Input & edit data harian",
  viewer: "Hanya melihat",
};

export function toRole(value?: string | null): UserRole {
  return value === "owner" || value === "admin" || value === "viewer"
    ? value
    : "viewer";
}

/** Hapus catatan/transaksi, kelola user, ubah struktur. */
export function canDelete(role?: string | null): boolean {
  return toRole(role) === "owner";
}

export function canManageUsers(role?: string | null): boolean {
  return toRole(role) === "owner";
}

/** Input & edit data harian (presensi, kas, transaksi). */
export function canWrite(role?: string | null): boolean {
  const r = toRole(role);
  return r === "owner" || r === "admin";
}
