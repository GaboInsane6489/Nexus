'use client';

import React, { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  BookOpen,
  CalendarCheck,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileEdit,
  FileSpreadsheet,
  FileWarning,
  Lock,
  MessageCircle,
  Plus,
  Printer,
  Save,
  Share2,
  ShieldCheck,
  Sliders,
  Users,
  Video,
  X,
} from 'lucide-react';
import type { AppRole } from '@/modules/iam';
import {
  NexusDataGrid,
  type NexusGridChange,
  type NexusGridColumn,
  type NexusGridFeedbackMap,
  type NexusGridFeedbackPayload,
  type NexusGridRow,
  type NexusGridSummaryTone,
} from '@/shared/components/grid/NexusDataGrid';
import { EmptyStateSvg } from '@/shared/components/visuals';
import {
  DEFAULT_INSTITUTION_SETTINGS,
  type InstitutionSettings,
} from '@/shared/lib/settings/config';
import type { RiskLevel } from '@/shared/types/database.types';
import type {
  AttendanceStatus,
  EvaluationType,
  SectionBoletaScopeOption,
  SectionBoletaScopesResult,
} from '../../domain/entities';
import {
  calculateWeightedGrade,
  determineFinalEnrollmentVerdict,
  evaluateStudentAttendanceAndRisk,
  formatVenezuelanGrade,
  normalizeBase100ToVe20,
  normalizeVe20ToBase100,
  roundVenezuelanGrade,
} from '../../domain/rules';
import type { CohortErpFullBundle } from '../../infrastructure/queries';
import {
  addCellFeedbackAction,
  batchGradeSubmissionsAction,
  closeCohortGradebookAction,
  createClassSessionAction,
  createEvaluationItemAction,
  createSharedPlanillaLinkAction,
  gradeSubmissionAction,
  recordAttendanceAction,
  rectifyGradeAction,
  updateEvaluationItemTypeAction,
} from '../actions';
import { SectionBoletaConsolidatedView } from './SectionBoletaConsolidatedView';

type WorkspaceTab =
  | 'planilla_notas'
  | 'matriz_asistencia'
  | 'configuracion_actas'
  | 'boleta_pdf';

const EVALUATION_TYPE_OPTIONS: Array<{ value: EvaluationType; label: string }> = [
  { value: 'assignment', label: 'Tarea' },
  { value: 'exam', label: 'Examen' },
  { value: 'quiz', label: 'Quiz' },
  { value: 'project', label: 'Proyecto' },
  { value: 'participation', label: 'Participación' },
];

const EVALUATION_TYPE_LABELS: Record<EvaluationType, string> = {
  assignment: 'Tarea',
  exam: 'Examen',
  quiz: 'Quiz',
  project: 'Proyecto',
  participation: 'Participación',
};

function getDefaultEvaluationDueDate(): string {
  return new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);
}

const COHORT_STATUS_LABELS: Record<string, string> = {
  open: 'Abierta',
  active: 'En curso',
  in_progress: 'En curso',
  grading: 'En calificación',
  closed: 'Acta cerrada',
  draft: 'Borrador',
  scheduled: 'Programada',
  upcoming: 'Próxima',
};

const RISK_LEVEL_LABELS: Record<RiskLevel, string> = {
  normal: 'Asistencia normal',
  warning: 'Asistencia en alerta',
  critical_dropout_risk: 'Asistencia crítica',
};

const ATTENDANCE_OPTIONS = [
  { value: 'present', label: 'Presente (P)', shortLabel: 'P' },
  { value: 'late', label: 'Tarde (T)', shortLabel: 'T' },
  { value: 'absent', label: 'Ausente (A)', shortLabel: 'A' },
  { value: 'excused', label: 'Justificada (J)', shortLabel: 'J' },
];

const VALID_ATTENDANCE_VALUES = new Set<AttendanceStatus>([
  'present',
  'late',
  'absent',
  'excused',
]);

interface ShareModalState {
  resourceType: 'planilla_notas' | 'planilla_asistencia';
  scope: 'read' | 'feedback';
  isLoading: boolean;
  shareUrl: string | null;
  expiresAt: string | null;
  error: string | null;
  copied: boolean;
}

interface AcademicErpWorkspaceClientProps {
  bundles: CohortErpFullBundle[];
  currentUserRole: AppRole;
  currentUserId: string;
  boletaScopes?: SectionBoletaScopesResult;
  institutionSettings?: InstitutionSettings;
}

