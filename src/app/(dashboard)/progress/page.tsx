import React from 'react';
import { redirect } from 'next/navigation';
import {
  formatVenezuelanGrade,
  normalizeBase100ToVe20,
  roundVenezuelanGrade,
} from '@/modules/academic-erp';
import { getCurrentUserProfile, getInitials } from '@/modules/iam';
import type { NexusGridSummaryTone } from '@/shared/components/grid';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/shared/lib/supabase/server';
import {
  ProgressKardexClient,
  type BoletaRowItem,
  type DayActivity,
  type EnrollmentsSummary,
  type LeaderboardEntry,
  type RepresentedStudent,
  type SolvencySummary,
  type TargetGamificationSummary,
} from './ProgressKardexClient';

interface ProgressPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

interface XpLedgerRow {
  final_xp_awarded: number;
  created_at: string;
}

interface CourseJoinShape {
  code: string;
  title: string;
}

interface CohortJoinShape {
  code: string;
  name: string;
  course_id: string;
  courses: CourseJoinShape | CourseJoinShape[] | null;
}

interface EnrollmentJoinRow {
  id: string;
  cohort_id?: string;
  status: string;
  final_grade: number | null;
  attendance_pct: number | null;
  cohorts?: CohortJoinShape | CohortJoinShape[] | null;
}

interface GuardianProfileShape {
  id: string;
  full_name: string;
  document_id: string | null;
  email: string;
}

interface GuardianJoinRow {
  student_id: string;
  relationship: string;
  is_primary: boolean;
  profiles: GuardianProfileShape | GuardianProfileShape[] | null;
}

interface GamificationJoinRow {
  user_id: string;
  total_xp: number;
  current_level: number;
  profiles: { full_name: string } | { full_name: string }[] | null;
}

interface TuitionInvoiceStatusRow {
  id: string;
  status: string;
}

function isMissingTableError(
  error: { code?: string | null; message?: string | null } | null,
): boolean {
  if (!error) return false;
  if (error.code === 'PGRST205' || error.code === '42P01') return true;
  const msg = (error.message ?? '').toLowerCase();
  return msg.includes('could not find the table') || msg.includes('does not exist');
}

function buildLastSevenDays(xpRows: XpLedgerRow[]): DayActivity[] {
  const byDay = new Map<string, { xp: number; count: number }>();

  for (const row of xpRows) {
    const key = row.created_at.slice(0, 10);
    const current = byDay.get(key) ?? { xp: 0, count: 0 };
    byDay.set(key, {
      xp: current.xp + Number(row.final_xp_awarded ?? 0),
      count: current.count + 1,
    });
  }

  const longFmt = new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
  const shortFmt = new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const days: DayActivity[] = [];

  for (let offset = 6; offset >= 0; offset -= 1) {
    const dayDate = new Date(todayUtc);
    dayDate.setUTCDate(todayUtc.getUTCDate() - offset);
    const dateKey = dayDate.toISOString().slice(0, 10);
    const isToday = offset === 0;
    const stats = byDay.get(dateKey) ?? { xp: 0, count: 0 };

    const formattedLong = longFmt.format(dayDate);
    const formattedShort = shortFmt.format(dayDate).replace('.', '');

    days.push({
      dateKey,
      label: isToday ? `Hoy (${formattedLong})` : formattedLong,
      shortLabel: isToday ? 'Hoy' : formattedShort,
      eventsCount: stats.count,
      xpEarned: stats.xp,
      isToday,
    });
  }

  return days;
}

function resolveEnrollmentStatusBadge(
  status: string,
  ve20Rounded: number,
  rawBase100: number,
  attendancePct: number,
): { label: string; tone: NexusGridSummaryTone } {
  switch (status) {
    case 'completed':
      return { label: 'Aprobada', tone: 'pass' };
    case 'failed_grade':
      return { label: 'Reprobada (Nota)', tone: 'fail' };
    case 'failed_attendance':
      return { label: 'Reprobada (Asistencia)', tone: 'fail' };
    case 'dropped':
      return { label: 'Retirada', tone: 'neutral' };
    case 'active':
    default: {
      if (attendancePct < 80) {
        return { label: 'En curso · Alerta asistencia', tone: 'warn' };
      }
      if (rawBase100 > 0 && ve20Rounded < 10) {
        return { label: 'En curso · En riesgo', tone: 'warn' };
      }
      if (rawBase100 > 0 && ve20Rounded >= 10) {
        return { label: 'En curso', tone: 'pass' };
      }
      return { label: 'En curso', tone: 'neutral' };
    }
  }
}

