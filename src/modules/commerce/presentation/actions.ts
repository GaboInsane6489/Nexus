'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentUserProfile } from '@/modules/iam';
import type { ActionResult } from '@/shared/types/action-result';
import type {
  BcvExchangeRateEntity,
  CohortEligibilityResult,
  CouponEntity,
} from '../domain/entities';
import {
  approveOrderSchema,
  approveTuitionInvoiceSchema,
  createCohortSchema,
  createCouponSchema,
  createTuitionInvoiceSchema,
  recordBcvRateSchema,
  reportTuitionPaymentSchema,
  submitOrderSchema,
  validateCouponSchema,
  verifyCohortEligibilitySchema,
  type ApproveOrderInput,
  type ApproveTuitionInvoiceInput,
  type CreateCohortInput,
  type CreateCouponInput,
  type CreateTuitionInvoiceInput,
  type RecordBcvRateInput,
  type ReportTuitionPaymentInput,
  type SubmitOrderInput,
  type ValidateCouponInput,
  type VerifyCohortEligibilityInput,
} from '../application/schemas';
import {
  checkCohortEligibilityRpc,
  findCouponByCode,
} from '../infrastructure/queries';
import {
  executeApprovePendingOrderRpc,
  executeApproveTuitionInvoiceRpc,
  executeConfirmOrderAndEnrollRpc,
  executeReportTuitionPaymentRpc,
  insertCohortRecord,
  insertCouponRecord,
  insertTuitionInvoiceRecord,
  upsertBcvRateRecord,
  type ApproveOrderRpcResult,
  type ApproveTuitionInvoiceRpcResult,
  type ConfirmOrderRpcResult,
  type ReportTuitionPaymentRpcResult,
} from '../infrastructure/mutations';

async function requireCommerceStaffRole(): Promise<
  { actorId: string; error: null } | { actorId: null; error: ActionResult<never> }
> {
  const profile = await getCurrentUserProfile();
  if (!profile || (profile.role !== 'coordinator' && profile.role !== 'super_admin')) {
    return {
      actorId: null,
      error: {
        success: false,
        error: {
          code: 'RBAC_FORBIDDEN',
          message: 'No tienes permiso para realizar esta acción administrativa.',
        },
      },
    };
  }
  return { actorId: profile.id, error: null };
}

function revalidateCommerceAndRelatedPaths(): void {
  revalidatePath('/commerce');
  revalidatePath('/progress');
  revalidatePath('/');
  revalidatePath('/analytics');
}

export async function validateCouponCodeAction(
  input: ValidateCouponInput
): Promise<ActionResult<{ coupon: CouponEntity }>> {
  const parsed = validateCouponSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'INVALID_COUPON_FORMAT',
        message: 'Ingresa un código de cupón válido.',
      },
    };
  }

  const coupon = await findCouponByCode(parsed.data.code);
  if (!coupon) {
    return {
      success: false,
      error: {
        code: 'COUPON_NOT_FOUND',
        message: `El cupón ${parsed.data.code} no existe o ha expirado.`,
      },
    };
  }

  if (coupon.currentUses >= coupon.maxUses) {
    return {
      success: false,
      error: {
        code: 'COUPON_EXHAUSTED',
        message: 'Este cupón ha alcanzado su límite máximo de usos.',
      },
    };
  }

  return {
    success: true,
    data: { coupon },
    message: `Cupón ${coupon.code} aplicado (${coupon.discountPct}% de descuento).`,
  };
}

export async function verifyCohortEligibilityAction(
  input: VerifyCohortEligibilityInput
): Promise<ActionResult<CohortEligibilityResult>> {
  const parsed = verifyCohortEligibilitySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'ID de cohorte inválido.',
      },
    };
  }

  const profile = await getCurrentUserProfile();
  const studentId = parsed.data.studentId ?? profile?.id;

  if (!studentId) {
    return {
      success: false,
      error: {
        code: 'AUTH_REQUIRED',
        message: 'Inicia sesión para verificar tu elegibilidad de matrícula.',
      },
    };
  }

  const result = await checkCohortEligibilityRpc(parsed.data.cohortId, studentId);

  return {
    success: true,
    data: result,
  };
}

export async function submitOrderAndEnrollAction(
  input: SubmitOrderInput
): Promise<ActionResult<ConfirmOrderRpcResult>> {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    return {
      success: false,
      error: {
        code: 'AUTH_REQUIRED',
        message: 'Debes iniciar sesión para confirmar tu orden y matrícula.',
      },
    };
  }

  const parsed = submitOrderSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Revisa los datos de pago seleccionados.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const result = await executeConfirmOrderAndEnrollRpc(parsed.data);
    revalidatePath('/commerce');
    return {
      success: true,
      data: result,
      message:
        result.status === 'paid'
          ? 'Pago confirmado y matrícula activada correctamente.'
          : 'Orden registrada. Pendiente de validación en Tesorería.',
    };
  } catch (err) {
    return {
      success: false,
      error: {
        code: 'ORDER_SUBMISSION_FAILED',
        message: err instanceof Error ? err.message : 'No se pudo procesar la orden.',
      },
    };
  }
}

export async function approvePendingOrderAction(
  input: ApproveOrderInput
): Promise<ActionResult<ApproveOrderRpcResult>> {
  const staffAuth = await requireCommerceStaffRole();
  if (staffAuth.error) return staffAuth.error;

  const parsed = approveOrderSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'ID de orden inválido.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const result = await executeApprovePendingOrderRpc(parsed.data.orderId);
    revalidatePath('/commerce');
    return {
      success: true,
      data: result,
      message: 'Orden aprobada y matrícula activada.',
    };
  } catch (err) {
    return {
      success: false,
      error: {
        code: 'ORDER_APPROVAL_FAILED',
        message: err instanceof Error ? err.message : 'No se pudo aprobar la orden.',
      },
    };
  }
}