export function AcademicErpWorkspaceClient({
  bundles,
  currentUserRole,
  currentUserId,
  boletaScopes = { scopes: [], lapsos: [] },
  institutionSettings = DEFAULT_INSTITUTION_SETTINGS,
}: AcademicErpWorkspaceClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('planilla_notas');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [shareModal, setShareModal] = useState<ShareModalState | null>(null);

  const canManageAcademic =
    currentUserRole === 'instructor' ||
    currentUserRole === 'coordinator' ||
    currentUserRole === 'super_admin';
  const canCloseAndRectify =
    currentUserRole === 'coordinator' || currentUserRole === 'super_admin';

  const [selectedCohortId, setSelectedCohortId] = useState<string>(
    bundles[0]?.cohortId ?? ''
  );

  const activeBundle =
    bundles.find((b) => b.cohortId === selectedCohortId) ?? bundles[0];

  const [selectedEnrollmentByCohort, setSelectedEnrollmentByCohort] = useState<
    Record<string, string>
  >({});

  const visibleEnrollments = useMemo(() => {
    if (!activeBundle) return [];
    if (currentUserRole === 'student') {
      const own = activeBundle.enrollments.filter(
        (e) => e.studentId === currentUserId
      );
      return own.length > 0 ? own : activeBundle.enrollments;
    }
    return activeBundle.enrollments;
  }, [activeBundle, currentUserId, currentUserRole]);

  const activeEnrollment = useMemo(() => {
    if (!activeBundle) return undefined;
    if (currentUserRole === 'student') {
      return (
        visibleEnrollments.find((e) => e.studentId === currentUserId) ??
        visibleEnrollments[0]
      );
    }
    const chosenId = selectedEnrollmentByCohort[activeBundle.cohortId];
    return (
      visibleEnrollments.find((e) => e.enrollmentId === chosenId) ??
      visibleEnrollments[0]
    );
  }, [
    activeBundle,
    currentUserId,
    currentUserRole,
    selectedEnrollmentByCohort,
    visibleEnrollments,
  ]);

  const activeEnrollmentId = activeEnrollment?.enrollmentId ?? '';
  const isActaClosed = activeBundle?.cohortStatus === 'closed';

  const minPassingVe20 = useMemo(() => {
    if (!activeBundle) return 10;
    const rawMin =
      activeBundle.institutionMinPassingGrade !== null &&
      activeBundle.institutionMinPassingGrade > 0
        ? activeBundle.institutionMinPassingGrade
        : activeBundle.minPassingGrade;
    return rawMin <= 20 ? rawMin : normalizeBase100ToVe20(rawMin);
  }, [activeBundle]);

  // Borradores locales de calificación por `${enrollmentId}:${evaluationId}` (base 100 para vista detallada)
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, number>>({});
  // Borradores locales optimistas de asistencia por `${enrollmentId}:${sessionId}`
  const [attendanceDrafts, setAttendanceDrafts] = useState<
    Record<string, AttendanceStatus>
  >({});

  // Formularios de creación rápida (Sesión / Rubro) y Rectificación
  const [showNewItemForm, setShowNewItemForm] = useState(false);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemType, setNewItemType] = useState<EvaluationType>('assignment');
  const [newItemWeight, setNewItemWeight] = useState('20');
  const [newItemDueDate, setNewItemDueDate] = useState<string>(() =>
    getDefaultEvaluationDueDate()
  );

  // Borradores optimistas para cambio inline del tipo de evaluación
  const [evalTypeDrafts, setEvalTypeDrafts] = useState<
    Record<string, EvaluationType>
  >({});
  const [updatingEvalTypeId, setUpdatingEvalTypeId] = useState<string | null>(
    null
  );

  function resetNewEvaluationForm() {
    setNewItemTitle('');
    setNewItemType('assignment');
    setNewItemWeight('20');
    setNewItemDueDate(getDefaultEvaluationDueDate());
  }

  const effectiveBoletaScopes = useMemo<SectionBoletaScopeOption[]>(() => {
    if (boletaScopes.scopes.length > 0) {
      return boletaScopes.scopes;
    }
    return bundles.map((b) => ({
      scopeKey: `cohort:${b.cohortId}`,
      kind: 'cohort',
      sectionId: null,
      cohortId: b.cohortId,
      code: b.cohortCode,
      label: `${b.cohortCode} — ${b.courseTitle}`,
      subLabel: b.scheduleLabel,
      academicTermId: null,
      termLabel: null,
    }));
  }, [boletaScopes.scopes, bundles]);

  const [showNewSessionForm, setShowNewSessionForm] = useState(false);
  const [newSessionTitle, setNewSessionTitle] = useState('');
  const [newSessionDate, setNewSessionDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [newSessionUrl, setNewSessionUrl] = useState('');

  const [rectifySubmissionId, setRectifySubmissionId] = useState('');
  const [rectifyNewScore, setRectifyNewScore] = useState('');
  const [rectifyReason, setRectifyReason] = useState('');

  const submissionByEvalAndEnrollment = useMemo(() => {
    const map = new Map<string, CohortErpFullBundle['submissions'][number]>();
    if (!activeBundle) return map;
    for (const sub of activeBundle.submissions) {
      map.set(`${sub.evaluationId}:${sub.enrollmentId}`, sub);
    }
    return map;
  }, [activeBundle]);

  const attendanceBySessionAndEnrollment = useMemo(() => {
    const map = new Map<string, AttendanceStatus>();
    if (!activeBundle) return map;
    for (const rec of activeBundle.attendanceRecords) {
      map.set(`${rec.sessionId}:${rec.enrollmentId}`, rec.status);
    }
    return map;
  }, [activeBundle]);

  const scoresByItem = useMemo(() => {
    const map: Record<string, number> = {};
    if (!activeBundle || !activeEnrollmentId) return map;

    for (const item of activeBundle.evaluationItems) {
      const draftKey = `${activeEnrollmentId}:${item.id}`;
      if (draftKey in scoreDrafts) {
        map[item.id] = scoreDrafts[draftKey];
        continue;
      }
      const sub = submissionByEvalAndEnrollment.get(
        `${item.id}:${activeEnrollmentId}`
      );
      map[item.id] = sub?.score ?? 0;
    }
    return map;
  }, [
    activeBundle,
    activeEnrollmentId,
    scoreDrafts,
    submissionByEvalAndEnrollment,
  ]);

  const attendanceBySession = useMemo(() => {
    const map: Record<string, AttendanceStatus | undefined> = {};
    if (!activeBundle || !activeEnrollmentId) return map;

    for (const ses of activeBundle.sessions) {
      const draftKey = `${activeEnrollmentId}:${ses.id}`;
      if (draftKey in attendanceDrafts) {
        map[ses.id] = attendanceDrafts[draftKey];
        continue;
      }
      map[ses.id] = attendanceBySessionAndEnrollment.get(
        `${ses.id}:${activeEnrollmentId}`
      );
    }
    return map;
  }, [
    activeBundle,
    activeEnrollmentId,
    attendanceBySessionAndEnrollment,
    attendanceDrafts,
  ]);

  const gradeCalc = useMemo(() => {
    if (!activeBundle) {
      return {
        finalGrade: 0,
        totalConfiguredWeightPct: 0,
        isWeightInvariantValid: false,
      };
    }
    return calculateWeightedGrade(activeBundle.evaluationItems, scoresByItem);
  }, [activeBundle, scoresByItem]);

  const attendanceCalc = useMemo(() => {
    if (!activeBundle) {
      return {
        currentAttendancePct: 100,
        maxPossibleAttendancePct: 100,
        riskLevel: 'normal' as const,
        effectivePresentUnits: 0,
        dictatedSessionsCount: 0,
        totalSessionsCount: 0,
      };
    }
    const recordedStatuses = activeBundle.sessions
      .map((s) => attendanceBySession[s.id])
      .filter((st): st is AttendanceStatus => st !== undefined);

    return evaluateStudentAttendanceAndRisk(
      recordedStatuses,
      activeBundle.sessions.length,
      activeBundle.minAttendancePct
    );
  }, [activeBundle, attendanceBySession]);

  const finalVerdict = useMemo(() => {
    if (!activeBundle) return 'completed';
    return determineFinalEnrollmentVerdict(
      gradeCalc.finalGrade,
      attendanceCalc.currentAttendancePct,
      activeBundle.minPassingGrade,
      activeBundle.minAttendancePct
    );
  }, [activeBundle, gradeCalc.finalGrade, attendanceCalc.currentAttendancePct]);

  const studentSubmissionsForRectify = useMemo(() => {
    if (!activeBundle || !activeEnrollmentId) return [];
    return activeBundle.submissions.filter(
      (s) => s.enrollmentId === activeEnrollmentId && s.score !== null
    );
  }, [activeBundle, activeEnrollmentId]);

  const feedbackMap = useMemo<NexusGridFeedbackMap>(() => {
    const map: NexusGridFeedbackMap = {};
    if (!activeBundle) return map;

    for (const item of activeBundle.cellFeedback) {
      if (!canManageAcademic && item.visibility === 'internal') {
        continue;
      }
      const key = `${item.rowKey || item.enrollmentId}:${item.colKey}`;
      const existing = map[key] ?? [];
      existing.push({
        id: item.id,
        authorName: item.authorName,
        body: item.body,
        visibility: item.visibility,
        createdAt: item.createdAt,
        isResolved: item.isResolved,
      });
      map[key] = existing;
    }
    return map;
  }, [activeBundle, canManageAcademic]);

  const gradeColumns = useMemo<Array<NexusGridColumn>>(() => {
    if (!activeBundle) return [];
    return activeBundle.evaluationItems.map((ev) => {
      const effectiveType = evalTypeDrafts[ev.id] ?? ev.type;
      return {
        key: ev.id,
        label: ev.title,
        subLabel: `${ev.weightPct.toFixed(0)}% · ${EVALUATION_TYPE_LABELS[effectiveType]}`,
        kind: 'number',
        min: 0,
        max: 20,
        step: 0.5,
        editable: canManageAcademic && !isActaClosed,
        widthClass: 'min-w-[116px]',
      };
    });
  }, [activeBundle, canManageAcademic, evalTypeDrafts, isActaClosed]);

  const gradeRows = useMemo<Array<NexusGridRow>>(() => {
    if (!activeBundle) return [];
    return visibleEnrollments.map((enr) => {
      const cells: Record<string, number | null> = {};
      const scoresBase100: Record<string, number> = {};
      let hasAnyGraded = false;

      for (const ev of activeBundle.evaluationItems) {
        const sub = submissionByEvalAndEnrollment.get(
          `${ev.id}:${enr.enrollmentId}`
        );
        if (sub && sub.score !== null) {
          cells[ev.id] = normalizeBase100ToVe20(sub.score);
          scoresBase100[ev.id] = sub.score;
          hasAnyGraded = true;
        } else {
          cells[ev.id] = null;
          scoresBase100[ev.id] = 0;
        }
      }

      const { finalGrade } = calculateWeightedGrade(
        activeBundle.evaluationItems,
        scoresBase100
      );
      const ve20Raw = normalizeBase100ToVe20(finalGrade);
      const ve20Rounded = roundVenezuelanGrade(ve20Raw);

      let tone: NexusGridSummaryTone = 'neutral';
      let summaryLabel = '—';
      if (hasAnyGraded && activeBundle.evaluationItems.length > 0) {
        summaryLabel = `${formatVenezuelanGrade(ve20Raw)} / 20`;
        if (ve20Rounded >= minPassingVe20) {
          tone = 'pass';
        } else if (ve20Rounded >= Math.max(0, minPassingVe20 - 2)) {
          tone = 'warn';
        } else {
          tone = 'fail';
        }
      }

      return {
        id: enr.enrollmentId,
        primaryLabel: enr.fullName,
        secondaryLabel: enr.email || undefined,
        cells,
        computedSummary: {
          label: summaryLabel,
          tone,
        },
      };
    });
  }, [
    activeBundle,
    minPassingVe20,
    submissionByEvalAndEnrollment,
    visibleEnrollments,
  ]);

  const attendanceColumns = useMemo<Array<NexusGridColumn>>(() => {
    if (!activeBundle) return [];
    return activeBundle.sessions.map((ses) => ({
      key: ses.id,
      label: `Clase #${ses.sessionNumber}`,
      subLabel: ses.title,
      kind: 'select',
      editable: canManageAcademic && !isActaClosed,
      options: ATTENDANCE_OPTIONS,
      widthClass: 'min-w-[104px]',
    }));
  }, [activeBundle, canManageAcademic, isActaClosed]);

  const attendanceRows = useMemo<Array<NexusGridRow>>(() => {
    if (!activeBundle) return [];
    return visibleEnrollments.map((enr) => {
      const cells: Record<string, string | null> = {};
      const recordedStatuses: AttendanceStatus[] = [];

      for (const ses of activeBundle.sessions) {
        const status = attendanceBySessionAndEnrollment.get(
          `${ses.id}:${enr.enrollmentId}`
        );
        cells[ses.id] = status ?? null;
        if (status) {
          recordedStatuses.push(status);
        }
      }

      const attCalc = evaluateStudentAttendanceAndRisk(
        recordedStatuses,
        activeBundle.sessions.length,
        activeBundle.minAttendancePct
      );

      let tone: NexusGridSummaryTone = 'neutral';
      if (activeBundle.sessions.length > 0) {
        tone =
          attCalc.riskLevel === 'normal'
            ? 'pass'
            : attCalc.riskLevel === 'warning'
              ? 'warn'
              : 'fail';
      }

      return {
        id: enr.enrollmentId,
        primaryLabel: enr.fullName,
        secondaryLabel: enr.email || undefined,
        cells,
        computedSummary: {
          label:
            activeBundle.sessions.length > 0
              ? `${attCalc.currentAttendancePct.toFixed(0)}%`
              : '—',
          tone,
        },
      };
    });
  }, [activeBundle, attendanceBySessionAndEnrollment, visibleEnrollments]);

  if (!activeBundle) {
    return (
      <div className="pt-4 sm:pt-6 animate-reveal">
        <div className="card-glass rounded-3xl p-8 sm:p-12 text-center space-y-4 max-w-2xl mx-auto">
          <EmptyStateSvg variant="sections" className="w-24 h-24 mx-auto mb-4" />
          <h1 className="font-serif text-2xl sm:text-3xl text-[var(--nexus-ink)] tracking-tight">
            Sin secciones activas
          </h1>
          <p className="text-sm text-[var(--nexus-ink)]/70 max-w-md mx-auto">
            Aún no tienes secciones asignadas en tu récord académico. Explora el
            catálogo de cursos o tu plan de estudios para inscribirte.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/commerce"
              className="btn-obsidian px-5 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-2"
            >
              Ir al catálogo
            </Link>
            <Link
              href="/paths"
              className="px-5 py-2.5 rounded-full text-xs font-bold bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)] hover:border-[var(--nexus-ink)]/35 transition"
            >
              Ver plan de estudios
            </Link>
          </div>
        </div>
      </div>
    );
  }

  async function handleSaveGradeGridBatch(changes: Array<NexusGridChange>) {
    if (!canManageAcademic || isActaClosed) {
      return {
        success: false,
        message: 'Esta planilla no admite edición en el estado actual.',
      };
    }

    const grades: Array<{
      enrollmentId: string;
      evaluationId: string;
      score: number;
    }> = [];

    for (const change of changes) {
      if (
        change.value === null ||
        typeof change.value !== 'number' ||
        !Number.isFinite(change.value)
      ) {
        return {
          success: false,
          message:
            'Ingresa un valor numérico entre 0 y 20 en todas las celdas editadas (usa 0 si deseas anular la nota).',
        };
      }
      grades.push({
        enrollmentId: change.rowId,
        evaluationId: change.colKey,
        score: normalizeVe20ToBase100(change.value),
      });
    }

    const res = await batchGradeSubmissionsAction({
      cohortId: activeBundle.cohortId,
      grades,
    });

    if (!res.success) {
      return { success: false, message: res.error.message };
    }

    router.refresh();
    return {
      success: true,
      message: res.message ?? 'Calificaciones guardadas correctamente.',
    };
  }

  async function handleSaveAttendanceGridBatch(changes: Array<NexusGridChange>) {
    if (!canManageAcademic || isActaClosed) {
      return {
        success: false,
        message: 'El acta está cerrada o no tienes permisos para modificar asistencias.',
      };
    }

    const bySession = new Map<
      string,
      Array<{ enrollmentId: string; status: AttendanceStatus }>
    >();

    for (const change of changes) {
      if (
        typeof change.value !== 'string' ||
        !VALID_ATTENDANCE_VALUES.has(change.value as AttendanceStatus)
      ) {
        return {
          success: false,
          message:
            'Selecciona un estado válido (P, T, A o J) en todas las celdas modificadas.',
        };
      }
      const list = bySession.get(change.colKey) ?? [];
      list.push({
        enrollmentId: change.rowId,
        status: change.value as AttendanceStatus,
      });
      bySession.set(change.colKey, list);
    }

    const results = await Promise.all(
      Array.from(bySession.entries()).map(([sessionId, records]) =>
        recordAttendanceAction({ sessionId, records })
      )
    );

    const failed = results.find((r) => !r.success);
    if (failed && !failed.success) {
      return { success: false, message: failed.error.message };
    }

    router.refresh();
    return {
      success: true,
      message: `Asistencia actualizada en ${bySession.size} sesión(es).`,
    };
  }

  async function handleAddGridCellFeedback(payload: NexusGridFeedbackPayload) {
    if (!canManageAcademic) {
      return {
        success: false,
        message: 'Solo docentes o coordinadores pueden registrar notas en celdas.',
      };
    }

    const res = await addCellFeedbackAction({
      cohortId: activeBundle.cohortId,
      enrollmentId: payload.rowId,
      rowKey: payload.rowId,
      colKey: payload.colKey,
      body: payload.body,
      visibility: payload.visibility,
    });

    if (!res.success) {
      return { success: false, message: res.error.message };
    }

    router.refresh();
    return {
      success: true,
      message: res.message ?? 'Observación guardada.',
    };
  }

  function handleOpenShareModal(
    resourceType: 'planilla_notas' | 'planilla_asistencia',
    scope: 'read' | 'feedback' = 'read'
  ) {
    if (!canManageAcademic) return;

    setShareModal({
      resourceType,
      scope,
      isLoading: true,
      shareUrl: null,
      expiresAt: null,
      error: null,
      copied: false,
    });

    const titlePrefix =
      resourceType === 'planilla_notas'
        ? 'Planilla de Notas'
        : 'Matriz de Asistencia';

    startTransition(async () => {
      const res = await createSharedPlanillaLinkAction({
        cohortId: activeBundle.cohortId,
        resourceType,
        title: `${activeBundle.cohortCode} — ${titlePrefix}`,
        scope,
        expiresInDays: 14,
      });

      if (!res.success) {
        setShareModal((prev) =>
          prev
            ? {
                ...prev,
                isLoading: false,
                error: res.error.message,
              }
            : null
        );
        return;
      }

      const origin =
        typeof window !== 'undefined' ? window.location.origin : '';
      const fullUrl = `${origin}${res.data.sharePath}`;

      setShareModal((prev) =>
        prev
          ? {
              ...prev,
              isLoading: false,
              shareUrl: fullUrl,
              expiresAt: res.data.expiresAt,
              error: null,
            }
          : null
      );
    });
  }

  async function handleCopyShareUrl() {
    if (!shareModal?.shareUrl || typeof navigator === 'undefined') return;
    try {
      await navigator.clipboard.writeText(shareModal.shareUrl);
      setShareModal((prev) => (prev ? { ...prev, copied: true } : null));
    } catch {
      setShareModal((prev) =>
        prev
          ? {
              ...prev,
              error:
                'No se pudo copiar automáticamente. Selecciona y copia el enlace manualmente.',
            }
          : null
      );
    }
  }

  function handlePrintGrid() {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  function handleSaveGrade(evaluationId: string) {
    if (!activeEnrollmentId) return;
    const score = scoresByItem[evaluationId] ?? 0;
    setFeedback(null);
    startTransition(async () => {
      const res = await gradeSubmissionAction({
        evaluationId,
        enrollmentId: activeEnrollmentId,
        score,
      });
      if (!res.success) {
        setFeedback({ type: 'error', message: res.error.message });
        return;
      }
      setFeedback({
        type: 'success',
        message: res.message ?? 'Calificación guardada.',
      });
      router.refresh();
    });
  }

  function handleRecordAttendance(sessionId: string, status: AttendanceStatus) {
    if (!activeEnrollmentId || isActaClosed || !canManageAcademic) return;
    const draftKey = `${activeEnrollmentId}:${sessionId}`;
    setAttendanceDrafts((prev) => ({ ...prev, [draftKey]: status }));
    setFeedback(null);
    startTransition(async () => {
      const res = await recordAttendanceAction({
        sessionId,
        records: [{ enrollmentId: activeEnrollmentId, status }],
      });
      if (!res.success) {
        setFeedback({ type: 'error', message: res.error.message });
        return;
      }
      setFeedback({
        type: 'success',
        message: res.message ?? 'Asistencia registrada.',
      });
      router.refresh();
    });
  }

  function handleCreateEvaluationItem(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createEvaluationItemAction({
        cohortId: activeBundle.cohortId,
        title: newItemTitle,
        type: newItemType,
        weightPct: Number(newItemWeight),
        dueDate: new Date(newItemDueDate).toISOString(),
        allowLateSubmission: false,
        sortOrder: activeBundle.evaluationItems.length + 1,
      });
      if (!res.success) {
        setFeedback({ type: 'error', message: res.error.message });
        return;
      }
      resetNewEvaluationForm();
      setShowNewItemForm(false);
      setFeedback({
        type: 'success',
        message: res.message ?? 'Evaluación creada.',
      });
      router.refresh();
    });
  }

  function handleUpdateEvaluationType(
    evaluationId: string,
    nextType: EvaluationType,
    previousType: EvaluationType
  ) {
    if (!canManageAcademic || isActaClosed || nextType === previousType) {
      return;
    }
    setFeedback(null);
    setEvalTypeDrafts((prev) => ({ ...prev, [evaluationId]: nextType }));
    setUpdatingEvalTypeId(evaluationId);

    startTransition(async () => {
      const res = await updateEvaluationItemTypeAction({
        evaluationId,
        type: nextType,
      });
      setUpdatingEvalTypeId((curr) => (curr === evaluationId ? null : curr));

      if (!res.success) {
        setEvalTypeDrafts((prev) => {
          const next = { ...prev };
          delete next[evaluationId];
          return next;
        });
        setFeedback({ type: 'error', message: res.error.message });
        return;
      }

      setFeedback({
        type: 'success',
        message: res.message ?? 'Tipo de evaluación actualizado.',
      });
      router.refresh();
    });
  }

  function handleCreateSession(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const startsAt = new Date(`${newSessionDate}T19:00:00Z`).toISOString();
    const endsAt = new Date(`${newSessionDate}T21:00:00Z`).toISOString();
    startTransition(async () => {
      const res = await createClassSessionAction({
        cohortId: activeBundle.cohortId,
        sessionNumber: activeBundle.sessions.length + 1,
        title: newSessionTitle,
        startsAt,
        endsAt,
        meetingOrRoomUrl: newSessionUrl || null,
      });
      if (!res.success) {
        setFeedback({ type: 'error', message: res.error.message });
        return;
      }
      setNewSessionTitle('');
      setNewSessionUrl('');
      setShowNewSessionForm(false);
      setFeedback({
        type: 'success',
        message: res.message ?? 'Clase programada.',
      });
      router.refresh();
    });
  }

  function handleCloseActa() {
    if (!canCloseAndRectify) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await closeCohortGradebookAction({
        cohortId: activeBundle.cohortId,
      });
      if (!res.success) {
        setFeedback({ type: 'error', message: res.error.message });
        return;
      }
      setFeedback({
        type: 'success',
        message: res.message ?? 'Acta cerrada.',
      });
      router.refresh();
    });
  }

  function handleRectifyGrade(e: React.FormEvent) {
    e.preventDefault();
    const targetSub = studentSubmissionsForRectify.find(
      (s) => s.id === rectifySubmissionId
    );
    if (!targetSub) {
      setFeedback({
        type: 'error',
        message: 'Selecciona una evaluación calificada para rectificar.',
      });
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const res = await rectifyGradeAction({
        submissionId: targetSub.id,
        previousScore: targetSub.score ?? 0,
        newScore: Number(rectifyNewScore),
        justificationReason: rectifyReason,
      });
      if (!res.success) {
        setFeedback({ type: 'error', message: res.error.message });
        return;
      }
      setRectifyNewScore('');
      setRectifyReason('');
      setFeedback({
        type: 'success',
        message: res.message ?? 'Rectificación de nota aplicada.',
      });
      router.refresh();
    });
  }

  const whatsappShareHref = shareModal?.shareUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `Nexus — ${
          shareModal.resourceType === 'planilla_notas'
            ? 'Planilla de Notas'
            : 'Matriz de Asistencia'
        } (${activeBundle.cohortCode} · ${activeBundle.courseTitle}): ${
          shareModal.shareUrl
        }`
      )}`
    : null;

  return (
    <div className="pt-1 sm:pt-2 space-y-3.5 animate-reveal">
      <style>{`
        @media print {
          @page {
            size: landscape;
            margin: 12mm;
          }
          body {
            background: #ffffff !important;
            color: #090b0f !important;
          }
        }
      `}</style>

      {/* Cabecera de contexto y selector de cohorte */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 print:hidden">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 text-[11px] font-semibold text-[var(--nexus-ink)] mb-1 shadow-xs">
            <BookOpen className="w-3.5 h-3.5 text-amber-600" strokeWidth={1.75} />
            <span>Gestión académica</span>
          </div>
          <h1 className="font-serif text-lg sm:text-xl text-[var(--nexus-ink)] tracking-tight">
            Aula y planillas académicas
          </h1>
          <p className="text-xs text-[var(--nexus-ink)]/70 mt-0.5">
            Registra calificaciones en escala 01–20, controla la asistencia por
            cohorte, consolida la boleta oficial y cierra el acta.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {bundles.map((b) => (
            <button
              key={b.cohortId}
              type="button"
              onClick={() => {
                setSelectedCohortId(b.cohortId);
                setFeedback(null);
              }}
              className={`py-1 px-2.5 min-h-10 sm:min-h-0 rounded-full text-xs font-mono transition cursor-pointer border ${
                b.cohortId === activeBundle.cohortId
                  ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] font-bold border-[var(--nexus-ink)] shadow-sm'
                  : 'bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)]/70 border-[var(--nexus-ink)]/10 hover:border-[var(--nexus-ink)]/25 hover:text-[var(--nexus-ink)]'
              }`}
            >
              {b.cohortCode} ({b.audit.totalWeightPct}%)
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-2xl border text-xs font-medium flex items-center gap-2 print:hidden ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-600/25 text-emerald-700'
              : 'bg-red-500/10 border-red-600/25 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Tarjeta resumen de la cohorte activa */}
      <div className="card-glass rounded-2xl p-3 sm:p-3.5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-2.5 print:hidden">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-md bg-[var(--nexus-ink)] text-[11px] font-mono font-bold text-[var(--nexus-surface)]">
              {activeBundle.cohortCode}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[var(--nexus-ink)]/10 text-[11px] font-medium text-[var(--nexus-ink)]/80">
              {COHORT_STATUS_LABELS[activeBundle.cohortStatus] ??
                activeBundle.cohortStatus}
            </span>
            <span className="text-xs text-[var(--nexus-ink)]/70">
              {activeBundle.scheduleLabel} · Mínima:{' '}
              <strong className="text-[var(--nexus-ink)]">
                {formatVenezuelanGrade(minPassingVe20)} / 20
              </strong>{' '}
              · Asistencia:{' '}
              <strong className="text-[var(--nexus-ink)]">
                {activeBundle.minAttendancePct}%
              </strong>
            </span>
          </div>
          <h2 className="text-sm sm:text-base font-bold text-[var(--nexus-ink)]">
            {activeBundle.courseTitle}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-between lg:justify-end pt-2 lg:pt-0 border-t lg:border-t-0 border-[var(--nexus-ink)]/10 print:hidden">
          {gradeCalc.isWeightInvariantValid ? (
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-600/25 text-emerald-700 text-xs font-mono font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Evaluaciones: {gradeCalc.totalConfiguredWeightPct.toFixed(2)}%
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-700 text-xs font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              Evaluaciones: {gradeCalc.totalConfiguredWeightPct.toFixed(2)}% (requiere 100%)
            </span>
          )}

          {canCloseAndRectify && (
            <button
              type="button"
              disabled={
                isPending || isActaClosed || !activeBundle.audit.canCloseActa
              }
              onClick={handleCloseActa}
              className={`px-4 py-1.5 min-h-10 sm:min-h-0 rounded-full text-xs font-bold flex items-center gap-1.5 transition ${
                isActaClosed
                  ? 'bg-amber-500 text-white cursor-default shadow-sm'
                  : !activeBundle.audit.canCloseActa || isPending
                    ? 'bg-[var(--nexus-ink)]/10 text-[var(--nexus-ink)]/45 cursor-not-allowed'
                    : 'btn-obsidian cursor-pointer'
              }`}
            >
              <Lock className="w-3.5 h-3.5" strokeWidth={2} />
              <span>{isActaClosed ? 'Acta cerrada' : 'Cerrar acta de notas'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Pestañas principales del workspace */}
      <div
        role="tablist"
        aria-label="Vistas del módulo académico"
        className="flex flex-wrap items-center gap-1 rounded-xl border border-[var(--nexus-ink)]/10 bg-[var(--nexus-surface)]/80 p-1 w-fit print:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'planilla_notas'}
          onClick={() => setActiveTab('planilla_notas')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 min-h-10 sm:min-h-0 text-xs font-semibold transition cursor-pointer ${
            activeTab === 'planilla_notas'
              ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] shadow-xs'
              : 'text-[var(--nexus-ink)]/70 hover:text-[var(--nexus-ink)] hover:bg-[var(--nexus-ink)]/5'
          }`}
        >
          <FileSpreadsheet className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Planilla Notas</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'matriz_asistencia'}
          onClick={() => setActiveTab('matriz_asistencia')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 min-h-10 sm:min-h-0 text-xs font-semibold transition cursor-pointer ${
            activeTab === 'matriz_asistencia'
              ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] shadow-xs'
              : 'text-[var(--nexus-ink)]/70 hover:text-[var(--nexus-ink)] hover:bg-[var(--nexus-ink)]/5'
          }`}
        >
          <CalendarCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Matriz Asistencia</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'configuracion_actas'}
          onClick={() => setActiveTab('configuracion_actas')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 min-h-10 sm:min-h-0 text-xs font-semibold transition cursor-pointer ${
            activeTab === 'configuracion_actas'
              ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] shadow-xs'
              : 'text-[var(--nexus-ink)]/70 hover:text-[var(--nexus-ink)] hover:bg-[var(--nexus-ink)]/5'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Configuración y Actas</span>
        </button>

        {canManageAcademic && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'boleta_pdf'}
            onClick={() => setActiveTab('boleta_pdf')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 min-h-10 sm:min-h-0 text-xs font-semibold transition cursor-pointer ${
              activeTab === 'boleta_pdf'
                ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] shadow-xs'
                : 'text-[var(--nexus-ink)]/70 hover:text-[var(--nexus-ink)] hover:bg-[var(--nexus-ink)]/5'
            }`}
          >
            <Printer className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Boleta PDF</span>
          </button>
        )}
      </div>

      {/* Vista 1: Planilla Notas (Excel-style) */}
      {activeTab === 'planilla_notas' && (
        <div className="space-y-3">
          {canManageAcademic &&
            !isActaClosed &&
            activeBundle.evaluationItems.length === 0 && (
              <div className="card-glass rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs print:hidden">
                <span className="text-[var(--nexus-ink)]/80">
                  Esta cohorte aún no tiene rubros de evaluación configurados
                  para calificar en la planilla.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    resetNewEvaluationForm();
                    setActiveTab('configuracion_actas');
                    setShowNewItemForm(true);
                  }}
                  className="btn-obsidian px-3.5 py-1.5 min-h-10 sm:min-h-0 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Configurar evaluaciones
                </button>
              </div>
            )}

          <NexusDataGrid
            title={`Planilla de Notas — ${activeBundle.cohortCode}`}
            subtitle={`Escala venezolana 01–20 · Mínima aprobatoria: ${formatVenezuelanGrade(
              minPassingVe20
            )} / 20`}
            primaryColumnLabel="Estudiante"
            summaryColumnLabel="Definitiva"
            columns={gradeColumns}
            rows={gradeRows}
            feedbackMap={feedbackMap}
            readOnly={!canManageAcademic || isActaClosed}
            emptyTitle="Sin estudiantes o evaluaciones para mostrar"
            emptyDescription="Cuando la cohorte tenga estudiantes inscritos y rubros configurados podrás editar las calificaciones en escala 01–20 directamente aquí."
            exportFilename={`planilla-notas-${activeBundle.cohortCode.toLowerCase()}`}
            exportSheetName="Planilla Notas"
            onSaveBatch={
              canManageAcademic && !isActaClosed
                ? handleSaveGradeGridBatch
                : undefined
            }
            onAddFeedback={
              canManageAcademic ? handleAddGridCellFeedback : undefined
            }
            onShare={
              canManageAcademic
                ? () => handleOpenShareModal('planilla_notas')
                : undefined
            }
            onPrintPdf={handlePrintGrid}
          />
        </div>
      )}

      {/* Vista 2: Matriz Asistencia */}
      {activeTab === 'matriz_asistencia' && (
        <div className="space-y-3">
          {canManageAcademic &&
            !isActaClosed &&
            activeBundle.sessions.length === 0 && (
              <div className="card-glass rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs print:hidden">
                <span className="text-[var(--nexus-ink)]/80">
                  Aún no hay clases programadas en esta sección para tomar
                  asistencia en la matriz.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('configuracion_actas');
                    setShowNewSessionForm(true);
                  }}
                  className="btn-obsidian px-3.5 py-1.5 min-h-10 sm:min-h-0 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Programar primera clase
                </button>
              </div>
            )}

          <NexusDataGrid
            title={`Matriz de Asistencia — ${activeBundle.cohortCode}`}
            subtitle={`P = Presente · T = Tarde · A = Ausente · J = Justificada · Mínima: ${activeBundle.minAttendancePct}%`}
            primaryColumnLabel="Estudiante"
            summaryColumnLabel="% Asistencia"
            columns={attendanceColumns}
            rows={attendanceRows}
            feedbackMap={feedbackMap}
            readOnly={!canManageAcademic || isActaClosed}
            emptyTitle="Sin clases o estudiantes registrados"
            emptyDescription="Programa sesiones de clase en Configuración y Actas para registrar la asistencia por lote desde esta matriz."
            exportFilename={`matriz-asistencia-${activeBundle.cohortCode.toLowerCase()}`}
            exportSheetName="Matriz Asistencia"
            onSaveBatch={
              canManageAcademic && !isActaClosed
                ? handleSaveAttendanceGridBatch
                : undefined
            }
            onAddFeedback={
              canManageAcademic ? handleAddGridCellFeedback : undefined
            }
            onShare={
              canManageAcademic
                ? () => handleOpenShareModal('planilla_asistencia')
                : undefined
            }
            onPrintPdf={handlePrintGrid}
          />
        </div>
      )}

      {/* Vista 3: Configuración y Actas (todas las herramientas detalladas existentes) */}
      {activeTab === 'configuracion_actas' && (
        <div className="space-y-3.5">
          {/* Selector de Estudiante */}
          <div className="card-glass rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-xs text-[var(--nexus-ink)]/70">
              <Users className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="font-semibold text-[var(--nexus-ink)]">
                {currentUserRole === 'student'
                  ? 'Mi récord académico:'
                  : `Estudiante (${activeBundle.enrollments.length} inscritos):`}
              </span>
              {activeEnrollment ? (
                <span className="font-mono text-[var(--nexus-ink)]">
                  {activeEnrollment.fullName}
                  {activeEnrollment.email ? ` (${activeEnrollment.email})` : ''}
                </span>
              ) : (
                <span className="text-[var(--nexus-ink)]/70">
                  Aún no hay estudiantes inscritos en esta sección.
                </span>
              )}
            </div>

            {canManageAcademic && visibleEnrollments.length > 0 && (
              <select
                aria-label="Seleccionar estudiante"
                value={activeEnrollmentId}
                onChange={(e) =>
                  setSelectedEnrollmentByCohort((prev) => ({
                    ...prev,
                    [activeBundle.cohortId]: e.target.value,
                  }))
                }
                className="min-h-10 sm:min-h-0 px-3 py-1.5 rounded-xl bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-xs font-medium text-[var(--nexus-ink)] focus:outline-none focus:border-[var(--nexus-ink)]"
              >
                {visibleEnrollments.map((enr) => (
                  <option key={enr.enrollmentId} value={enr.enrollmentId}>
                    {enr.fullName} —{' '}
                    {formatVenezuelanGrade(
                      normalizeBase100ToVe20(enr.finalGrade)
                    )}
                    /20 ({enr.attendancePct.toFixed(0)}%)
                  </option>
                ))}
              </select>
            )}
          </div>

          {isActaClosed && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-2.5 text-xs text-[var(--nexus-ink)]">
              <div className="flex items-start gap-2.5">
                <FileWarning
                  className="w-4 h-4 shrink-0 mt-0.5 text-amber-600"
                  strokeWidth={2}
                />
                <div>
                  <p className="font-bold text-amber-700">Acta cerrada</p>
                  <p className="mt-0.5 text-xs text-[var(--nexus-ink)]/80">
                    Las calificaciones y asistencias quedaron bloqueadas contra
                    edición directa. Cualquier modificación posterior requiere
                    una rectificación de nota aprobada por Coordinación.
                  </p>
                </div>
              </div>

              {canCloseAndRectify && studentSubmissionsForRectify.length > 0 && (
                <form
                  onSubmit={handleRectifyGrade}
                  className="pt-2.5 border-t border-amber-500/25 grid grid-cols-1 sm:grid-cols-4 gap-2 items-end"
                >
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--nexus-ink)]/80 mb-1">
                      Evaluación a rectificar
                    </label>
                    <select
                      required
                      value={rectifySubmissionId}
                      onChange={(e) => setRectifySubmissionId(e.target.value)}
                      className="w-full min-h-10 sm:min-h-0 px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-amber-500/35 text-xs text-[var(--nexus-ink)]"
                    >
                      <option value="">Seleccionar...</option>
                      {studentSubmissionsForRectify.map((sub) => {
                        const ev = activeBundle.evaluationItems.find(
                          (i) => i.id === sub.evaluationId
                        );
                        return (
                          <option key={sub.id} value={sub.id}>
                            {ev?.title ?? 'Evaluación'} (Actual: {sub.score}/100)
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--nexus-ink)]/80 mb-1">
                      Nueva nota (0-100)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      required
                      value={rectifyNewScore}
                      onChange={(e) => setRectifyNewScore(e.target.value)}
                      className="w-full min-h-10 sm:min-h-0 px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-amber-500/35 text-xs text-[var(--nexus-ink)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--nexus-ink)]/80 mb-1">
                      Justificación (mínimo 10 caracteres)
                    </label>
                    <input
                      type="text"
                      minLength={10}
                      required
                      placeholder="Ej. Corrección tras revisión de examen"
                      value={rectifyReason}
                      onChange={(e) => setRectifyReason(e.target.value)}
                      className="w-full min-h-10 sm:min-h-0 px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-amber-500/35 text-xs text-[var(--nexus-ink)]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="min-h-10 sm:min-h-0 px-4 py-1.5 rounded-lg bg-[var(--nexus-ink)] text-[var(--nexus-surface)] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <FileEdit className="w-3.5 h-3.5" />
                    Rectificar nota
                  </button>
                </form>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 @3xl/workspace:grid-cols-12 gap-3.5">
            {/* Panel Izquierdo: Evaluaciones */}
            <div className="@3xl/workspace:col-span-7 card-glass rounded-2xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between border-b border-[var(--nexus-ink)]/10 pb-2.5 gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--nexus-ink)] flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-amber-600" />
                    <span>
                      Evaluaciones ({activeBundle.evaluationItems.length})
                    </span>
                  </h3>
                  <p className="text-xs text-[var(--nexus-ink)]/70">
                    {canManageAcademic
                      ? 'Configura rubros que sumen 100% o ajusta calificaciones individuales'
                      : 'Desglose ponderado de tus calificaciones registradas'}
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  {canManageAcademic && !isActaClosed && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextOpen = !showNewItemForm;
                        resetNewEvaluationForm();
                        setShowNewItemForm(nextOpen);
                      }}
                      className="min-h-10 sm:min-h-0 px-3 py-1.5 rounded-full bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[11px] font-bold text-[var(--nexus-ink)] inline-flex items-center gap-1 hover:border-[var(--nexus-ink)]/35 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Nueva evaluación
                    </button>
                  )}
                  {visibleEnrollments.length > 0 && (
                    <div className="text-right">
                      <span className="text-[10px] text-[var(--nexus-ink)]/70 block">
                        Nota final ponderada
                      </span>
                      <span className="text-lg sm:text-xl font-bold text-[var(--nexus-ink)] font-mono whitespace-nowrap">
                        {formatVenezuelanGrade(
                          normalizeBase100ToVe20(gradeCalc.finalGrade)
                        )}{' '}
                        <span className="text-xs text-[var(--nexus-ink)]/70">
                          / 20 ({gradeCalc.finalGrade.toFixed(1)}%)
                        </span>
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {showNewItemForm && canManageAcademic && !isActaClosed && (
                <form
                  onSubmit={handleCreateEvaluationItem}
                  className="p-3 rounded-xl bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 grid grid-cols-1 sm:grid-cols-4 gap-2 items-end text-xs"
                >
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="new-eval-title"
                      className="block text-[11px] font-semibold text-[var(--nexus-ink)]/70 mb-1"
                    >
                      Título de la evaluación
                    </label>
                    <input
                      id="new-eval-title"
                      type="text"
                      required
                      minLength={2}
                      value={newItemTitle}
                      onChange={(e) => setNewItemTitle(e.target.value)}
                      placeholder="Ej. Taller Práctico"
                      className="w-full min-h-10 sm:min-h-0 px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-eval-type"
                      className="block text-[11px] font-semibold text-[var(--nexus-ink)]/70 mb-1"
                    >
                      Tipo
                    </label>
                    <select
                      id="new-eval-type"
                      name="evaluationType"
                      value={newItemType}
                      onChange={(e) =>
                        setNewItemType(e.target.value as EvaluationType)
                      }
                      className="w-full min-h-10 sm:min-h-0 px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]"
                    >
                      {EVALUATION_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="new-eval-weight"
                      className="block text-[11px] font-semibold text-[var(--nexus-ink)]/70 mb-1"
                    >
                      Porcentaje (%)
                    </label>
                    <input
                      id="new-eval-weight"
                      type="number"
                      min={1}
                      max={100}
                      step="0.01"
                      required
                      value={newItemWeight}
                      onChange={(e) => setNewItemWeight(e.target.value)}
                      className="w-full min-h-10 sm:min-h-0 px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="new-eval-due"
                      className="block text-[11px] font-semibold text-[var(--nexus-ink)]/70 mb-1"
                    >
                      Fecha límite
                    </label>
                    <input
                      id="new-eval-due"
                      type="date"
                      required
                      value={newItemDueDate}
                      onChange={(e) => setNewItemDueDate(e.target.value)}
                      className="w-full min-h-10 sm:min-h-0 px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]"
                    />
                  </div>
                  <div className="sm:col-span-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        resetNewEvaluationForm();
                        setShowNewItemForm(false);
                      }}
                      className="min-h-10 sm:min-h-0 px-3 py-1.5 rounded-lg border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]/70 hover:text-[var(--nexus-ink)] font-semibold cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={isPending}
                      className="btn-obsidian min-h-10 sm:min-h-0 px-3.5 py-1.5 rounded-lg font-bold cursor-pointer disabled:opacity-50"
                    >
                      Crear evaluación
                    </button>
                  </div>
                </form>
              )}

              {activeBundle.evaluationItems.length === 0 ? (
                <p className="text-xs text-[var(--nexus-ink)]/70 py-3">
                  Esta sección aún no tiene evaluaciones configuradas.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {activeBundle.evaluationItems.map((item) => {
                    const currentScore = scoresByItem[item.id] ?? 0;
                    const ve20Score = normalizeBase100ToVe20(currentScore);
                    const pointsContribution = Number(
                      ((currentScore * item.weightPct) / 100).toFixed(2)
                    );
                    const displayedType = evalTypeDrafts[item.id] ?? item.type;
                    const isUpdatingType = updatingEvalTypeId === item.id;

                    return (
                      <div
                        key={item.id}
                        className="p-2.5 sm:p-3 rounded-xl bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 space-y-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {canManageAcademic && !isActaClosed ? (
                                <select
                                  aria-label={`Tipo de evaluación para ${item.title}`}
                                  disabled={isUpdatingType || isPending}
                                  value={displayedType}
                                  onChange={(e) =>
                                    handleUpdateEvaluationType(
                                      item.id,
                                      e.target.value as EvaluationType,
                                      displayedType
                                    )
                                  }
                                  className="px-1.5 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-[10px] font-mono uppercase text-amber-700 font-semibold cursor-pointer focus:outline-none focus:border-amber-600 disabled:opacity-50"
                                >
                                  {EVALUATION_TYPE_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className="text-[10px] font-mono uppercase text-amber-600 font-semibold">
                                  {EVALUATION_TYPE_LABELS[displayedType]}
                                </span>
                              )}
                              <span className="text-[10px] font-mono text-[var(--nexus-ink)]/65">
                                · {item.weightPct.toFixed(1)}%
                              </span>
                            </div>
                            <h4 className="text-xs font-bold text-[var(--nexus-ink)] truncate">
                              {item.title}
                            </h4>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-sm font-bold text-[var(--nexus-ink)] font-mono">
                              {ve20Score.toFixed(1)} / 20
                            </span>
                            <span className="text-[10px] text-emerald-700 font-mono font-semibold block">
                              {currentScore.toFixed(1)}% · +
                              {pointsContribution.toFixed(2)}
                            </span>
                          </div>
                        </div>

                        {canManageAcademic && activeEnrollmentId && (
                          <div className="flex items-center gap-2 pt-0.5">
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={0.5}
                              disabled={isActaClosed || isPending}
                              value={currentScore}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setScoreDrafts((prev) => ({
                                  ...prev,
                                  [`${activeEnrollmentId}:${item.id}`]: val,
                                }));
                              }}
                              className="w-full accent-[var(--nexus-ink)] cursor-pointer disabled:opacity-40"
                            />
                            <button
                              type="button"
                              disabled={isActaClosed || isPending}
                              onClick={() => handleSaveGrade(item.id)}
                              className="min-h-10 sm:min-h-0 px-2.5 py-1 rounded-lg bg-[var(--nexus-ink)] text-[var(--nexus-surface)] font-bold text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-40"
                            >
                              <Save className="w-3 h-3" />
                              Guardar
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Panel Derecho: Control de Asistencia y Justificaciones */}
            <div className="@3xl/workspace:col-span-5 card-glass rounded-2xl p-3.5 flex flex-col justify-between space-y-3">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between border-b border-[var(--nexus-ink)]/10 pb-2.5 gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--nexus-ink)] flex items-center gap-1.5">
                      <CalendarCheck className="w-4 h-4 text-amber-600" />
                      <span>Sesiones y justificaciones</span>
                    </h3>
                    <p className="text-xs text-[var(--nexus-ink)]/70">
                      P = Presente · J = Justificada · T = Tarde · A = Ausente
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    {canManageAcademic && !isActaClosed && (
                      <button
                        type="button"
                        onClick={() => setShowNewSessionForm((v) => !v)}
                        className="min-h-10 sm:min-h-0 px-3 py-1.5 rounded-full bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[11px] font-bold text-[var(--nexus-ink)] inline-flex items-center gap-1 hover:border-[var(--nexus-ink)]/35 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Nueva clase
                      </button>
                    )}
                    {visibleEnrollments.length > 0 && (
                      <div className="text-right">
                        <span className="text-[10px] text-[var(--nexus-ink)]/70 block">
                          Asistencia
                        </span>
                        <span className="text-lg sm:text-xl font-bold text-[var(--nexus-ink)] font-mono">
                          {attendanceCalc.currentAttendancePct.toFixed(0)}%
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {showNewSessionForm && canManageAcademic && !isActaClosed && (
                  <form
                    onSubmit={handleCreateSession}
                    className="p-3 rounded-xl bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 space-y-2 text-xs"
                  >
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--nexus-ink)]/70 mb-1">
                        Título de la clase #{activeBundle.sessions.length + 1}
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        value={newSessionTitle}
                        onChange={(e) => setNewSessionTitle(e.target.value)}
                        placeholder="Ej. Introducción al módulo"
                        className="w-full min-h-10 sm:min-h-0 px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--nexus-ink)]/70 mb-1">
                          Fecha
                        </label>
                        <input
                          type="date"
                          required
                          value={newSessionDate}
                          onChange={(e) => setNewSessionDate(e.target.value)}
                          className="w-full min-h-10 sm:min-h-0 px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--nexus-ink)]/70 mb-1">
                          Sala o enlace (opcional)
                        </label>
                        <input
                          type="text"
                          value={newSessionUrl}
                          onChange={(e) => setNewSessionUrl(e.target.value)}
                          placeholder="https://..."
                          className="w-full min-h-10 sm:min-h-0 px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowNewSessionForm(false)}
                        className="min-h-10 sm:min-h-0 px-3 py-1.5 rounded-lg border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]/70 hover:text-[var(--nexus-ink)] font-semibold cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={isPending}
                        className="btn-obsidian min-h-10 sm:min-h-0 px-3.5 py-1.5 rounded-lg font-bold cursor-pointer disabled:opacity-50"
                      >
                        Programar clase
                      </button>
                    </div>
                  </form>
                )}

                {activeBundle.sessions.length === 0 ? (
                  <p className="text-xs text-[var(--nexus-ink)]/70 py-3">
                    Esta sección aún no tiene clases programadas.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {activeBundle.sessions.map((ses) => {
                      const currentStatus = attendanceBySession[ses.id];
                      return (
                        <div
                          key={ses.id}
                          className="p-2.5 rounded-xl bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="text-[10px] font-mono text-[var(--nexus-ink)]/70 flex items-center gap-1">
                              <Video className="w-3 h-3" />
                              Clase #{ses.sessionNumber}
                            </span>
                            <p className="text-xs font-semibold text-[var(--nexus-ink)] truncate">
                              {ses.title}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {(
                              [
                                { key: 'present', label: 'P', title: 'Presente' },
                                {
                                  key: 'excused',
                                  label: 'J',
                                  title: 'Justificada',
                                },
                                { key: 'late', label: 'T', title: 'Tarde' },
                                { key: 'absent', label: 'A', title: 'Ausente' },
                              ] as const
                            ).map((btn) => (
                              <button
                                key={btn.key}
                                type="button"
                                title={btn.title}
                                aria-label={btn.title}
                                disabled={
                                  !canManageAcademic ||
                                  !activeEnrollmentId ||
                                  isActaClosed ||
                                  isPending
                                }
                                onClick={() =>
                                  handleRecordAttendance(ses.id, btn.key)
                                }
                                className={`min-h-10 min-w-9 sm:min-h-7 sm:min-w-7 rounded-lg font-mono text-[11px] font-bold transition cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                                  currentStatus === btn.key
                                    ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] shadow-xs'
                                    : 'bg-[var(--nexus-ink)]/[0.06] text-[var(--nexus-ink)]/70 hover:text-[var(--nexus-ink)] border border-[var(--nexus-ink)]/10'
                                }`}
                              >
                                {btn.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {visibleEnrollments.length === 0 ? (
                <div className="p-3 rounded-xl bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 text-xs text-[var(--nexus-ink)]/70 flex items-center gap-2">
                  <Users className="w-4 h-4 text-[var(--nexus-ink)]/60 shrink-0" />
                  <span>Sin estudiantes inscritos aún</span>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--nexus-ink)]/70">
                      Estado de asistencia:
                    </span>
                    <span
                      className={`font-semibold ${
                        attendanceCalc.riskLevel === 'normal'
                          ? 'text-emerald-700'
                          : attendanceCalc.riskLevel === 'warning'
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }`}
                    >
                      {RISK_LEVEL_LABELS[attendanceCalc.riskLevel] ??
                        'Asistencia crítica'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1.5 border-t border-[var(--nexus-ink)]/10">
                    <span className="text-[var(--nexus-ink)] font-semibold">
                      Resultado final (nota y asistencia):
                    </span>
                    {finalVerdict === 'completed' ? (
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                        <ShieldCheck className="w-4 h-4" />
                        Aprobado
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-bold text-red-700">
                        <AlertTriangle className="w-4 h-4" />
                        {finalVerdict === 'failed_attendance'
                          ? 'Reprobado por inasistencia'
                          : 'Reprobado por calificación'}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Vista 4: Boleta Consolidada por Sección / Cohorte (PDF & Excel) */}
      {activeTab === 'boleta_pdf' && canManageAcademic && (
        <SectionBoletaConsolidatedView
          scopes={effectiveBoletaScopes}
          lapsos={boletaScopes.lapsos}
          institutionSettings={institutionSettings}
          defaultCohortId={activeBundle.cohortId}
        />
      )}

      {/* Modal compacto de enlace compartido (/s/[token]) */}
      {shareModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Compartir planilla académica"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs print:hidden"
        >
          <div className="card-glass w-full max-w-md rounded-3xl border border-[var(--nexus-ink)]/15 bg-[var(--nexus-surface)] p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--nexus-ink)]/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--nexus-ink)] text-[var(--nexus-surface)]">
                  <Share2 className="h-4 w-4" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[var(--nexus-ink)]">
                    Compartir{' '}
                    {shareModal.resourceType === 'planilla_notas'
                      ? 'Planilla de Notas'
                      : 'Matriz de Asistencia'}
                  </h3>
                  <p className="text-[11px] text-[var(--nexus-ink)]/65">
                    {activeBundle.cohortCode} · Vigencia 14 días
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShareModal(null)}
                aria-label="Cerrar modal de compartir"
                className="rounded-lg p-1.5 text-[var(--nexus-ink)]/60 hover:bg-[var(--nexus-ink)]/10 hover:text-[var(--nexus-ink)] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="space-y-2">
              <span className="block text-[11px] font-semibold text-[var(--nexus-ink)]/75">
                Permiso del enlace
              </span>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--nexus-ink)]/12 bg-[var(--nexus-bg)] p-1">
                <button
                  type="button"
                  disabled={shareModal.isLoading}
                  onClick={() =>
                    handleOpenShareModal(shareModal.resourceType, 'read')
                  }
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                    shareModal.scope === 'read'
                      ? 'bg-[var(--nexus-surface)] text-[var(--nexus-ink)] shadow-xs'
                      : 'text-[var(--nexus-ink)]/65 hover:text-[var(--nexus-ink)]'
                  }`}
                >
                  Solo lectura
                </button>
                <button
                  type="button"
                  disabled={shareModal.isLoading}
                  onClick={() =>
                    handleOpenShareModal(shareModal.resourceType, 'feedback')
                  }
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                    shareModal.scope === 'feedback'
                      ? 'bg-[var(--nexus-surface)] text-[var(--nexus-ink)] shadow-xs'
                      : 'text-[var(--nexus-ink)]/65 hover:text-[var(--nexus-ink)]'
                  }`}
                >
                  Lectura y notas
                </button>
              </div>
            </div>

            {shareModal.isLoading ? (
              <div className="rounded-2xl border border-[var(--nexus-ink)]/10 bg-[var(--nexus-bg)]/60 px-4 py-5 text-center text-xs text-[var(--nexus-ink)]/70">
                Generando enlace cifrado...
              </div>
            ) : shareModal.error ? (
              <div className="rounded-2xl border border-red-600/25 bg-red-500/10 p-3.5 text-xs text-red-700 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{shareModal.error}</span>
              </div>
            ) : shareModal.shareUrl ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="nexus-share-url"
                    className="block text-[11px] font-semibold text-[var(--nexus-ink)]/75"
                  >
                    Enlace público verificable
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="nexus-share-url"
                      type="text"
                      readOnly
                      value={shareModal.shareUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="w-full rounded-xl border border-[var(--nexus-ink)]/15 bg-[var(--nexus-bg)]/70 px-3 py-2 font-mono text-[11px] text-[var(--nexus-ink)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleCopyShareUrl}
                      className="btn-obsidian inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
                    >
                      {shareModal.copied ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>
                  {shareModal.expiresAt && (
                    <p className="text-[11px] text-[var(--nexus-ink)]/60">
                      Válido hasta{' '}
                      {new Intl.DateTimeFormat('es-VE', {
                        dateStyle: 'medium',
                      }).format(new Date(shareModal.expiresAt))}
                      .
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--nexus-ink)]/10">
                  {whatsappShareHref && (
                    <a
                      href={whatsappShareHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-glass inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[var(--nexus-ink)]"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-amber-600" />
                      <span>Enviar por WhatsApp</span>
                      <ExternalLink className="h-3 w-3 opacity-60" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setShareModal(null)}
                    className="btn-glass rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ml-auto"
                  >
                    Listo
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
