'use server';

import { createHash, randomBytes } from 'node:crypto';
import type { AppRole } from '@/modules/iam';
import { createSupabaseServerClient } from '@/shared/lib/supabase/server';
import type {
  AddCellFeedbackOutput,
  BatchGradeSubmissionsOutput,
  CompleteLessonOutput,
  CreateEvaluationItemOutput,
  CreateSessionOutput,
  CreateSharedLinkOutput,
  GradeSubmissionOutput,
  RecordAttendanceOutput,
  RectifyGradeOutput,
  UpdateEvaluationItemTypeOutput,
} from '../application/schemas';
import type { EvaluationType } from '../domain/entities';
import { AcademicErpDomainError } from '../domain/errors';

function isMissingTableError(error: { code?: string | null; message?: string | null } | null): boolean {
  if (!error) return false;
  if (error.code === 'PGRST205' || error.code === '42P01') return true;
  const msg = (error.message ?? '').toLowerCase();
  return msg.includes('could not find the table') || msg.includes('does not exist');
}

export async function insertClassSessionRecord(
  input: CreateSessionOutput
): Promise<{ id: string }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('class_sessions')
    .insert({
      cohort_id: input.cohortId,
      session_number: input.sessionNumber,
      title: input.title,
      starts_at: input.startsAt,
      ends_at: input.endsAt,
      meeting_or_room_url: input.meetingOrRoomUrl || null,
    })
    .select('id')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'No se pudo crear la sesión de clase.');
  }

  return { id: data.id };
}

export async function upsertAttendanceRecords(
  input: RecordAttendanceOutput,
  recordedBy: string
): Promise<{ count: number }> {
  const supabase = await createSupabaseServerClient();

  const { data: sessionMeta, error: sessionFetchError } = await supabase
    .from('class_sessions')
    .select('cohort_id')
    .eq('id', input.sessionId)
    .maybeSingle();

  if (sessionFetchError) {
    throw new Error(sessionFetchError.message);
  }
  if (!sessionMeta) {
    throw new Error('Sesión de clase no encontrada.');
  }

  const { data: cohortMeta, error: cohortFetchError } = await supabase
    .from('cohorts')
    .select('status')
    .eq('id', sessionMeta.cohort_id)
    .maybeSingle();

  if (cohortFetchError) {
    throw new Error(cohortFetchError.message);
  }
  if (cohortMeta?.status === 'closed') {
    throw new Error(
      'El acta de esta cohorte está cerrada. No se pueden modificar registros de asistencia.'
    );
  }

  const now = new Date().toISOString();

  const rows = input.records.map((rec) => ({
    session_id: input.sessionId,
    enrollment_id: rec.enrollmentId,
    status: rec.status,
    recorded_by: recordedBy,
    recorded_at: now,
  }));

  const { error: upsertError } = await supabase
    .from('attendance_records')
    .upsert(rows, { onConflict: 'session_id,enrollment_id' });

  if (upsertError) {
    throw new Error(upsertError.message);
  }

  const { error: sessionError } = await supabase
    .from('class_sessions')
    .update({ is_attendance_taken: true })
    .eq('id', input.sessionId);

  if (sessionError) {
    throw new Error(sessionError.message);
  }

  return { count: rows.length };
}

export async function insertEvaluationItemRecord(
  input: CreateEvaluationItemOutput
): Promise<{ id: string }> {
  const supabase = await createSupabaseServerClient();

  const { data: existingItems, error: fetchError } = await supabase
    .from('evaluation_items')
    .select('weight_pct')
    .eq('cohort_id', input.cohortId);

  if (fetchError) {
    throw new Error(fetchError.message);
  }

  const currentSum = (existingItems ?? []).reduce(
    (acc, item) => acc + Number(item.weight_pct),
    0
  );
  const nextSum = Number((currentSum + input.weightPct).toFixed(2));

  if (nextSum > 100.0) {
    throw new Error(
      `La suma de pesos (${nextSum}%) superaría el 100.00% permitido para la cohorte.`
    );
  }

  const { data, error } = await supabase
    .from('evaluation_items')
    .insert({
      cohort_id: input.cohortId,
      title: input.title,
      type: input.type,
      weight_pct: input.weightPct,
      due_date: input.dueDate,
      allow_late_submission: input.allowLateSubmission,
      sort_order: input.sortOrder,
    })
    .select('id')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'No se pudo crear el rubro de evaluación.');
  }

  return { id: data.id };
}

export async function upsertSubmissionGradeRecord(
  input: GradeSubmissionOutput,
  gradedBy: string
): Promise<{ id: string }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('submissions')
    .upsert(
      {
        evaluation_id: input.evaluationId,
        enrollment_id: input.enrollmentId,
        score: input.score,
        instructor_feedback: input.instructorFeedback ?? null,
        graded_by: gradedBy,
        graded_at: new Date().toISOString(),
      },
      { onConflict: 'evaluation_id,enrollment_id' }
    )
    .select('id')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'No se pudo registrar la calificación.');
  }

  return { id: data.id };
}

