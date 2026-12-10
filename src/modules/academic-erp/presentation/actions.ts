'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentUserProfile, type AppRole, type UserProfile } from '@/modules/iam';
import type { ActionResult } from '@/shared/types/action-result';
import {
  addCellFeedbackSchema,
  batchGradeSubmissionsSchema,
  closeCohortSchema,
  completeLessonSchema,
  createEvaluationItemSchema,
  createSessionSchema,
  createSharedLinkSchema,
  getSectionBoletaSchema,
  gradeSubmissionSchema,
  recordAttendanceSchema,
  rectifyGradeSchema,
  updateEvaluationItemTypeSchema,
  type AddCellFeedbackInput,
  type BatchGradeSubmissionsInput,
  type CloseCohortInput,
  type CompleteLessonInput,
  type CreateEvaluationItemInput,
  type CreateSessionInput,
  type CreateSharedLinkInput,
  type GetSectionBoletaInput,
  type GradeSubmissionInput,
  type RecordAttendanceInput,
  type RectifyGradeInput,
  type UpdateEvaluationItemTypeInput,
} from '../application/schemas';
import type {
  EvaluationType,
  SectionBoletaConsolidatedBundle,
} from '../domain/entities';
import { AcademicErpDomainError } from '../domain/errors';
import {
  batchUpsertSubmissionGradeRecords,
  callCloseCohortGradebookRpc,
  insertClassSessionRecord,
  insertEvaluationItemRecord,
  insertGradeRectificationAndUpdateScore,
  insertGridCellFeedbackRecord,
  insertSharedPlanillaLinkRecord,
  updateEvaluationItemTypeRecord,
  upsertAttendanceRecords,
  upsertLessonProgressAndAwardXp,
  upsertSubmissionGradeRecord,
} from '../infrastructure/mutations';
import { getSectionConsolidatedBoletaRpc } from '../infrastructure/queries';

async function requireRoles(
  allowedRoles: AppRole[],
  forbiddenMessage: string
): Promise<{ profile: UserProfile } | { failure: ActionResult<never> }> {
  const profile = await getCurrentUserProfile();
  if (!profile || !allowedRoles.includes(profile.role)) {
    return {
      failure: {
        success: false,
        error: {
          code: 'RBAC_FORBIDDEN',
          message: forbiddenMessage,
        },
      },
    };
  }
  return { profile };
}

function revalidateErpRoutes(): void {
  revalidatePath('/erp');
  revalidatePath('/progress');
}

export async function createClassSessionAction(
  input: CreateSessionInput
): Promise<ActionResult<{ id: string }>> {
  const auth = await requireRoles(
    ['instructor', 'coordinator', 'super_admin'],
    'Se requiere rol instructor, coordinator o super_admin para programar sesiones.'
  );
  if ('failure' in auth) return auth.failure;

  const parsed = createSessionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Datos de sesión inválidos.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const created = await insertClassSessionRecord(parsed.data);
    revalidateErpRoutes();
    return {
      success: true,
      data: created,
      message: 'Sesión de clase programada correctamente.',
    };
  } catch (err) {
    return {
      success: false,
      error: {
        code: 'DB_INSERT_FAILED',
        message: err instanceof Error ? err.message : 'Error al crear la sesión de clase.',
      },
    };
  }
}

export async function recordAttendanceAction(
  input: RecordAttendanceInput
): Promise<ActionResult<{ count: number }>> {
  const auth = await requireRoles(
    ['instructor', 'coordinator', 'super_admin'],
    'Se requiere rol instructor, coordinator o super_admin para registrar asistencia.'
  );
  if ('failure' in auth) return auth.failure;

  const parsed = recordAttendanceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Datos de asistencia inválidos.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const result = await upsertAttendanceRecords(parsed.data, auth.profile.id);
    revalidateErpRoutes();
    return {
      success: true,
      data: result,
      message: `Asistencia registrada para ${result.count} estudiante(s).`,
    };
  } catch (err) {
    return {
      success: false,
      error: {
        code: 'DB_UPSERT_FAILED',
        message: err instanceof Error ? err.message : 'Error al registrar asistencia.',
      },
    };
  }
}

export async function createEvaluationItemAction(
  input: CreateEvaluationItemInput
): Promise<ActionResult<{ id: string }>> {
  const auth = await requireRoles(
    ['instructor', 'coordinator', 'super_admin'],
    'Se requiere rol instructor, coordinator o super_admin para crear evaluaciones.'
  );
  if ('failure' in auth) return auth.failure;

  const parsed = createEvaluationItemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Datos de rubro de evaluación inválidos.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const created = await insertEvaluationItemRecord(parsed.data);
    revalidateErpRoutes();
    return {
      success: true,
      data: created,
      message: 'Rubro de evaluación creado correctamente.',
    };
  } catch (err) {
    return {
      success: false,
      error: {
        code: 'DB_INSERT_FAILED',
        message: err instanceof Error ? err.message : 'Error al crear rubro de evaluación.',
      },
    };
  }
}

