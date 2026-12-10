'use server';

import { createSupabaseServerClient } from '@/shared/lib/supabase/server';
import type {
  AcademicTermEntity,
  CourseEntity,
  CourseModuleEntity,
  CoursePrerequisiteEdge,
  CurriculumDagSnapshot,
  LearningPathEntity,
  LearningPathItemEntity,
} from '../domain/entities';

export async function listAcademicTerms(limit = 20): Promise<AcademicTermEntity[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from('academic_terms')
    .select('id, code, name, start_date, end_date, status')
    .order('start_date', { ascending: false })
    .limit(limit);

  return (data ?? []).map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    startDate: row.start_date,
    endDate: row.end_date,
    status: row.status,
  }));
}

export async function listPublishedLearningPaths(limit = 20): Promise<LearningPathEntity[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from('learning_paths')
    .select(
      'id, slug, faculty_name, title, summary, icon_key, price_bundle, estimated_weeks, is_published'
    )
    .eq('is_published', true)
    .order('created_at', { ascending: true })
    .limit(limit);

  return (data ?? []).map((row) => ({
    id: row.id,
    slug: row.slug,
    facultyName: row.faculty_name,
    title: row.title,
    summary: row.summary,
    iconKey: row.icon_key,
    priceBundle: Number(row.price_bundle),
    estimatedWeeks: row.estimated_weeks,
    isPublished: row.is_published,
  }));
}

export async function getCurriculumDagSnapshot(): Promise<CurriculumDagSnapshot> {
  const supabase = await createSupabaseServerClient();

  const [termsRes, pathsRes, coursesRes, edgesRes, pathItemsRes] = await Promise.all([
    supabase
      .from('academic_terms')
      .select('id, code, name, start_date, end_date, status')
      .order('start_date', { ascending: false })
      .limit(10),
    supabase
      .from('learning_paths')
      .select(
        'id, slug, faculty_name, title, summary, icon_key, price_bundle, estimated_weeks, is_published'
      )
      .eq('is_published', true)
      .order('created_at', { ascending: true })
      .limit(20),
    supabase
      .from('courses')
      .select(
        'id, code, slug, title, summary, level_label, price_individual, academic_credits, total_hours, min_passing_grade, min_attendance_pct, is_published'
      )
      .eq('is_published', true)
      .order('code', { ascending: true })
      .limit(50),
    supabase
      .from('course_prerequisites')
      .select('id, course_id, required_course_id, min_grade_required')
      .limit(100),
    supabase
      .from('learning_path_items')
      .select('learning_path_id, course_id, step_order, is_mandatory')
      .order('step_order', { ascending: true })
      .limit(300),
  ]);

  const courseRows = coursesRes.data ?? [];
  const courseIds = courseRows.map((c) => c.id);

  const moduleRows =
    courseIds.length > 0
      ? (
          await supabase
            .from('course_modules')
            .select('id, course_id, title, sort_order')
            .in('course_id', courseIds)
            .order('sort_order', { ascending: true })
        ).data ?? []
      : [];

  const moduleIds = moduleRows.map((m) => m.id);

  const lessonRows =
    moduleIds.length > 0
      ? (
          await supabase
            .from('lessons')
            .select('id, module_id, title, content_type, duration_minutes, is_free_preview, sort_order')
            .in('module_id', moduleIds)
            .order('sort_order', { ascending: true })
        ).data ?? []
      : [];

  const lessonsByModule = new Map<string, CourseModuleEntity['lessons']>();
  for (const l of lessonRows) {
    const arr = lessonsByModule.get(l.module_id) ?? [];
    arr.push({
      id: l.id,
      moduleId: l.module_id,
      title: l.title,
      contentType: l.content_type,
      durationMinutes: l.duration_minutes,
      isFreePreview: l.is_free_preview,
      sortOrder: l.sort_order,
    });
    lessonsByModule.set(l.module_id, arr);
  }

  const modulesByCourse = new Map<string, CourseModuleEntity[]>();
  for (const m of moduleRows) {
    const arr = modulesByCourse.get(m.course_id) ?? [];
    arr.push({
      id: m.id,
      courseId: m.course_id,
      title: m.title,
      sortOrder: m.sort_order,
      lessons: lessonsByModule.get(m.id) ?? [],
    });
    modulesByCourse.set(m.course_id, arr);
  }

  const terms: AcademicTermEntity[] = (termsRes.data ?? []).map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    startDate: r.start_date,
    endDate: r.end_date,
    status: r.status,
  }));

  const paths: LearningPathEntity[] = (pathsRes.data ?? []).map((r) => ({
    id: r.id,
    slug: r.slug,
    facultyName: r.faculty_name,
    title: r.title,
    summary: r.summary,
    iconKey: r.icon_key,
    priceBundle: Number(r.price_bundle),
    estimatedWeeks: r.estimated_weeks,
    isPublished: r.is_published,
  }));

  const courses: CourseEntity[] = (coursesRes.data ?? []).map((r, idx) => ({
    id: r.id,
    code: r.code,
    slug: r.slug,
    title: r.title,
    summary: r.summary,
    levelLabel: r.level_label,
    priceIndividual: Number(r.price_individual),
    academicCredits: r.academic_credits,
    totalHours: r.total_hours,
    minPassingGrade: Number(r.min_passing_grade),
    minAttendancePct: Number(r.min_attendance_pct),
    isPublished: r.is_published,
    stepOrder: idx + 1,
    modules: modulesByCourse.get(r.id) ?? [],
  }));

  const edges: CoursePrerequisiteEdge[] = (edgesRes.data ?? []).map((e) => ({
    id: e.id,
    courseId: e.course_id,
    requiredCourseId: e.required_course_id,
    minGradeRequired: Number(e.min_grade_required),
  }));

  const pathItems: LearningPathItemEntity[] = (pathItemsRes.data ?? []).map((item) => ({
    learningPathId: item.learning_path_id,
    courseId: item.course_id,
    stepOrder: item.step_order,
    isMandatory: item.is_mandatory,
  }));

  const coursePathIds: Record<string, string[]> = {};
  for (const item of pathItems) {
    const existing = coursePathIds[item.courseId] ?? [];
    if (!existing.includes(item.learningPathId)) {
      existing.push(item.learningPathId);
      coursePathIds[item.courseId] = existing;
    }
  }

  return { terms, paths, courses, edges, pathItems, coursePathIds };
}