export default async function ProgressPage({ searchParams }: ProgressPageProps) {
  const user = await getCurrentUserProfile();
  if (!user) {
    redirect('/login');
  }

  const resolvedParams = searchParams ? await searchParams : {};
  const rawStudentParam = resolvedParams.student;
  const requestedStudentId =
    typeof rawStudentParam === 'string' ? rawStudentParam.trim() : undefined;

  const representedStudents: RepresentedStudent[] = [];
  let activeStudent: RepresentedStudent | null = null;
  let weeklyActivity: DayActivity[] = buildLastSevenDays([]);
  let leaderboard: LeaderboardEntry[] = [];
  let boletaRows: BoletaRowItem[] = [];
  let solvencySummary: SolvencySummary = {
    available: false,
    paidCount: 0,
    pendingCount: 0,
    underReviewCount: 0,
    totalInvoices: 0,
    isSolvent: true,
  };
  let targetGamification: TargetGamificationSummary = {
    xpTotal: user.xpTotal,
    currentLevel: user.currentLevel,
    streakDays: user.streakDays,
  };

  let enrollmentsCount: EnrollmentsSummary = {
    total: 0,
    active: 0,
    completed: user.role === 'guardian' ? 0 : user.completedCoursesCount,
    averageGrade: user.role === 'guardian' ? 0 : user.weightedGpa,
    averageGradeVe20:
      user.role === 'guardian' ? 0 : normalizeBase100ToVe20(user.weightedGpa),
    averageAttendance: user.role === 'guardian' ? 0 : user.attendancePct,
  };

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();

    if (user.role === 'guardian') {
      const { data: guardianJoinRows, error: guardianJoinError } = await supabase
        .from('student_guardians')
        .select(
          'student_id, relationship, is_primary, profiles!student_guardians_student_id_fkey(id, full_name, document_id, email)',
        )
        .eq('guardian_id', user.id)
        .order('is_primary', { ascending: false });

      if (!guardianJoinError && guardianJoinRows) {
        const seen = new Set<string>();
        const safeJoinRows = guardianJoinRows as unknown as GuardianJoinRow[];
        for (const row of safeJoinRows) {
          if (!row.student_id || seen.has(row.student_id)) continue;
          seen.add(row.student_id);
          const profileObj = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
          const fullName = profileObj?.full_name ?? 'Estudiante representado';
          representedStudents.push({
            id: row.student_id,
            fullName,
            documentId: profileObj?.document_id ?? null,
            email: profileObj?.email ?? '',
            relationship: row.relationship,
            isPrimary: Boolean(row.is_primary),
            initials: getInitials(fullName),
          });
        }
      } else if (guardianJoinError && !isMissingTableError(guardianJoinError)) {
        const { data: linkRows, error: linkError } = await supabase
          .from('student_guardians')
          .select('student_id, relationship, is_primary')
          .eq('guardian_id', user.id)
          .order('is_primary', { ascending: false });

        if (!linkError && linkRows && linkRows.length > 0) {
          const studentIds = Array.from(new Set(linkRows.map((l) => l.student_id)));
          const { data: profileRows } = await supabase
            .from('profiles')
            .select('id, full_name, document_id, email')
            .in('id', studentIds);

          const profileMap = new Map<string, GuardianProfileShape>();
          for (const p of profileRows ?? []) {
            profileMap.set(p.id, p);
          }

          const seen = new Set<string>();
          for (const link of linkRows) {
            if (!link.student_id || seen.has(link.student_id)) continue;
            seen.add(link.student_id);
            const prof = profileMap.get(link.student_id);
            const fullName = prof?.full_name ?? 'Estudiante representado';
            representedStudents.push({
              id: link.student_id,
              fullName,
              documentId: prof?.document_id ?? null,
              email: prof?.email ?? '',
              relationship: link.relationship,
              isPrimary: Boolean(link.is_primary),
              initials: getInitials(fullName),
            });
          }
        }
      }

      if (representedStudents.length > 0) {
        const matched = requestedStudentId
          ? representedStudents.find((s) => s.id === requestedStudentId)
          : undefined;
        activeStudent = matched ?? representedStudents[0] ?? null;
      }
    }

    const activeStudentId =
      user.role === 'guardian' ? (activeStudent?.id ?? null) : user.id;

    if (activeStudentId) {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6);
      sevenDaysAgo.setUTCHours(0, 0, 0, 0);

      const [
        { data: xpRows },
        enrollmentRes,
        { data: leaderboardRows },
        { data: studentGamificationRow },
        tuitionRes,
      ] = await Promise.all([
        supabase
          .from('xp_ledger')
          .select('final_xp_awarded, created_at')
          .eq('user_id', activeStudentId)
          .gte('created_at', sevenDaysAgo.toISOString())
          .order('created_at', { ascending: true }),
        supabase
          .from('enrollments')
          .select(
            'id, cohort_id, status, final_grade, attendance_pct, cohorts(code, name, course_id, courses(code, title))',
          )
          .eq('student_id', activeStudentId),
        supabase
          .from('user_gamification')
          .select('user_id, total_xp, current_level, profiles(full_name)')
          .order('total_xp', { ascending: false })
          .limit(10),
        supabase
          .from('user_gamification')
          .select('total_xp, current_level, current_streak_days')
          .eq('user_id', activeStudentId)
          .maybeSingle(),
        supabase
          .from('tuition_invoices')
          .select('id, status')
          .eq('student_id', activeStudentId),
      ]);

      weeklyActivity = buildLastSevenDays((xpRows as XpLedgerRow[] | null) ?? []);

      if (studentGamificationRow) {
        targetGamification = {
          xpTotal: Number(studentGamificationRow.total_xp ?? 0),
          currentLevel: Number(studentGamificationRow.current_level ?? 1),
          streakDays: Number(studentGamificationRow.current_streak_days ?? 0),
        };
      } else if (user.role === 'guardian') {
        targetGamification = {
          xpTotal: 0,
          currentLevel: 1,
          streakDays: 0,
        };
      }

      let safeEnrollments: EnrollmentJoinRow[] = [];
      if (!enrollmentRes.error && enrollmentRes.data) {
        safeEnrollments = enrollmentRes.data as unknown as EnrollmentJoinRow[];
      } else if (enrollmentRes.error) {
        const { data: fallbackEnr } = await supabase
          .from('enrollments')
          .select('id, cohort_id, status, final_grade, attendance_pct')
          .eq('student_id', activeStudentId);

        const rawList = fallbackEnr ?? [];
        const cohortIds = Array.from(new Set(rawList.map((e) => e.cohort_id)));
        const cohortMap = new Map<string, { code: string; name: string; course_id: string }>();
        const courseMap = new Map<string, CourseJoinShape>();

        if (cohortIds.length > 0) {
          const { data: cohortsData } = await supabase
            .from('cohorts')
            .select('id, code, name, course_id')
            .in('id', cohortIds);

          for (const c of cohortsData ?? []) {
            cohortMap.set(c.id, {
              code: c.code,
              name: c.name,
              course_id: c.course_id,
            });
          }

          const courseIds = Array.from(
            new Set((cohortsData ?? []).map((c) => c.course_id)),
          );
          if (courseIds.length > 0) {
            const { data: coursesData } = await supabase
              .from('courses')
              .select('id, code, title')
              .in('id', courseIds);
            for (const cr of coursesData ?? []) {
              courseMap.set(cr.id, { code: cr.code, title: cr.title });
            }
          }
        }

        safeEnrollments = rawList.map((e) => {
          const coh = cohortMap.get(e.cohort_id);
          const crs = coh ? courseMap.get(coh.course_id) ?? null : null;
          return {
            id: e.id,
            cohort_id: e.cohort_id,
            status: e.status,
            final_grade: e.final_grade,
            attendance_pct: e.attendance_pct,
            cohorts: coh
              ? {
                  code: coh.code,
                  name: coh.name,
                  course_id: coh.course_id,
                  courses: crs,
                }
              : null,
          };
        });
      }

      const active = safeEnrollments.filter((e) => e.status === 'active').length;
      const completed = safeEnrollments.filter((e) => e.status === 'completed').length;

      boletaRows = safeEnrollments.map((row) => {
        const cohortObj = Array.isArray(row.cohorts) ? row.cohorts[0] : row.cohorts;
        const courseObj = cohortObj
          ? Array.isArray(cohortObj.courses)
            ? cohortObj.courses[0]
            : cohortObj.courses
          : null;

        const rawBase100 = Number(row.final_grade ?? 0);
        const gradeVe20Raw = normalizeBase100ToVe20(rawBase100);
        const gradeVe20Rounded = roundVenezuelanGrade(gradeVe20Raw);
        const gradeVe20Formatted =
          row.final_grade === null || row.final_grade === undefined
            ? '—'
            : formatVenezuelanGrade(gradeVe20Raw);
        const attendancePct = Number(row.attendance_pct ?? 0);
        const badge = resolveEnrollmentStatusBadge(
          row.status,
          gradeVe20Rounded,
          rawBase100,
          attendancePct,
        );

        return {
          enrollmentId: row.id,
          courseCode: courseObj?.code ?? 'ASIG',
          courseTitle: courseObj?.title ?? 'Asignatura sin título',
          cohortCode: cohortObj?.code ?? 'SEC',
          cohortName: cohortObj?.name ?? 'Sección regular',
          attendancePct,
          finalGradeBase100: rawBase100,
          gradeVe20Raw,
          gradeVe20Rounded,
          gradeVe20Formatted,
          status: row.status,
          statusLabel: badge.label,
          statusTone: badge.tone,
        };
      });

      const averageGrade =
        safeEnrollments.length > 0
          ? Number(
              (
                safeEnrollments.reduce((acc, e) => acc + Number(e.final_grade ?? 0), 0) /
                safeEnrollments.length
              ).toFixed(2),
            )
          : 0;

      const averageGradeVe20 =
        boletaRows.length > 0
          ? Number(
              (
                boletaRows.reduce((acc, r) => acc + r.gradeVe20Raw, 0) / boletaRows.length
              ).toFixed(2),
            )
          : 0;

      const averageAttendance =
        safeEnrollments.length > 0
          ? Number(
              (
                safeEnrollments.reduce((acc, e) => acc + Number(e.attendance_pct ?? 0), 0) /
                safeEnrollments.length
              ).toFixed(2),
            )
          : 0;

      enrollmentsCount = {
        total: safeEnrollments.length,
        active,
        completed,
        averageGrade,
        averageGradeVe20,
        averageAttendance,
      };

      const safeLeaderboard = (leaderboardRows as GamificationJoinRow[] | null) ?? [];
      leaderboard = safeLeaderboard.map((row, index) => {
        const profileObj = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
        const name = profileObj?.full_name ?? 'Estudiante Nexus';
        return {
          rank: index + 1,
          userId: row.user_id,
          initials: getInitials(name),
          name,
          pts: Number(row.total_xp ?? 0),
          level: Number(row.current_level ?? 1),
          isUser: row.user_id === activeStudentId,
        };
      });

      if (!tuitionRes.error && tuitionRes.data) {
        const invoiceRows = tuitionRes.data as TuitionInvoiceStatusRow[];
        const paidCount = invoiceRows.filter((inv) => inv.status === 'paid').length;
        const pendingCount = invoiceRows.filter(
          (inv) => inv.status === 'pending' || inv.status === 'failed',
        ).length;
        const underReviewCount = invoiceRows.filter(
          (inv) => inv.status === 'under_review',
        ).length;
        solvencySummary = {
          available: true,
          paidCount,
          pendingCount,
          underReviewCount,
          totalInvoices: invoiceRows.length,
          isSolvent: pendingCount === 0 && underReviewCount === 0,
        };
      } else if (tuitionRes.error && isMissingTableError(tuitionRes.error)) {
        solvencySummary = {
          available: false,
          paidCount: 0,
          pendingCount: 0,
          underReviewCount: 0,
          totalInvoices: 0,
          isSolvent: true,
        };
      }
    }
  }

  return (
    <ProgressKardexClient
      user={user}
      weeklyActivity={weeklyActivity}
      leaderboard={leaderboard}
      enrollmentsCount={enrollmentsCount}
      representedStudents={representedStudents}
      activeStudent={activeStudent}
      boletaRows={boletaRows}
      solvencySummary={solvencySummary}
      targetGamification={targetGamification}
    />
  );
}