export async function callCloseCohortGradebookRpc(
  cohortId: string
): Promise<Record<string, unknown>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('rpc_close_cohort_gradebook', {
    p_cohort_id: cohortId,
  });

  if (error) {
    throw new Error(error.message);
  }

  return (data as Record<string, unknown>) ?? { closed: true };
}

export async function insertGradeRectificationAndUpdateScore(
  input: RectifyGradeOutput,
  actorId: string
): Promise<{ rectificationId: string }> {
  const supabase = await createSupabaseServerClient();
  const now = new Date().toISOString();

  const { data: rectData, error: rectError } = await supabase
    .from('grade_rectifications')
    .insert({
      submission_id: input.submissionId,
      previous_score: input.previousScore,
      new_score: input.newScore,
      justification_reason: input.justificationReason,
      evidence_url: input.evidenceUrl ?? null,
      requested_by_instructor_id: actorId,
      approved_by_coordinator_id: actorId,
      status: 'approved',
      resolved_at: now,
    })
    .select('id')
    .single();

  if (rectError || !rectData) {
    throw new Error(rectError?.message ?? 'No se pudo registrar la rectificación de nota.');
  }

  const { error: subError } = await supabase
    .from('submissions')
    .update({
      score: input.newScore,
      graded_by: actorId,
      graded_at: now,
    })
    .eq('id', input.submissionId);

  if (subError) {
    throw new Error(subError.message);
  }

  return { rectificationId: rectData.id };
}

export async function upsertLessonProgressAndAwardXp(
  input: CompleteLessonOutput,
  userId: string
): Promise<{ completed: boolean; xpResult: Record<string, unknown> }> {
  const supabase = await createSupabaseServerClient();
  const now = new Date().toISOString();

  const { error: progressError } = await supabase.from('lesson_progress').upsert(
    {
      enrollment_id: input.enrollmentId,
      lesson_id: input.lessonId,
      is_completed: true,
      watched_seconds: input.watchedSeconds,
      completed_at: now,
    },
    { onConflict: 'enrollment_id,lesson_id' }
  );

  if (progressError) {
    throw new Error(progressError.message);
  }

  const { data: xpData, error: xpError } = await supabase.rpc(
    'rpc_award_xp_idempotent',
    {
      p_user_id: userId,
      p_event_type: 'lesson_completed',
      p_reference_id: `${input.enrollmentId}:${input.lessonId}`,
      p_xp_amount: 25,
    }
  );

  if (xpError) {
    throw new Error(xpError.message);
  }

  return {
    completed: true,
    xpResult: (xpData as Record<string, unknown>) ?? {},
  };
}

export async function batchUpsertSubmissionGradeRecords(
  input: BatchGradeSubmissionsOutput,
  gradedBy: string
): Promise<{ count: number }> {
  const supabase = await createSupabaseServerClient();

  const { data: cohortMeta, error: cohortError } = await supabase
    .from('cohorts')
    .select('status')
    .eq('id', input.cohortId)
    .maybeSingle();

  if (cohortError) {
    throw new Error(cohortError.message);
  }
  if (!cohortMeta) {
    throw new Error('La cohorte indicada no existe.');
  }
  if (cohortMeta.status === 'closed') {
    throw new Error(
      'El acta de esta cohorte está cerrada. Utiliza una rectificación aprobada para modificar calificaciones.'
    );
  }

  const now = new Date().toISOString();
  const deduped = new Map<string, BatchGradeSubmissionsOutput['grades'][number]>();
  for (const grade of input.grades) {
    deduped.set(`${grade.evaluationId}:${grade.enrollmentId}`, grade);
  }

  const rows = Array.from(deduped.values()).map((grade) => ({
    evaluation_id: grade.evaluationId,
    enrollment_id: grade.enrollmentId,
    score: grade.score,
    graded_by: gradedBy,
    graded_at: now,
  }));

  const { error: upsertError } = await supabase
    .from('submissions')
    .upsert(rows, { onConflict: 'evaluation_id,enrollment_id' });

  if (upsertError) {
    throw new Error(upsertError.message);
  }

  return { count: rows.length };
}

