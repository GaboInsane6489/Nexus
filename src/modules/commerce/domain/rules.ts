import type {
  FamilySolvencySummary,
  OrderPricingBreakdown,
  TuitionConcept,
  TuitionInvoiceEntity,
} from './entities';

export const TUITION_CONCEPT_LABELS: Record<TuitionConcept, string> = {
  inscripcion: 'Inscripción',
  mensualidad: 'Mensualidad',
  seguro_escolar: 'Seguro escolar',
  papeleria: 'Papelería',
  constancia: 'Constancia de estudios',
};

export function calculateOrderPricing(
  subtotalAmount: number,
  discountPct = 0,
  currency = 'USD'
): OrderPricingBreakdown {
  const safeSubtotal = Math.max(0, Number(subtotalAmount.toFixed(2)));
  const clampedPct = Math.min(100, Math.max(0, discountPct));
  const discountAmount = Number(((safeSubtotal * clampedPct) / 100).toFixed(2));
  const totalAmount = Number(Math.max(0, safeSubtotal - discountAmount).toFixed(2));

  return {
    subtotalAmount: safeSubtotal,
    discountPct: clampedPct,
    discountAmount,
    totalAmount,
    currency,
  };
}

export function calculateCohortOccupancyPct(
  enrolledCount: number,
  maxStudents: number
): number {
  if (maxStudents <= 0) return 100;
  return Math.min(100, Math.round((enrolledCount / maxStudents) * 100));
}

export function calculateBsFromUsd(amountUsd: number, rateBsPerUsd: number): number {
  if (!Number.isFinite(amountUsd) || !Number.isFinite(rateBsPerUsd)) return 0;
  const safeUsd = Math.max(0, amountUsd);
  const safeRate = Math.max(0, rateBsPerUsd);
  return Number((Math.round((safeUsd * safeRate + Number.EPSILON) * 100) / 100).toFixed(2));
}

export function computeFamilySolvencySummary(
  invoices: readonly TuitionInvoiceEntity[]
): FamilySolvencySummary {
  let paidCount = 0;
  let underReviewCount = 0;
  let pendingCount = 0;
  let failedCount = 0;
  let refundedCount = 0;
  let totalUsdPaid = 0;
  let totalUsdUnderReview = 0;
  let totalUsdPending = 0;

  for (const inv of invoices) {
    const amount = Number.isFinite(inv.amountUsd) ? Math.max(0, inv.amountUsd) : 0;
    switch (inv.status) {
      case 'paid':
        paidCount += 1;
        totalUsdPaid += amount;
        break;
      case 'under_review':
        underReviewCount += 1;
        totalUsdUnderReview += amount;
        break;
      case 'pending':
        pendingCount += 1;
        totalUsdPending += amount;
        break;
      case 'failed':
        failedCount += 1;
        totalUsdPending += amount;
        break;
      case 'refunded':
        refundedCount += 1;
        break;
    }
  }

  const round2 = (value: number) =>
    Number((Math.round((value + Number.EPSILON) * 100) / 100).toFixed(2));

  return {
    totalInvoices: invoices.length,
    paidCount,
    underReviewCount,
    pendingCount,
    failedCount,
    refundedCount,
    totalUsdPaid: round2(totalUsdPaid),
    totalUsdUnderReview: round2(totalUsdUnderReview),
    totalUsdPending: round2(totalUsdPending),
    isSolvent: pendingCount === 0 && failedCount === 0 && underReviewCount === 0,
  };
}
