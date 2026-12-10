import type {
  CohortStatus,
  EnrollmentStatus,
  OrderItemType,
  OrderStatus,
  PaymentMethod,
  RiskLevel,
} from '@/shared/types/database.types';

export type {
  CohortStatus,
  EnrollmentStatus,
  OrderItemType,
  OrderStatus,
  PaymentMethod,
  RiskLevel,
};

export interface CohortOfferingEntity {
  id: string;
  code: string;
  name: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  coursePrice: number;
  courseCredits: number;
  minPassingGrade: number;
  minAttendancePct: number;
  academicTermCode: string;
  scheduleLabel: string;
  maxStudents: number;
  enrolledCount: number;
  availableSeats: number;
  startDate: string;
  endDate: string;
  status: CohortStatus;
  requiredPrerequisites: Array<{
    requiredCourseId: string;
    code: string;
    title: string;
    minGradeRequired: number;
  }>;
}

export interface CouponEntity {
  id: string;
  code: string;
  description: string;
  discountPct: number;
  maxUses: number;
  currentUses: number;
  isActive: boolean;
  validUntil: string | null;
}

export interface OrderPricingBreakdown {
  subtotalAmount: number;
  discountPct: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
}

export interface CohortEligibilityResult {
  eligible: boolean;
  reason: 'OK' | 'COHORT_NOT_FOUND' | 'COHORT_CLOSED' | 'COHORT_FULL' | 'PREREQUISITES_MISSING';
  availableSeats?: number;
  missingPrerequisites?: Array<{
    code: string;
    title: string;
    minGrade: number;
  }>;
}

export interface BcvExchangeRateEntity {
  id: string;
  rateDate: string;
  usdToBs: number;
  source: string;
}

export type TuitionConcept =
  | 'inscripcion'
  | 'mensualidad'
  | 'seguro_escolar'
  | 'papeleria'
  | 'constancia';

export interface TuitionInvoiceEntity {
  id: string;
  invoiceNumber: string;
  academicTermId: string;
  sectionId: string | null;
  studentId: string;
  studentName: string;
  studentDocumentId?: string | null;
  guardianId: string | null;
  concept: TuitionConcept;
  billingMonth: string;
  amountUsd: number;
  bcvRateApplied: number | null;
  amountBs: number | null;
  dueDate: string;
  paymentMethod: PaymentMethod | null;
  paymentReference: string | null;
  receiptFileUrl: string | null;
  status: OrderStatus;
  paidAt: string | null;
  createdAt: string;
  notes?: string | null;
}

export interface FamilySolvencySummary {
  totalInvoices: number;
  paidCount: number;
  underReviewCount: number;
  pendingCount: number;
  failedCount: number;
  refundedCount: number;
  totalUsdPaid: number;
  totalUsdUnderReview: number;
  totalUsdPending: number;
  isSolvent: boolean;
}
