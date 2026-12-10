'use server';

import { createSupabaseServerClient } from '@/shared/lib/supabase/server';
import type { AppRole } from '@/shared/types/database.types';
import type {
  BcvExchangeRateEntity,
  CohortEligibilityResult,
  CohortOfferingEntity,
  CouponEntity,
  OrderStatus,
  PaymentMethod,
  TuitionConcept,
  TuitionInvoiceEntity,
} from '../domain/entities';

export interface OrderLineSummary {
  id: string;
  itemType: string;
  cohortId: string | null;
  cohortCode: string;
  cohortName: string;
  courseTitle: string;
  unitPrice: number;
}

export interface StudentOrderSummary {
  id: string;
  invoiceNumber: string;
  subtotalAmount: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
  method: PaymentMethod;
  paymentStatus: OrderStatus;
  receiptFileUrl: string | null;
  paidAt: string | null;
  createdAt: string;
  items: OrderLineSummary[];
}

export interface PendingTreasuryOrderSummary {
  id: string;
  invoiceNumber: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  subtotalAmount: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
  method: PaymentMethod;
  paymentStatus: OrderStatus;
  receiptFileUrl: string | null;
  createdAt: string;
  items: OrderLineSummary[];
}

export interface CatalogSelectOptions {
  courses: Array<{
    id: string;
    code: string;
    title: string;
    priceIndividual: number;
  }>;
  terms: Array<{
    id: string;
    code: string;
    name: string;
    status: string;
  }>;
  instructors: Array<{
    id: string;
    fullName: string;
    email: string;
    role: string;
  }>;
}

export async function listActiveCoupons(limit = 20): Promise<CouponEntity[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from('coupons')
    .select(
      'id, code, description, discount_pct, max_uses, current_uses, is_active, valid_until'
    )
    .eq('is_active', true)
    .order('discount_pct', { ascending: true })
    .limit(limit);

  return (data ?? []).map((row) => ({
    id: row.id,
    code: row.code,
    description: row.description,
    discountPct: Number(row.discount_pct),
    maxUses: row.max_uses,
    currentUses: row.current_uses,
    isActive: row.is_active,
    validUntil: row.valid_until,
  }));
}

export async function findCouponByCode(code: string): Promise<CouponEntity | null> {
  const supabase = await createSupabaseServerClient();
  const normalized = code.trim().toUpperCase();
  const { data } = await supabase
    .from('coupons')
    .select(
      'id, code, description, discount_pct, max_uses, current_uses, is_active, valid_until'
    )
    .eq('code', normalized)
    .eq('is_active', true)
    .single();

  if (!data) return null;

  return {
    id: data.id,
    code: data.code,
    description: data.description,
    discountPct: Number(data.discount_pct),
    maxUses: data.max_uses,
    currentUses: data.current_uses,
    isActive: data.is_active,
    validUntil: data.valid_until,
  };
}

