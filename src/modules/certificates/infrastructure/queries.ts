'use server';

import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from '@/shared/lib/supabase/server';
import type { UserProfile } from '@/modules/iam';
import type {
  CertificateDocumentType,
  CertificateInstitutionSnapshot,
  CertificateSnapshotEntity,
  CertificateVerificationPayload,
  ConstanciaSectionOption,
  ConstanciaSnapshotPayload,
  ConstanciaSolvencySnapshot,
  ConstanciaStudentOption,
  ConstanciaSubjectItem,
  ConstanciaTargetOptions,
  ConstanciaTermOption,
} from '../domain/entities';

const VALID_DOCUMENT_TYPES: readonly CertificateDocumentType[] = [
  'course_completion',
  'constancia_estudio',
  'constancia_inscripcion',
  'constancia_solvencia',
  'constancia_calificaciones',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toStringOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function normalizeDocumentType(value: unknown): CertificateDocumentType {
  if (
    typeof value === 'string' &&
    (VALID_DOCUMENT_TYPES as readonly string[]).includes(value)
  ) {
    return value as CertificateDocumentType;
  }
  return 'course_completion';
}

function parseSubjectsList(raw: unknown): ConstanciaSubjectItem[] {
  if (!Array.isArray(raw)) return [];
  const items: ConstanciaSubjectItem[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    items.push({
      courseCode: String(entry.course_code ?? ''),
      courseTitle: String(entry.course_title ?? ''),
      cohortCode: String(entry.cohort_code ?? ''),
      finalGrade: toFiniteNumber(entry.final_grade, 0),
      roundedVe: toFiniteNumber(entry.rounded_ve, 0),
      attendancePct: toFiniteNumber(entry.attendance_pct, 0),
      status: String(entry.status ?? 'active'),
    });
  }
  return items;
}

function parseSolvencySnapshot(
  raw: unknown
): ConstanciaSolvencySnapshot | null {
  if (!isRecord(raw)) return null;
  return {
    isSolvent: Boolean(raw.is_solvent),
    paidInvoicesCount: toFiniteNumber(raw.paid_invoices_count, 0),
    pendingInvoicesCount: toFiniteNumber(raw.pending_invoices_count, 0),
    pendingOrdersCount: toFiniteNumber(raw.pending_orders_count, 0),
    paidUsd: toFiniteNumber(raw.paid_usd, 0),
    pendingUsd: toFiniteNumber(raw.pending_usd, 0),
  };
}

function parseSnapshotPayload(raw: unknown): ConstanciaSnapshotPayload | null {
  if (!isRecord(raw)) return null;
  const subjects = parseSubjectsList(raw.subjects);
  const solvency = parseSolvencySnapshot(raw.solvency);

  return {
    documentType: toStringOrNull(raw.document_type) ?? undefined,
    documentTitle: toStringOrNull(raw.document_title) ?? undefined,
    academicTermId: toStringOrNull(raw.academic_term_id),
    academicTermCode: toStringOrNull(raw.academic_term_code),
    academicTermName: toStringOrNull(raw.academic_term_name),
    sectionId: toStringOrNull(raw.section_id),
    sectionLabel: toStringOrNull(raw.section_label),
    enrollmentsCount:
      raw.enrollments_count !== undefined
        ? toFiniteNumber(raw.enrollments_count, 0)
        : undefined,
    subjects,
    solvency,
  };
}

function parseInstitutionSnapshot(
  raw: unknown
): CertificateInstitutionSnapshot | null {
  if (!isRecord(raw)) return null;
  return {
    institutionName:
      toStringOrNull(raw.institution_name) ?? 'Academia Nexus',
    institutionTagline:
      toStringOrNull(raw.institution_tagline) ??
      'Formación y Control Académico',
    directorName:
      toStringOrNull(raw.director_name) ?? 'Dirección Académica',
    directorTitle:
      toStringOrNull(raw.director_title) ?? 'Director(a) del Plantel',
    institutionCode: toStringOrNull(raw.institution_code),
    cityLabel: toStringOrNull(raw.city_label) ?? 'Caracas, Venezuela',
    gradingScale: toFiniteNumber(raw.grading_scale, 20),
    minPassingGrade: toFiniteNumber(raw.min_passing_grade, 10),
  };
}

function isMissingColumnOrTableError(
  code?: string | null,
  message?: string | null
): boolean {
  const lower = (message ?? '').toLowerCase();
  return (
    code === '42703' ||
    code === '42P01' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    lower.includes('does not exist') ||
    lower.includes('could not find')
  );
}

export async function listIssuedCertificates(
  limit = 20
): Promise<CertificateSnapshotEntity[]> {
  if (!isSupabaseConfigured()) {
    return [];
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from('certificates')
    .select(
      'id, document_type, academic_term_id, section_id, snapshot_payload, verification_code, student_full_name_snapshot, student_document_snapshot, course_code_snapshot, course_title_snapshot, academic_credits_snapshot, final_grade_snapshot, attendance_pct_snapshot, signature_hash, is_revoked, revoked_reason, issued_at'
    )
    .order('issued_at', { ascending: false })
    .limit(limit);

  if (error && isMissingColumnOrTableError(error.code, error.message)) {
    const legacy = await supabase
      .from('certificates')
      .select(
        'id, verification_code, student_full_name_snapshot, student_document_snapshot, course_code_snapshot, course_title_snapshot, academic_credits_snapshot, final_grade_snapshot, attendance_pct_snapshot, signature_hash, is_revoked, revoked_reason, issued_at'
      )
      .order('issued_at', { ascending: false })
      .limit(limit);

    return (legacy.data ?? []).map((row) => ({
      id: row.id,
      certificateId: row.id,
      documentType: 'course_completion' as const,
      verificationCode: row.verification_code,
      studentFullName: row.student_full_name_snapshot,
      studentDocument: row.student_document_snapshot,
      courseCode: row.course_code_snapshot,
      courseTitle: row.course_title_snapshot,
      academicCredits: row.academic_credits_snapshot,
      finalGrade: Number(row.final_grade_snapshot),
      attendancePct: Number(row.attendance_pct_snapshot),
      signatureHash: row.signature_hash,
      isRevoked: row.is_revoked,
      revokedReason: row.revoked_reason,
      issuedAt: row.issued_at,
    }));
  }

  return (data ?? []).map((row) => {
    const parsedPayload = parseSnapshotPayload(row.snapshot_payload);
    return {
      id: row.id,
      certificateId: row.id,
      documentType: normalizeDocumentType(row.document_type),
      verificationCode: row.verification_code,
      studentFullName: row.student_full_name_snapshot,
      studentDocument: row.student_document_snapshot,
      courseCode: row.course_code_snapshot,
      courseTitle: row.course_title_snapshot,
      academicCredits: row.academic_credits_snapshot,
      finalGrade: Number(row.final_grade_snapshot),
      attendancePct: Number(row.attendance_pct_snapshot),
      signatureHash: row.signature_hash,
      isRevoked: row.is_revoked,
      revokedReason: row.revoked_reason,
      issuedAt: row.issued_at,
      academicTermCode: parsedPayload?.academicTermCode ?? null,
      academicTermName: parsedPayload?.academicTermName ?? null,
      sectionLabel: parsedPayload?.sectionLabel ?? null,
      snapshotPayload: parsedPayload,
    };
  });
}

export async function verifyCertificateByCodeRpc(
  verificationCode: string
): Promise<CertificateVerificationPayload> {
  const cleanCode = verificationCode.trim().toUpperCase();
  if (!isSupabaseConfigured() || !cleanCode) {
    return {
      found: false,
      status: 'NOT_FOUND',
      verificationCode: cleanCode,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('fn_verify_certificate_by_code', {
    p_verification_code: cleanCode,
  });

  if (error || !isRecord(data)) {
    return {
      found: false,
      status: 'NOT_FOUND',
      verificationCode: cleanCode,
    };
  }

  const found = Boolean(data.found);
  const rawStatus = data.status;
  const status: CertificateVerificationPayload['status'] =
    rawStatus === 'VALID' || rawStatus === 'REVOKED'
      ? rawStatus
      : 'NOT_FOUND';

  if (!found || status === 'NOT_FOUND') {
    return {
      found: false,
      status: 'NOT_FOUND',
      verificationCode: cleanCode,
    };
  }

  const resolvedCode = String(data.verification_code ?? cleanCode);
  const certificateId = toStringOrNull(data.certificate_id);
  const snapshotPayload = parseSnapshotPayload(data.snapshot_payload);

  return {
    found: true,
    status,
    verificationCode: resolvedCode,
    certificate: {
      id: certificateId ?? resolvedCode,
      certificateId: certificateId ?? undefined,
      documentType: normalizeDocumentType(data.document_type),
      verificationCode: resolvedCode,
      studentFullName: String(data.student_full_name ?? ''),
      studentDocument: String(data.student_document ?? ''),
      courseCode: String(data.course_code ?? ''),
      courseTitle: String(data.course_title ?? ''),
      academicCredits: toFiniteNumber(data.academic_credits, 0),
      finalGrade: toFiniteNumber(data.final_grade, 0),
      attendancePct: toFiniteNumber(data.attendance_pct, 0),
      signatureHash: String(data.signature_hash ?? ''),
      isRevoked: Boolean(data.is_revoked),
      revokedReason: toStringOrNull(data.revoked_reason),
      issuedAt: String(data.issued_at ?? ''),
      academicTermCode:
        toStringOrNull(data.academic_term_code) ??
        snapshotPayload?.academicTermCode ??
        null,
      academicTermName:
        toStringOrNull(data.academic_term_name) ??
        snapshotPayload?.academicTermName ??
        null,
      sectionLabel:
        toStringOrNull(data.section_label) ??
        snapshotPayload?.sectionLabel ??
        null,
      snapshotPayload,
      institution: parseInstitutionSnapshot(data.institution),
    },
  };
}

export async function listConstanciaIssuanceOptions(
  currentUser: UserProfile | null
): Promise<ConstanciaTargetOptions> {
  if (!currentUser || !isSupabaseConfigured()) {
    return { students: [], terms: [], sections: [] };
  }

  const allowedRoles = new Set([
    'super_admin',
    'coordinator',
    'student',
    'guardian',
  ]);
  if (!allowedRoles.has(currentUser.role)) {
    return { students: [], terms: [], sections: [] };
  }

  const supabase = await createSupabaseServerClient();

  const [termsRes, sectionsRes, gradeLevelsRes] = await Promise.all([
    supabase
      .from('academic_terms')
      .select('id, code, name, status')
      .in('status', ['planning', 'enrollment_open', 'in_progress'])
      .order('start_date', { ascending: false })
      .limit(30),
    supabase
      .from('sections')
      .select('id, code, name, section_letter, academic_term_id, grade_level_id')
      .order('code', { ascending: true })
      .limit(100),
    supabase
      .from('grade_levels')
      .select('id, name')
      .eq('is_active', true),
  ]);

  const terms: ConstanciaTermOption[] = (termsRes.data ?? []).map((term) => ({
    id: term.id,
    code: term.code,
    name: term.name,
    status: term.status,
  }));

  const gradeLevelMap = new Map<string, string>();
  if (!gradeLevelsRes.error) {
    for (const level of gradeLevelsRes.data ?? []) {
      gradeLevelMap.set(level.id, level.name);
    }
  }

  const sections: ConstanciaSectionOption[] =
    sectionsRes.error &&
    isMissingColumnOrTableError(
      sectionsRes.error.code,
      sectionsRes.error.message
    )
      ? []
      : (sectionsRes.data ?? []).map((section) => ({
          id: section.id,
          code: section.code,
          name: section.name,
          sectionLetter: section.section_letter,
          academicTermId: section.academic_term_id,
          gradeLevelName: gradeLevelMap.get(section.grade_level_id) ?? null,
        }));

  let students: ConstanciaStudentOption[] = [];

  if (currentUser.role === 'student') {
    students = [
      {
        id: currentUser.id,
        fullName: currentUser.fullName,
        documentId: currentUser.documentId,
        email: currentUser.email,
      },
    ];
  } else if (currentUser.role === 'guardian') {
    const { data: links, error: linksError } = await supabase
      .from('student_guardians')
      .select('student_id, relationship, is_primary')
      .eq('guardian_id', currentUser.id)
      .order('is_primary', { ascending: false });

    if (!linksError && links && links.length > 0) {
      const studentIds = Array.from(new Set(links.map((l) => l.student_id)));
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, full_name, document_id, email, is_active')
        .in('id', studentIds)
        .eq('is_active', true)
        .order('full_name', { ascending: true });

      const relationshipByStudent = new Map<string, string>();
      for (const link of links) {
        if (!relationshipByStudent.has(link.student_id)) {
          relationshipByStudent.set(link.student_id, link.relationship);
        }
      }

      students = (profilesData ?? []).map((profile) => ({
        id: profile.id,
        fullName: profile.full_name,
        documentId: profile.document_id,
        email: profile.email,
        relationshipLabel: relationshipByStudent.get(profile.id),
      }));
    }
  } else {
    const { data: studentRoles } = await supabase
      .from('user_roles')
      .select('user_id')
      .eq('role', 'student')
      .limit(300);

    const studentIds = Array.from(
      new Set((studentRoles ?? []).map((r) => r.user_id))
    );

    if (studentIds.length > 0) {
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, full_name, document_id, email')
        .in('id', studentIds)
        .eq('is_active', true)
        .order('full_name', { ascending: true })
        .limit(80);

      students = (profilesData ?? []).map((profile) => ({
        id: profile.id,
        fullName: profile.full_name,
        documentId: profile.document_id,
        email: profile.email,
      }));
    }
  }

  return { students, terms, sections };
}
