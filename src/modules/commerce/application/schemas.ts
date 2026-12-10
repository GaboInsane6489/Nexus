import { z } from 'zod';

export const paymentMethodSchema = z.enum([
  'stripe',
  'mercadopago',
  'bank_transfer',
  'scholarship',
  'pago_movil',
  'transferencia_bs',
  'zelle',
  'binance',
  'efectivo',
  'free',
]);

export const validateCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, 'Ingresa un código de cupón o beca válido.')
    .max(32)
    .transform((v) => v.toUpperCase()),
});

export const verifyCohortEligibilitySchema = z.object({
  cohortId: z.string().uuid('Selecciona una cohorte válida.'),
  studentId: z.string().uuid().optional(),
});

export const submitOrderSchema = z.object({
  cohortId: z.string().uuid('Selecciona una cohorte válida.'),
  paymentMethod: paymentMethodSchema,
  couponCode: z
    .string()
    .trim()
    .max(32)
    .optional()
    .transform((v) => (v && v.length > 0 ? v.toUpperCase() : undefined)),
  receiptUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

export const approveOrderSchema = z.object({
  orderId: z.string().uuid('ID de orden inválido.'),
});

export const createCohortSchema = z.object({
  courseId: z.string().uuid('Selecciona un curso válido.'),
  termId: z.string().uuid('Selecciona un período académico válido.'),
  code: z
    .string()
    .trim()
    .min(2, 'El código de cohorte debe tener al menos 2 caracteres.')
    .max(32)
    .transform((v) => v.toUpperCase()),
  name: z
    .string()
    .trim()
    .min(3, 'El nombre de la cohorte debe tener al menos 3 caracteres.')
    .max(120),
  scheduleLabel: z
    .string()
    .trim()
    .min(3, 'Ingresa un horario válido.')
    .max(120),
  maxCapacity: z.coerce
    .number()
    .int('La capacidad debe ser un número entero.')
    .min(1, 'La capacidad mínima es 1 estudiante.')
    .max(500, 'La capacidad máxima es 500 estudiantes.'),
  instructorId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .pipe(z.string().uuid('ID de docente inválido.').optional()),
});

export const createCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, 'El código debe tener al menos 3 caracteres.')
    .max(32)
    .transform((v) => v.toUpperCase()),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.coerce
    .number()
    .positive('El valor del descuento debe ser mayor a 0.')
    .max(10000),
  maxUses: z.coerce
    .number()
    .int('El máximo de usos debe ser entero.')
    .positive('El máximo de usos debe ser mayor a 0.')
    .optional(),
  validUntil: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

export const tuitionConceptSchema = z.enum([
  'inscripcion',
  'mensualidad',
  'seguro_escolar',
  'papeleria',
  'constancia',
]);

export const recordBcvRateSchema = z.object({
  usdToBs: z.coerce
    .number()
    .positive('La tasa BCV debe ser mayor a 0.')
    .max(1000000, 'La tasa ingresada supera el máximo permitido.'),
  source: z
    .string()
    .trim()
    .max(80, 'La fuente no puede superar 80 caracteres.')
    .optional()
    .transform((v) => (v && v.length > 0 ? v : 'BCV Oficial')),
});

export const createTuitionInvoiceSchema = z.object({
  academicTermId: z.string().uuid('Selecciona un período académico válido.'),
  sectionId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .pipe(z.string().uuid('Sección inválida.').optional()),
  studentId: z.string().uuid('Selecciona un estudiante válido.'),
  guardianId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .pipe(z.string().uuid('Representante inválido.').optional()),
  concept: tuitionConceptSchema,
  billingMonth: z
    .string()
    .trim()
    .min(2, 'Indica el mes o cuota correspondiente.')
    .max(60, 'El mes o cuota no puede superar 60 caracteres.'),
  amountUsd: z.coerce
    .number()
    .min(0, 'El monto en USD no puede ser negativo.')
    .max(100000, 'El monto en USD supera el límite permitido.'),
  dueDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ingresa una fecha de vencimiento válida (AAAA-MM-DD).'),
  notes: z
    .string()
    .trim()
    .max(300, 'Las observaciones no pueden superar 300 caracteres.')
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

export const reportTuitionPaymentSchema = z.object({
  invoiceId: z.string().uuid('Recibo inválido.'),
  paymentMethod: paymentMethodSchema,
  reference: z
    .string()
    .trim()
    .min(3, 'Ingresa el número de referencia o confirmación del pago.')
    .max(120, 'La referencia no puede superar 120 caracteres.'),
  receiptUrl: z
    .string()
    .trim()
    .max(500, 'El enlace del comprobante es demasiado largo.')
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

export const approveTuitionInvoiceSchema = z.object({
  invoiceId: z.string().uuid('Recibo inválido.'),
});

export type ValidateCouponInput = z.infer<typeof validateCouponSchema>;
export type VerifyCohortEligibilityInput = z.infer<typeof verifyCohortEligibilitySchema>;
export type SubmitOrderInput = z.infer<typeof submitOrderSchema>;
export type ApproveOrderInput = z.infer<typeof approveOrderSchema>;
export type CreateCohortInput = z.input<typeof createCohortSchema>;
export type CreateCohortOutput = z.output<typeof createCohortSchema>;
export type CreateCouponInput = z.input<typeof createCouponSchema>;
export type CreateCouponOutput = z.output<typeof createCouponSchema>;
export type RecordBcvRateInput = z.input<typeof recordBcvRateSchema>;
export type RecordBcvRateOutput = z.output<typeof recordBcvRateSchema>;
export type CreateTuitionInvoiceInput = z.input<typeof createTuitionInvoiceSchema>;
export type CreateTuitionInvoiceOutput = z.output<typeof createTuitionInvoiceSchema>;
export type ReportTuitionPaymentInput = z.input<typeof reportTuitionPaymentSchema>;
export type ReportTuitionPaymentOutput = z.output<typeof reportTuitionPaymentSchema>;
export type ApproveTuitionInvoiceInput = z.infer<typeof approveTuitionInvoiceSchema>;