export async function getCommerceOfferingsSnapshot(): Promise<{
  cohorts: CohortOfferingEntity[];
  coupons: CouponEntity[];
}> {
  const supabase = await createSupabaseServerClient();

  const [cohortsRes, coursesRes, termsRes, prereqsRes, coupons] = await Promise.all([
    supabase
      .from('cohorts')
      .select(
        'id, code, name, course_id, academic_term_id, schedule_label, max_students, enrolled_count, start_date, end_date, status'
      )
      .order('code', { ascending: true })
      .limit(50),
    supabase
      .from('courses')
      .select(
        'id, code, title, price_individual, academic_credits, min_passing_grade, min_attendance_pct'
      )
      .limit(50),
    supabase.from('academic_terms').select('id, code').limit(20),
    supabase
      .from('course_prerequisites')
      .select('course_id, required_course_id, min_grade_required')
      .limit(100),
    listActiveCoupons(20),
  ]);

  const courseMap = new Map<
    string,
    {
      id: string;
      code: string;
      title: string;
      priceIndividual: number;
      academicCredits: number;
      minPassingGrade: number;
      minAttendancePct: number;
    }
  >();

  for (const c of coursesRes.data ?? []) {
    courseMap.set(c.id, {
      id: c.id,
      code: c.code,
      title: c.title,
      priceIndividual: Number(c.price_individual),
      academicCredits: c.academic_credits,
      minPassingGrade: Number(c.min_passing_grade),
      minAttendancePct: Number(c.min_attendance_pct),
    });
  }

  const termCodeMap = new Map<string, string>();
  for (const t of termsRes.data ?? []) {
    termCodeMap.set(t.id, t.code);
  }

  const prereqsByCourse = new Map<
    string,
    CohortOfferingEntity['requiredPrerequisites']
  >();
  for (const p of prereqsRes.data ?? []) {
    const reqCourse = courseMap.get(p.required_course_id);
    if (!reqCourse) continue;
    const list = prereqsByCourse.get(p.course_id) ?? [];
    list.push({
      requiredCourseId: p.required_course_id,
      code: reqCourse.code,
      title: reqCourse.title,
      minGradeRequired: Number(p.min_grade_required),
    });
    prereqsByCourse.set(p.course_id, list);
  }

  const cohorts: CohortOfferingEntity[] = (cohortsRes.data ?? []).map((row) => {
    const course = courseMap.get(row.course_id);
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      courseId: row.course_id,
      courseCode: course?.code ?? '',
      courseTitle: course?.title ?? row.name,
      coursePrice: course?.priceIndividual ?? 0,
      courseCredits: course?.academicCredits ?? 0,
      minPassingGrade: course?.minPassingGrade ?? 0,
      minAttendancePct: course?.minAttendancePct ?? 0,
      academicTermCode: termCodeMap.get(row.academic_term_id) ?? '',
      scheduleLabel: row.schedule_label,
      maxStudents: row.max_students,
      enrolledCount: row.enrolled_count,
      availableSeats: Math.max(0, row.max_students - row.enrolled_count),
      startDate: row.start_date,
      endDate: row.end_date,
      status: row.status,
      requiredPrerequisites: prereqsByCourse.get(row.course_id) ?? [],
    };
  });

  return { cohorts, coupons };
}