export async function insertGridCellFeedbackRecord(
  input: AddCellFeedbackOutput,
  authorId: string,
  authorName: string
): Promise<{ id: string; createdAt: string; authorName: string }> {
  const supabase = await createSupabaseServerClient();

  const basePayload = {
    cohort_id: input.cohortId,
    enrollment_id: input.enrollmentId,
    row_key: input.rowKey,
    col_key: input.colKey,
    body: input.body,
    visibility: input.visibility,
  };

  let { data, error } = await supabase
    .from('grid_cell_feedback')
    .insert({ ...basePayload, author_id: authorId })
    .select('id, created_at')
    .single();

  if (
    error &&
    ((error.code === '23502' && error.message.includes('author_name')) ||
      (error.code === '42703' && error.message.includes('author_id')))
  ) {
    const retryPayload = error.message.includes('author_id')
      ? { ...basePayload, author_name: authorName }
      : { ...basePayload, author_id: authorId, author_name: authorName };
    const retryRes = await supabase
      .from('grid_cell_feedback')
      .insert(retryPayload)
      .select('id, created_at')
      .single();
    data = retryRes.data;
    error = retryRes.error;
  }

  if (error) {
    if (isMissingTableError(error)) {
      throw new Error(
        'PGRST205: La tabla grid_cell_feedback aún no está disponible en Supabase. Ejecuta la migración SQL de Fase 16 para habilitar comentarios persistentes por celda.'
      );
    }
    throw new Error(error.message);
  }

  return {
    id: data?.id ?? `fb-${Date.now()}`,
    createdAt: data?.created_at ?? new Date().toISOString(),
    authorName,
  };
}

export async function insertSharedPlanillaLinkRecord(
  input: CreateSharedLinkOutput,
  createdBy: string
): Promise<{ sharePath: string; expiresAt: string }> {
  const supabase = await createSupabaseServerClient();
  const rawToken = randomBytes(24).toString('base64url');
  const tokenHash = createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(
    Date.now() + input.expiresInDays * 86400_000
  ).toISOString();

  const { error } = await supabase.from('shared_links').insert({
    token_hash: tokenHash,
    cohort_id: input.cohortId,
    resource_type: input.resourceType,
    title: input.title,
    scope: input.scope,
    created_by: createdBy,
    expires_at: expiresAt,
  });

  if (error) {
    if (isMissingTableError(error)) {
      throw new Error(
        'PGRST205: La tabla shared_links aún no está disponible en Supabase. Ejecuta la migración SQL de Fase 16 para generar enlaces compartidos.'
      );
    }
    throw new Error(error.message);
  }

  return {
    sharePath: `/s/${rawToken}`,
    expiresAt,
  };
}

export async function updateEvaluationItemTypeRecord(
  input: UpdateEvaluationItemTypeOutput,
  actor: { userId: string; role: AppRole }
): Promise<{ id: string; type: EvaluationType }> {
  const supabase = await createSupabaseServerClient();

  const { data: evalItem, error: evalFetchError } = await supabase
    .from('evaluation_items')
    .select('id, cohort_id, type')
    .eq('id', input.evaluationId)
    .maybeSingle();

  if (evalFetchError) {
    throw new Error(evalFetchError.message);
  }
  if (!evalItem) {
    throw new Error('Rubro de evaluación no encontrado.');
  }

  const { data: cohortMeta, error: cohortFetchError } = await supabase
    .from('cohorts')
    .select('id, status, instructor_id')
    .eq('id', evalItem.cohort_id)
    .maybeSingle();

  if (cohortFetchError) {
    throw new Error(cohortFetchError.message);
  }
  if (!cohortMeta) {
    throw new Error('La cohorte asociada a esta evaluación no existe.');
  }
  if (cohortMeta.status === 'closed') {
    throw new AcademicErpDomainError(
      'ACTA_CLOSED',
      'El acta de esta cohorte está cerrada. No se pueden modificar los rubros de evaluación.'
    );
  }

  let isAuthorized =
    actor.role === 'super_admin' ||
    actor.role === 'coordinator' ||
    (actor.role === 'instructor' && cohortMeta.instructor_id === actor.userId);

  if (!isAuthorized && actor.role === 'instructor') {
    const { data: secSubject } = await supabase
      .from('section_subjects')
      .select('id')
      .eq('cohort_id', cohortMeta.id)
      .eq('instructor_id', actor.userId)
      .limit(1)
      .maybeSingle();
    if (secSubject) {
      isAuthorized = true;
    }
  }

  if (!isAuthorized) {
    throw new AcademicErpDomainError(
      'RBAC_FORBIDDEN',
      'Solo dirección, coordinación o el docente asignado a esta cohorte pueden actualizar el tipo de evaluación.'
    );
  }

  const { data: updated, error: updateError } = await supabase
    .from('evaluation_items')
    .update({ type: input.type })
    .eq('id', input.evaluationId)
    .select('id, type')
    .single();

  if (updateError || !updated) {
    throw new Error(
      updateError?.message ?? 'No se pudo actualizar el tipo de evaluación.'
    );
  }

  return {
    id: updated.id,
    type: updated.type as EvaluationType,
  };
}
