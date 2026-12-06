"use client";

import { useState, useEffect, useCallback } from "react";
import {
  listUsers,
  addUser,
  toggleUserActive,
  changeUserRole,
  deleteUser,
} from "@/app/actions/auth";
import { ROLE_HINT, ROLE_LABEL, type UserRole } from "@/lib/roles";
import {
  Loader2,
  Users,
  Shield,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserPlus,
  Eye,
  EyeOff,
} from "lucide-react";

interface UserEntry {
  id: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

interface UserManagementProps {
  showToast: (type: "success" | "error", message: string) => void;
}

export default function UserManagement({ showToast }: UserManagementProps) {
  const [users, setUsers] = useState<UserEntry[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("admin");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [addingUser, setAddingUser] = useState(false);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const data = await listUsers();
      setUsers(data);
    } catch {
      // silent
    } finally {
      setUsersLoading(false);
    }
  }, []);

  useEffect(() => {
    // Muat daftar user sekali saat panel dibuka.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadUsers();
  }, [loadUsers]);

  const handleAddUser = async () => {
    if (!newEmail.trim() || !newPassword.trim()) {
      showToast("error", "Email dan password wajib diisi.");
      return;
    }

    setAddingUser(true);
    const res = await addUser(newEmail, newPassword, newRole);
    setAddingUser(false);

    if (res.success) {
      showToast("success", `User ${newEmail} berhasil ditambahkan!`);
      setNewEmail("");
      setNewPassword("");
      loadUsers();
    } else {
      showToast("error", res.error ?? "Gagal menambah user.");
    }
  };

  const handleToggleActive = async (userId: string, currentActive: boolean) => {
    const res = await toggleUserActive(userId, !currentActive);
    if (res.success) {
      showToast("success", `User ${currentActive ? "dinonaktifkan" : "diaktifkan"}.`);
      loadUsers();
    } else {
      showToast("error", res.error ?? "Gagal mengubah status.");
    }
  };

  const handleChangeRole = async (userId: string, newRole: UserRole) => {
    const res = await changeUserRole(userId, newRole);
    if (res.success) {
      showToast("success", `Role diubah ke ${ROLE_LABEL[newRole]}.`);
      loadUsers();
    } else {
      showToast("error", res.error ?? "Gagal mengubah role.");
    }
  };

  const handleDeleteUser = async (userId: string, email: string) => {
    if (!confirm(`Hapus user "${email}"? Tindakan ini tidak dapat dibatalkan.`)) return;
    const res = await deleteUser(userId);
    if (res.success) {
      showToast("success", `User ${email} berhasil dihapus.`);
      loadUsers();
    } else {
      showToast("error", res.error ?? "Gagal menghapus user.");
    }
  };

  return (
    <section className="mt-5 border-y border-border py-4">
      <div className="flex items-center gap-2">
        <Users className="h-4 w-4 text-accent" strokeWidth={1.75} />
        <h2 className="text-[13px] font-medium text-foreground">Kelola user</h2>
      </div>
      <p className="mt-1 text-[11.5px] text-muted">
        Owner mengatur siapa yang bisa masuk dan sejauh mana aksesnya.
      </p>

      {/* Form tambah user */}
      <p className="eyebrow mt-5">Tambah pengguna</p>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <input
          type="email"
          className="input min-h-[44px]"
          placeholder="email@skagara.sch.id"
          aria-label="Email pengguna baru"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
        />
        <div className="relative">
          <input
            type={showNewPassword ? "text" : "password"}
            className="input min-h-[44px] pr-10"
            placeholder="Password"
            aria-label="Password pengguna baru"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAddUser();
            }}
          />
          <button
            type="button"
            onClick={() => setShowNewPassword(!showNewPassword)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-accent"
            aria-label={showNewPassword ? "Sembunyikan password" : "Tampilkan password"}
          >
            {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <select
          aria-label="Peran pengguna baru"
          className="select min-h-[44px] sm:col-span-1"
          value={newRole}
          onChange={(e) => setNewRole(e.target.value as UserRole)}
        >
          <option value="admin">Admin</option>
          <option value="owner">Owner</option>
          <option value="viewer">Viewer</option>
        </select>
        <button
          onClick={handleAddUser}
          disabled={addingUser || !newEmail.trim() || !newPassword.trim()}
          className="btn btn-primary min-h-[44px] px-4 sm:col-span-3 sm:justify-self-start"
        >
          {addingUser ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <UserPlus className="h-4 w-4" strokeWidth={1.75} />
          )}
          Tambah
        </button>
      </div>

      {/* Daftar user */}
      {usersLoading ? (
        <div className="flex items-center justify-center py-10">
          <Loader2 className="h-5 w-5 animate-spin text-accent" />
        </div>
      ) : users.length === 0 ? (
        <p className="py-6 text-center text-xs font-medium text-muted">
          Belum ada user. Tambah user pertama di atas.
        </p>
      ) : (
        <ul className="mt-4 border-t border-border">
          {users.map((u) => {
            const role = (u.role as UserRole) ?? "viewer";
            return (
              <li key={u.id} className="border-b border-border py-3">
                <p className="truncate text-[13px] font-medium text-foreground">
                  {u.email}
                </p>

                <div className="mt-1.5 flex items-center gap-2">
                  {u.is_active ? (
                    <span className="badge shrink-0 border-[#3F6B4F]/30 bg-[#3F6B4F]/10 text-[#3F6B4F]">
                      <ShieldCheck className="h-3 w-3" strokeWidth={1.75} />
                      Aktif
                    </span>
                  ) : (
                    <span className="badge shrink-0 border-danger/30 bg-danger/10 text-danger">
                      <ShieldOff className="h-3 w-3" strokeWidth={1.75} />
                      Nonaktif
                    </span>
                  )}
                  <span className="truncate text-[11px] text-muted">
                    {ROLE_HINT[role]}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center gap-1.5">
                  <select
                    aria-label={`Peran ${u.email}`}
                    className="select min-h-[40px] flex-1 py-1.5 text-[12px]"
                    value={role}
                    onChange={(e) => handleChangeRole(u.id, e.target.value as UserRole)}
                    title={ROLE_HINT[role]}
                  >
                    <option value="owner">Owner — akses penuh</option>
                    <option value="admin">Admin — input harian</option>
                    <option value="viewer">Viewer — hanya lihat</option>
                  </select>

                  <button
                    onClick={() => handleToggleActive(u.id, u.is_active)}
                    className="btn btn-secondary min-h-[40px] min-w-[40px] p-2 text-muted"
                    title={u.is_active ? "Nonaktifkan" : "Aktifkan"}
                    aria-label={u.is_active ? "Nonaktifkan user" : "Aktifkan user"}
                  >
                    {u.is_active ? (
                      <ShieldOff className="h-4 w-4" strokeWidth={1.75} />
                    ) : (
                      <Shield className="h-4 w-4" strokeWidth={1.75} />
                    )}
                  </button>
                  <button
                    onClick={() => handleDeleteUser(u.id, u.email)}
                    className="btn btn-secondary min-h-[40px] min-w-[40px] p-2 text-muted hover:!text-danger"
                    title="Hapus user"
                    aria-label="Hapus user"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