export async function checkCohortEligibilityRpc(
  cohortId: string,
  studentId: string
): Promise<CohortEligibilityResult> {
  if (!studentId || !studentId.trim()) {
    return {
      eligible: false,
      reason: 'COHORT_NOT_FOUND',
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc(
    'fn_check_cohort_enrollment_eligibility',
    {
      p_student_id: studentId,
      p_cohort_id: cohortId,
    }
  );

  if (error || !data || typeof data !== 'object') {
    return {
      eligible: false,
      reason: 'COHORT_NOT_FOUND',
    };
  }

  const payload = data as Record<string, unknown>;
  return {
    eligible: Boolean(payload.eligible),
    reason: (payload.reason as CohortEligibilityResult['reason']) ?? 'OK',
    availableSeats:
      typeof payload.available_seats === 'number'
        ? payload.available_seats
        : undefined,
    missingPrerequisites: Array.isArray(payload.missing_prerequisites)
      ? (payload.missing_prerequisites as CohortEligibilityResult['missingPrerequisites'])
      : undefined,
  };
}

async function buildOrderItemsMap(
  orderIds: string[]
): Promise<Map<string, OrderLineSummary[]>> {
  const result = new Map<string, OrderLineSummary[]>();
  if (orderIds.length === 0) return result;

  const supabase = await createSupabaseServerClient();
  const { data: itemRows } = await supabase
    .from('order_items')
    .select('id, order_id, item_type, course_id, target_cohort_id, unit_price')
    .in('order_id', orderIds);

  const cohortIds = Array.from(
    new Set(
      (itemRows ?? [])
        .map((i) => i.target_cohort_id)
        .filter((id): id is string => Boolean(id))
    )
  );
  const directCourseIds = Array.from(
    new Set(
      (itemRows ?? [])
        .map((i) => i.course_id)
        .filter((id): id is string => Boolean(id))
    )
  );

  const cohortsMap = new Map<
    string,
    { code: string; name: string; courseId: string }
  >();
  if (cohortIds.length > 0) {
    const { data: cohortsData } = await supabase
      .from('cohorts')
      .select('id, code, name, course_id')
      .in('id', cohortIds);

    for (const c of cohortsData ?? []) {
      cohortsMap.set(c.id, {
        code: c.code,
        name: c.name,
        courseId: c.course_id,
      });
    }
  }

  const allCourseIds = Array.from(
    new Set([
      ...directCourseIds,
      ...Array.from(cohortsMap.values()).map((c) => c.courseId),
    ])
  );
  const coursesMap = new Map<string, string>();
  if (allCourseIds.length > 0) {
    const { data: coursesData } = await supabase
      .from('courses')
      .select('id, title')
      .in('id', allCourseIds);

    for (const cr of coursesData ?? []) {
      coursesMap.set(cr.id, cr.title);
    }
  }

  for (const item of itemRows ?? []) {
    const cohort = item.target_cohort_id
      ? cohortsMap.get(item.target_cohort_id)
      : undefined;
    const resolvedCourseId = item.course_id ?? cohort?.courseId ?? '';
    const line: OrderLineSummary = {
      id: item.id,
      itemType: item.item_type,
      cohortId: item.target_cohort_id,
      cohortCode: cohort?.code ?? '',
      cohortName: cohort?.name ?? '',
      courseTitle: coursesMap.get(resolvedCourseId) ?? cohort?.name ?? '',
      unitPrice: Number(item.unit_price),
    };
    const list = result.get(item.order_id) ?? [];
    list.push(line);
    result.set(item.order_id, list);
  }

  return result;
}

export interface OrdersPaginationOptions {
  limit?: number;
  offset?: number;
}

export async function listStudentOrders(
  studentId: string,
  options?: OrdersPaginationOptions
): Promise<StudentOrderSummary[]> {
  if (!studentId || !studentId.trim()) return [];

  const limit = Math.max(1, Math.floor(options?.limit ?? 50));
  const offset = Math.max(0, Math.floor(options?.offset ?? 0));

  const supabase = await createSupabaseServerClient();
  const { data: ordersData } = await supabase
    .from('orders')
    .select(
      'id, invoice_number, subtotal_amount, discount_amount, total_amount, currency, method, payment_status, receipt_file_url, paid_at, created_at'
    )
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  const orders = ordersData ?? [];
  if (orders.length === 0) return [];

  const itemsByOrder = await buildOrderItemsMap(orders.map((o) => o.id));

  return orders.map((row) => ({
    id: row.id,
    invoiceNumber: row.invoice_number,
    subtotalAmount: Number(row.subtotal_amount),
    discountAmount: Number(row.discount_amount),
    totalAmount: Number(row.total_amount),
    currency: row.currency,
    method: row.method,
    paymentStatus: row.payment_status,
    receiptFileUrl: row.receipt_file_url,
    paidAt: row.paid_at,
    createdAt: row.created_at,
    items: itemsByOrder.get(row.id) ?? [],
  }));
}

export async function listPendingTreasuryOrders(
  options?: OrdersPaginationOptions
): Promise<PendingTreasuryOrderSummary[]> {
  const limit = Math.max(1, Math.floor(options?.limit ?? 50));
  const offset = Math.max(0, Math.floor(options?.offset ?? 0));

  const supabase = await createSupabaseServerClient();
  const { data: ordersData } = await supabase
    .from('orders')
    .select(
      'id, invoice_number, student_id, subtotal_amount, discount_amount, total_amount, currency, method, payment_status, receipt_file_url, created_at'
    )
    .in('payment_status', ['pending', 'under_review'])
    .order('created_at', { ascending: true })
    .range(offset, offset + limit - 1);

  const orders = ordersData ?? [];
  if (orders.length === 0) return [];

  const studentIds = Array.from(new Set(orders.map((o) => o.student_id)));
  const [profilesRes, itemsByOrder] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, email')
      .in('id', studentIds),
    buildOrderItemsMap(orders.map((o) => o.id)),
  ]);

  const profileMap = new Map<string, { fullName: string; email: string }>();
  for (const p of profilesRes.data ?? []) {
    profileMap.set(p.id, { fullName: p.full_name, email: p.email });
  }

  return orders.map((row) => {
    const student = profileMap.get(row.student_id);
    return {
      id: row.id,
      invoiceNumber: row.invoice_number,
      studentId: row.student_id,
      studentName: student?.fullName ?? '',
      studentEmail: student?.email ?? '',
      subtotalAmount: Number(row.subtotal_amount),
      discountAmount: Number(row.discount_amount),
      totalAmount: Number(row.total_amount),
      currency: row.currency,
      method: row.method,
      paymentStatus: row.payment_status,
      receiptFileUrl: row.receipt_file_url,
      createdAt: row.created_at,
      items: itemsByOrder.get(row.id) ?? [],
    };
  });
}

