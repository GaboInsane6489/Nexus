'use client';

import React, { useState, useEffect, useOptimistic, useTransition } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  PanelLeftClose,
  PanelLeftOpen,
  Home,
  GitBranch,
  CreditCard,
  BookOpen,
  Bell,
  BarChart3,
  Activity,
  ShieldCheck,
  Users,
  Search,
  Sparkles,
  Rocket,
  ChevronDown,
  ArrowLeft,
  CheckCheck,
  Building2,
  Command,
  LogOut,
  HelpCircle,
  Palette,
  UserCheck,
} from 'lucide-react';
import {
  type AppRole,
  type UserProfile,
  getInitials,
  signOutAction,
} from '@/modules/iam';
import {
  DEFAULT_INSTITUTION_SETTINGS,
  type InstitutionSettings,
} from '@/shared/lib/settings/config';
import type { NotificationRecord } from '@/shared/lib/notifications/queries';
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/shared/lib/notifications/actions';
import { EmptyStateSvg, NexusBrandMark } from '@/shared/components/visuals';

const ROLE_DISPLAY: Record<AppRole, { label: string; description: string }> = {
  super_admin: {
    label: 'Administrador',
    description: 'Configuración institucional, métodos de pago, usuarios y auditoría.',
  },
  coordinator: {
    label: 'Coordinación',
    description: 'Períodos académicos, programas, secciones, asistencias y actas.',
  },
  instructor: {
    label: 'Docente',
    description: 'Secciones asignadas, registro de asistencia y calificaciones.',
  },
  guardian: {
    label: 'Representante',
    description: 'Boletas, asistencia, solvencias y pagos de sus representados.',
  },
  student: {
    label: 'Estudiante',
    description: 'Rutas de estudio, evaluaciones, asistencia y certificados.',
  },
};

function formatNotificationTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleString('es-VE', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Caracas',
  });
}

interface NexusAppShellProps {
  user: UserProfile | null;
  initialNotifications?: NotificationRecord[];
  institutionSettings?: InstitutionSettings;
  children: React.ReactNode;
}

