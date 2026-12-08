'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Calendar,
  Clock,
  Eye,
  FileCheck2,
  Layers,
  MessageSquareText,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  NexusDataGrid,
  type NexusGridColumn,
  type NexusGridFeedbackMap,
  type NexusGridRow,
  type NexusGridSummaryTone,
} from '@/shared/components/grid/NexusDataGrid';
import { EmptyStateSvg, NexusBrandMark } from '@/shared/components/visuals';

export type SharedLinkInvalidReason =
  | 'NOT_FOUND'
  | 'REVOKED'
  | 'EXPIRED'
  | 'MAX_VIEWS_REACHED'
  | 'PENDING_SQL'
  | 'UNAVAILABLE';

export interface SharedLinkMetadata {
  id: string;
  resource_type: string;
  resource_id: string;
  cohort_id: string | null;
  title: string;
  scope: string;
  expires_at: string | null;
  max_views: number | null;
  view_count: number;
}

export interface SharedSnapshotCohort {
  id: string;
  code: string;
  name: string;
  status: string;
  schedule_label: string | null;
  start_date: string | null;
  end_date: string | null;
  course_code: string;
  course_title: string;
  min_passing_grade: number;
  min_attendance_pct: number;
}

export interface SharedSnapshotEvaluationItem {
  id: string;
  title: string;
  type: string;
  weight_pct: number;
  due_date: string | null;
  sort_order: number;
}

export interface SharedSnapshotRosterRow {
  enrollment_id: string;
  student_name: string;
  student_initials: string;
  status: string;
  final_grade: number | null;
  attendance_pct: number | null;
  scores: Record<string, number | null>;
}

export interface SharedSnapshotFeedbackItem {
  id: string;
  enrollment_id: string;
  row_key: string;
  col_key: string;
  body: string;
  is_resolved: boolean;
  created_at: string;
}

export interface SharedLinkSnapshot {
  cohort: SharedSnapshotCohort | null;
  evaluation_items: Array<SharedSnapshotEvaluationItem>;
  roster: Array<SharedSnapshotRosterRow>;
  feedback: Array<SharedSnapshotFeedbackItem>;
}

export type SharedPlanillaPayload =
  | {
      valid: true;
      link: SharedLinkMetadata;
      snapshot: SharedLinkSnapshot;
    }
  | {
      valid: false;
      reason: SharedLinkInvalidReason;
      detail?: string;
    };

export interface SharedPlanillaClientProps {
  payload: SharedPlanillaPayload;
  institutionName?: string;
}

const RESOURCE_TYPE_LABELS: Record<string, string> = {
  planilla_notas: 'Planilla de calificaciones',
  planilla_asistencia: 'Control de asistencia',
  boleta_lapso: 'Boleta de lapso',
  constancia_estudio: 'Constancia de estudio',
};

const COHORT_STATUS_LABELS: Record<string, string> = {
  upcoming: 'Próxima',
  active: 'En curso',
  grading: 'En calificación',
  closed: 'Acta cerrada',
  cancelled: 'Cancelada',
};

const ENROLLMENT_STATUS_LABELS: Record<string, string> = {
  active: 'Cursando',
  completed: 'Aprobado',
  failed_grade: 'Reprobado por nota',
  failed_attendance: 'Reprobado por asistencia',
  dropped: 'Retirado',
};

const EVALUATION_TYPE_LABELS: Record<string, string> = {
  exam: 'Examen',
  quiz: 'Evaluación corta',
  assignment: 'Asignación',
  project: 'Proyecto',
  participation: 'Participación',
};