export async function listCatalogSelectOptions(): Promise<CatalogSelectOptions> {
  const supabase = await createSupabaseServerClient();

  const [coursesRes, termsRes, roleRowsRes] = await Promise.all([
    supabase
      .from('courses')
      .select('id, code, title, price_individual')
      .eq('is_published', true)
      .order('code', { ascending: true })
      .limit(100),
    supabase
      .from('academic_terms')
      .select('id, code, name, status')
      .in('status', ['planning', 'enrollment_open', 'in_progress'])
      .order('start_date', { ascending: true })
      .limit(30),
    supabase
      .from('user_roles')
      .select('user_id, role')
      .in('role', ['instructor', 'coordinator', 'super_admin'])
      .limit(100),
  ]);

  const roleMap = new Map<string, string>();
  for (const r of roleRowsRes.data ?? []) {
    roleMap.set(r.user_id, r.role);
  }

  const staffIds = Array.from(roleMap.keys());
  let instructors: CatalogSelectOptions['instructors'] = [];
  if (staffIds.length > 0) {
    const { data: staffProfiles } = await supabase
      .from('profiles')
      .select('id, full_name, email')
      .in('id', staffIds)
      .eq('is_active', true)
      .order('full_name', { ascending: true });

    instructors = (staffProfiles ?? []).map((p) => ({
      id: p.id,
      fullName: p.full_name,
      email: p.email,
      role: roleMap.get(p.id) ?? 'instructor',
    }));
  }

  return {
    courses: (coursesRes.data ?? []).map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      priceIndividual: Number(c.price_individual),
    })),
    terms: (termsRes.data ?? []).map((t) => ({
      id: t.id,
      code: t.code,
      name: t.name,
      status: t.status,
    })),
    instructors,
  };
}

export interface GuardianLinkedStudent {
  studentId: string;
  fullName: string;
  documentId: string | null;
  email: string;
  relationship: string;
  isFinancialResponsible: boolean;
  isPrimary: boolean;
}

export interface BillingStudentOption {
  id: string;
  fullName: string;
  documentId: string | null;
  email: string;
  primaryGuardianId: string | null;
  primaryGuardianName: string | null;
}

export interface BillingSectionOption {
  id: string;
  code: string;
  name: string;
  academicTermId: string;
}

export interface BillingTermOption {
  id: string;
  code: string;
  name: string;
  status: string;
}

export interface BillingSelectOptions {
  terms: BillingTermOption[];
  sections: BillingSectionOption[];
  students: BillingStudentOption[];
}

function isMissingTableError(code?: string, message?: string): boolean {
  if (code === 'PGRST205' || code === '42P01') return true;
  if (!message) return false;
  return (
    message.includes('Could not find the table') ||
    message.includes('does not exist')
  );
}

