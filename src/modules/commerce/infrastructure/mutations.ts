'use server';

import { createSupabaseServerClient } from '@/shared/lib/supabase/server';
import type { BcvExchangeRateEntity } from '../domain/entities';
import type {
  CreateCohortOutput,
  CreateCouponOutput,
  CreateTuitionInvoiceOutput,
  RecordBcvRateOutput,
  ReportTuitionPaymentOutput,
  SubmitOrderInput,
} from '../application/schemas';

export interface ConfirmOrderRpcResult {
  orderId: string;
  enrollmentId: string | null;
  status: string;
  totalAmount: number;
}

export interface ApproveOrderRpcResult {
  orderId: string;
  status: string;
}

function isMissingRpcError(code?: string, message?: string): boolean {
  if (code === 'PGRST202' || code === '42883') return true;
  if (!message) return false;
  return (
    message.includes('Could not find the function') ||
    message.includes('does not exist')
  );
}

export async function executeConfirmOrderAndEnrollRpc(
  input: SubmitOrderInput
): Promise<ConfirmOrderRpcResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc(
    'rpc_confirm_order_and_enroll' as never,
    {
      p_cohort_id: input.cohortId,
      p_payment_method: input.paymentMethod,
      p_coupon_code: input.couponCode ?? null,
      p_receipt_url: input.receiptUrl ?? null,
    } as never
  );

  if (error) {
    if (isMissingRpcError(error.code, error.message)) {
      throw new Error(
        'La función transaccional rpc_confirm_order_and_enroll aún no está aplicada en Supabase. Ejecuta la migración de RPCs de comercio.'
      );
    }
    throw new Error(error.message);
  }

  const payload = (data ?? {}) as Record<string, unknown>;
  return {
    orderId: String(payload.order_id ?? ''),
    enrollmentId:
      typeof payload.enrollment_id === 'string' ? payload.enrollment_id : null,
    status: String(payload.status ?? 'pending'),
    totalAmount: Number(payload.total_usd ?? payload.total_amount ?? 0),
  };
}

export async function executeApprovePendingOrderRpc(
  orderId: string
): Promise<ApproveOrderRpcResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc(
    'rpc_approve_pending_order' as never,
    {
      p_order_id: orderId,
    } as never
  );

  if (error) {
    if (isMissingRpcError(error.code, error.message)) {
      throw new Error(
        'La función transaccional rpc_approve_pending_order aún no está aplicada en Supabase. Ejecuta la migración de RPCs de comercio.'
      );
    }
    throw new Error(error.message);
  }

  const payload = (data ?? {}) as Record<string, unknown>;
  return {
    orderId: String(payload.order_id ?? orderId),
    status: String(payload.status ?? 'paid'),
  };
}

export async function insertCohortRecord(
  input: CreateCohortOutput
): Promise<{ id: string }> {
  const supabase = await createSupabaseServerClient();

  const { data: term, error: termError } = await supabase
    .from('academic_terms')
    .select('start_date, end_date')
    .eq('id', input.termId)
    .single();

  if (termError || !term) {
    throw new Error('Período académico no encontrado.');
  }

  const { data, error } = await supabase
    .from('cohorts')
    .insert({
      course_id: input.courseId,
      academic_term_id: input.termId,
      code: input.code,
      name: input.name,
      schedule_label: input.scheduleLabel,
      max_students: input.maxCapacity,
      instructor_id: input.instructorId ?? null,
      start_date: term.start_date,
      end_date: term.end_date,
      status: 'upcoming',
    })
    .select('id')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'No se pudo crear la cohorte.');
  }

  return { id: data.id };
}

export async function insertCouponRecord(
  input: CreateCouponOutput
): Promise<{ id: string }> {
  const supabase = await createSupabaseServerClient();
  const discountPct =
    input.discountType === 'percentage'
      ? Math.min(100, Math.max(0.01, input.discountValue))
      : Math.min(100, Math.max(0.01, input.discountValue));

  const label =
    input.discountType === 'percentage'
      ? `${discountPct}% de descuento`
      : `Descuento fijo (${input.discountValue} USD)`;

  const { data, error } = await supabase
    .from('coupons')
    .insert({
      code: input.code,
      description: `Cupón ${input.code} — ${label}`,
      discount_pct: discountPct,
      max_uses: input.maxUses ?? 100,
      valid_until: input.validUntil ?? null,
      is_active: true,
    })
    .select('id')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'No se pudo crear el cupón.');
  }

  return { id: data.id };
}

export interface ReportTuitionPaymentRpcResult {
  invoiceId: string;
  invoiceNumber: string;
  status: string;
  paymentMethod: string;
  paymentReference: string;
  bcvRateApplied: number;
  amountUsd: number;
  amountBs: number;
}

export interface ApproveTuitionInvoiceRpcResult {
  invoiceId: string;
  invoiceNumber: string;
  status: string;
  paidAt: string | null;
  bcvRateApplied: number | null;
  amountUsd: number;
  amountBs: number | null;
}

function getCaracasDateIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Caracas',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function buildInvoiceNumber(): string {
  const datePart = getCaracasDateIso().replace(/-/g, '');
  const randomPart = crypto
    .randomUUID()
    .replace(/-/g, '')
    .slice(0, 6)
    .toUpperCase();
  return `FAC-${datePart}-${randomPart}`;
}

export async function upsertBcvRateRecord(
  input: RecordBcvRateOutput,
  actorId: string
): Promise<BcvExchangeRateEntity> {
  const supabase = await createSupabaseServerClient();
  const rateDate = getCaracasDateIso();

  const { data, error } = await supabase
    .from('bcv_exchange_rates')
    .upsert(
      {
        rate_date: rateDate,
        usd_to_bs: Number(input.usdToBs.toFixed(4)),
        source: input.source,
        recorded_by: actorId,
      },
      { onConflict: 'rate_date' }
    )
    .select('id, rate_date, usd_to_bs, source')
    .single();

  if (error || !data) {
    throw new Error(
      error?.message ?? 'No se pudo actualizar la tasa oficial BCV del día.'
    );
  }

  return {
    id: data.id,
    rateDate: data.rate_date,
    usdToBs: Number(data.usd_to_bs),
    source: data.source,
  };
}

export async function insertTuitionInvoiceRecord(
  input: CreateTuitionInvoiceOutput
): Promise<{ id: string; invoiceNumber: string }> {
  const supabase = await createSupabaseServerClient();

  let resolvedGuardianId = input.guardianId ?? null;
  if (!resolvedGuardianId) {
    const { data: guardianLink } = await supabase
      .from('student_guardians')
      .select('guardian_id, is_primary, is_financial_responsible')
      .eq('student_id', input.studentId)
      .order('is_primary', { ascending: false })
      .order('is_financial_responsible', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (guardianLink?.guardian_id) {
      resolvedGuardianId = guardianLink.guardian_id;
    }
  }

  const invoiceNumber = buildInvoiceNumber();

  const { data, error } = await supabase
    .from('tuition_invoices')
    .insert({
      invoice_number: invoiceNumber,
      academic_term_id: input.academicTermId,
      section_id: input.sectionId ?? null,
      student_id: input.studentId,
      guardian_id: resolvedGuardianId,
      concept: input.concept,
      billing_month: input.billingMonth,
      amount_usd: Number(input.amountUsd.toFixed(2)),
      due_date: input.dueDate,
      status: 'pending',
      notes: input.notes ?? null,
    })
    .select('id, invoice_number')
    .single();

  if (error || !data) {
    throw new Error(
      error?.message ?? 'No se pudo emitir el recibo de mensualidad.'
    );
  }

  return {
    id: data.id,
    invoiceNumber: data.invoice_number,
  };
}

export async function executeReportTuitionPaymentRpc(
  input: ReportTuitionPaymentOutput
): Promise<ReportTuitionPaymentRpcResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('rpc_report_tuition_payment', {
    p_invoice_id: input.invoiceId,
    p_payment_method: input.paymentMethod,
    p_reference: input.reference,
    ...(input.receiptUrl ? { p_receipt_url: input.receiptUrl } : {}),
  });

  if (error) {
    if (isMissingRpcError(error.code, error.message)) {
      throw new Error(
        'La operación de reporte de pago aún no está disponible en la base de datos.'
      );
    }
    throw new Error(error.message);
  }

  const payload = (data ?? {}) as Record<string, unknown>;
  return {
    invoiceId: String(payload.invoice_id ?? input.invoiceId),
    invoiceNumber: String(payload.invoice_number ?? ''),
    status: String(payload.status ?? 'under_review'),
    paymentMethod: String(payload.payment_method ?? input.paymentMethod),
    paymentReference: String(payload.payment_reference ?? input.reference),
    bcvRateApplied: Number(payload.bcv_rate_applied ?? 0),
    amountUsd: Number(payload.amount_usd ?? 0),
    amountBs: Number(payload.amount_bs ?? 0),
  };
}

export async function executeApproveTuitionInvoiceRpc(
  invoiceId: string
): Promise<ApproveTuitionInvoiceRpcResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('rpc_approve_tuition_invoice', {
    p_invoice_id: invoiceId,
  });

  if (error) {
    if (isMissingRpcError(error.code, error.message)) {
      throw new Error(
        'La operación de aprobación de solvencia aún no está disponible en la base de datos.'
      );
    }
    throw new Error(error.message);
  }

  const payload = (data ?? {}) as Record<string, unknown>;
  return {
    invoiceId: String(payload.invoice_id ?? invoiceId),
    invoiceNumber: String(payload.invoice_number ?? ''),
    status: String(payload.status ?? 'paid'),
    paidAt: typeof payload.paid_at === 'string' ? payload.paid_at : null,
    bcvRateApplied:
      typeof payload.bcv_rate_applied === 'number'
        ? payload.bcv_rate_applied
        : payload.bcv_rate_applied != null
          ? Number(payload.bcv_rate_applied)
          : null,
    amountUsd: Number(payload.amount_usd ?? 0),
    amountBs:
      typeof payload.amount_bs === 'number'
        ? payload.amount_bs
        : payload.amount_bs != null
          ? Number(payload.amount_bs)
          : null,
  };
}