export async function createCohortAction(
  input: CreateCohortInput
): Promise<ActionResult<{ id: string }>> {
  const staffAuth = await requireCommerceStaffRole();
  if (staffAuth.error) return staffAuth.error;

  const parsed = createCohortSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Revisa los datos de la cohorte.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const result = await insertCohortRecord(parsed.data);
    revalidatePath('/commerce');
    return {
      success: true,
      data: result,
      message: `Sección ${parsed.data.code} creada correctamente.`,
    };
  } catch (err) {
    return {
      success: false,
      error: {
        code: 'COHORT_CREATION_FAILED',
        message: err instanceof Error ? err.message : 'No se pudo crear la sección.',
      },
    };
  }
}

export async function createCouponAction(
  input: CreateCouponInput
): Promise<ActionResult<{ id: string }>> {
  const staffAuth = await requireCommerceStaffRole();
  if (staffAuth.error) return staffAuth.error;

  const parsed = createCouponSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Revisa los datos del cupón.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const result = await insertCouponRecord(parsed.data);
    revalidatePath('/commerce');
    return {
      success: true,
      data: result,
      message: `Cupón ${parsed.data.code} creado correctamente.`,
    };
  } catch (err) {
    return {
      success: false,
      error: {
        code: 'COUPON_CREATION_FAILED',
        message: err instanceof Error ? err.message : 'No se pudo crear el cupón.',
      },
    };
  }
}

export async function upsertBcvRateAction(
  input: RecordBcvRateInput
): Promise<ActionResult<BcvExchangeRateEntity>> {
  const staffAuth = await requireCommerceStaffRole();
  if (staffAuth.error) return staffAuth.error;

  const parsed = recordBcvRateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Ingresa una tasa BCV válida mayor a cero.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const rate = await upsertBcvRateRecord(parsed.data, staffAuth.actorId);
    revalidateCommerceAndRelatedPaths();
    return {
      success: true,
      data: rate,
      message: `Tasa BCV actualizada a ${rate.usdToBs.toFixed(2)} Bs./USD.`,
    };
  } catch (err) {
    return {
      success: false,
      error: {
        code: 'BCV_RATE_UPSERT_FAILED',
        message:
          err instanceof Error
            ? err.message
            : 'No se pudo actualizar la tasa BCV del día.',
      },
    };
  }
}

export async function createTuitionInvoiceAction(
  input: CreateTuitionInvoiceInput
): Promise<ActionResult<{ id: string; invoiceNumber: string }>> {
  const staffAuth = await requireCommerceStaffRole();
  if (staffAuth.error) return staffAuth.error;

  const parsed = createTuitionInvoiceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Revisa los datos del recibo de mensualidad.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const result = await insertTuitionInvoiceRecord(parsed.data);
    revalidateCommerceAndRelatedPaths();
    return {
      success: true,
      data: result,
      message: `Recibo ${result.invoiceNumber} emitido correctamente.`,
    };
  } catch (err) {
    return {
      success: false,
      error: {
        code: 'TUITION_INVOICE_CREATE_FAILED',
        message:
          err instanceof Error
            ? err.message
            : 'No se pudo emitir el recibo de mensualidad.',
      },
    };
  }
}

export async function reportTuitionPaymentAction(
  input: ReportTuitionPaymentInput
): Promise<ActionResult<ReportTuitionPaymentRpcResult>> {
  const profile = await getCurrentUserProfile();
  const allowedRoles = ['guardian', 'student', 'coordinator', 'super_admin'];
  if (!profile || !allowedRoles.includes(profile.role)) {
    return {
      success: false,
      error: {
        code: 'AUTH_REQUIRED',
        message: 'No tienes permiso para reportar pagos en este recibo.',
      },
    };
  }

  const parsed = reportTuitionPaymentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Revisa el método de pago y el número de referencia.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const result = await executeReportTuitionPaymentRpc(parsed.data);
    revalidateCommerceAndRelatedPaths();
    return {
      success: true,
      data: result,
      message: `Pago reportado para ${result.invoiceNumber}. Quedó en revisión por Tesorería.`,
    };
  } catch (err) {
    return {
      success: false,
      error: {
        code: 'TUITION_PAYMENT_REPORT_FAILED',
        message:
          err instanceof Error
            ? err.message
            : 'No se pudo registrar el reporte de pago.',
      },
    };
  }
}

export async function approveTuitionInvoiceAction(
  input: ApproveTuitionInvoiceInput
): Promise<ActionResult<ApproveTuitionInvoiceRpcResult>> {
  const staffAuth = await requireCommerceStaffRole();
  if (staffAuth.error) return staffAuth.error;

  const parsed = approveTuitionInvoiceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Selecciona un recibo válido para aprobar.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const result = await executeApproveTuitionInvoiceRpc(parsed.data.invoiceId);
    revalidateCommerceAndRelatedPaths();
    return {
      success: true,
      data: result,
      message: `Pago de ${result.invoiceNumber} aprobado y solvencia actualizada.`,
    };
  } catch (err) {
    return {
      success: false,
      error: {
        code: 'TUITION_INVOICE_APPROVE_FAILED',
        message:
          err instanceof Error
            ? err.message
            : 'No se pudo aprobar el pago del recibo.',
      },
    };
  }
}