const VALID_TUITION_CONCEPTS = new Set<TuitionConcept>([
  'inscripcion',
  'mensualidad',
  'seguro_escolar',
  'papeleria',
  'constancia',
]);

function normalizeTuitionConcept(raw: string): TuitionConcept {
  if (VALID_TUITION_CONCEPTS.has(raw as TuitionConcept)) {
    return raw as TuitionConcept;
  }
  return 'mensualidad';
}

export async function getLatestBcvRate(): Promise<BcvExchangeRateEntity | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('bcv_exchange_rates')
    .select('id, rate_date, usd_to_bs, source')
    .order('rate_date', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error.code, error.message)) {
      return null;
    }
    return null;
  }

  if (!data) return null;

  return {
    id: data.id,
    rateDate: data.rate_date,
    usdToBs: Number(data.usd_to_bs),
    source: data.source,
  };
}

export async function listTuitionInvoicesForActor(
  userId: string,
  role: AppRole | null
): Promise<TuitionInvoiceEntity[]> {
  if (!userId || !userId.trim() || !role) return [];

  const supabase = await createSupabaseServerClient();
  const { data: rows, error } = await supabase
    .from('tuition_invoices')
    .select(
      'id, invoice_number, academic_term_id, section_id, student_id, guardian_id, concept, billing_month, amount_usd, bcv_rate_applied, amount_bs, due_date, payment_method, payment_reference, receipt_file_url, status, paid_at, notes, created_at'
    )
    .order('due_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(250);

  if (error) {
    if (isMissingTableError(error.code, error.message)) {
      return [];
    }
    return [];
  }

  const invoices = rows ?? [];
  if (invoices.length === 0) return [];

  const studentIds = Array.from(new Set(invoices.map((inv) => inv.student_id)));
  const { data: studentProfiles } = await supabase
    .from('profiles')
    .select('id, full_name, document_id')
    .in('id', studentIds);

  const profileMap = new Map<
    string,
    { fullName: string; documentId: string | null }
  >();
  for (const p of studentProfiles ?? []) {
    profileMap.set(p.id, {
      fullName: p.full_name,
      documentId: p.document_id,
    });
  }

  return invoices.map((row) => {
    const student = profileMap.get(row.student_id);
    return {
      id: row.id,
      invoiceNumber: row.invoice_number,
      academicTermId: row.academic_term_id,
      sectionId: row.section_id,
      studentId: row.student_id,
      studentName: student?.fullName ?? 'Estudiante',
      studentDocumentId: student?.documentId ?? null,
      guardianId: row.guardian_id,
      concept: normalizeTuitionConcept(row.concept),
      billingMonth: row.billing_month,
      amountUsd: Number(row.amount_usd),
      bcvRateApplied:
        row.bcv_rate_applied !== null ? Number(row.bcv_rate_applied) : null,
      amountBs: row.amount_bs !== null ? Number(row.amount_bs) : null,
      dueDate: row.due_date,
      paymentMethod: row.payment_method,
      paymentReference: row.payment_reference,
      receiptFileUrl: row.receipt_file_url,
      status: row.status,
      paidAt: row.paid_at,
      createdAt: row.created_at,
      notes: row.notes,
    };
  });
}

export async function listGuardianLinkedStudents(
  guardianId: string
): Promise<GuardianLinkedStudent[]> {
  if (!guardianId || !guardianId.trim()) return [];

  const supabase = await createSupabaseServerClient();
  const { data: links, error } = await supabase
    .from('student_guardians')
    .select(
      'student_id, relationship, is_financial_responsible, is_primary'
    )
    .eq('guardian_id', guardianId)
    .order('is_primary', { ascending: false });

  if (error) {
    if (isMissingTableError(error.code, error.message)) {
      return [];
    }
    return [];
  }

  const linkRows = links ?? [];
  if (linkRows.length === 0) return [];

  const studentIds = Array.from(new Set(linkRows.map((l) => l.student_id)));
  const { data: profilesData } = await supabase
    .from('profiles')
    .select('id, full_name, document_id, email')
    .in('id', studentIds);

  const profileMap = new Map<
    string,
    { fullName: string; documentId: string | null; email: string }
  >();
  for (const p of profilesData ?? []) {
    profileMap.set(p.id, {
      fullName: p.full_name,
      documentId: p.document_id,
      email: p.email,
    });
  }

  return linkRows.map((link) => {
    const profile = profileMap.get(link.student_id);
    return {
      studentId: link.student_id,
      fullName: profile?.fullName ?? 'Estudiante',
      documentId: profile?.documentId ?? null,
      email: profile?.email ?? '',
      relationship: link.relationship,
      isFinancialResponsible: link.is_financial_responsible,
      isPrimary: link.is_primary,
    };
  });
}

export async function listActiveTermsAndStudentsForBilling(): Promise<BillingSelectOptions> {
  const supabase = await createSupabaseServerClient();

  const [termsRes, sectionsRes, studentRolesRes] = await Promise.all([
    supabase
      .from('academic_terms')
      .select('id, code, name, status')
      .in('status', ['planning', 'enrollment_open', 'in_progress'])
      .order('start_date', { ascending: true })
      .limit(30),
    supabase
      .from('sections')
      .select('id, code, name, academic_term_id')
      .order('code', { ascending: true })
      .limit(100),
    supabase
      .from('user_roles')
      .select('user_id')
      .eq('role', 'student')
      .limit(300),
  ]);

  const terms: BillingTermOption[] = (termsRes.data ?? []).map((t) => ({
    id: t.id,
    code: t.code,
    name: t.name,
    status: t.status,
  }));

  const sections: BillingSectionOption[] =
    sectionsRes.error && isMissingTableError(sectionsRes.error.code, sectionsRes.error.message)
      ? []
      : (sectionsRes.data ?? []).map((s) => ({
          id: s.id,
          code: s.code,
          name: s.name,
          academicTermId: s.academic_term_id,
        }));

  const studentIds = Array.from(
    new Set((studentRolesRes.data ?? []).map((r) => r.user_id))
  );

  if (studentIds.length === 0) {
    return { terms, sections, students: [] };
  }

  const [profilesRes, guardiansRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, document_id, email')
      .in('id', studentIds)
      .eq('is_active', true)
      .order('full_name', { ascending: true }),
    supabase
      .from('student_guardians')
      .select('student_id, guardian_id, is_primary, is_financial_responsible')
      .in('student_id', studentIds),
  ]);

  const primaryGuardianByStudent = new Map<string, string>();
  if (!guardiansRes.error) {
    const sortedLinks = [...(guardiansRes.data ?? [])].sort((a, b) => {
      if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
      if (a.is_financial_responsible !== b.is_financial_responsible) {
        return a.is_financial_responsible ? -1 : 1;
      }
      return 0;
    });
    for (const link of sortedLinks) {
      if (!primaryGuardianByStudent.has(link.student_id)) {
        primaryGuardianByStudent.set(link.student_id, link.guardian_id);
      }
    }
  }

  const guardianIds = Array.from(new Set(primaryGuardianByStudent.values()));
  const guardianNameMap = new Map<string, string>();
  if (guardianIds.length > 0) {
    const { data: guardianProfiles } = await supabase
      .from('profiles')
      .select('id, full_name')
      .in('id', guardianIds);
    for (const gp of guardianProfiles ?? []) {
      guardianNameMap.set(gp.id, gp.full_name);
    }
  }

  const students: BillingStudentOption[] = (profilesRes.data ?? []).map((p) => {
    const guardianId = primaryGuardianByStudent.get(p.id) ?? null;
    return {
      id: p.id,
      fullName: p.full_name,
      documentId: p.document_id,
      email: p.email,
      primaryGuardianId: guardianId,
      primaryGuardianName: guardianId ? (guardianNameMap.get(guardianId) ?? null) : null,
    };
  });

  return { terms, sections, students };
}