interface CohortCourseRelation {
  course_id: string;
}

interface CompletedEnrollmentRelationalRow {
  cohort_id: string;
  cohorts: CohortCourseRelation | CohortCourseRelation[] | null;
}

export async function listUserCompletedCourseIds(studentId: string): Promise<string[]> {
  if (!studentId || !studentId.trim()) {
    return [];
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('enrollments')
    .select('cohort_id, cohorts(course_id)')
    .eq('student_id', studentId)
    .eq('status', 'completed');

  if (!error && data) {
    const uniqueCourseIds = new Set<string>();
    const rows = data as unknown as CompletedEnrollmentRelationalRow[];

    for (const row of rows) {
      if (Array.isArray(row.cohorts)) {
        for (const cohort of row.cohorts) {
          if (cohort?.course_id) {
            uniqueCourseIds.add(cohort.course_id);
          }
        }
      } else if (row.cohorts?.course_id) {
        uniqueCourseIds.add(row.cohorts.course_id);
      }
    }

    return Array.from(uniqueCourseIds);
  }

  const { data: enrollments } = await supabase
    .from('enrollments')
    .select('cohort_id')
    .eq('student_id', studentId)
    .eq('status', 'completed');

  const cohortIds = (enrollments ?? []).map((row) => String(row.cohort_id));
  if (cohortIds.length === 0) {
    return [];
  }

  const { data: cohorts } = await supabase
    .from('cohorts')
    .select('course_id')
    .in('id', cohortIds);

  const uniqueCourseIds = new Set<string>();
  for (const cohort of cohorts ?? []) {
    uniqueCourseIds.add(String(cohort.course_id));
  }

  return Array.from(uniqueCourseIds);
}

export async function getActiveAcademicTerm(): Promise<AcademicTermEntity | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from('academic_terms')
    .select('id, code, name, start_date, end_date, status')
    .neq('status', 'closed')
    .order('start_date', { ascending: true })
    .limit(20);

  const rows = data ?? [];
  if (rows.length === 0) {
    return null;
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const selected =
    rows.find((row) => row.status === 'in_progress') ??
    rows.find((row) => row.status === 'enrollment_open') ??
    rows.find((row) => row.start_date >= todayIso) ??
    rows[0];

  return {
    id: selected.id,
    code: selected.code,
    name: selected.name,
    startDate: selected.start_date,
    endDate: selected.end_date,
    status: selected.status,
  };
}
