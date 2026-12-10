import { z } from 'zod';

export const attendanceStatusSchema = z.enum(['present', 'late', 'absent', 'excused']);

export const evaluationTypeSchema = z.enum([
  'exam',
  'quiz',
  'assignment',
  'project',
  'participation',
]);

export const gradeRectificationRequestSchema = z.object({
  submissionId: z.string().min(1),
  previousScore: z.number().min(0).max(100),
  newScore: z.number().min(0).max(100),
  justificationReason: z
    .string()
    .min(10, 'La justificación de rectificación de acta requiere mínimo 10 caracteres.')
    .max(300),
});

export const createSessionSchema = z.object({
  cohortId: z.string().uuid('ID de cohorte inválido.'),
  sessionNumber: z.coerce.number().int().min(1, 'El número de sesión debe ser mayor a 0.'),
  title: z.string().trim().min(3, 'El título debe tener al menos 3 caracteres.').max(200),
  startsAt: z.string().min(1, 'La fecha de inicio es obligatoria.'),
  endsAt: z.string().min(1, 'La fecha de fin es obligatoria.'),
  meetingOrRoomUrl: z.string().trim().max(500).optional().nullable(),
});

export const recordAttendanceSchema = z.object({
  sessionId: z.string().uuid('ID de sesión inválido.'),
  records: z
    .array(
      z.object({
        enrollmentId: z.string().uuid('ID de matrícula inválido.'),
        status: attendanceStatusSchema,
      })
    )
    .min(1, 'Debe registrar al menos un estudiante.'),
});

export const createEvaluationItemSchema = z.object({
  cohortId: z.string().uuid('ID de cohorte inválido.'),
  title: z.string().trim().min(2, 'El título debe tener al menos 2 caracteres.').max(200),
  type: evaluationTypeSchema,
  weightPct: z.coerce
    .number()
    .positive('El peso debe ser mayor a 0%.')
    .max(100, 'El peso no puede superar 100%.'),
  dueDate: z.string().min(1, 'La fecha límite es obligatoria.'),
  allowLateSubmission: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(1).default(1),
});

export const gradeSubmissionSchema = z.object({
  evaluationId: z.string().uuid('ID de evaluación inválido.'),
  enrollmentId: z.string().uuid('ID de matrícula inválido.'),
  score: z.coerce.number().min(0, 'La nota mínima es 0.').max(100, 'La nota máxima es 100.'),
  instructorFeedback: z.string().trim().max(2000).optional().nullable(),
});

export const closeCohortSchema = z.object({
  cohortId: z.string().uuid('ID de cohorte inválido.'),
});

export const rectifyGradeSchema = z.object({
  submissionId: z.string().uuid('ID de entrega inválido.'),
  previousScore: z.coerce.number().min(0).max(100),
  newScore: z.coerce.number().min(0).max(100),
  justificationReason: z
    .string()
    .trim()
    .min(10, 'La justificación de rectificación de acta requiere mínimo 10 caracteres.')
    .max(500),
  evidenceUrl: z.string().trim().max(500).optional().nullable(),
});

export const completeLessonSchema = z.object({
  enrollmentId: z.string().uuid('ID de matrícula inválido.'),
  lessonId: z.string().uuid('ID de lección inválido.'),
  watchedSeconds: z.coerce.number().int().min(0).default(0),
});

export const batchGradeSubmissionsSchema = z.object({
  cohortId: z.string().uuid('ID de cohorte inválido.'),
  grades: z
    .array(
      z.object({
        enrollmentId: z.string().uuid('ID de matrícula inválido.'),
        evaluationId: z.string().uuid('ID de evaluación inválido.'),
        score: z.coerce
          .number()
          .min(0, 'La nota mínima es 0.')
          .max(100, 'La nota máxima es 100.'),
      })
    )
    .min(1, 'Debe enviar al menos una calificación para guardar.'),
});

export const cellFeedbackVisibilitySchema = z.enum(['internal', 'family']);

