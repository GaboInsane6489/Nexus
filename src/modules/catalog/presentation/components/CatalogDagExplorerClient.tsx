'use client';

import React, { useState, useMemo, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  GitBranch,
  CheckCircle2,
  Lock,
  Unlock,
  PlayCircle,
  FileText,
  Clock,
  ShieldAlert,
  Sparkles,
  Calendar,
  BookOpen,
  Plus,
  Trash2,
  ChevronDown,
  Settings2,
} from 'lucide-react';
import type { AppRole } from '@/modules/iam';
import type {
  AcademicTermEntity,
  CourseEntity,
  CoursePrerequisiteEdge,
  LearningPathEntity,
  LessonContentType,
  TermStatus,
} from '../../domain/entities';
import { evaluateCurriculumDag, wouldCreateDagCycle } from '../../domain/rules';
import {
  validateAndAddPrerequisiteAction,
  deletePrerequisiteAction,
  createAcademicTermAction,
  createLearningPathAction,
  createCourseAction,
  createCourseModuleAction,
  createLessonAction,
} from '../actions';

interface CatalogDagExplorerClientProps {
  terms: AcademicTermEntity[];
  paths: LearningPathEntity[];
  courses: CourseEntity[];
  edges: CoursePrerequisiteEdge[];
  userRole: AppRole;
  completedCourseIds: string[];
}

type CurricularTab = 'term' | 'path' | 'course' | 'module_lesson';

const TERM_STATUS_LABELS: Record<TermStatus, string> = {
  planning: 'Planificación',
  enrollment_open: 'Inscripciones abiertas',
  in_progress: 'En curso',
  closed: 'Cerrado',
};

const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: 'Administrador',
  coordinator: 'Coordinación',
  instructor: 'Docente',
  student: 'Estudiante',
};