export async function gradeSubmissionAction(
  input: GradeSubmissionInput
): Promise<ActionResult<{ id: string }>> {
  const auth = await requireRoles(
    ['instructor', 'coordinator', 'super_admin'],
    'Se requiere rol instructor, coordinator o super_admin para calificar entregas.'
  );
  if ('failure' in auth) return auth.failure;

  const parsed = gradeSubmissionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Datos de calificación inválidos.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const graded = await upsertSubmissionGradeRecord(parsed.data, auth.profile.id);
    revalidateErpRoutes();
    return {
      success: true,
      data: graded,
      message: 'Calificación registrada correctamente.',
    };
  } catch (err) {
    return {
      success: false,
      error: {
        code: 'DB_UPSERT_FAILED',
        message: err instanceof Error ? err.message : 'Error al calificar la entrega.',
      },
    };
  }
}

export async function closeCohortGradebookAction(
  input: CloseCohortInput
): Promise<ActionResult<Record<string, unknown>>> {
  const auth = await requireRoles(
    ['coordinator', 'super_admin'],
    'Se requiere rol coordinator o super_admin para cerrar el acta de la cohorte.'
  );
  if ('failure' in auth) return auth.failure;

  const parsed = closeCohortSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Identificador de cohorte inválido.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const result = await callCloseCohortGradebookRpc(parsed.data.cohortId);
    revalidateErpRoutes();
    return {
      success: true,
      data: result,
      message: 'Acta de cohorte cerrada y consolidada en PostgreSQL.',
    };
  } catch (err) {
    return {
      success: false,
      error: {
        code: 'RPC_CLOSE_FAILED',
        message: err instanceof Error ? err.message : 'Error al cerrar el acta de la cohorte.',
      },
    };
  }
}

export async function rectifyGradeAction(
  input: RectifyGradeInput
): Promise<ActionResult<{ rectificationId: string }>> {
  const auth = await requireRoles(
    ['coordinator', 'super_admin'],
    'Se requiere rol coordinator o super_admin para rectificar actas.'
  );
  if ('failure' in auth) return auth.failure;

  const parsed = rectifyGradeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Datos de rectificación inválidos.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const result = await insertGradeRectificationAndUpdateScore(
      parsed.data,
      auth.profile.id
    );
    revalidateErpRoutes();
    return {
      success: true,
      data: result,
      message: 'Rectificación de nota aprobada y aplicada correctamente.',
    };
  } catch (err) {
    return {
      success: false,
      error: {
        code: 'DB_RECTIFICATION_FAILED',
        message: err instanceof Error ? err.message : 'Error al rectificar la calificación.',
      },
    };
  }
}

export async function completeLessonAction(
  input: CompleteLessonInput
): Promise<ActionResult<{ completed: boolean; xpResult: Record<string, unknown> }>> {
  const auth = await requireRoles(
    ['student', 'instructor', 'coordinator', 'super_admin'],
    'Debes iniciar sesión para registrar el progreso de lecciones.'
  );
  if ('failure' in auth) return auth.failure;

  const parsed = completeLessonSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Datos de progreso de lección inválidos.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const result = await upsertLessonProgressAndAwardXp(parsed.data, auth.profile.id);
    revalidateErpRoutes();
    return {
      success: true,
      data: result,
      message: 'Lección completada y experiencia (25 XP) acreditada.',
    };
  } catch (err) {
    return {
      success: false,
      error: {
        code: 'DB_PROGRESS_FAILED',
        message:
          err instanceof Error ? err.message : 'Error al registrar el progreso de la lección.',
      },
    };
  }
}

export async function batchGradeSubmissionsAction(
  input: BatchGradeSubmissionsInput
): Promise<ActionResult<{ count: number }>> {
  const auth = await requireRoles(
    ['instructor', 'coordinator', 'super_admin'],
    'Se requiere rol instructor, coordinator o super_admin para guardar calificaciones en lote.'
  );
  if ('failure' in auth) return auth.failure;

  const parsed = batchGradeSubmissionsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Datos de calificaciones en lote inválidos.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const result = await batchUpsertSubmissionGradeRecords(
      parsed.data,
      auth.profile.id
    );
    revalidateErpRoutes();
    return {
      success: true,
      data: result,
      message: `Se guardaron ${result.count} calificación(es) correctamente.`,
    };
  } catch (err) {
    return {
      success: false,
      error: {
        code: 'DB_BATCH_UPSERT_FAILED',
        message:
          err instanceof Error
            ? err.message
            : 'Error al guardar las calificaciones en lote.',
      },
    };
  }
}

