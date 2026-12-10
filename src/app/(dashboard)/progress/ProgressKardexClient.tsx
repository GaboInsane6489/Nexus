'use client';

import React, { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowUpRight,
  Award,
  Check,
  ChevronUp,
  Flame,
  GraduationCap,
  Info,
  Printer,
  QrCode,
  Receipt,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  normalizeBase100ToVe20,
  roundVenezuelanGrade,
  formatVenezuelanGrade,
} from '@/modules/academic-erp';
import { type UserProfile } from '@/modules/iam';
import {
  NexusDataGrid,
  type NexusGridColumn,
  type NexusGridRow,
  type NexusGridSummaryTone,
} from '@/shared/components/grid';
import { EmptyStateSvg } from '@/shared/components/visuals';

export interface DayActivity {
  dateKey: string;
  label: string;
  shortLabel: string;
  eventsCount: number;
  xpEarned: number;
  isToday: boolean;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  initials: string;
  name: string;
  pts: number;
  level: number;
  isUser: boolean;
}

export interface EnrollmentsSummary {
  total: number;
  active: number;
  completed: number;
  averageGrade: number;
  averageGradeVe20?: number;
  averageAttendance: number;
}

export interface RepresentedStudent {
  id: string;
  fullName: string;
  documentId: string | null;
  email: string;
  relationship: string;
  isPrimary: boolean;
  initials: string;
}

export interface BoletaRowItem {
  enrollmentId: string;
  courseCode: string;
  courseTitle: string;
  cohortCode: string;
  cohortName: string;
  attendancePct: number;
  finalGradeBase100: number;
  gradeVe20Raw: number;
  gradeVe20Rounded: number;
  gradeVe20Formatted: string;
  status: string;
  statusLabel: string;
  statusTone: NexusGridSummaryTone;
}

export interface SolvencySummary {
  available: boolean;
  paidCount: number;
  pendingCount: number;
  underReviewCount: number;
  totalInvoices: number;
  isSolvent: boolean;
}

export interface TargetGamificationSummary {
  xpTotal: number;
  currentLevel: number;
  streakDays: number;
}

interface ProgressKardexClientProps {
  user: UserProfile;
  weeklyActivity: DayActivity[];
  leaderboard: LeaderboardEntry[];
  enrollmentsCount: EnrollmentsSummary;
  representedStudents?: RepresentedStudent[];
  activeStudent?: RepresentedStudent | null;
  boletaRows?: BoletaRowItem[];
  solvencySummary?: SolvencySummary;
  targetGamification?: TargetGamificationSummary;
}

const RELATIONSHIP_LABELS: Record<string, string> = {
  madre: 'Madre',
  padre: 'Padre',
  representante_legal: 'Rep. Legal',
  tutor: 'Tutor',
};

const DEFAULT_SOLVENCY: SolvencySummary = {
  available: false,
  paidCount: 0,
  pendingCount: 0,
  underReviewCount: 0,
  totalInvoices: 0,
  isSolvent: true,
};

function sanitizeExportFilename(rawName: string): string {
  const slug = rawName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug ? `boleta-nexus-${slug}` : 'boleta-nexus-01-20';
}