function formatShortDate(value: string | null): string | null {
  if (!value) {
    return null;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat('es-VE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

function formatNumericValue(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return Number.isInteger(value) ? String(value) : value.toFixed(decimals);
}

function getInvalidStateCopy(
  reason: SharedLinkInvalidReason,
  detail?: string,
): { badge: string; title: string; description: string } {
  switch (reason) {
    case 'REVOKED':
      return {
        badge: 'ENLACE REVOCADO',
        title: 'Este enlace compartido fue revocado',
        description:
          detail ??
          'La coordinación académica o el docente responsable desactivó el acceso a esta planilla. Solicita un nuevo enlace si necesitas consultar el registro actualizado.',
      };
    case 'EXPIRED':
      return {
        badge: 'ENLACE EXPIRADO',
        title: 'La vigencia de este enlace ha finalizado',
        description:
          detail ??
          'El período de consulta pública configurado para esta planilla ya venció. Pide a la institución que genere un enlace vigente.',
      };
    case 'MAX_VIEWS_REACHED':
      return {
        badge: 'LÍMITE ALCANZADO',
        title: 'Se alcanzó el máximo de visualizaciones permitidas',
        description:
          detail ??
          'Este enlace tenía un cupo limitado de aperturas y ya fue utilizado por completo. Comunícate con la coordinación para obtener un nuevo acceso.',
      };
    case 'PENDING_SQL':
      return {
        badge: 'MÓDULO EN CONFIGURACIÓN',
        title: 'El servicio de enlaces compartidos aún está pendiente de activación',
        description:
          detail ??
          'La base de datos académica todavía no tiene aplicada la función de resolución de enlaces compartidos. Intenta nuevamente en unos minutos o verifica con el administrador.',
      };
    case 'UNAVAILABLE':
      return {
        badge: 'SERVICIO NO DISPONIBLE',
        title: 'No se pudo consultar la planilla en este momento',
        description:
          detail ??
          'Ocurrió un inconveniente temporal al conectar con el registro académico. Recarga la página o verifica tu conexión e intenta de nuevo.',
      };
    case 'NOT_FOUND':
    default:
      return {
        badge: 'ENLACE NO VÁLIDO',
        title: 'No encontramos una planilla asociada a este enlace',
        description:
          detail ??
          'Verifica que la dirección web esté completa y sin recortes. Si el enlace es antiguo, es posible que haya sido eliminado.',
      };
  }
}

export function SharedPlanillaClient({
  payload,
  institutionName = 'Nexus',
}: SharedPlanillaClientProps) {
  const gridModel = useMemo(() => {
    if (!payload.valid) {
      return null;
    }

    const { link, snapshot } = payload;
    const cohort = snapshot.cohort;
    const minPassingGrade = cohort?.min_passing_grade ?? 10;
    const minAttendancePct = cohort?.min_attendance_pct ?? 75;

    const evalColumns: Array<NexusGridColumn> = snapshot.evaluation_items.map((item) => {
      const typeLabel = EVALUATION_TYPE_LABELS[item.type] ?? item.type;
      const weightLabel = `${formatNumericValue(item.weight_pct, 1)}%`;
      return {
        key: item.id,
        label: item.title,
        subLabel: `${typeLabel} · ${weightLabel}`,
        kind: 'number',
        editable: false,
        widthClass: 'min-w-[122px]',
      };
    });

    const attendanceColumn: NexusGridColumn = {
      key: 'attendance_pct',
      label: 'Asistencia',
      subLabel: cohort ? `Mín. ${formatNumericValue(minAttendancePct, 0)}%` : 'Porcentaje',
      kind: 'computed',
      editable: false,
      widthClass: 'min-w-[108px]',
    };

    const columns: Array<NexusGridColumn> = [...evalColumns, attendanceColumn];

    const rows: Array<NexusGridRow> = snapshot.roster.map((student) => {
      const cells: Record<string, string | number | null> = {};

      for (const item of snapshot.evaluation_items) {
        const rawScore = student.scores[item.id];
        cells[item.id] =
          typeof rawScore === 'number' && Number.isFinite(rawScore) ? rawScore : null;
      }

      cells.attendance_pct =
        student.attendance_pct !== null && Number.isFinite(student.attendance_pct)
          ? `${formatNumericValue(student.attendance_pct, 1)}%`
          : null;

      let summaryTone: NexusGridSummaryTone = 'neutral';
      let summaryLabel = 'Pendiente';

      if (student.final_grade !== null && Number.isFinite(student.final_grade)) {
        summaryLabel = student.final_grade.toFixed(2);
        if (cohort) {
          const passesGrade = student.final_grade >= minPassingGrade;
          const passesAttendance =
            student.attendance_pct === null || student.attendance_pct >= minAttendancePct;
          if (passesGrade && passesAttendance) {
            summaryTone = 'pass';
          } else if (passesGrade && !passesAttendance) {
            summaryTone = 'warn';
          } else {
            summaryTone = 'fail';
          }
        }
      }

      return {
        id: student.enrollment_id,
        primaryLabel: student.student_name,
        secondaryLabel: ENROLLMENT_STATUS_LABELS[student.status] ?? student.status,
        cells,
        computedSummary: {
          label: summaryLabel,
          tone: summaryTone,
        },
      };
    });

    const feedbackMap: NexusGridFeedbackMap = {};
    for (const item of snapshot.feedback) {
      const rowKey = item.enrollment_id || item.row_key;
      if (!rowKey || !item.col_key) {
        continue;
      }
      const cellKey = `${rowKey}:${item.col_key}`;
      const existing = feedbackMap[cellKey] ?? [];
      existing.push({
        id: item.id,
        authorName: 'Docente / Coordinación',
        body: item.body,
        visibility: 'family',
        createdAt: item.created_at,
        isResolved: item.is_resolved,
      });
      feedbackMap[cellKey] = existing;
    }

    const safeFilenameBase = (cohort?.code || link.title || 'nexus-planilla')
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '');

    return {
      columns,
      rows,
      feedbackMap,
      exportFilename: `nexus-${safeFilenameBase || 'planilla'}`,
      exportSheetName: cohort?.code ? `Planilla ${cohort.code}` : 'Planilla',
    };
  }, [payload]);

  const invalidCopy = !payload.valid
    ? getInvalidStateCopy(payload.reason, payload.detail)
    : null;

  return (
    <div className="min-h-dvh w-full text-[var(--nexus-ink)]">
      {/* Barra superior institucional */}
      <header className="sticky top-0 z-30 border-b border-[color-mix(in_srgb,var(--nexus-ink)_10%,transparent)] bg-[color-mix(in_srgb,var(--nexus-surface)_86%,transparent)] backdrop-blur-xl print:static print:bg-[var(--nexus-surface)]">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--nexus-ink)] text-[var(--nexus-surface)] shadow-[0_8px_20px_-6px_color-mix(in_srgb,var(--nexus-ink)_35%,transparent)] transition-transform hover:scale-[1.03]"
              aria-label={`Inicio de ${institutionName}`}
            >
              <NexusBrandMark className="h-5 w-5" />
            </Link>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold tracking-tight text-[var(--nexus-ink)]">
                  {institutionName}
                </span>
                {payload.valid ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_srgb,var(--nexus-accent)_35%,transparent)] bg-[color-mix(in_srgb,var(--nexus-accent)_12%,var(--nexus-surface))] px-2.5 py-0.5 text-[10.5px] font-semibold tracking-wider text-[var(--nexus-ink)] uppercase">
                    <ShieldCheck
                      className="h-3.5 w-3.5 text-[var(--nexus-accent)]"
                      strokeWidth={1.75}
                    />
                    <span>ENLACE COMPARTIDO VERIFICADO</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_srgb,var(--nexus-ink)_16%,transparent)] bg-[color-mix(in_srgb,var(--nexus-bg)_80%,var(--nexus-surface))] px-2.5 py-0.5 text-[10.5px] font-semibold tracking-wider text-[color-mix(in_srgb,var(--nexus-ink)_72%,transparent)] uppercase">
                    <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>{invalidCopy?.badge}</span>
                  </span>
                )}
              </div>

              <h1 className="mt-0.5 truncate font-serif text-lg leading-snug font-semibold tracking-tight text-[var(--nexus-ink)] sm:text-xl">
                {payload.valid ? payload.link.title : invalidCopy?.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <Link
              href="/verify"
              className="btn-obsidian inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold sm:min-h-10"
            >
              <FileCheck2 className="h-4 w-4" strokeWidth={1.75} />
              <span>Verificar certificados</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-80" strokeWidth={1.75} />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {!payload.valid ? (
          <section className="card-glass mx-auto mt-6 flex max-w-xl flex-col items-center rounded-3xl px-6 py-12 text-center">
            <EmptyStateSvg variant="search" className="h-28 w-28" />
            <h2 className="mt-4 font-serif text-2xl font-semibold tracking-tight text-[var(--nexus-ink)]">
              {invalidCopy?.title}
            </h2>
            <p className="mt-2.5 max-w-md text-xs leading-relaxed text-[color-mix(in_srgb,var(--nexus-ink)_68%,transparent)] sm:text-sm">
              {invalidCopy?.description}
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/verify"
                className="btn-obsidian inline-flex min-h-11 items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold"
              >
                <FileCheck2 className="h-4 w-4" strokeWidth={1.75} />
                <span>Ir al portal de verificación</span>
              </Link>
              <Link
                href="/"
                className="btn-glass inline-flex min-h-11 items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-medium"
              >
                <span>Ir al inicio</span>
              </Link>
            </div>
          </section>
        ) : (
          <div className="space-y-5 animate-reveal">
            {/* Tarjeta resumen con metadatos de la cohorte y enlace */}
            <section
              aria-label="Metadatos de la cohorte compartida"
              className="rounded-2xl border border-[color-mix(in_srgb,var(--nexus-ink)_10%,transparent)] bg-[color-mix(in_srgb,var(--nexus-surface)_88%,transparent)] p-4 backdrop-blur-xl sm:p-5"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[color-mix(in_srgb,var(--nexus-ink)_68%,transparent)]">
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-[color-mix(in_srgb,var(--nexus-ink)_12%,transparent)] bg-[color-mix(in_srgb,var(--nexus-bg)_75%,var(--nexus-surface))] px-2 py-0.5 font-medium text-[var(--nexus-ink)]">
                      <Layers className="h-3.5 w-3.5 text-[var(--nexus-accent)]" strokeWidth={1.65} />
                      <span>
                        {RESOURCE_TYPE_LABELS[payload.link.resource_type] ??
                          payload.link.resource_type}
                      </span>
                    </span>

                    {payload.snapshot.cohort ? (
                      <>
                        <span className="font-mono text-[11px] font-medium text-[var(--nexus-ink)]">
                          {payload.snapshot.cohort.course_code}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[var(--nexus-ink)]">
                          {payload.snapshot.cohort.course_title}
                        </span>
                      </>
                    ) : null}
                  </div>

                  {payload.snapshot.cohort ? (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[color-mix(in_srgb,var(--nexus-ink)_72%,transparent)]">
                      <span className="font-medium text-[var(--nexus-ink)]">
                        Cohorte {payload.snapshot.cohort.code} — {payload.snapshot.cohort.name}
                      </span>

                      <span className="inline-flex items-center gap-1 rounded-full border border-[color-mix(in_srgb,var(--nexus-ink)_12%,transparent)] px-2 py-0.5 text-[11px] font-medium text-[var(--nexus-ink)]">
                        {COHORT_STATUS_LABELS[payload.snapshot.cohort.status] ??
                          payload.snapshot.cohort.status}
                      </span>

                      {payload.snapshot.cohort.schedule_label ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 opacity-70" strokeWidth={1.65} />
                          <span>{payload.snapshot.cohort.schedule_label}</span>
                        </span>
                      ) : null}

                      {(payload.snapshot.cohort.start_date ||
                        payload.snapshot.cohort.end_date) ? (
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
                          <Calendar className="h-3.5 w-3.5 opacity-70" strokeWidth={1.65} />
                          <span>
                            {formatShortDate(payload.snapshot.cohort.start_date) ?? '—'}
                            {' → '}
                            {formatShortDate(payload.snapshot.cohort.end_date) ?? '—'}
                          </span>
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                {/* Indicadores rápidos de solo lectura */}
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[color-mix(in_srgb,var(--nexus-ink)_74%,transparent)]">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[color-mix(in_srgb,var(--nexus-ink)_10%,transparent)] bg-[color-mix(in_srgb,var(--nexus-bg)_70%,var(--nexus-surface))] px-2.5 py-1.5 font-mono tabular-nums">
                    <Users className="h-3.5 w-3.5 opacity-75" strokeWidth={1.65} />
                    <span>{payload.snapshot.roster.length} estudiantes</span>
                  </span>

                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[color-mix(in_srgb,var(--nexus-ink)_10%,transparent)] bg-[color-mix(in_srgb,var(--nexus-bg)_70%,var(--nexus-surface))] px-2.5 py-1.5 font-mono tabular-nums">
                    <Eye className="h-3.5 w-3.5 opacity-75" strokeWidth={1.65} />
                    <span>
                      {payload.link.max_views !== null
                        ? `${payload.link.view_count} / ${payload.link.max_views} vistas`
                        : `${payload.link.view_count} vistas`}
                    </span>
                  </span>

                  {payload.snapshot.feedback.length > 0 ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-[color-mix(in_srgb,var(--nexus-accent)_30%,transparent)] bg-[color-mix(in_srgb,var(--nexus-accent)_10%,var(--nexus-surface))] px-2.5 py-1.5 font-medium text-[var(--nexus-ink)]">
                      <MessageSquareText
                        className="h-3.5 w-3.5 text-[var(--nexus-accent)]"
                        strokeWidth={1.65}
                      />
                      <span>
                        {payload.snapshot.feedback.length}{' '}
                        {payload.snapshot.feedback.length === 1
                          ? 'observación en celdas'
                          : 'observaciones en celdas'}
                      </span>
                    </span>
                  ) : null}

                  {payload.link.expires_at ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-[color-mix(in_srgb,var(--nexus-ink)_10%,transparent)] bg-[color-mix(in_srgb,var(--nexus-bg)_70%,var(--nexus-surface))] px-2.5 py-1.5 font-mono text-[11px] tabular-nums">
                      <Calendar className="h-3.5 w-3.5 opacity-75" strokeWidth={1.65} />
                      <span>Vence {formatShortDate(payload.link.expires_at)}</span>
                    </span>
                  ) : null}
                </div>
              </div>
            </section>

            {/* Planilla interactiva en modo solo lectura */}
            {gridModel ? (
              <NexusDataGrid
                title={payload.link.title}
                subtitle={
                  payload.snapshot.cohort
                    ? `Solo lectura · Nota aprobatoria mínima: ${formatNumericValue(
                        payload.snapshot.cohort.min_passing_grade,
                        1,
                      )} · Asistencia mínima: ${formatNumericValue(
                        payload.snapshot.cohort.min_attendance_pct,
                        0,
                      )}%`
                    : 'Vista pública de solo lectura'
                }
                primaryColumnLabel="Estudiante"
                summaryColumnLabel="Nota final"
                columns={gridModel.columns}
                rows={gridModel.rows}
                feedbackMap={gridModel.feedbackMap}
                initialDensity="compact"
                readOnly={true}
                searchPlaceholder="Buscar estudiante (ej. María Pérez)"
                emptyTitle="Esta planilla aún no tiene estudiantes registrados"
                emptyDescription="Cuando existan matrículas activas en la cohorte aparecerán reflejadas en este enlace compartido."
                exportFilename={gridModel.exportFilename}
                exportSheetName={gridModel.exportSheetName}
              />
            ) : null}
          </div>
        )}
      </main>
    </div>
  );
}