export function NexusAppShell({
  user,
  initialNotifications = [],
  institutionSettings = DEFAULT_INSTITUTION_SETTINGS,
  children,
}: NexusAppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [isRail, setIsRail] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState<'all' | 'academic' | 'launch' | 'system'>('all');
  const [, startTransition] = useTransition();
  const [optimisticNotifications, applyOptimistic] = useOptimistic(
    initialNotifications,
    (
      state: NotificationRecord[],
      action: { type: 'mark_one'; id: string } | { type: 'mark_all' }
    ) => {
      if (action.type === 'mark_all') {
        return state.map((item) => ({ ...item, isRead: true }));
      }
      return state.map((item) => (item.id === action.id ? { ...item, isRead: true } : item));
    }
  );
  const [isCmdOpen, setIsCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [isRoleMenuOpen, setIsRoleMenuOpen] = useState(false);

  const unreadCount = optimisticNotifications.filter((n) => !n.isRead).length;
  const role: AppRole = user?.role ?? 'student';
  const roleDisplay = ROLE_DISPLAY[role];
  const isStudent = role === 'student';

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCmdOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setIsCmdOpen(false);
        setIsDrawerOpen(false);
        setIsRoleMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (!user) {
    return (
      <div
        className={`min-h-dvh bg-style-${institutionSettings.backgroundStyle} text-[var(--nexus-ink)] flex flex-col`}
      >
        <header className="h-13 px-3 sm:px-5 border-b border-[var(--nexus-ink)]/10 bg-[var(--nexus-surface)]/85 backdrop-blur-2xl flex items-center justify-between gap-2 sticky top-0 z-30">
          <Link href="/verify" className="flex items-center gap-2 min-w-0">
            {institutionSettings.logoUrl ? (
              <img
                src={institutionSettings.logoUrl}
                alt={institutionSettings.institutionName}
                className="w-7 h-7 rounded-lg object-cover shrink-0 border border-[var(--nexus-ink)]/10"
              />
            ) : (
              <span className="w-7 h-7 rounded-lg bg-[var(--nexus-ink)] text-[var(--nexus-surface)] flex items-center justify-center shrink-0">
                <NexusBrandMark className="w-4 h-4" />
              </span>
            )}
            <span className="font-bold tracking-tight text-sm text-[var(--nexus-ink)] truncate">
              {institutionSettings.institutionName}
            </span>
          </Link>
          <Link href="/login" className="btn-obsidian px-3.5 py-1.5 text-xs shrink-0 rounded-xl">
            Iniciar sesión
          </Link>
        </header>
        <main className="flex-1 p-3 sm:p-5 max-w-6xl w-full mx-auto">{children}</main>
      </div>
    );
  }

  const filteredNotifications =
    notifFilter === 'all'
      ? optimisticNotifications
      : optimisticNotifications.filter((n) => n.category === notifFilter);

  const handleMarkAllRead = () => {
    if (unreadCount === 0) return;
    startTransition(async () => {
      applyOptimistic({ type: 'mark_all' });
      await markAllNotificationsReadAction();
    });
  };

  const handleNotificationClick = (item: NotificationRecord) => {
    if (!item.isRead) {
      startTransition(async () => {
        applyOptimistic({ type: 'mark_one', id: item.id });
        await markNotificationReadAction(item.id);
      });
    }
    if (item.actionUrl) {
      setIsDrawerOpen(false);
      router.push(item.actionUrl);
    }
  };

  interface NavItem {
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }

  interface CommandAction {
    label: string;
    href: string;
    tag: string;
  }

  type MobileDockItem =
    | {
        type: 'link';
        href: string;
        label: string;
        icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
      }
    | {
        type: 'alerts';
        label: string;
        icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
      };

  const primaryNavByRole: Record<AppRole, NavItem[]> = {
    super_admin: [
      { href: '/', label: 'Inicio', icon: Home },
      { href: '/erp', label: 'Planillas', icon: BookOpen },
      { href: '/paths', label: 'Secciones', icon: GitBranch },
      { href: '/commerce', label: 'Caja BCV', icon: CreditCard },
      { href: '/analytics', label: 'Analítica', icon: Activity },
    ],
    coordinator: [
      { href: '/', label: 'Inicio', icon: Home },
      { href: '/erp', label: 'Planillas', icon: BookOpen },
      { href: '/paths', label: 'Secciones', icon: GitBranch },
      { href: '/commerce', label: 'Caja BCV', icon: CreditCard },
      { href: '/analytics', label: 'Analítica', icon: Activity },
    ],
    instructor: [
      { href: '/', label: 'Inicio', icon: Home },
      { href: '/erp', label: 'Mis Planillas', icon: BookOpen },
      { href: '/paths', label: 'Secciones', icon: GitBranch },
    ],
    guardian: [
      { href: '/', label: 'Resumen', icon: Home },
      { href: '/progress', label: 'Notas y Boletas', icon: BarChart3 },
      { href: '/commerce', label: 'Pagos BCV', icon: CreditCard },
      { href: '/verify', label: 'Constancias QR', icon: Sparkles },
    ],
    student: [
      { href: '/', label: 'Inicio', icon: Home },
      { href: '/progress', label: 'Mis Notas', icon: BarChart3 },
      { href: '/erp', label: 'Aula y Planillas', icon: BookOpen },
      { href: '/verify', label: 'Certificados', icon: Sparkles },
    ],
  };

  const navItems = primaryNavByRole[role];

  const adminNavItems: NavItem[] =
    role === 'super_admin'
      ? [
          { href: '/admin/users', label: 'Usuarios y roles', icon: Users },
          { href: '/settings', label: 'Identidad y tema', icon: Palette },
        ]
      : [];

  const mobileDockByRole: Record<AppRole, MobileDockItem[]> = {
    super_admin: [
      { type: 'link', href: '/', label: 'Inicio', icon: Home },
      { type: 'link', href: '/erp', label: 'Planillas', icon: BookOpen },
      { type: 'link', href: '/paths', label: 'Secciones', icon: GitBranch },
      { type: 'alerts', label: 'Alertas', icon: Bell },
      { type: 'link', href: '/analytics', label: 'Analítica', icon: Activity },
    ],
    coordinator: [
      { type: 'link', href: '/', label: 'Inicio', icon: Home },
      { type: 'link', href: '/erp', label: 'Planillas', icon: BookOpen },
      { type: 'link', href: '/paths', label: 'Secciones', icon: GitBranch },
      { type: 'alerts', label: 'Alertas', icon: Bell },
      { type: 'link', href: '/analytics', label: 'Analítica', icon: Activity },
    ],
    instructor: [
      { type: 'link', href: '/', label: 'Inicio', icon: Home },
      { type: 'link', href: '/erp', label: 'Planillas', icon: BookOpen },
      { type: 'link', href: '/paths', label: 'Secciones', icon: GitBranch },
      { type: 'alerts', label: 'Alertas', icon: Bell },
      { type: 'link', href: '/profile', label: 'Perfil', icon: UserCheck },
    ],
    guardian: [
      { type: 'link', href: '/', label: 'Inicio', icon: Home },
      { type: 'link', href: '/progress', label: 'Notas', icon: BarChart3 },
      { type: 'link', href: '/commerce', label: 'Pagos', icon: CreditCard },
      { type: 'alerts', label: 'Alertas', icon: Bell },
      { type: 'link', href: '/profile', label: 'Perfil', icon: UserCheck },
    ],
    student: [
      { type: 'link', href: '/', label: 'Inicio', icon: Home },
      { type: 'link', href: '/erp', label: 'Aula', icon: BookOpen },
      { type: 'link', href: '/progress', label: 'Notas', icon: BarChart3 },
      { type: 'alerts', label: 'Alertas', icon: Bell },
      { type: 'link', href: '/profile', label: 'Perfil', icon: UserCheck },
    ],
  };

  const mobileDockItems = mobileDockByRole[role];

  const commandActionsByRole: Record<AppRole, CommandAction[]> = {
    super_admin: [
      { label: 'Ir al inicio', href: '/', tag: 'Inicio' },
      { label: 'Gestionar planillas de notas y asistencia', href: '/erp', tag: 'Planillas' },
      { label: 'Explorar secciones y mallas', href: '/paths', tag: 'Secciones' },
      { label: 'Caja BCV, inscripciones y pagos', href: '/commerce', tag: 'Caja BCV' },
      { label: 'Consultar analítica académica', href: '/analytics', tag: 'Analítica' },
      { label: 'Emitir y verificar Constancias QR', href: '/verify', tag: 'Constancias QR' },
      { label: 'Gestionar usuarios y roles', href: '/admin/users', tag: 'Sede' },
      { label: 'Configurar identidad y tema institucional', href: '/settings', tag: 'Sede' },
      { label: 'Ver mi perfil y récord', href: '/profile', tag: 'Perfil' },
      { label: 'Abrir centro de ayuda y guías', href: '/help', tag: 'Ayuda' },
    ],
    coordinator: [
      { label: 'Ir al inicio', href: '/', tag: 'Inicio' },
      { label: 'Gestionar planillas de notas y asistencia', href: '/erp', tag: 'Planillas' },
      { label: 'Explorar secciones y mallas', href: '/paths', tag: 'Secciones' },
      { label: 'Caja BCV, inscripciones y pagos', href: '/commerce', tag: 'Caja BCV' },
      { label: 'Consultar analítica académica', href: '/analytics', tag: 'Analítica' },
      { label: 'Emitir y verificar Constancias QR', href: '/verify', tag: 'Constancias QR' },
      { label: 'Ver mi perfil y récord', href: '/profile', tag: 'Perfil' },
      { label: 'Abrir centro de ayuda y guías', href: '/help', tag: 'Ayuda' },
    ],
    instructor: [
      { label: 'Ir al inicio', href: '/', tag: 'Inicio' },
      { label: 'Abrir mis planillas y asistencia', href: '/erp', tag: 'Planillas' },
      { label: 'Explorar secciones asignadas', href: '/paths', tag: 'Secciones' },
      { label: 'Verificar Constancias QR', href: '/verify', tag: 'Constancias QR' },
      { label: 'Ver mi perfil y récord', href: '/profile', tag: 'Perfil' },
      { label: 'Abrir centro de ayuda y guías', href: '/help', tag: 'Ayuda' },
    ],
    guardian: [
      { label: 'Ir al resumen del representante', href: '/', tag: 'Resumen' },
      { label: 'Consultar notas y boletas', href: '/progress', tag: 'Boletas' },
      { label: 'Gestionar pagos BCV', href: '/commerce', tag: 'Pagos' },
      { label: 'Verificar constancias QR', href: '/verify', tag: 'Constancias' },
      { label: 'Ver mi perfil y récord', href: '/profile', tag: 'Perfil' },
      { label: 'Abrir centro de ayuda y guías', href: '/help', tag: 'Ayuda' },
    ],
    student: [
      { label: 'Ir al inicio', href: '/', tag: 'Inicio' },
      { label: 'Consultar mis notas y progreso', href: '/progress', tag: 'Notas' },
      { label: 'Abrir aula y planillas', href: '/erp', tag: 'Aula' },
      { label: 'Verificar certificados emitidos', href: '/verify', tag: 'Certificados' },
      { label: 'Ver mi perfil y récord académico', href: '/profile', tag: 'Perfil' },
      { label: 'Abrir centro de ayuda y guías', href: '/help', tag: 'Ayuda' },
    ],
  };

  const commandActions = commandActionsByRole[role].filter((item) =>
    item.label.toLowerCase().includes(cmdQuery.trim().toLowerCase())
  );

  return (
    <div
      className={`h-dvh w-full flex flex-col md:flex-row overflow-hidden bg-style-${institutionSettings.backgroundStyle} text-[var(--nexus-ink)]`}
    >
      {/* ===================================================================== */}
      {/* 1. SIDEBAR FROSTED PORCELAIN + DRAWER ACOPLADO RELATIVO               */}
      {/* ===================================================================== */}
      <div className="relative flex shrink-0 z-30">
        <aside
          className={`hidden md:flex flex-col justify-between h-dvh bg-[var(--nexus-surface)]/85 backdrop-blur-2xl border-r border-[var(--nexus-ink)]/10 text-[var(--nexus-ink)] transition-all duration-300 ease-out shrink-0 ${
            isRail ? 'w-16' : 'w-60'
          }`}
        >
          <div className="p-2.5 space-y-3 overflow-y-auto min-h-0 flex-1">
            {/* Cabecera de Marca + Botón Colapsar */}
            <div className="flex items-center justify-between px-1 gap-1.5">
              <Link href="/" className="flex items-center gap-2 overflow-hidden min-w-0 group">
                {institutionSettings.logoUrl ? (
                  <img
                    src={institutionSettings.logoUrl}
                    alt={institutionSettings.institutionName}
                    className="w-7 h-7 rounded-lg object-cover shrink-0 border border-[var(--nexus-ink)]/10 group-hover:scale-105 transition"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-lg bg-[var(--nexus-ink)] text-[var(--nexus-surface)] flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(9,11,15,0.22)] group-hover:scale-105 transition">
                    <NexusBrandMark className="w-4 h-4" />
                  </div>
                )}
                {!isRail && (
                  <div className="flex flex-col min-w-0">
                    <span className="text-[var(--nexus-ink)] font-bold tracking-tight text-xs leading-none truncate">
                      {institutionSettings.institutionName}
                    </span>
                    <span className="text-[10px] text-[var(--nexus-ink)]/60 mt-0.5 font-medium truncate">
                      {institutionSettings.institutionTagline}
                    </span>
                  </div>
                )}
              </Link>
              <button
                onClick={() => setIsRail((prev) => !prev)}
                className="text-[var(--nexus-ink)]/60 hover:text-[var(--nexus-ink)] p-1 rounded-lg border border-transparent hover:border-[var(--nexus-ink)]/10 hover:bg-[var(--nexus-ink)]/[0.05] transition shrink-0 cursor-pointer"
                title={isRail ? 'Expandir barra lateral' : 'Contraer barra lateral'}
                aria-label={isRail ? 'Expandir barra lateral' : 'Contraer barra lateral'}
              >
                {isRail ? (
                  <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} />
                ) : (
                  <PanelLeftClose className="w-4 h-4" strokeWidth={1.75} />
                )}
              </button>
            </div>

            {/* Navegación Principal */}
            <nav className="space-y-0.5 text-[13px]">
              {!isRail && (
                <div className="px-2.5 py-0.5 text-[10px] font-semibold tracking-widest uppercase text-[var(--nexus-ink)]/45">
                  Operación
                </div>
              )}
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  (item.href !== '/' && pathname.startsWith(`${item.href}/`));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsDrawerOpen(false)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-[13px] font-medium transition-all duration-200 ${
                      isActive
                        ? 'nav-active-obsidian'
                        : 'text-[var(--nexus-ink)]/70 hover:text-[var(--nexus-ink)] hover:bg-[var(--nexus-ink)]/[0.05]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    {!isRail && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}

              {/* Botón de Notificaciones */}
              <button
                onClick={() => setIsDrawerOpen((prev) => !prev)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[13px] font-medium transition-all duration-200 cursor-pointer ${
                  isDrawerOpen
                    ? 'nav-active-obsidian'
                    : 'text-[var(--nexus-ink)]/70 hover:text-[var(--nexus-ink)] hover:bg-[var(--nexus-ink)]/[0.05]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative shrink-0">
                    <Bell className="w-4 h-4" strokeWidth={1.75} />
                    {unreadCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[var(--nexus-accent)] animate-pulse-amber" />
                    )}
                  </div>
                  {!isRail && <span className="truncate">Notificaciones</span>}
                </div>
                {!isRail && unreadCount > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold font-mono whitespace-nowrap shrink-0 ${
                      isDrawerOpen
                        ? 'bg-[var(--nexus-surface)] text-[var(--nexus-ink)]'
                        : 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)]'
                    }`}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>
            </nav>

            {/* Sección: Sede */}
            {adminNavItems.length > 0 && (
              <div className="pt-2 space-y-0.5 border-t border-[var(--nexus-ink)]/10">
                {!isRail && (
                  <div className="px-2.5 py-0.5 text-[10px] font-semibold tracking-widest uppercase text-[var(--nexus-ink)]/45">
                    Sede
                  </div>
                )}
                {adminNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.href === '/admin/users'
                      ? pathname.startsWith('/admin')
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setIsDrawerOpen(false)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-[13px] font-medium transition-all duration-200 ${
                        isActive
                          ? 'nav-active-obsidian'
                          : 'text-[var(--nexus-ink)]/70 hover:text-[var(--nexus-ink)] hover:bg-[var(--nexus-ink)]/[0.05]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                      {!isRail && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Tarjeta Inferior Institucional */}
          {!isRail && (
            <div className="p-2.5 shrink-0">
              <div className="p-2.5 rounded-xl bg-[var(--nexus-bg)]/70 border border-[var(--nexus-ink)]/10 shadow-xs space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--nexus-ink)]">
                  <Building2 className="w-3.5 h-3.5 text-[var(--nexus-accent)] shrink-0" strokeWidth={1.75} />
                  <span className="truncate">Rol: {roleDisplay.label}</span>
                </div>
                <p className="text-[10.5px] text-[var(--nexus-ink)]/65 leading-snug">
                  {roleDisplay.description}
                </p>
              </div>
            </div>
          )}
        </aside>

        {/* DRAWER CONTEXTUAL ACOPLADO RELATIVO */}
        {isDrawerOpen && (
          <div className="fixed inset-0 md:absolute md:inset-y-0 md:left-full md:w-88 lg:w-96 bg-[var(--nexus-surface)]/95 backdrop-blur-2xl border-r border-[var(--nexus-ink)]/10 text-[var(--nexus-ink)] z-50 flex flex-col shadow-[24px_0_60px_rgba(15,23,42,0.18)] animate-reveal">
            <div className="p-4 border-b border-[var(--nexus-ink)]/10 space-y-3">
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setIsDrawerOpen(false)}
                  className="flex items-center gap-2 text-sm font-bold text-[var(--nexus-ink)] hover:opacity-75 transition cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" strokeWidth={2} />
                  <span>Notificaciones</span>
                </button>
                <button
                  onClick={handleMarkAllRead}
                  className="flex items-center gap-1.5 text-xs text-[var(--nexus-ink)]/70 hover:text-[var(--nexus-ink)] px-2.5 py-1 rounded-lg hover:bg-[var(--nexus-ink)]/[0.05] transition cursor-pointer"
                >
                  <CheckCheck className="w-4 h-4" strokeWidth={1.75} />
                  <span>Leer todas</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: 'all', label: 'Todas' },
                    { key: 'academic', label: 'Académico' },
                    { key: 'launch', label: 'Novedades' },
                    { key: 'system', label: 'Sistema' },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setNotifFilter(pill.key)}
                    className={`px-2.5 py-1.5 text-[11px] leading-none rounded-full transition cursor-pointer ${
                      notifFilter === pill.key
                        ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] font-semibold shadow-sm'
                        : 'bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)]/70 border border-[var(--nexus-ink)]/10 hover:border-[var(--nexus-ink)]/25'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[var(--nexus-ink)]/10 p-2">
              {filteredNotifications.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 text-[var(--nexus-ink)]/50 space-y-2">
                  <EmptyStateSvg variant="notifications" className="w-20 h-20 mx-auto mb-2" />
                  <p className="text-xs font-medium text-[var(--nexus-ink)]/65">
                    Sin notificaciones nuevas
                  </p>
                </div>
              ) : (
                filteredNotifications.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => handleNotificationClick(item)}
                    className="p-3 rounded-xl hover:bg-[var(--nexus-ink)]/[0.04] transition flex items-start gap-3 cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-xl bg-[var(--nexus-ink)]/[0.06] border border-[var(--nexus-ink)]/10 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-4 h-4 text-[var(--nexus-ink)]" strokeWidth={1.75} />
                    </div>
                    <div className="flex-1 space-y-1 min-w-0">
                      <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[var(--nexus-ink)]/[0.07] text-[var(--nexus-ink)]">
                        {item.tag}
                      </span>
                      <p className="text-xs text-[var(--nexus-ink)]/90 leading-snug">{item.title}</p>
                      {item.body && (
                        <p className="text-[11px] text-[var(--nexus-ink)]/65 leading-snug">
                          {item.body}
                        </p>
                      )}
                      <span className="text-[11px] text-[var(--nexus-ink)]/50 block">
                        {formatNotificationTime(item.createdAt)}
                      </span>
                    </div>
                    {!item.isRead && (
                      <span className="w-2 h-2 rounded-full bg-[var(--nexus-accent)] mt-1.5 shrink-0" />
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* 2. WORKSPACE PRINCIPAL CON PÍLDORA TOPBAR ESTILO AETHER               */}
      {/* ===================================================================== */}
      <div className="@container/workspace flex-1 flex flex-col h-dvh min-w-0 overflow-hidden">
        <header className="h-13 px-3 sm:px-5 border-b border-[var(--nexus-ink)]/10 bg-[var(--nexus-surface)]/85 backdrop-blur-xl text-[var(--nexus-ink)] flex items-center justify-between gap-2 sm:gap-3 shrink-0 z-20">
          {/* Píldora Omnibox Search */}
          <button
            onClick={() => setIsCmdOpen(true)}
            className="relative flex-1 min-w-0 max-w-md bg-[var(--nexus-bg)]/75 hover:bg-[var(--nexus-surface)] text-left text-xs text-[var(--nexus-ink)]/65 pl-8 sm:pl-9 pr-3 sm:pr-14 py-2 rounded-full border border-[var(--nexus-ink)]/10 hover:border-[var(--nexus-ink)]/25 shadow-xs transition flex items-center cursor-pointer"
          >
            <Search
              className="w-3.5 h-3.5 text-[var(--nexus-ink)]/50 absolute left-3 top-1/2 -translate-y-1/2 shrink-0"
              strokeWidth={1.75}
            />
            <span className="truncate">Buscar planillas, secciones o alumnos...</span>
            <span className="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[var(--nexus-ink)]/65 px-1.5 py-0.5 rounded-full bg-[var(--nexus-surface)] border border-[var(--nexus-ink)]/10">
              ⌘K
            </span>
          </button>

          {/* Barra Derecha: Racha Ámbar (solo estudiante) + Perfil Obsidiana */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {isStudent && (
              <div
                className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--nexus-bg)]/75 border border-[var(--nexus-ink)]/10 text-xs shadow-xs shrink-0"
                title="Racha activa de estudio"
              >
                <Rocket className="w-3.5 h-3.5 text-[var(--nexus-accent)]" strokeWidth={1.75} />
                <span className="font-mono font-bold text-[var(--nexus-ink)]">{user.streakDays}</span>
              </div>
            )}

            {/* Menú de Perfil y Rol */}
            <div className="relative shrink-0">
              <button
                onClick={() => setIsRoleMenuOpen((prev) => !prev)}
                className="flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full bg-[var(--nexus-ink)] hover:opacity-90 text-[var(--nexus-surface)] shadow-[0_6px_18px_rgba(9,11,15,0.22)] transition cursor-pointer shrink-0"
              >
                <div className="w-7 h-7 rounded-full bg-[var(--nexus-surface)]/15 border border-[var(--nexus-surface)]/25 flex items-center justify-center text-[11px] font-bold text-[var(--nexus-surface)] shrink-0">
                  {getInitials(user.fullName)}
                </div>
                {isStudent ? (
                  <span className="hidden sm:inline text-xs font-mono font-semibold text-[var(--nexus-surface)]">
                    {user.xpTotal.toLocaleString('es-VE')} pts
                  </span>
                ) : (
                  <span className="hidden sm:inline text-xs font-medium text-[var(--nexus-surface)]">
                    {roleDisplay.label}
                  </span>
                )}
                <ChevronDown
                  className="w-3.5 h-3.5 text-[var(--nexus-surface)]/75 shrink-0"
                  strokeWidth={1.75}
                />
              </button>

              {isRoleMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-[var(--nexus-surface)]/95 backdrop-blur-2xl border border-[var(--nexus-ink)]/10 text-[var(--nexus-ink)] shadow-[0_24px_50px_rgba(15,23,42,0.18)] p-1.5 z-50 space-y-1 animate-reveal">
                  <div className="px-2.5 py-1.5 border-b border-[var(--nexus-ink)]/10">
                    <p className="text-xs font-bold text-[var(--nexus-ink)] truncate">
                      {user.fullName}
                    </p>
                    <p className="text-[11px] text-[var(--nexus-ink)]/60 font-mono truncate">
                      @{user.username}
                    </p>
                  </div>
                  <div className="px-2.5 py-1.5 flex items-center justify-between text-xs">
                    <span className="text-[var(--nexus-ink)]/65">Rol actual</span>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--nexus-ink)] text-[var(--nexus-surface)] text-[10px] font-medium">
                      {roleDisplay.label}
                    </span>
                  </div>
                  <div className="pt-1 border-t border-[var(--nexus-ink)]/10 space-y-0.5">
                    <Link
                      href="/profile"
                      onClick={() => setIsRoleMenuOpen(false)}
                      className="w-full px-2.5 py-1.5 rounded-xl text-xs text-[var(--nexus-ink)]/80 hover:text-[var(--nexus-ink)] hover:bg-[var(--nexus-ink)]/[0.06] flex items-center gap-2 transition"
                    >
                      <UserCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Mi perfil y récord</span>
                    </Link>
                    {(role === 'super_admin' || role === 'coordinator' || role === 'instructor') && (
                      <Link
                        href="/verify"
                        onClick={() => setIsRoleMenuOpen(false)}
                        className="w-full px-2.5 py-1.5 rounded-xl text-xs text-[var(--nexus-ink)]/80 hover:text-[var(--nexus-ink)] hover:bg-[var(--nexus-ink)]/[0.06] flex items-center gap-2 transition"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[var(--nexus-accent)]" strokeWidth={1.75} />
                        <span>Constancias QR</span>
                      </Link>
                    )}
                    <Link
                      href="/help"
                      onClick={() => setIsRoleMenuOpen(false)}
                      className="w-full px-2.5 py-1.5 rounded-xl text-xs text-[var(--nexus-ink)]/80 hover:text-[var(--nexus-ink)] hover:bg-[var(--nexus-ink)]/[0.06] flex items-center gap-2 transition"
                    >
                      <HelpCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Centro de ayuda</span>
                    </Link>
                    <form action={signOutAction}>
                      <button
                        type="submit"
                        className="w-full px-2.5 py-1.5 rounded-xl text-xs text-[var(--nexus-ink)]/70 hover:text-[var(--nexus-ink)] hover:bg-[var(--nexus-ink)]/[0.06] flex items-center gap-2 transition cursor-pointer text-left"
                      >
                        <LogOut className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                        <span>Cerrar sesión</span>
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* ÁREA DE CONTENIDO CON SCROLL */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-4 lg:p-5 pb-24 scroll-pb-24 md:pb-6 md:scroll-pb-6 max-w-6xl w-full mx-auto">
          {children}
        </main>

        {/* BOTTOM NAVIGATION DOCK PARA MÓVIL */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 h-16 bg-[var(--nexus-surface)]/85 backdrop-blur-xl border-t border-[var(--nexus-ink)]/10 flex items-center justify-around px-2 z-40">
          {mobileDockItems.map((item) => {
            const Icon = item.icon;
            if (item.type === 'alerts') {
              return (
                <button
                  key="mobile-alerts"
                  type="button"
                  onClick={() => setIsDrawerOpen((prev) => !prev)}
                  className={`relative flex flex-col items-center gap-1 text-[11px] py-1 px-3 cursor-pointer ${
                    isDrawerOpen
                      ? 'text-[var(--nexus-ink)] font-bold'
                      : 'text-[var(--nexus-ink)]/55 hover:text-[var(--nexus-ink)] font-medium'
                  }`}
                >
                  <div className="relative">
                    <Icon className="w-4 h-4" strokeWidth={1.75} />
                    {unreadCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[var(--nexus-accent)]" />
                    )}
                  </div>
                  <span>{item.label}</span>
                </button>
              );
            }

            const isActive =
              pathname === item.href ||
              (item.href !== '/' && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsDrawerOpen(false)}
                className={`flex flex-col items-center gap-1 text-[11px] font-medium py-1 px-3 ${
                  isActive ? 'text-[var(--nexus-ink)] font-bold' : 'text-[var(--nexus-ink)]/55'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={1.75} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* ===================================================================== */}
      {/* 3. COMMAND PALETTE MODAL (⌘K)                                         */}
      {/* ===================================================================== */}
      {isCmdOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCmdOpen(false);
          }}
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-start justify-center pt-20 px-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[var(--nexus-surface)]/95 backdrop-blur-2xl border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)] shadow-[0_30px_80px_rgba(15,23,42,0.22)] overflow-hidden animate-reveal">
            <div className="p-3.5 border-b border-[var(--nexus-ink)]/10 flex items-center gap-3">
              <Command className="w-4 h-4 text-[var(--nexus-ink)]/55 shrink-0" strokeWidth={1.75} />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                type="text"
                placeholder="Ir a una vista, programa o herramienta..."
                className="w-full bg-transparent text-xs text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 focus:outline-none"
              />
              <button
                onClick={() => setIsCmdOpen(false)}
                className="text-[10px] font-mono text-[var(--nexus-ink)]/65 px-2 py-0.5 rounded-md bg-[var(--nexus-bg)] border border-[var(--nexus-ink)]/10 cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="p-2 space-y-1 text-xs max-h-72 overflow-y-auto">
              {commandActions.length === 0 ? (
                <div className="p-4 text-center space-y-2">
                  <p className="text-xs text-[var(--nexus-ink)]/60">
                    No hay coincidencias para &ldquo;{cmdQuery}&rdquo;.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCmdQuery('')}
                    className="btn-glass px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer"
                  >
                    Limpiar búsqueda
                  </button>
                </div>
              ) : (
                commandActions.map((act) => (
                  <button
                    key={act.href}
                    onClick={() => {
                      setIsCmdOpen(false);
                      router.push(act.href);
                    }}
                    className="w-full p-2.5 rounded-xl hover:bg-[var(--nexus-ink)]/[0.06] flex items-center justify-between text-[var(--nexus-ink)]/85 hover:text-[var(--nexus-ink)] transition cursor-pointer"
                  >
                    <span className="font-medium text-left">{act.label}</span>
                    <span className="font-mono text-[10px] text-[var(--nexus-ink)]/65 px-2 py-0.5 rounded-md bg-[var(--nexus-bg)] border border-[var(--nexus-ink)]/10 shrink-0">
                      {act.tag}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