export function ProgressKardexClient({
  user,
  weeklyActivity,
  leaderboard,
  enrollmentsCount,
  representedStudents = [],
  activeStudent = null,
  boletaRows = [],
  solvencySummary = DEFAULT_SOLVENCY,
  targetGamification,
}: ProgressKardexClientProps) {
  const router = useRouter();
  const [isSwitchingStudent, startSwitchTransition] = useTransition();

  const isGuardian = user.role === 'guardian';
  const subjectName = activeStudent?.fullName ?? user.fullName;
  const subjectDocumentId = activeStudent ? activeStudent.documentId : user.documentId;
  const gamification = targetGamification ?? {
    xpTotal: user.xpTotal,
    currentLevel: user.currentLevel,
    streakDays: user.streakDays,
  };

  const defaultDay =
    weeklyActivity.find((day) => day.isToday) ??
    weeklyActivity[weeklyActivity.length - 1] ?? {
      dateKey: '',
      label: 'Hoy',
      shortLabel: 'Hoy',
      eventsCount: 0,
      xpEarned: 0,
      isToday: true,
    };

  const [selectedDateKey, setSelectedDateKey] = useState<string>(defaultDay.dateKey);

  const selectedDay =
    weeklyActivity.find((day) => day.dateKey === selectedDateKey) ?? defaultDay;

  const todayActivity = weeklyActivity.find((day) => day.isToday) ?? defaultDay;
  const maxXp = Math.max(...weeklyActivity.map((day) => day.xpEarned), 1);
  const hasWeeklyXp = weeklyActivity.some((day) => day.xpEarned > 0);
  const weeklyTotalXp = weeklyActivity.reduce((acc, day) => acc + day.xpEarned, 0);
  const streakMultiplier = (1 + Math.min(gamification.streakDays, 10) * 0.05).toFixed(2);

  const firstDayLabel = weeklyActivity[0]?.shortLabel ?? '';
  const lastDayLabel = weeklyActivity[weeklyActivity.length - 1]?.shortLabel ?? '';
  const periodRangeLabel =
    firstDayLabel && lastDayLabel
      ? `Clasificación general · ${firstDayLabel} — ${lastDayLabel}`
      : 'Clasificación general';

  const minPassingVe20 = 10;
  const effectiveAverageVe20 =
    enrollmentsCount.averageGradeVe20 !== undefined
      ? enrollmentsCount.averageGradeVe20
      : enrollmentsCount.averageGrade > 20
        ? normalizeBase100ToVe20(enrollmentsCount.averageGrade)
        : enrollmentsCount.averageGrade;
  const roundedAverageVe20 = roundVenezuelanGrade(effectiveAverageVe20);
  const formattedAverageVe20 =
    enrollmentsCount.total > 0 ? formatVenezuelanGrade(effectiveAverageVe20) : '—';

  const academicStatus: 'empty' | 'optimal' | 'tracking' =
    enrollmentsCount.total === 0
      ? 'empty'
      : enrollmentsCount.averageAttendance >= 80 && roundedAverageVe20 >= minPassingVe20
        ? 'optimal'
        : 'tracking';

  const academicStatusLabel =
    academicStatus === 'empty'
      ? 'Sin inscripciones registradas'
      : academicStatus === 'optimal'
        ? 'Estado académico: Óptimo'
        : 'Estado académico: En seguimiento';

  const boletaColumns = useMemo<Array<NexusGridColumn>>(
    () => [
      {
        key: 'section',
        label: 'Sección',
        kind: 'text',
        editable: false,
        widthClass: 'min-w-[160px]',
      },
      {
        key: 'attendancePct',
        label: 'Asistencia (%)',
        subLabel: 'Mín. 80%',
        kind: 'computed',
        editable: false,
        widthClass: 'min-w-[112px]',
      },
      {
        key: 'gradeVe20',
        label: 'Nota (01–20)',
        subLabel: 'Escala MPPE',
        kind: 'computed',
        editable: false,
        widthClass: 'min-w-[116px]',
      },
    ],
    [],
  );

  const boletaGridRows = useMemo<Array<NexusGridRow>>(
    () =>
      boletaRows.map((row) => ({
        id: row.enrollmentId,
        primaryLabel: row.courseTitle,
        secondaryLabel: row.courseCode,
        cells: {
          section: row.cohortName ? `${row.cohortName} · ${row.cohortCode}` : row.cohortCode,
          attendancePct: `${row.attendancePct.toFixed(0)}%`,
          gradeVe20:
            row.gradeVe20Formatted === '—' ? '—' : `${row.gradeVe20Formatted} / 20`,
        },
        computedSummary: {
          label: row.statusLabel,
          tone: row.statusTone,
        },
      })),
    [boletaRows],
  );

  const handleSelectRepresentedStudent = (studentId: string) => {
    if (activeStudent?.id === studentId) {
      return;
    }
    startSwitchTransition(() => {
      router.push(`/progress?student=${encodeURIComponent(studentId)}`);
    });
  };

  const handlePrintBoleta = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const hasOutstandingInvoices =
    solvencySummary.pendingCount > 0 || solvencySummary.underReviewCount > 0;

  const solvencyBadgeLabel =
    solvencySummary.pendingCount > 0
      ? `Solvencia Escolar BCV · ${solvencySummary.pendingCount} ${
          solvencySummary.pendingCount === 1 ? 'pendiente' : 'pendientes'
        }`
      : solvencySummary.underReviewCount > 0
        ? `Solvencia Escolar BCV · ${solvencySummary.underReviewCount} en revisión`
        : solvencySummary.totalInvoices > 0
          ? 'Solvencia Escolar BCV · Al día'
          : 'Solvencia Escolar BCV · Sin recibos';

  const boletaSection = (
    <section className="card-glass rounded-2xl p-3.5 space-y-2.5 print:border-none print:shadow-none print:p-0">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--nexus-ink)]/10 pb-2.5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <GraduationCap
              className="w-4 h-4 text-[var(--nexus-accent)] shrink-0"
              strokeWidth={1.75}
            />
            <h2 className="font-serif text-base sm:text-lg text-[var(--nexus-ink)] tracking-tight">
              Boleta Consolidada Oficial (Escala 01–20)
            </h2>
          </div>
          <p className="text-xs text-[var(--nexus-ink)]/70">
            Estudiante: <strong className="text-[var(--nexus-ink)]">{subjectName}</strong>
            {subjectDocumentId ? (
              <span className="font-mono"> · C.I. {subjectDocumentId}</span>
            ) : null}{' '}
            · Mínima aprobatoria: <span className="font-mono font-semibold">10 / 20</span> ·
            Asistencia mínima: <span className="font-mono font-semibold">80%</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          <Link
            href="/verify"
            className="btn-glass inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
          >
            <QrCode className="w-3.5 h-3.5 text-[var(--nexus-accent)]" strokeWidth={1.75} />
            <span>Solicitar Constancia QR</span>
          </Link>
          <button
            type="button"
            onClick={handlePrintBoleta}
            className="btn-obsidian inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Imprimir Boleta (PDF)</span>
          </button>
        </div>
      </div>

      <NexusDataGrid
        title="Resumen de Calificaciones MPPE"
        subtitle={`Escala oficial 01–20 · ${boletaRows.length} ${
          boletaRows.length === 1 ? 'asignatura' : 'asignaturas'
        }`}
        primaryColumnLabel="Asignatura"
        summaryColumnLabel="Estado"
        columns={boletaColumns}
        rows={boletaGridRows}
        initialDensity="compact"
        readOnly={true}
        searchPlaceholder="Buscar asignatura o sección (ej. Matemática)"
        exportFilename={sanitizeExportFilename(subjectName)}
        exportSheetName="Boleta 01-20"
        onPrintPdf={handlePrintBoleta}
        emptyTitle="Aún no hay asignaturas registradas en la boleta"
        emptyDescription="Cuando existan inscripciones activas o evaluadas en secciones del período actual, sus notas oficiales en escala 01–20 aparecerán aquí."
      />
    </section>
  );

  return (
    <div className="space-y-3.5 animate-reveal">
      {/* Cabecera principal */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div>
          <h1 className="font-serif text-lg sm:text-xl text-[var(--nexus-ink)] tracking-tight">
            {isGuardian ? 'Portal del Representante y Boleta Oficial' : 'Mi progreso y récord académico'}
          </h1>
          <p className="text-xs text-[var(--nexus-ink)]/70 mt-0.5">
            {isGuardian
              ? 'Consulta la boleta consolidada 01–20, asistencia por asignatura y solvencia escolar de tus representados.'
              : 'Consulta tu boleta oficial 01–20 y selecciona cualquier día de la semana para revisar tu actividad.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto print:hidden">
          {isGuardian && solvencySummary.available ? (
            <Link
              href="/commerce"
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-semibold transition ${
                hasOutstandingInvoices
                  ? 'bg-amber-50/95 border-amber-600/30 text-amber-950 hover:bg-amber-100/90'
                  : solvencySummary.totalInvoices > 0
                    ? 'bg-emerald-50/95 border-emerald-600/25 text-emerald-900 hover:bg-emerald-100/80'
                    : 'bg-[var(--nexus-surface)] border-[color-mix(in_srgb,var(--nexus-ink)_16%,transparent)] text-[var(--nexus-ink)]/80 hover:border-[var(--nexus-ink)]/30'
              }`}
            >
              <Receipt className="w-3.5 h-3.5 shrink-0" strokeWidth={1.9} />
              <span>{solvencyBadgeLabel}</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.9} />
            </Link>
          ) : null}

          <div
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-semibold ${
              academicStatus === 'optimal'
                ? 'bg-emerald-50/95 border-emerald-600/25 text-emerald-900'
                : academicStatus === 'tracking'
                  ? 'bg-amber-50/95 border-amber-600/30 text-amber-950'
                  : 'bg-[var(--nexus-surface)] border-[color-mix(in_srgb,var(--nexus-ink)_16%,transparent)] text-[var(--nexus-ink)]/80'
            }`}
          >
            {academicStatus === 'optimal' ? (
              <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
            ) : academicStatus === 'tracking' ? (
              <AlertCircle className="w-3.5 h-3.5" strokeWidth={2} />
            ) : (
              <Info className="w-3.5 h-3.5" strokeWidth={2} />
            )}
            <span>{academicStatusLabel}</span>
          </div>
        </div>
      </div>

      {/* Selector multi-hijo para Representante */}
      {representedStudents.length > 0 ? (
        <div
          role="navigation"
          aria-label="Selector de estudiante representado"
          className="card-glass rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 print:hidden"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--nexus-ink)] shrink-0">
            <Users className="w-4 h-4 text-[var(--nexus-accent)]" strokeWidth={1.8} />
            <span>Representado activo</span>
            {isSwitchingStudent ? (
              <span className="text-[11px] font-normal text-[var(--nexus-ink)]/60">
                Actualizando...
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {representedStudents.map((student) => {
              const isSelected = activeStudent?.id === student.id;
              const relationLabel =
                RELATIONSHIP_LABELS[student.relationship] ?? student.relationship;
              return (
                <button
                  key={student.id}
                  type="button"
                  onClick={() => handleSelectRepresentedStudent(student.id)}
                  aria-pressed={isSelected}
                  disabled={isSwitchingStudent}
                  className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition cursor-pointer disabled:opacity-60 ${
                    isSelected
                      ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] shadow-[0_8px_18px_rgba(9,11,15,0.2)]'
                      : 'bg-[var(--nexus-surface)] border border-[color-mix(in_srgb,var(--nexus-ink)_14%,transparent)] text-[var(--nexus-ink)] hover:border-[var(--nexus-ink)]/35'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-[var(--nexus-surface)] text-[var(--nexus-ink)]'
                        : 'bg-[var(--nexus-ink)]/10 text-[var(--nexus-ink)]'
                    }`}
                  >
                    {student.initials}
                  </span>
                  <span className="truncate max-w-[180px] font-semibold">{student.fullName}</span>
                  <span
                    className={`text-[10px] font-mono ${
                      isSelected
                        ? 'text-[var(--nexus-surface)]/75'
                        : 'text-[var(--nexus-ink)]/55'
                    }`}
                  >
                    {student.documentId ? `C.I. ${student.documentId}` : relationLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : isGuardian ? (
        <div className="card-glass rounded-3xl p-6 sm:p-8 text-center space-y-2">
          <EmptyStateSvg variant="sections" className="w-20 h-20 mx-auto" />
          <p className="text-sm font-semibold text-[var(--nexus-ink)]">
            Aún no tienes estudiantes vinculados a tu cuenta de representante
          </p>
          <p className="text-xs text-[var(--nexus-ink)]/70 max-w-md mx-auto">
            Solicita a Coordinación Académica la vinculación de tus representados para visualizar
            sus boletas oficiales 01–20 y solvencia BCV.
          </p>
        </div>
      ) : null}

      {/* Franja resumen académico en escala venezolana 01–20 */}
      {(!isGuardian || representedStudents.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
          <div className="card-glass rounded-2xl p-3 flex items-center justify-between gap-2.5">
            <div>
              <span className="text-[11px] text-[var(--nexus-ink)]/70 block">
                Asignaturas activas
              </span>
              <span className="text-lg sm:text-xl font-bold text-[var(--nexus-ink)] font-mono tabular-nums">
                {enrollmentsCount.active}
              </span>
              <span className="text-[11px] text-[var(--nexus-ink)]/60 block">
                {enrollmentsCount.completed} aprobadas · {enrollmentsCount.total} total
              </span>
            </div>
            <div className="w-8 h-8 rounded-xl bg-[var(--nexus-ink)]/5 flex items-center justify-center text-[var(--nexus-ink)]">
              <GraduationCap className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>

          <div className="card-glass rounded-2xl p-3 flex items-center justify-between gap-2.5">
            <div>
              <span className="text-[11px] text-[var(--nexus-ink)]/70 block">
                Promedio general (01–20)
              </span>
              <span className="text-lg sm:text-xl font-bold text-[var(--nexus-ink)] font-mono tabular-nums">
                {formattedAverageVe20 === '—' ? '—' : `${formattedAverageVe20} / 20`}
              </span>
              <span className="text-[11px] text-[var(--nexus-ink)]/60 block font-mono">
                {enrollmentsCount.total > 0
                  ? `Base 100: ${enrollmentsCount.averageGrade.toFixed(1)} pts`
                  : 'Sin calificaciones'}
              </span>
            </div>
            <div className="w-8 h-8 rounded-xl bg-[var(--nexus-accent)]/12 flex items-center justify-center text-[var(--nexus-accent)]">
              <TrendingUp className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>

          <div className="card-glass rounded-2xl p-3 flex items-center justify-between gap-2.5">
            <div>
              <span className="text-[11px] text-[var(--nexus-ink)]/70 block">
                Asistencia acumulada
              </span>
              <span className="text-lg sm:text-xl font-bold text-[var(--nexus-ink)] font-mono tabular-nums">
                {enrollmentsCount.total > 0
                  ? `${enrollmentsCount.averageAttendance.toFixed(0)}%`
                  : '—'}
              </span>
              <span className="text-[11px] text-[var(--nexus-ink)]/60 block">
                Umbral institucional: 80%
              </span>
            </div>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-700">
              <Check className="w-4 h-4" strokeWidth={2} />
            </div>
          </div>
        </div>
      )}

      {/* Para Representantes, la Boleta Consolidada Oficial va primero */}
      {isGuardian && representedStudents.length > 0 ? boletaSection : null}

      {/* Panel de Gamificación y Participación: completo para estudiantes, condensado para representantes */}
      {isGuardian ? (
        representedStudents.length > 0 ? (
          <section className="card-glass rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold text-[var(--nexus-ink)] flex items-center gap-2">
                <Flame className="w-4 h-4 text-[var(--nexus-accent)]" strokeWidth={1.8} />
                <span>Constancia y actividad semanal del representado</span>
              </h3>
              <p className="text-xs text-[var(--nexus-ink)]/70">
                Seguimiento condensado de hábitos de estudio en los últimos 7 días.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div>
                <span className="text-[11px] text-[var(--nexus-ink)]/65 block">Nivel actual</span>
                <span className="font-mono font-bold text-sm text-[var(--nexus-ink)]">
                  Nv. {gamification.currentLevel}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[var(--nexus-ink)]/65 block">XP acumulado</span>
                <span className="font-mono font-bold text-sm text-[var(--nexus-ink)]">
                  {gamification.xpTotal.toLocaleString('es-VE')} pts
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[var(--nexus-ink)]/65 block">Racha activa</span>
                <span className="font-mono font-bold text-sm text-[var(--nexus-ink)]">
                  {gamification.streakDays}{' '}
                  {gamification.streakDays === 1 ? 'día' : 'días'}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[var(--nexus-ink)]/65 block">Últimos 7 días</span>
                <span className="font-mono font-bold text-sm text-[var(--nexus-ink)]">
                  +{weeklyTotalXp} pts
                </span>
              </div>
            </div>
          </section>
        ) : null
      ) : (
        <div className="grid grid-cols-1 @3xl/workspace:grid-cols-12 gap-3.5 print:hidden">
          <div className="@3xl/workspace:col-span-8 card-glass rounded-2xl p-3.5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-[var(--nexus-ink)]/10 pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-[var(--nexus-ink)] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[var(--nexus-accent)]" strokeWidth={1.75} />
                  <span>Actividad semanal</span>
                </h3>
                <p className="text-xs text-[var(--nexus-ink)]/70 mt-0.5">
                  {selectedDay.label}:{' '}
                  <strong className="text-[var(--nexus-ink)]">
                    {selectedDay.eventsCount}{' '}
                    {selectedDay.eventsCount === 1 ? 'actividad' : 'actividades'}
                  </strong>{' '}
                  · <strong className="text-[var(--nexus-ink)]">+{selectedDay.xpEarned} pts</strong>
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 sm:gap-4">
                <div>
                  <span className="text-[10.5px] text-[var(--nexus-ink)]/70 block">
                    Inscripciones
                  </span>
                  <span className="text-base sm:text-lg font-bold text-[var(--nexus-ink)] font-mono">
                    {enrollmentsCount.active}
                  </span>
                  <span className="text-[10px] text-[var(--nexus-ink)]/60 block">
                    {enrollmentsCount.completed} completadas
                  </span>
                </div>
                <div>
                  <span className="text-[10.5px] text-[var(--nexus-ink)]/70 block">
                    Promedio (01–20)
                  </span>
                  <span className="text-base sm:text-lg font-bold text-[var(--nexus-ink)] font-mono">
                    {formattedAverageVe20}
                  </span>
                </div>
                <div>
                  <span className="text-[10.5px] text-[var(--nexus-ink)]/70 block">Asistencia</span>
                  <span className="text-base sm:text-lg font-bold text-[var(--nexus-ink)] font-mono">
                    {enrollmentsCount.averageAttendance}%
                  </span>
                </div>
              </div>
            </div>

            {hasWeeklyXp ? (
              <div className="relative h-32 sm:h-36 pt-3 flex items-end justify-between gap-2 sm:gap-3 border-b border-dashed border-[var(--nexus-ink)]/15 pb-2 px-1">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-x-1 top-3 h-[calc(100%-2.25rem)] w-[calc(100%-0.5rem)]"
                >
                  <line
                    x1="0"
                    y1="20"
                    x2="100"
                    y2="20"
                    stroke="var(--nexus-ink)"
                    strokeOpacity={0.08}
                    strokeWidth={1}
                    strokeDasharray="3 4"
                    vectorEffect="non-scaling-stroke"
                  />
                  <line
                    x1="0"
                    y1="50"
                    x2="100"
                    y2="50"
                    stroke="var(--nexus-ink)"
                    strokeOpacity={0.08}
                    strokeWidth={1}
                    strokeDasharray="3 4"
                    vectorEffect="non-scaling-stroke"
                  />
                  <line
                    x1="0"
                    y1="80"
                    x2="100"
                    y2="80"
                    stroke="var(--nexus-ink)"
                    strokeOpacity={0.08}
                    strokeWidth={1}
                    strokeDasharray="3 4"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                {weeklyActivity.map((day) => {
                  const isSelected = selectedDay.dateKey === day.dateKey;
                  const barHeightPx =
                    day.xpEarned > 0 ? Math.max(14, Math.round((day.xpEarned / maxXp) * 86)) : 8;

                  return (
                    <button
                      key={day.dateKey}
                      type="button"
                      onClick={() => setSelectedDateKey(day.dateKey)}
                      className="relative z-10 group flex-1 flex flex-col items-center gap-1.5 focus:outline-none cursor-pointer"
                    >
                      <div
                        style={{ height: `${barHeightPx}px` }}
                        className={`w-full max-w-[38px] rounded-t-xl transition-all duration-300 ${
                          day.isToday || isSelected
                            ? 'bg-[var(--nexus-ink)] shadow-[0_8px_16px_rgba(9,11,15,0.2)]'
                            : 'bg-[var(--nexus-ink)]/15 group-hover:bg-[var(--nexus-ink)]/30'
                        }`}
                      />
                      <span
                        className={`text-[11px] ${
                          day.isToday || isSelected
                            ? 'text-[var(--nexus-ink)] font-bold'
                            : 'text-[var(--nexus-ink)]/70 group-hover:text-[var(--nexus-ink)]'
                        }`}
                      >
                        {day.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="min-h-32 py-3 flex flex-col items-center justify-center text-center border border-dashed border-[var(--nexus-ink)]/15 rounded-xl px-4 bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)]">
                <EmptyStateSvg variant="activity" className="w-16 h-16 mx-auto mb-1.5" />
                <p className="text-xs font-semibold text-[var(--nexus-ink)]">
                  Sin puntos registrados en los últimos 7 días
                </p>
                <p className="text-[11px] text-[var(--nexus-ink)]/70 mt-0.5 max-w-md">
                  Completa lecciones, evaluaciones o clases para sumar puntos en tu historial
                  semanal.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--nexus-ink)]/70">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[var(--nexus-ink)]/20 inline-block" />{' '}
                  Días anteriores
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[var(--nexus-ink)] inline-block" /> Hoy (+
                  {todayActivity.xpEarned} pts)
                </span>
              </div>
              <span className="text-[var(--nexus-ink)]/70">
                Bonificación por racha de {gamification.streakDays}{' '}
                {gamification.streakDays === 1 ? 'día' : 'días'}:{' '}
                <strong className="text-[var(--nexus-ink)]">{streakMultiplier}x</strong>
              </span>
            </div>
          </div>

          <div className="@3xl/workspace:col-span-4 card-glass rounded-2xl p-3.5 flex flex-col justify-between space-y-2">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--nexus-ink)]">
                  Tabla de posiciones
                </h3>
                <Info className="w-4 h-4 text-[var(--nexus-ink)]/50" strokeWidth={1.75} />
              </div>
              <p className="text-[11px] text-[var(--nexus-ink)]/70 mt-0.5">{periodRangeLabel}</p>

              {leaderboard.length > 0 ? (
                <div className="mt-2.5 space-y-1.5 text-xs">
                  {leaderboard.map((row) => (
                    <div
                      key={row.userId}
                      className={`flex items-center justify-between p-2 rounded-xl transition ${
                        row.isUser
                          ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] shadow-[0_10px_24px_rgba(9,11,15,0.2)]'
                          : 'bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 text-[var(--nexus-ink)]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <ChevronUp
                          className={`w-3.5 h-3.5 shrink-0 ${
                            row.isUser ? 'text-[var(--nexus-accent)]' : 'text-emerald-600'
                          }`}
                          strokeWidth={2.5}
                        />
                        <span
                          className={`font-mono font-bold w-4 ${
                            row.isUser
                              ? 'text-[var(--nexus-surface)]/75'
                              : 'text-[var(--nexus-ink)]/70'
                          }`}
                        >
                          {row.rank}
                        </span>
                        <div
                          className={`w-6 h-6 rounded-full text-[10px] flex items-center justify-center font-bold shrink-0 ${
                            row.isUser
                              ? 'bg-[var(--nexus-surface)] text-[var(--nexus-ink)]'
                              : 'bg-[var(--nexus-ink)]/10 text-[var(--nexus-ink)]'
                          }`}
                        >
                          {row.initials}
                        </div>
                        <span className="truncate font-semibold">{row.name}</span>
                      </div>
                      <span className="font-mono font-bold shrink-0">
                        {row.pts.toLocaleString('es-VE')} pts
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-3 py-5 px-3 rounded-xl border border-dashed border-[var(--nexus-ink)]/15 bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] text-center">
                  <Award className="w-5 h-5 text-[var(--nexus-ink)]/50 mx-auto mb-1.5" strokeWidth={1.6} />
                  <p className="text-xs font-semibold text-[var(--nexus-ink)]">
                    Clasificación aún sin participantes
                  </p>
                  <p className="text-[11px] text-[var(--nexus-ink)]/70 mt-0.5">
                    Cuando los estudiantes sumen puntos en la plataforma, aparecerán aquí
                    ordenados por puntaje.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Para estudiantes y staff, la Boleta Consolidada Oficial se muestra debajo del panel semanal */}
      {!isGuardian ? boletaSection : null}
    </div>
  );
}
