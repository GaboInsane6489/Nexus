import type { RiskLevel } from '@/shared/types/database.types';

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused';
export type EvaluationType = 'exam' | 'quiz' | 'assignment' | 'project' | 'participation';
export type RectificationStatus = 'pending' | 'approved' | 'rejected';
export type LiceoLapsoCode = 'L1' | 'L2' | 'L3' | 'REV';

/**
 * Calificaciones por lapso (escala venezolana 0–20) para cálculo de definitiva anual de Liceo.
 */
export interface LiceoLapsoGradeInput {
  lapso1: number | null;
  lapso2: number | null;
  lapso3: number | null;
  revision?: number | null;
}

/**
 * Resultado determinístico del promedio definitivo anual de Liceo en escala 0–20.
 */
export interface LiceoAnnualDefinitiveResult {
  averageRaw: number;
  roundedDefinitive: number;
  usedRevision: boolean;
  passed: boolean;
}

export interface ClassSessionEntity {
  id: string;
  cohortId: string;
  sessionNumber: number;
  title: string;
  startsAt: string;
  endsAt: string;
  meetingOrRoomUrl: string | null;
  isAttendanceTaken: boolean;
}

export interface EvaluationItemEntity {
  id: string;
  cohortId: string;
  title: string;
  type: EvaluationType;
  weightPct: number;
  dueDate: string;
  allowLateSubmission: boolean;
  sortOrder: number;
}

export interface CohortErpAuditSummary {
  cohortId: string;
  cohortStatus: string;
  evaluationItemsCount: number;
  totalWeightPct: number;
  isWeightInvariantValid: boolean;
  scheduledSessionsCount: number;
  canCloseActa: boolean;
}

export interface CohortErpBundle {
  cohortId: string;
  cohortCode: string;
  cohortName: string;
  cohortStatus: string;
  scheduleLabel: string;
  courseCode: string;
  courseTitle: string;
  minPassingGrade: number;
  minAttendancePct: number;
  sessions: ClassSessionEntity[];
  evaluationItems: EvaluationItemEntity[];
  audit: CohortErpAuditSummary;
}

export interface AttendanceCalculationResult {
  currentAttendancePct: number;
  maxPossibleAttendancePct: number;
  riskLevel: RiskLevel;
  effectivePresentUnits: number;
  dictatedSessionsCount: number;
  totalSessionsCount: number;
}

export type SectionBoletaScopeKind = 'section' | 'cohort';

export interface SectionBoletaScopeOption {
  scopeKey: string;
  kind: SectionBoletaScopeKind;
  sectionId: string | null;
  cohortId: string | null;
  code: string;
  label: string;
  subLabel: string;
  academicTermId: string | null;
  termLabel: string | null;
}

export interface AcademicLapsoOption {
  id: string;
  academicTermId: string;
  lapsoNumber: number;
  code: string;
  name: string;
  weightPct: number;
}

export interface SectionBoletaScopesResult {
  scopes: SectionBoletaScopeOption[];
  lapsos: AcademicLapsoOption[];
}

export interface SectionBoletaSubject {
  cohortId: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  minPassingGrade: number;
  minAttendancePct: number;
  instructorName: string;
}

export interface SectionBoletaStudentSubjectGrade {
  grade: number;
  roundedVe: number;
  attendancePct: number;
  status: string;
}

export interface SectionBoletaStudentRow {
  studentId: string;
  studentName: string;
  studentDocument: string;
  avgGrade: number;
  avgVe: number;
  avgAttendance: number;
  gradesByCohort: Record<string, SectionBoletaStudentSubjectGrade>;
}

export interface SectionBoletaInstitutionMeta {
  institutionName: string;
  institutionTagline: string;
  directorName: string;
  directorTitle: string;
  institutionCode: string | null;
  cityLabel: string;
  gradingScale: number;
  minPassingGrade: number;
}

export interface SectionBoletaHeaderMeta {
  id: string;
  code: string;
  name: string;
  sectionLetter: string;
  gradeLevelName: string;
  termCode: string | null;
  termName: string | null;
  homeroomTeacherName: string;
}

export interface SectionBoletaLapsoMeta {
  id: string;
  lapsoNumber: number;
  code: string;
  name: string;
  weightPct: number;
}

export interface SectionBoletaConsolidatedBundle {
  generatedAt: string;
  institution: SectionBoletaInstitutionMeta;
  section: SectionBoletaHeaderMeta;
  lapso: SectionBoletaLapsoMeta | null;
  subjects: SectionBoletaSubject[];
  students: SectionBoletaStudentRow[];
}