export const addCellFeedbackSchema = z.object({
  cohortId: z.string().uuid('ID de cohorte inválido.'),
  enrollmentId: z.string().uuid('ID de matrícula inválido.'),
  rowKey: z.string().trim().min(1, 'Clave de fila requerida.').max(120),
  colKey: z.string().trim().min(1, 'Clave de columna requerida.').max(120),
  body: z
    .string()
    .trim()
    .min(1, 'La observación no puede estar vacía.')
    .max(1000, 'La observación no puede superar los 1000 caracteres.'),
  visibility: cellFeedbackVisibilitySchema.default('family'),
});

export const sharedResourceTypeSchema = z.enum([
  'planilla_notas',
  'planilla_asistencia',
]);

export const sharedLinkScopeSchema = z.enum(['read', 'feedback']);

export const createSharedLinkSchema = z.object({
  cohortId: z.string().uuid('ID de cohorte inválido.'),
  resourceType: sharedResourceTypeSchema,
  title: z
    .string()
    .trim()
    .min(3, 'El título del enlace debe tener al menos 3 caracteres.')
    .max(180),
  scope: sharedLinkScopeSchema.default('read'),
  expiresInDays: z.coerce
    .number()
    .int('Los días de vigencia deben ser un número entero.')
    .min(1, 'La vigencia mínima es de 1 día.')
    .max(365, 'La vigencia máxima es de 365 días.')
    .default(14),
});

export const updateEvaluationItemTypeSchema = z.object({
  evaluationId: z.string().uuid('ID de evaluación inválido.'),
  type: evaluationTypeSchema,
});

export const getSectionBoletaSchema = z
  .object({
    sectionId: z.string().uuid('ID de sección inválido.').nullable().optional(),
    cohortId: z.string().uuid('ID de cohorte inválido.').nullable().optional(),
    lapsoId: z.string().uuid('ID de lapso inválido.').nullable().optional(),
  })
  .refine((data) => Boolean(data.sectionId || data.cohortId), {
    message: 'Debes seleccionar una sección o una cohorte.',
    path: ['sectionId'],
  });

export type GradeRectificationRequestInput = z.infer<typeof gradeRectificationRequestSchema>;
export type CreateSessionInput = z.input<typeof createSessionSchema>;
export type CreateSessionOutput = z.output<typeof createSessionSchema>;
export type RecordAttendanceInput = z.input<typeof recordAttendanceSchema>;
export type RecordAttendanceOutput = z.output<typeof recordAttendanceSchema>;
export type CreateEvaluationItemInput = z.input<typeof createEvaluationItemSchema>;
export type CreateEvaluationItemOutput = z.output<typeof createEvaluationItemSchema>;
export type GradeSubmissionInput = z.input<typeof gradeSubmissionSchema>;
export type GradeSubmissionOutput = z.output<typeof gradeSubmissionSchema>;
export type CloseCohortInput = z.input<typeof closeCohortSchema>;
export type RectifyGradeInput = z.input<typeof rectifyGradeSchema>;
export type RectifyGradeOutput = z.output<typeof rectifyGradeSchema>;
export type CompleteLessonInput = z.input<typeof completeLessonSchema>;
export type CompleteLessonOutput = z.output<typeof completeLessonSchema>;
export type BatchGradeSubmissionsInput = z.input<typeof batchGradeSubmissionsSchema>;
export type BatchGradeSubmissionsOutput = z.output<typeof batchGradeSubmissionsSchema>;
export type AddCellFeedbackInput = z.input<typeof addCellFeedbackSchema>;
export type AddCellFeedbackOutput = z.output<typeof addCellFeedbackSchema>;
export type CreateSharedLinkInput = z.input<typeof createSharedLinkSchema>;
export type CreateSharedLinkOutput = z.output<typeof createSharedLinkSchema>;
export type UpdateEvaluationItemTypeInput = z.input<typeof updateEvaluationItemTypeSchema>;
export type UpdateEvaluationItemTypeOutput = z.output<typeof updateEvaluationItemTypeSchema>;
export type GetSectionBoletaInput = z.input<typeof getSectionBoletaSchema>;
export type GetSectionBoletaOutput = z.output<typeof getSectionBoletaSchema>;
