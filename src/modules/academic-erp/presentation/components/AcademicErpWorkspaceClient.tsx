'use client';

import React, { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  FileEdit,
  FileWarning,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  Sliders,
  Users,
  Video,
} from 'lucide-react';
import type { AppRole } from '@/modules/iam';
import type { AttendanceStatus, EvaluationType } from '../../domain/entities';
import {
  calculateWeightedGrade,
  determineFinalEnrollmentVerdict,
  evaluateStudentAttendanceAndRisk,
} from '../../domain/rules';
import type { CohortErpFullBundle } from '../../infrastructure/queries';
import {
  closeCohortGradebookAction,
  createClassSessionAction,
  createEvaluationItemAction,
  gradeSubmissionAction,
  recordAttendanceAction,
  rectifyGradeAction,
} from '../actions';

import type { RiskLevel } from '@/shared/types/database.types';

const EVALUATION_TYPE_LABELS: Record<EvaluationType, string> = {
  assignment: 'Tarea',
  exam: 'Examen',
  quiz: 'Quiz',
  project: 'Proyecto',
  participation: 'Participación',
};

const COHORT_STATUS_LABELS: Record<string, string> = {
  open: 'Abierta',
  active: 'En curso',
  in_progress: 'En curso',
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

interface AcademicErpWorkspaceClientProps {
  bundles: CohortErpFullBundle[];
  currentUserRole: AppRole;
  currentUserId: string;
}

export function AcademicErpWorkspaceClient({
  bundles,
  currentUserRole,
  currentUserId,
}: AcademicErpWorkspaceClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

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

  const activeEnrollment = useMemo(() => {
    if (!activeBundle) return undefined;
    if (currentUserRole === 'student') {
      return (
        activeBundle.enrollments.find((e) => e.studentId === currentUserId) ??
        activeBundle.enrollments[0]
      );
    }
    const chosenId = selectedEnrollmentByCohort[activeBundle.cohortId];
    return (
      activeBundle.enrollments.find((e) => e.enrollmentId === chosenId) ??
      activeBundle.enrollments[0]
    );
  }, [activeBundle, currentUserRole, currentUserId, selectedEnrollmentByCohort]);

  const activeEnrollmentId = activeEnrollment?.enrollmentId ?? '';
  const isActaClosed = activeBundle?.cohortStatus === 'closed';

  // Borradores locales de calificación por `${enrollmentId}:${evaluationId}`
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, number>>({});
  // Borradores locales optimistas de asistencia por `${enrollmentId}:${sessionId}`
  const [attendanceDrafts, setAttendanceDrafts] = useState<
    Record<string, AttendanceStatus>
  >({});

  // Formularios de creación rápida (Sesión / Rubro) y Rectificación
  const [showNewItemForm, setShowNewItemForm] = useState(false);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemType, setNewItemType] = useState<EvaluationType>('assignment');
  const [newItemWeight, setNewItemWeight] = useState('25');
  const [newItemDueDate, setNewItemDueDate] = useState(() =>
    new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)
  );

  const [showNewSessionForm, setShowNewSessionForm] = useState(false);
  const [newSessionTitle, setNewSessionTitle] = useState('');
  const [newSessionDate, setNewSessionDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [newSessionUrl, setNewSessionUrl] = useState('');

  const [rectifySubmissionId, setRectifySubmissionId] = useState('');
  const [rectifyNewScore, setRectifyNewScore] = useState('');
  const [rectifyReason, setRectifyReason] = useState('');

  const scoresByItem = useMemo(() => {
    const map: Record<string, number> = {};
    if (!activeBundle || !activeEnrollmentId) return map;

    for (const item of activeBundle.evaluationItems) {
      const draftKey = `${activeEnrollmentId}:${item.id}`;
      if (draftKey in scoreDrafts) {
        map[item.id] = scoreDrafts[draftKey];
        continue;
      }
      const sub = activeBundle.submissions.find(
        (s) =>
          s.evaluationId === item.id && s.enrollmentId === activeEnrollmentId
      );
      map[item.id] = sub?.score ?? 0;
    }
    return map;
  }, [activeBundle, activeEnrollmentId, scoreDrafts]);

  const attendanceBySession = useMemo(() => {
    const map: Record<string, AttendanceStatus | undefined> = {};
    if (!activeBundle || !activeEnrollmentId) return map;

    for (const ses of activeBundle.sessions) {
      const draftKey = `${activeEnrollmentId}:${ses.id}`;
      if (draftKey in attendanceDrafts) {
        map[ses.id] = attendanceDrafts[draftKey];
        continue;
      }
      const rec = activeBundle.attendanceRecords.find(
        (r) => r.sessionId === ses.id && r.enrollmentId === activeEnrollmentId
      );
      map[ses.id] = rec?.status;
    }
    return map;
  }, [activeBundle, activeEnrollmentId, attendanceDrafts]);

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

  if (!activeBundle) {
    return (
      <div className="pt-4 sm:pt-6 animate-reveal">
        <div className="card-glass rounded-3xl p-8 sm:p-12 text-center space-y-4 max-w-2xl mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-[var(--nexus-ink)] text-[var(--nexus-surface)] flex items-center justify-center mx-auto shadow-sm">
            <BookOpen className="w-5 h-5" strokeWidth={1.75} />
          </div>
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
      setNewItemTitle('');
      setShowNewItemForm(false);
      setFeedback({
        type: 'success',
        message: res.message ?? 'Evaluación creada.',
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

  return (
    <div className="pt-2 sm:pt-3 space-y-7 animate-reveal">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 text-[11px] font-semibold text-[var(--nexus-ink)] mb-2 shadow-xs">
            <BookOpen className="w-3.5 h-3.5 text-amber-600" strokeWidth={1.75} />
            <span>Gestión académica</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl text-[var(--nexus-ink)] tracking-tight">
            Aula y calificaciones
          </h1>
          <p className="text-xs text-[var(--nexus-ink)]/70 mt-0.5">
            Configura las evaluaciones hasta sumar 100%, registra la asistencia de cada clase y
            cierra el acta de notas de la sección.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {bundles.map((b) => (
            <button
              key={b.cohortId}
              type="button"
              onClick={() => {
                setSelectedCohortId(b.cohortId);
                setFeedback(null);
              }}
              className={`px-3.5 py-2 rounded-full text-xs font-mono transition cursor-pointer border ${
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
          className={`p-3.5 rounded-2xl border text-xs font-medium flex items-center gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-600/25 text-emerald-600'
              : 'bg-red-500/10 border-red-600/25 text-red-600'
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

      <div className="card-glass rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-[var(--nexus-ink)] text-xs font-mono font-bold text-[var(--nexus-surface)]">
              {activeBundle.cohortCode}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[var(--nexus-ink)]/10 text-[11px] font-medium text-[var(--nexus-ink)]/80">
              {COHORT_STATUS_LABELS[activeBundle.cohortStatus] ?? activeBundle.cohortStatus}
            </span>
            <span className="text-xs text-[var(--nexus-ink)]/70">
              {activeBundle.scheduleLabel} · Nota mínima aprobatoria:{' '}
              <strong className="text-[var(--nexus-ink)]">
                {activeBundle.minPassingGrade} pts
              </strong>{' '}
              · Asistencia mínima:{' '}
              <strong className="text-[var(--nexus-ink)]">
                {activeBundle.minAttendancePct}%
              </strong>
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-[var(--nexus-ink)]">
            {activeBundle.courseTitle}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-between lg:justify-end pt-3 lg:pt-0 border-t lg:border-t-0 border-[var(--nexus-ink)]/10">
          {gradeCalc.isWeightInvariantValid ? (
            <span className="px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-600/25 text-emerald-600 text-xs font-mono font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Suma de evaluaciones: {gradeCalc.totalConfiguredWeightPct.toFixed(2)}%
            </span>
          ) : (
            <span className="px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-600 text-xs font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              Suma de evaluaciones: {gradeCalc.totalConfiguredWeightPct.toFixed(2)}% (debe sumar 100% para cerrar)
            </span>
          )}

          {canCloseAndRectify && (
            <button
              type="button"
              disabled={
                isPending || isActaClosed || !activeBundle.audit.canCloseActa
              }
              onClick={handleCloseActa}
              className={`px-5 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 transition ${
                isActaClosed
                  ? 'bg-amber-500 text-white cursor-default shadow-sm'
                  : !activeBundle.audit.canCloseActa || isPending
                  ? 'bg-[var(--nexus-ink)]/10 text-[var(--nexus-ink)]/45 cursor-not-allowed'
                  : 'btn-obsidian cursor-pointer'
              }`}
            >
              <Lock className="w-3.5 h-3.5" strokeWidth={2} />
              <span>
                {isActaClosed
                  ? 'Acta cerrada'
                  : 'Cerrar acta de notas'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Selector de Estudiante (para Docente / Coordinación / Administrador) */}
      <div className="card-glass rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
            <span className="text-[var(--nexus-ink)]/70">Aún no hay estudiantes inscritos en esta sección.</span>
          )}
        </div>

        {canManageAcademic && activeBundle.enrollments.length > 0 && (
          <select
            aria-label="Seleccionar estudiante"
            value={activeEnrollmentId}
            onChange={(e) =>
              setSelectedEnrollmentByCohort((prev) => ({
                ...prev,
                [activeBundle.cohortId]: e.target.value,
              }))
            }
            className="px-3 py-1.5 rounded-xl bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-xs font-medium text-[var(--nexus-ink)] focus:outline-none focus:border-[var(--nexus-ink)]"
          >
            {activeBundle.enrollments.map((enr) => (
              <option key={enr.enrollmentId} value={enr.enrollmentId}>
                {enr.fullName} — {enr.finalGrade.toFixed(1)} pts (
                {enr.attendancePct.toFixed(0)}%)
              </option>
            ))}
          </select>
        )}
      </div>

      {isActaClosed && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-3 text-xs text-[var(--nexus-ink)]">
          <div className="flex items-start gap-3">
            <FileWarning className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" strokeWidth={2} />
            <div>
              <p className="font-bold text-amber-600">
                Acta cerrada
              </p>
              <p className="mt-0.5 text-[var(--nexus-ink)]/80">
                Las calificaciones y asistencias quedaron bloqueadas contra edición directa.
                Cualquier modificación posterior requiere una rectificación de nota aprobada por
                Coordinación.
              </p>
            </div>
          </div>

          {canCloseAndRectify && studentSubmissionsForRectify.length > 0 && (
            <form
              onSubmit={handleRectifyGrade}
              className="pt-3 border-t border-amber-500/25 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end"
            >
              <div>
                <label className="block text-[11px] font-semibold text-[var(--nexus-ink)]/80 mb-1">
                  Evaluación a rectificar
                </label>
                <select
                  required
                  value={rectifySubmissionId}
                  onChange={(e) => setRectifySubmissionId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-amber-500/35 text-xs text-[var(--nexus-ink)]"
                >
                  <option value="">Seleccionar...</option>
                  {studentSubmissionsForRectify.map((sub) => {
                    const ev = activeBundle.evaluationItems.find(
                      (i) => i.id === sub.evaluationId
                    );
                    return (
                      <option key={sub.id} value={sub.id}>
                        {ev?.title ?? 'Evaluación'} (Actual: {sub.score})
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
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-amber-500/35 text-xs text-[var(--nexus-ink)]"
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
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-amber-500/35 text-xs text-[var(--nexus-ink)]"
                />
              </div>
              <button
                type="submit"
                disabled={isPending}
                className="px-4 py-1.5 rounded-lg bg-[var(--nexus-ink)] text-[var(--nexus-surface)] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <FileEdit className="w-3.5 h-3.5" />
                Rectificar nota
              </button>
            </form>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 @3xl/workspace:grid-cols-12 gap-5">
        {/* Panel Izquierdo: Evaluaciones */}
        <div className="@3xl/workspace:col-span-7 card-glass rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[var(--nexus-ink)]/10 pb-3.5 gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[var(--nexus-ink)] flex items-center gap-2">
                <Sliders className="w-4 h-4 text-amber-600" />
                <span>
                  Evaluaciones ({activeBundle.evaluationItems.length})
                </span>
              </h3>
              <p className="text-xs text-[var(--nexus-ink)]/70">
                {canManageAcademic
                  ? 'Ajusta la nota del estudiante seleccionado y guarda los cambios'
                  : 'Desglose ponderado de tus calificaciones registradas'}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {canManageAcademic && !isActaClosed && (
                <button
                  type="button"
                  onClick={() => setShowNewItemForm((v) => !v)}
                  className="px-3 py-1.5 rounded-full bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[11px] font-bold text-[var(--nexus-ink)] inline-flex items-center gap-1 hover:border-[var(--nexus-ink)]/35 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Nueva evaluación
                </button>
              )}
              {activeBundle.enrollments.length > 0 && (
                <div className="text-right">
                  <span className="text-[11px] text-[var(--nexus-ink)]/70 block">
                    Nota final ponderada
                  </span>
                  <span className="text-2xl font-bold text-[var(--nexus-ink)] font-mono whitespace-nowrap">
                    {gradeCalc.finalGrade.toFixed(2)}{' '}
                    <span className="text-xs text-[var(--nexus-ink)]/70">/ 100</span>
                  </span>
                </div>
              )}
            </div>
          </div>

          {showNewItemForm && canManageAcademic && !isActaClosed && (
            <form
              onSubmit={handleCreateEvaluationItem}
              className="p-4 rounded-2xl bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end text-xs"
            >
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--nexus-ink)]/70 mb-1">
                  Título de la evaluación
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={newItemTitle}
                  onChange={(e) => setNewItemTitle(e.target.value)}
                  placeholder="Ej. Proyecto Final"
                  className="w-full px-3 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--nexus-ink)]/70 mb-1">
                  Tipo
                </label>
                <select
                  value={newItemType}
                  onChange={(e) => setNewItemType(e.target.value as EvaluationType)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]"
                >
                  <option value="assignment">Tarea</option>
                  <option value="exam">Examen</option>
                  <option value="quiz">Quiz</option>
                  <option value="project">Proyecto</option>
                  <option value="participation">Participación</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--nexus-ink)]/70 mb-1">
                  Porcentaje (%)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  step="0.01"
                  required
                  value={newItemWeight}
                  onChange={(e) => setNewItemWeight(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--nexus-ink)]/70 mb-1">
                  Fecha límite
                </label>
                <input
                  type="date"
                  required
                  value={newItemDueDate}
                  onChange={(e) => setNewItemDueDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewItemForm(false)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]/70 hover:text-[var(--nexus-ink)] font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="btn-obsidian px-4 py-1.5 rounded-lg font-bold cursor-pointer disabled:opacity-50"
                >
                  Crear evaluación
                </button>
              </div>
            </form>
          )}

          {activeBundle.evaluationItems.length === 0 ? (
            <p className="text-xs text-[var(--nexus-ink)]/70 py-4">
              Esta sección aún no tiene evaluaciones configuradas.
            </p>
          ) : (
            <div className="space-y-3">
              {activeBundle.evaluationItems.map((item) => {
                const currentScore = scoresByItem[item.id] ?? 0;
                const pointsContribution = Number(
                  ((currentScore * item.weightPct) / 100).toFixed(2)
                );

                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono uppercase text-amber-600 font-semibold">
                          {EVALUATION_TYPE_LABELS[item.type]} · Valor: {item.weightPct.toFixed(2)}%
                        </span>
                        <h4 className="text-xs sm:text-sm font-bold text-[var(--nexus-ink)] truncate">
                          {item.title}
                        </h4>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-base font-bold text-[var(--nexus-ink)] font-mono">
                          {currentScore.toFixed(1)} pts
                        </span>
                        <span className="text-[11px] text-emerald-600 font-mono font-semibold block">
                          Aporta: +{pointsContribution.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {canManageAcademic && activeEnrollmentId && (
                      <div className="flex items-center gap-3 pt-1">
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
                          className="px-3 py-1.5 rounded-lg bg-[var(--nexus-ink)] text-[var(--nexus-surface)] font-bold text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-40"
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

        {/* Panel Derecho: Control de Asistencia */}
        <div className="@3xl/workspace:col-span-5 card-glass rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--nexus-ink)]/10 pb-3.5 gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[var(--nexus-ink)] flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-amber-600" />
                  <span>Control de asistencia</span>
                </h3>
                <p className="text-xs text-[var(--nexus-ink)]/70">
                  P = Presente · J = Justificada · T = Tarde · A = Ausente
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {canManageAcademic && !isActaClosed && (
                  <button
                    type="button"
                    onClick={() => setShowNewSessionForm((v) => !v)}
                    className="px-3 py-1.5 rounded-full bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[11px] font-bold text-[var(--nexus-ink)] inline-flex items-center gap-1 hover:border-[var(--nexus-ink)]/35 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Nueva clase
                  </button>
                )}
                {activeBundle.enrollments.length > 0 && (
                  <div className="text-right">
                    <span className="text-[11px] text-[var(--nexus-ink)]/70 block">Asistencia</span>
                    <span className="text-2xl font-bold text-[var(--nexus-ink)] font-mono">
                      {attendanceCalc.currentAttendancePct.toFixed(0)}%
                    </span>
                  </div>
                )}
              </div>
            </div>

            {showNewSessionForm && canManageAcademic && !isActaClosed && (
              <form
                onSubmit={handleCreateSession}
                className="p-3.5 rounded-2xl bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 space-y-2.5 text-xs"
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
                    className="w-full px-3 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]"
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
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]"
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
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewSessionForm(false)}
                    className="px-3 py-1.5 rounded-lg border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]/70 hover:text-[var(--nexus-ink)] font-semibold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="btn-obsidian px-4 py-1.5 rounded-lg font-bold cursor-pointer disabled:opacity-50"
                  >
                    Programar clase
                  </button>
                </div>
              </form>
            )}

            {activeBundle.sessions.length === 0 ? (
              <p className="text-xs text-[var(--nexus-ink)]/70 py-4">
                Esta sección aún no tiene clases programadas.
              </p>
            ) : (
              <div className="space-y-2.5">
                {activeBundle.sessions.map((ses) => {
                  const currentStatus = attendanceBySession[ses.id];
                  return (
                    <div
                      key={ses.id}
                      className="p-3 rounded-2xl bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 flex items-center justify-between gap-2 text-xs"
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
                            { key: 'excused', label: 'J', title: 'Justificada' },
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
                            onClick={() => handleRecordAttendance(ses.id, btn.key)}
                            className={`w-7 h-7 rounded-lg font-mono text-[11px] font-bold transition cursor-pointer disabled:opacity-40 disabled:cursor-default ${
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

          {activeBundle.enrollments.length === 0 ? (
            <div className="p-4 rounded-2xl bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 text-xs text-[var(--nexus-ink)]/70 flex items-center gap-2.5">
              <Users className="w-4 h-4 text-[var(--nexus-ink)]/60 shrink-0" />
              <span>Sin estudiantes inscritos aún</span>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[var(--nexus-ink)]/70">Estado de asistencia:</span>
                <span
                  className={`font-semibold ${
                    attendanceCalc.riskLevel === 'normal'
                      ? 'text-emerald-600'
                      : attendanceCalc.riskLevel === 'warning'
                      ? 'text-amber-600'
                      : 'text-red-600'
                  }`}
                >
                  {RISK_LEVEL_LABELS[attendanceCalc.riskLevel] ?? 'Asistencia crítica'}
                </span>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[var(--nexus-ink)]/10">
                <span className="text-[var(--nexus-ink)] font-semibold">
                  Resultado final (nota y asistencia):
                </span>
                {finalVerdict === 'completed' ? (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-600">
                    <ShieldCheck className="w-4 h-4" />
                    Aprobado
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-bold text-red-600">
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
  );
}
