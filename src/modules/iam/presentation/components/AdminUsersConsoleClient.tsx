'use client';

import React, { useState, useOptimistic, useTransition } from 'react';
import {
  Shield,
  Search,
  UserCheck,
  AlertCircle,
  CheckCircle2,
  SlidersHorizontal,
} from 'lucide-react';
import {
  type AppRole,
  type UserProfile,
  assignUserRoleAction,
  getInitials,
  getRolePermissionSummary,
} from '@/modules/iam';

const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: 'Administrador',
  coordinator: 'Coordinación',
  instructor: 'Docente',
  guardian: 'Representante',
  student: 'Estudiante',
};

interface AdminUsersConsoleClientProps {
  currentUser: UserProfile;
  initialUsers: UserProfile[];
}

export function AdminUsersConsoleClient({
  currentUser,
  initialUsers,
}: AdminUsersConsoleClientProps) {
  const [users, setUsers] = useState<UserProfile[]>(initialUsers);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | AppRole>('all');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const [optimisticUsers, addOptimisticRole] = useOptimistic(
    users,
    (state: UserProfile[], update: { userId: string; newRole: AppRole }) =>
      state.map((u) => (u.id === update.userId ? { ...u, role: update.newRole } : u))
  );

  const filteredUsers = optimisticUsers.filter((u) => {
    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.documentId ?? '').toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q);
    return matchesRole && matchesQuery;
  });

  const handleRoleChange = (targetUser: UserProfile, newRole: AppRole) => {
    setStatusMessage(null);
    startTransition(async () => {
      addOptimisticRole({ userId: targetUser.id, newRole });
      const res = await assignUserRoleAction({
        targetUserId: targetUser.id,
        newRole,
        reason: `Cambio de rol en Gestión de roles a ${ROLE_LABELS[newRole]}`,
      });

      if (!res.success) {
        setStatusMessage({ type: 'error', text: res.error.message });
        return;
      }

      setUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, role: newRole } : u))
      );
      setStatusMessage({
        type: 'success',
        text: `Rol de ${targetUser.fullName} actualizado a ${ROLE_LABELS[newRole]}.`,
      });
    });
  };

  return (
    <div className="space-y-3.5 sm:space-y-4 animate-reveal">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 text-[11px] font-semibold text-[var(--nexus-ink)] mb-1.5 shadow-xs">
            <Shield className="w-3.5 h-3.5 text-[var(--nexus-accent)]" strokeWidth={1.75} />
            <span>Usuarios y permisos</span>
          </div>
          <h1 className="font-serif text-lg sm:text-xl text-[var(--nexus-ink)] tracking-tight">
            Gestión de roles
          </h1>
          <p className="text-xs text-[var(--nexus-ink)]/70 mt-0.5">
            Administra los permisos de administradores, coordinación, docentes, representantes y
            estudiantes. Tu rol actual es:{' '}
            <strong className="text-[var(--nexus-ink)]">{ROLE_LABELS[currentUser.role]}</strong>
          </p>
        </div>
      </div>

      {currentUser.role !== 'super_admin' && (
        <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-[var(--nexus-ink)]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" strokeWidth={2} />
          <div>
            <p className="font-bold">
              Vista de solo lectura ({ROLE_LABELS[currentUser.role]})
            </p>
            <p className="mt-0.5 text-[var(--nexus-ink)]/80">
              Para modificar roles de usuario, inicia sesión con una cuenta de{' '}
              <strong>Administrador</strong>.
            </p>
          </div>
        </div>
      )}

      {statusMessage && (
        <div
          className={`p-3 rounded-2xl border flex items-center gap-2 text-xs font-medium text-[var(--nexus-ink)] ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/30'
              : 'bg-red-500/15 border-red-500/30'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      <div className="card-glass rounded-2xl p-3 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[var(--nexus-ink)]/50 absolute left-3 top-1/2 -translate-y-1/2"
            strokeWidth={1.75}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nombre, correo, usuario o C.I...."
            className="w-full bg-[var(--nexus-surface)]/90 text-xs text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/50 pl-9 pr-3 py-2 rounded-xl border border-[var(--nexus-ink)]/10 focus:outline-none focus:border-[var(--nexus-ink)]"
          />
        </div>

        <div className="flex items-center gap-1.5 text-xs overflow-x-auto pb-1 md:pb-0">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--nexus-ink)]/50 mr-0.5 shrink-0" />
          {(['all', 'super_admin', 'coordinator', 'instructor', 'guardian', 'student'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`px-2.5 py-1 rounded-full text-[11px] shrink-0 transition cursor-pointer ${
                roleFilter === r
                  ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] font-bold shadow-sm'
                  : 'bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)]/70 border border-[var(--nexus-ink)]/10 hover:border-[var(--nexus-ink)]/25'
              }`}
            >
              {r === 'all' ? 'Todos' : ROLE_LABELS[r]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {filteredUsers.map((u) => {
          const summary = getRolePermissionSummary(u.role);
          return (
            <div
              key={u.id}
              className="card-glass rounded-xl p-2.5 sm:p-3 flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[var(--nexus-ink)] flex items-center justify-center text-[11px] font-bold text-[var(--nexus-surface)] shrink-0">
                  {getInitials(u.fullName)}
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-xs sm:text-sm font-bold text-[var(--nexus-ink)] truncate">
                      {u.fullName}
                    </h3>
                    <span className="px-1.5 py-0.5 rounded bg-[var(--nexus-ink)]/[0.06] text-[10px] font-mono text-[var(--nexus-ink)]/70 shrink-0">
                      {u.documentId ?? 'Sin C.I.'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--nexus-ink)]/70 truncate">
                    {u.email} · <span className="font-mono text-[var(--nexus-ink)]/80">@{u.username}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--nexus-ink)]/10">
                <div className="min-w-0">
                  <span className="text-[11px] font-bold text-[var(--nexus-ink)] block truncate">
                    {summary.label}
                  </span>
                  <span className="text-[10px] text-[var(--nexus-ink)]/65 block truncate">
                    {summary.badgeText}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <UserCheck className="w-3.5 h-3.5 text-[var(--nexus-ink)]/70 shrink-0" />
                  <select
                    aria-label={`Rol de ${u.fullName}`}
                    value={u.role}
                    disabled={isPending}
                    onChange={(e) => handleRoleChange(u, e.target.value as AppRole)}
                    className="w-36 sm:w-40 bg-white text-xs text-[#090B0F] px-2.5 py-1.5 rounded-lg border border-slate-900/15 focus:outline-none focus:border-[#090B0F] cursor-pointer"
                  >
                    <option value="student">Estudiante</option>
                    <option value="guardian">Representante</option>
                    <option value="instructor">Docente</option>
                    <option value="coordinator">Coordinación</option>
                    <option value="super_admin">Administrador</option>
                  </select>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