export async function addCellFeedbackAction(
  input: AddCellFeedbackInput
): Promise<ActionResult<{ id: string; createdAt: string; authorName: string }>> {
  const auth = await requireRoles(
    ['instructor', 'coordinator', 'super_admin'],
    'Se requiere rol instructor, coordinator o super_admin para agregar notas por celda.'
  );
  if ('failure' in auth) return auth.failure;

  const parsed = addCellFeedbackSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Datos de observación por celda inválidos.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  const authorName =
    auth.profile.fullName?.trim() || auth.profile.email || 'Docente';

  try {
    const created = await insertGridCellFeedbackRecord(
      parsed.data,
      auth.profile.id,
      authorName
    );
    revalidateErpRoutes();
    return {
      success: true,
      data: created,
      message: 'Observación guardada en la celda.',
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Error al guardar la observación de celda.';
    return {
      success: false,
      error: {
        code: message.includes('PGRST205')
          ? 'MISSING_TABLE_PGRST205'
          : 'DB_INSERT_FAILED',
        message,
      },
    };
  }
}

export async function createSharedPlanillaLinkAction(
  input: CreateSharedLinkInput
): Promise<ActionResult<{ sharePath: string; expiresAt: string }>> {
  const auth = await requireRoles(
    ['instructor', 'coordinator', 'super_admin'],
    'Se requiere rol instructor, coordinator o super_admin para compartir planillas.'
  );
  if ('failure' in auth) return auth.failure;

  const parsed = createSharedLinkSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Datos del enlace compartido inválidos.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const created = await insertSharedPlanillaLinkRecord(
      parsed.data,
      auth.profile.id
    );
    return {
      success: true,
      data: created,
      message: 'Enlace compartido generado correctamente.',
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Error al generar el enlace compartido.';
    return {
      success: false,
      error: {
        code: message.includes('PGRST205')
          ? 'MISSING_TABLE_PGRST205'
          : 'DB_INSERT_FAILED',
        message,
      },
    };
  }
}

export async function updateEvaluationItemTypeAction(
  input: UpdateEvaluationItemTypeInput
): Promise<ActionResult<{ id: string; type: EvaluationType }>> {
  const auth = await requireRoles(
    ['instructor', 'coordinator', 'super_admin'],
    'Se requiere rol instructor, coordinator o super_admin para actualizar evaluaciones.'
  );
  if ('failure' in auth) return auth.failure;

  const parsed = updateEvaluationItemTypeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Datos inválidos para actualizar el tipo de evaluación.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const updated = await updateEvaluationItemTypeRecord(parsed.data, {
      userId: auth.profile.id,
      role: auth.profile.role,
    });
    revalidateErpRoutes();
    return {
      success: true,
      data: updated,
      message: 'Tipo de evaluación actualizado correctamente.',
    };
  } catch (err) {
    if (err instanceof AcademicErpDomainError) {
      return {
        success: false,
        error: {
          code: err.code,
          message: err.message,
        },
      };
    }
    return {
      success: false,
      error: {
        code: 'DB_UPDATE_FAILED',
        message:
          err instanceof Error
            ? err.message
            : 'Error al actualizar el tipo de evaluación.',
      },
    };
  }
}

export async function getSectionBoletaAction(
  input: GetSectionBoletaInput
): Promise<ActionResult<SectionBoletaConsolidatedBundle>> {
  const auth = await requireRoles(
    ['instructor', 'coordinator', 'super_admin'],
    'Se requiere rol instructor, coordinator o super_admin para consultar la boleta consolidada.'
  );
  if ('failure' in auth) return auth.failure;

  const parsed = getSectionBoletaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Selecciona una sección o cohorte válida.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  try {
    const bundle = await getSectionConsolidatedBoletaRpc(parsed.data);
    return {
      success: true,
      data: bundle,
    };
  } catch (err) {
    if (err instanceof AcademicErpDomainError) {
      return {
        success: false,
        error: {
          code: err.code,
          message: err.message,
        },
      };
    }
    return {
      success: false,
      error: {
        code: 'RPC_BOLETA_FAILED',
        message:
          err instanceof Error
            ? err.message
            : 'No se pudo generar la boleta consolidada.',
      },
    };
  }
}