export function CatalogDagExplorerClient({
  terms,
  paths,
  courses,
  edges,
  userRole,
  completedCourseIds,
}: CatalogDagExplorerClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const canManageCurriculum =
    userRole === 'coordinator' || userRole === 'super_admin';

  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    courses[0]?.id ?? ''
  );

  // DAG Validator & Edge Management State
  const [testTargetId, setTestTargetId] = useState<string>('');
  const [testRequiredId, setTestRequiredId] = useState<string>('');
  const [minGradeRequired, setMinGradeRequired] = useState<number>(70);
  const [dagFeedback, setDagFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Collapsible Curricular Management Panel
  const [mgmtOpen, setMgmtOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<CurricularTab>('term');
  const [mgmtFeedback, setMgmtFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Form states: Academic Term
  const [termCode, setTermCode] = useState('');
  const [termName, setTermName] = useState('');
  const [termStartDate, setTermStartDate] = useState('');
  const [termEndDate, setTermEndDate] = useState('');
  const [termStatus, setTermStatus] = useState<TermStatus>('planning');

  // Form states: Learning Path
  const [pathSlug, setPathSlug] = useState('');
  const [pathFaculty, setPathFaculty] = useState('');
  const [pathTitle, setPathTitle] = useState('');
  const [pathSummary, setPathSummary] = useState('');
  const [pathIconKey, setPathIconKey] = useState('code');
  const [pathPrice, setPathPrice] = useState(199);
  const [pathWeeks, setPathWeeks] = useState(12);
  const [pathPublished, setPathPublished] = useState(true);

  // Form states: Course
  const [courseCode, setCourseCode] = useState('');
  const [courseSlug, setCourseSlug] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [courseSummary, setCourseSummary] = useState('');
  const [courseLevel, setCourseLevel] = useState('Intermedio');
  const [coursePrice, setCoursePrice] = useState(79);
  const [courseCredits, setCourseCredits] = useState(4);
  const [courseHours, setCourseHours] = useState(32);
  const [courseMinGrade, setCourseMinGrade] = useState(70);
  const [courseMinAtt, setCourseMinAtt] = useState(80);
  const [coursePublished, setCoursePublished] = useState(true);

  // Form states: Module & Lesson
  const [modCourseId, setModCourseId] = useState(courses[0]?.id ?? '');
  const [modTitle, setModTitle] = useState('');
  const [modSortOrder, setModSortOrder] = useState(1);

  const allModules = useMemo(
    () =>
      courses.flatMap((c) =>
        c.modules.map((m) => ({
          id: m.id,
          label: `${c.code} — ${m.title}`,
        }))
      ),
    [courses]
  );

  const [lesModuleId, setLesModuleId] = useState(allModules[0]?.id ?? '');
  const effectiveModuleId =
    lesModuleId && allModules.some((m) => m.id === lesModuleId)
      ? lesModuleId
      : (allModules[0]?.id ?? '');
  const [lesTitle, setLesTitle] = useState('');
  const [lesType, setLesType] = useState<LessonContentType>('video');
  const [lesDuration, setLesDuration] = useState(15);
  const [lesFreePreview, setLesFreePreview] = useState(false);
  const [lesSortOrder, setLesSortOrder] = useState(1);

  const evaluatedNodes = useMemo(
    () =>
      evaluateCurriculumDag(
        courses,
        edges,
        new Set<string>(completedCourseIds)
      ),
    [courses, edges, completedCourseIds]
  );

  const selectedNode =
    evaluatedNodes.find((n) => n.id === selectedCourseId) ?? evaluatedNodes[0];

  const isCycleDetected = useMemo(() => {
    if (!testTargetId || !testRequiredId) return false;
    return wouldCreateDagCycle(edges, testTargetId, testRequiredId);
  }, [edges, testTargetId, testRequiredId]);

  const courseById = useMemo(
    () => new Map(courses.map((c) => [c.id, c])),
    [courses]
  );

  const handleAddEdge = () => {
    setDagFeedback(null);
    startTransition(async () => {
      const res = await validateAndAddPrerequisiteAction({
        courseId: testTargetId,
        requiredCourseId: testRequiredId,
        minGradeRequired,
      });
      if (res.success) {
        setDagFeedback({
          type: 'success',
          message:
            res.message ?? 'Requisito previo guardado en el plan de estudio.',
        });
        router.refresh();
      } else {
        setDagFeedback({
          type: 'error',
          message: res.error.message,
        });
      }
    });
  };

  const handleDeleteEdge = (edgeId: string) => {
    setDagFeedback(null);
    startTransition(async () => {
      const res = await deletePrerequisiteAction({ edgeId });
      if (res.success) {
        setDagFeedback({
          type: 'success',
          message: res.message ?? 'Requisito previo eliminado.',
        });
        router.refresh();
      } else {
        setDagFeedback({
          type: 'error',
          message: res.error.message,
        });
      }
    });
  };

  const handleCreateTerm = (e: React.FormEvent) => {
    e.preventDefault();
    setMgmtFeedback(null);
    startTransition(async () => {
      const res = await createAcademicTermAction({
        code: termCode,
        name: termName,
        startDate: termStartDate,
        endDate: termEndDate,
        status: termStatus,
      });
      if (res.success) {
        setMgmtFeedback({
          type: 'success',
          message: res.message ?? 'Período académico creado.',
        });
        setTermCode('');
        setTermName('');
        router.refresh();
      } else {
        setMgmtFeedback({ type: 'error', message: res.error.message });
      }
    });
  };

  const handleCreatePath = (e: React.FormEvent) => {
    e.preventDefault();
    setMgmtFeedback(null);
    startTransition(async () => {
      const res = await createLearningPathAction({
        slug: pathSlug,
        facultyName: pathFaculty,
        title: pathTitle,
        summary: pathSummary,
        iconKey: pathIconKey,
        priceBundle: pathPrice,
        estimatedWeeks: pathWeeks,
        isPublished: pathPublished,
      });
      if (res.success) {
        setMgmtFeedback({
          type: 'success',
          message: res.message ?? 'Plan de estudio creado.',
        });
        setPathSlug('');
        setPathTitle('');
        setPathSummary('');
        router.refresh();
      } else {
        setMgmtFeedback({ type: 'error', message: res.error.message });
      }
    });
  };

  const handleCreateCourse = (e: React.FormEvent) => {
    e.preventDefault();
    setMgmtFeedback(null);
    startTransition(async () => {
      const res = await createCourseAction({
        code: courseCode,
        slug: courseSlug,
        title: courseTitle,
        summary: courseSummary,
        levelLabel: courseLevel,
        priceIndividual: coursePrice,
        academicCredits: courseCredits,
        totalHours: courseHours,
        minPassingGrade: courseMinGrade,
        minAttendancePct: courseMinAtt,
        isPublished: coursePublished,
      });
      if (res.success) {
        setMgmtFeedback({
          type: 'success',
          message: res.message ?? 'Curso creado.',
        });
        setCourseCode('');
        setCourseSlug('');
        setCourseTitle('');
        setCourseSummary('');
        router.refresh();
      } else {
        setMgmtFeedback({ type: 'error', message: res.error.message });
      }
    });
  };

  const handleCreateModule = (e: React.FormEvent) => {
    e.preventDefault();
    setMgmtFeedback(null);
    startTransition(async () => {
      const res = await createCourseModuleAction({
        courseId: modCourseId,
        title: modTitle,
        sortOrder: modSortOrder,
      });
      if (res.success) {
        setMgmtFeedback({
          type: 'success',
          message: res.message ?? 'Módulo creado.',
        });
        setModTitle('');
        router.refresh();
      } else {
        setMgmtFeedback({ type: 'error', message: res.error.message });
      }
    });
  };

  const handleCreateLesson = (e: React.FormEvent) => {
    e.preventDefault();
    setMgmtFeedback(null);
    startTransition(async () => {
      const res = await createLessonAction({
        moduleId: effectiveModuleId,
        title: lesTitle,
        contentType: lesType,
        durationMinutes: lesDuration,
        isFreePreview: lesFreePreview,
        sortOrder: lesSortOrder,
      });
      if (res.success) {
        setMgmtFeedback({
          type: 'success',
          message: res.message ?? 'Lección creada.',
        });
        setLesTitle('');
        router.refresh();
      } else {
        setMgmtFeedback({ type: 'error', message: res.error.message });
      }
    });
  };

  const primaryPath = paths[0];
  const bundlePriceUsd =
    primaryPath?.priceBundle ??
    courses.reduce((sum, course) => sum + course.priceIndividual, 0);

  return (
    <div className="space-y-7 animate-reveal">
      <div className="card-glass rounded-3xl p-5 sm:p-7 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--nexus-ink)] text-[var(--nexus-surface)] text-[11px] font-semibold">
              <GitBranch className="w-3.5 h-3.5 text-[var(--nexus-accent)]" strokeWidth={1.75} />
              <span>Plan de estudio</span>
            </span>
            {terms.map((t) => (
              <span
                key={t.id}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[11px] font-mono text-[var(--nexus-ink)]/80"
              >
                <Calendar className="w-3 h-3 text-[var(--nexus-ink)]/60" />
                {t.code} · {TERM_STATUS_LABELS[t.status]}
              </span>
            ))}
          </div>

          <h1 className="font-serif text-2xl sm:text-3xl text-[var(--nexus-ink)] tracking-tight">
            {primaryPath?.title ?? 'Plan de estudio'}
          </h1>
          <p className="text-xs text-[var(--nexus-ink)]/70 leading-relaxed">
            {primaryPath?.summary}
          </p>
        </div>

        <div className="w-full lg:w-auto flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-2 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-[var(--nexus-ink)]/10">
          <div className="text-left lg:text-right">
            <span className="text-[11px] text-[var(--nexus-ink)]/70 block">
              Programa completo
            </span>
            <span className="text-2xl font-bold text-[var(--nexus-ink)] font-mono">
              ${bundlePriceUsd.toFixed(2)}{' '}
              <span className="text-xs text-[var(--nexus-ink)]/70 font-normal">USD</span>
            </span>
          </div>
          <span className="text-[11px] text-[var(--nexus-ink)]/70 font-mono">
            {completedCourseIds.length} de {courses.length} cursos aprobados
          </span>
        </div>
      </div>

      {/* Panel de gestión académica */}
      {canManageCurriculum && (
        <div className="card-glass rounded-3xl overflow-hidden">
          <button
            type="button"
            onClick={() => setMgmtOpen((prev) => !prev)}
            className="w-full px-5 sm:px-7 py-4 flex items-center justify-between text-left hover:bg-[var(--nexus-ink)]/[0.04] transition cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Settings2 className="w-4 h-4 text-[var(--nexus-ink)]" strokeWidth={1.75} />
              <span className="text-xs sm:text-sm font-bold text-[var(--nexus-ink)]">
                Gestión del plan de estudio
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[var(--nexus-ink)]/[0.08] text-[10px] font-medium text-[var(--nexus-ink)]/75">
                {ROLE_LABELS[userRole]}
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[var(--nexus-ink)]/60 transition-transform duration-200 ${
                mgmtOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={2}
            />
          </button>

          {mgmtOpen && (
            <div className="px-5 sm:px-7 pb-6 pt-2 border-t border-[var(--nexus-ink)]/10 space-y-4">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'term', label: 'Período académico' },
                    { id: 'path', label: 'Plan de estudio' },
                    { id: 'course', label: 'Curso' },
                    { id: 'module_lesson', label: 'Módulo y lección' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setMgmtFeedback(null);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                      activeTab === tab.id
                        ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)]'
                        : 'bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]/80 hover:bg-[var(--nexus-surface)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {mgmtFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 ${
                    mgmtFeedback.type === 'success'
                      ? 'bg-emerald-500/15 border border-emerald-500/30 text-[var(--nexus-ink)]'
                      : 'bg-red-500/15 border border-red-500/30 text-[var(--nexus-ink)]'
                  }`}
                >
                  {mgmtFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 shrink-0 text-red-500" />
                  )}
                  <span>{mgmtFeedback.message}</span>
                </div>
              )}

              {activeTab === 'term' && (
                <form
                  onSubmit={handleCreateTerm}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs items-end"
                >
                  <div className="space-y-1">
                    <label
                      htmlFor="term-code"
                      className="block text-[11px] font-semibold text-[var(--nexus-ink)]/80"
                    >
                      Código
                    </label>
                    <input
                      id="term-code"
                      required
                      placeholder="Código (ej. 2027-II)"
                      value={termCode}
                      onChange={(e) => setTermCode(e.target.value)}
                      className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="term-name"
                      className="block text-[11px] font-semibold text-[var(--nexus-ink)]/80"
                    >
                      Nombre del período
                    </label>
                    <input
                      id="term-name"
                      required
                      placeholder="Nombre del período"
                      value={termName}
                      onChange={(e) => setTermName(e.target.value)}
                      className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="term-status"
                      className="block text-[11px] font-semibold text-[var(--nexus-ink)]/80"
                    >
                      Estado
                    </label>
                    <select
                      id="term-status"
                      value={termStatus}
                      onChange={(e) => setTermStatus(e.target.value as TermStatus)}
                      className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                    >
                      <option value="planning">Planificación</option>
                      <option value="enrollment_open">Inscripciones abiertas</option>
                      <option value="in_progress">En curso</option>
                      <option value="closed">Cerrado</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="term-start-date"
                      className="block text-[11px] font-semibold text-[var(--nexus-ink)]/80"
                    >
                      Fecha de inicio
                    </label>
                    <input
                      id="term-start-date"
                      required
                      type="date"
                      value={termStartDate}
                      onChange={(e) => setTermStartDate(e.target.value)}
                      className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="term-end-date"
                      className="block text-[11px] font-semibold text-[var(--nexus-ink)]/80"
                    >
                      Fecha de fin
                    </label>
                    <input
                      id="term-end-date"
                      required
                      type="date"
                      value={termEndDate}
                      onChange={(e) => setTermEndDate(e.target.value)}
                      className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={isPending}
                      className="w-full sm:w-auto btn-obsidian px-4 py-2 rounded-xl font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Crear período</span>
                    </button>
                  </div>
                </form>
              )}

              {activeTab === 'path' && (
                <form
                  onSubmit={handleCreatePath}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
                >
                  <input
                    required
                    placeholder="Identificador (ej. ingenieria-cloud)"
                    value={pathSlug}
                    onChange={(e) => setPathSlug(e.target.value)}
                    className="bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                  />
                  <input
                    required
                    placeholder="Facultad o área (ej. Ingeniería)"
                    value={pathFaculty}
                    onChange={(e) => setPathFaculty(e.target.value)}
                    className="bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                  />
                  <input
                    required
                    placeholder="Nombre del plan de estudio"
                    value={pathTitle}
                    onChange={(e) => setPathTitle(e.target.value)}
                    className="bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                  />
                  <select
                    value={pathIconKey}
                    onChange={(e) => setPathIconKey(e.target.value)}
                    className="bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                  >
                    <option value="code">Programación</option>
                    <option value="cpu">Tecnología</option>
                    <option value="shield">Seguridad</option>
                    <option value="palette">Diseño</option>
                    <option value="dollar">Finanzas</option>
                    <option value="database">Datos</option>
                  </select>
                  <input
                    required
                    placeholder="Descripción breve"
                    value={pathSummary}
                    onChange={(e) => setPathSummary(e.target.value)}
                    className="sm:col-span-2 bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                  />
                  <input
                    required
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Precio completo (USD)"
                    value={pathPrice}
                    onChange={(e) => setPathPrice(Number(e.target.value))}
                    className="bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      required
                      type="number"
                      min={1}
                      placeholder="Semanas"
                      value={pathWeeks}
                      onChange={(e) => setPathWeeks(Number(e.target.value))}
                      className="w-20 bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                    />
                    <label className="flex items-center gap-1.5 text-[var(--nexus-ink)]/80">
                      <input
                        type="checkbox"
                        checked={pathPublished}
                        onChange={(e) => setPathPublished(e.target.checked)}
                      />
                      <span>Publicar</span>
                    </label>
                    <button
                      type="submit"
                      disabled={isPending}
                      className="ml-auto btn-obsidian px-4 py-2 rounded-xl font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Crear plan</span>
                    </button>
                  </div>
                </form>
              )}

              {activeTab === 'course' && (
                <form
                  onSubmit={handleCreateCourse}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs"
                >
                  <input
                    required
                    placeholder="Código (ej. CS-301)"
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                    className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                  />
                  <input
                    required
                    placeholder="Identificador (ej. sistemas-distribuidos)"
                    value={courseSlug}
                    onChange={(e) => setCourseSlug(e.target.value)}
                    className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                  />
                  <input
                    required
                    placeholder="Nombre del curso"
                    value={courseTitle}
                    onChange={(e) => setCourseTitle(e.target.value)}
                    className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                  />
                  <input
                    required
                    placeholder="Nivel (ej. Avanzado)"
                    value={courseLevel}
                    onChange={(e) => setCourseLevel(e.target.value)}
                    className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                  />
                  <input
                    required
                    placeholder="Resumen del programa del curso"
                    value={courseSummary}
                    onChange={(e) => setCourseSummary(e.target.value)}
                    className="sm:col-span-2 w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                  />
                  <div className="space-y-1">
                    <label
                      htmlFor="course-price"
                      className="block text-[11px] font-semibold text-[var(--nexus-ink)]/80"
                    >
                      Precio (USD)
                    </label>
                    <input
                      id="course-price"
                      required
                      type="number"
                      min={0}
                      value={coursePrice}
                      onChange={(e) => setCoursePrice(Number(e.target.value))}
                      className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="course-credits"
                      className="block text-[11px] font-semibold text-[var(--nexus-ink)]/80"
                    >
                      Créditos
                    </label>
                    <input
                      id="course-credits"
                      required
                      type="number"
                      min={1}
                      value={courseCredits}
                      onChange={(e) => setCourseCredits(Number(e.target.value))}
                      className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="course-hours"
                      className="block text-[11px] font-semibold text-[var(--nexus-ink)]/80"
                    >
                      Horas
                    </label>
                    <input
                      id="course-hours"
                      required
                      type="number"
                      min={1}
                      value={courseHours}
                      onChange={(e) => setCourseHours(Number(e.target.value))}
                      className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="course-min-grade"
                      className="block text-[11px] font-semibold text-[var(--nexus-ink)]/80"
                    >
                      Nota mínima
                    </label>
                    <input
                      id="course-min-grade"
                      required
                      type="number"
                      min={0}
                      max={100}
                      value={courseMinGrade}
                      onChange={(e) => setCourseMinGrade(Number(e.target.value))}
                      className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="course-min-attendance"
                      className="block text-[11px] font-semibold text-[var(--nexus-ink)]/80"
                    >
                      Asistencia mínima (%)
                    </label>
                    <input
                      id="course-min-attendance"
                      required
                      type="number"
                      min={0}
                      max={100}
                      value={courseMinAtt}
                      onChange={(e) => setCourseMinAtt(Number(e.target.value))}
                      className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                    />
                  </div>
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <label className="flex items-center gap-1.5 py-2 text-[var(--nexus-ink)]/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={coursePublished}
                        onChange={(e) => setCoursePublished(e.target.checked)}
                      />
                      <span>Publicado</span>
                    </label>
                    <button
                      type="submit"
                      disabled={isPending}
                      className="btn-obsidian px-4 py-2 rounded-xl font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Crear curso</span>
                    </button>
                  </div>
                </form>
              )}

              {activeTab === 'module_lesson' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                  <form
                    onSubmit={handleCreateModule}
                    className="p-3.5 rounded-2xl bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] border border-[var(--nexus-ink)]/10 space-y-2.5"
                  >
                    <p className="font-bold text-[var(--nexus-ink)]">Nuevo módulo del curso</p>
                    <select
                      value={modCourseId}
                      onChange={(e) => setModCourseId(e.target.value)}
                      className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.title}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <input
                        required
                        placeholder="Título del módulo"
                        value={modTitle}
                        onChange={(e) => setModTitle(e.target.value)}
                        className="flex-1 bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                      />
                      <input
                        required
                        type="number"
                        min={1}
                        value={modSortOrder}
                        onChange={(e) => setModSortOrder(Number(e.target.value))}
                        className="w-16 bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] px-2 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                      />
                      <button
                        type="submit"
                        disabled={isPending || courses.length === 0}
                        className="btn-obsidian px-3.5 py-2 rounded-xl font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        Agregar módulo
                      </button>
                    </div>
                  </form>

                  <form
                    onSubmit={handleCreateLesson}
                    className="p-3.5 rounded-2xl bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] border border-[var(--nexus-ink)]/10 space-y-2.5"
                  >
                    <p className="font-bold text-[var(--nexus-ink)]">Nueva lección</p>
                    <select
                      value={effectiveModuleId}
                      onChange={(e) => setLesModuleId(e.target.value)}
                      className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                    >
                      {allModules.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <div className="flex flex-wrap gap-2">
                      <input
                        required
                        placeholder="Título de la lección"
                        value={lesTitle}
                        onChange={(e) => setLesTitle(e.target.value)}
                        className="flex-1 min-w-[140px] bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                      />
                      <select
                        value={lesType}
                        onChange={(e) =>
                          setLesType(e.target.value as LessonContentType)
                        }
                        className="bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] px-2.5 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                      >
                        <option value="video">Video</option>
                        <option value="reading">Lectura</option>
                        <option value="resource">Material</option>
                        <option value="quiz_link">Evaluación</option>
                      </select>
                      <input
                        required
                        type="number"
                        min={1}
                        title="Duración (min)"
                        value={lesDuration}
                        onChange={(e) => setLesDuration(Number(e.target.value))}
                        className="w-16 bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] px-2 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                      />
                      <input
                        required
                        type="number"
                        min={1}
                        title="Orden"
                        value={lesSortOrder}
                        onChange={(e) => setLesSortOrder(Number(e.target.value))}
                        className="w-14 bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] px-2 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                      />
                      <label className="flex items-center gap-1 text-[var(--nexus-ink)]/80">
                        <input
                          type="checkbox"
                          checked={lesFreePreview}
                          onChange={(e) => setLesFreePreview(e.target.checked)}
                        />
                        <span>Acceso gratuito</span>
                      </label>
                      <button
                        type="submit"
                        disabled={isPending || allModules.length === 0}
                        className="btn-obsidian px-3.5 py-2 rounded-xl font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        Agregar lección
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 @3xl/workspace:grid-cols-12 gap-5">
        <div className="@3xl/workspace:col-span-7 space-y-3.5">
          <h2 className="text-sm sm:text-base font-bold text-[var(--nexus-ink)]">
            Requisitos previos del plan de estudio
          </h2>

          {completedCourseIds.length === 0 && (
            <div className="p-3.5 rounded-2xl bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 text-xs text-[var(--nexus-ink)]/70">
              Aún no tienes cursos aprobados. Puedes iniciar por cualquier curso
              sin requisitos previos.
            </div>
          )}

          <div className="space-y-3">
            {evaluatedNodes.map((node) => {
              const isSelected = selectedNode?.id === node.id;
              return (
                <div
                  key={node.id}
                  onClick={() => setSelectedCourseId(node.id)}
                  className={`rounded-2xl p-4 sm:p-5 transition cursor-pointer border ${
                    isSelected
                      ? 'bg-[var(--nexus-surface)] text-[var(--nexus-ink)] border-[var(--nexus-ink)] shadow-[0_14px_34px_-10px_rgba(9,11,15,0.16)]'
                      : 'card-glass'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                          node.dagState === 'completed'
                            ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] border-[var(--nexus-ink)]'
                            : node.dagState === 'unlocked'
                            ? 'bg-amber-500/15 text-[var(--nexus-accent)] border-amber-500/30'
                            : 'bg-[var(--nexus-ink)]/[0.06] text-[var(--nexus-ink)]/45 border-[var(--nexus-ink)]/10'
                        }`}
                      >
                        {node.dagState === 'completed' ? (
                          <CheckCircle2 className="w-5 h-5" strokeWidth={2.2} />
                        ) : node.dagState === 'unlocked' ? (
                          <Unlock className="w-5 h-5" strokeWidth={1.9} />
                        ) : (
                          <Lock className="w-5 h-5" strokeWidth={1.9} />
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-[var(--nexus-ink)]/[0.08] text-[11px] font-mono font-bold text-[var(--nexus-ink)]">
                            {node.code}
                          </span>
                          <span className="text-[11px] text-[var(--nexus-ink)]/70 font-mono">
                            {node.academicCredits} Créditos · {node.totalHours}h · Mín.{' '}
                            {node.minPassingGrade} pts / {node.minAttendancePct}% asist.
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-[var(--nexus-ink)] leading-snug">
                          {node.title}
                        </h3>

                        {node.dagState === 'locked' && (
                          <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--nexus-ink)]/80">
                            <span>Bloqueado — Requiere aprobar:</span>
                            {node.missingPrerequisites.map((req) => (
                              <span
                                key={req.courseId}
                                className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-[var(--nexus-ink)] font-mono font-semibold"
                              >
                                {req.code} (≥{req.minGradeRequired} pts)
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2.5 pt-2 sm:pt-0 border-t sm:border-t-0 border-[var(--nexus-ink)]/10 shrink-0">
                      <span className="text-xs font-mono font-bold text-[var(--nexus-ink)]">
                        ${node.priceIndividual.toFixed(0)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold ${
                          node.dagState === 'completed'
                            ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)]'
                            : node.dagState === 'unlocked'
                            ? 'bg-emerald-500/15 text-[var(--nexus-ink)] border border-emerald-500/35'
                            : 'bg-[var(--nexus-ink)]/[0.07] text-[var(--nexus-ink)]/70 border border-[var(--nexus-ink)]/10'
                        }`}
                      >
                        {node.dagState === 'completed' ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2} />
                            <span>Aprobado</span>
                          </>
                        ) : node.dagState === 'unlocked' ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" strokeWidth={2} />
                            <span>Disponible</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Bloqueado</span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="@3xl/workspace:col-span-5 space-y-5">
          {selectedNode && (
            <div className="card-glass rounded-3xl p-5 space-y-4">
              <div className="border-b border-[var(--nexus-ink)]/10 pb-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono text-[var(--nexus-ink)]/70">
                    Programa del curso · {selectedNode.code}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[var(--nexus-ink)]/[0.08] text-[10px] font-mono font-bold text-[var(--nexus-ink)]">
                    {selectedNode.levelLabel}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[var(--nexus-ink)]">{selectedNode.title}</h3>
                <p className="text-xs text-[var(--nexus-ink)]/70 leading-relaxed">
                  {selectedNode.summary}
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--nexus-ink)]/70 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Módulos y lecciones</span>
                </h4>

                {selectedNode.modules.length === 0 ? (
                  <p className="text-xs text-[var(--nexus-ink)]/70 py-2">
                    Este curso aún no tiene módulos publicados en su programa del curso.
                  </p>
                ) : (
                  selectedNode.modules.map((mod) => (
                    <div
                      key={mod.id}
                      className="rounded-2xl bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] border border-[var(--nexus-ink)]/10 p-3.5 space-y-2.5"
                    >
                      <p className="text-xs font-bold text-[var(--nexus-ink)]">{mod.title}</p>
                      <div className="space-y-1.5">
                        {mod.lessons.map((les) => (
                          <div
                            key={les.id}
                            className="flex items-center justify-between text-xs p-2 rounded-xl bg-[var(--nexus-ink)]/[0.04] border border-[var(--nexus-ink)]/[0.08]"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {les.contentType === 'video' ? (
                                <PlayCircle className="w-3.5 h-3.5 text-[var(--nexus-ink)] shrink-0" />
                              ) : (
                                <FileText className="w-3.5 h-3.5 text-[var(--nexus-ink)]/60 shrink-0" />
                              )}
                              <span className="text-[var(--nexus-ink)]/85 truncate font-medium">{les.title}</span>
                            </div>
                            <span className="text-[11px] font-mono text-[var(--nexus-ink)]/70 flex items-center gap-1 shrink-0 ml-2">
                              <Clock className="w-3 h-3" />
                              {les.durationMinutes}m
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          <div className="card-glass rounded-3xl p-5 space-y-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--nexus-ink)]">
                <Sparkles className="w-4 h-4 text-[var(--nexus-accent)]" strokeWidth={1.75} />
                <span>Validador de requisitos</span>
              </div>
              <p className="text-xs text-[var(--nexus-ink)]/70">
                Verifica o agrega requisitos previos entre cursos. El sistema
                evita dependencias circulares automáticamente.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="text-[var(--nexus-ink)]/80 font-semibold block">Curso destino</label>
                <select
                  value={testTargetId}
                  onChange={(e) => setTestTargetId(e.target.value)}
                  className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] font-mono px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                >
                  <option value="">Seleccionar curso...</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.title.slice(0, 22)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[var(--nexus-ink)]/80 font-semibold block">
                  Requisito previo propuesto
                </label>
                <select
                  value={testRequiredId}
                  onChange={(e) => setTestRequiredId(e.target.value)}
                  className="w-full bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] font-mono px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]/40"
                >
                  <option value="">Seleccionar requisito...</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.title.slice(0, 22)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!testTargetId || !testRequiredId ? (
              <div className="p-3.5 rounded-xl bg-[var(--nexus-surface)]/80 border border-[var(--nexus-ink)]/10 flex items-center gap-2.5 text-xs text-[var(--nexus-ink)]/70">
                <GitBranch className="w-4 h-4 shrink-0 text-[var(--nexus-ink)]/60" strokeWidth={1.75} />
                <span>
                  Selecciona un curso destino y un requisito previo para validar la relación.
                </span>
              </div>
            ) : isCycleDetected ? (
              <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/30 flex items-start gap-2.5 text-xs text-[var(--nexus-ink)]">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-500" strokeWidth={2} />
                <div>
                  <span className="font-bold block">
                    No se puede agregar este requisito
                  </span>
                  <span>
                    Este curso ya forma parte de una secuencia previa. Elige otro
                    requisito para evitar una dependencia circular.
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center gap-2.5 text-xs text-[var(--nexus-ink)] font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" strokeWidth={2} />
                <span>
                  Relación válida: cumple con el orden del plan de estudio.
                </span>
              </div>
            )}

            {canManageCurriculum && (
              <div className="space-y-3 pt-2 border-t border-[var(--nexus-ink)]/10">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <label className="text-[var(--nexus-ink)]/80 font-semibold">Nota mín.:</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={minGradeRequired}
                    onChange={(e) => setMinGradeRequired(Number(e.target.value))}
                    className="w-20 bg-[var(--nexus-bg)]/80 text-[var(--nexus-ink)] px-2.5 py-1.5 rounded-xl border border-[var(--nexus-ink)]/15 font-mono focus:outline-none focus:border-[var(--nexus-ink)]/40"
                  />
                  <button
                    type="button"
                    onClick={handleAddEdge}
                    disabled={
                      isPending ||
                      courses.length < 2 ||
                      !testTargetId ||
                      !testRequiredId ||
                      isCycleDetected
                    }
                    className="ml-auto btn-obsidian px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Guardar requisito</span>
                  </button>
                </div>

                {dagFeedback && (
                  <div
                    className={`p-3 rounded-xl text-xs font-medium flex items-start gap-2 ${
                      dagFeedback.type === 'success'
                        ? 'bg-emerald-500/15 border border-emerald-500/30 text-[var(--nexus-ink)]'
                        : 'bg-red-500/15 border border-red-500/30 text-[var(--nexus-ink)]'
                    }`}
                  >
                    {dagFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
                    )}
                    <span>{dagFeedback.message}</span>
                  </div>
                )}

                {edges.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[11px] font-mono uppercase text-[var(--nexus-ink)]/70 block">
                      Requisitos registrados ({edges.length})
                    </span>
                    <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                      {edges.map((edge) => {
                        const target = courseById.get(edge.courseId);
                        const req = courseById.get(edge.requiredCourseId);
                        return (
                          <div
                            key={edge.id}
                            className="flex items-center justify-between text-[11px] font-mono bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] border border-[var(--nexus-ink)]/10 rounded-xl px-3 py-1.5"
                          >
                            <span className="truncate text-[var(--nexus-ink)]/85">
                              {req?.code ?? edge.requiredCourseId.slice(0, 8)} →{' '}
                              {target?.code ?? edge.courseId.slice(0, 8)} (≥{edge.minGradeRequired})
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteEdge(edge.id)}
                              disabled={isPending}
                              title="Eliminar requisito previo"
                              aria-label="Eliminar requisito previo"
                              className="text-red-500 hover:text-red-400 p-1 disabled:opacity-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
